import { supabase } from "./supabase";

export type StudySkill="recall"|"explain"|"apply"|"transfer";
export type StudyConcept={id:string;name:string;description:string;importance:number;prerequisiteIds:string[]};
export type StudyResult={topic:string;sourceLanguage?:string;summary:string;summaryImagePath?:string;summaryImageUrl?:string;partial?:boolean;issues?:string[];concepts?:StudyConcept[];flashcards:{question:string;answer:string;conceptIds?:string[];skill?:StudySkill}[];quiz:{question:string;options:string[];answer:number;explanation:string;topic?:string;conceptIds?:string[];skill?:StudySkill}[];practiceTest:{question:string;answer:string;conceptIds?:string[];skill?:StudySkill}[]};
export type StudyLanguage = "en" | "sv" | "ar";
type OutputLanguage = StudyLanguage | "auto";
type StudyImage={base64:string;mimeType:string};

async function postStudy(body:Record<string,unknown>):Promise<StudyResult>{
 if (typeof navigator !== "undefined" && navigator.onLine === false) {
  throw new Error("You are offline. Your selected notes are still on this screen. Reconnect and tap Retry.");
 }
 // Use Supabase's function client so it attaches the project's apikey and the
 // signed-in user's access token. A raw fetch here was being rejected by the
 // Edge Function gateway with UNAUTHORIZED_NO_AUTH_HEADER.
 const {data,error}=await supabase.functions.invoke("analyze-notes",{body});
 if(error){
  let message=error.message||"AI study request failed";
  const response=(error as any).context;
  if(response&&typeof response.json==="function"){
   try{
    const details=await response.json();
    if(typeof details?.error==="string")message=details.error;
    else if(typeof details?.message==="string")message=details.message;
   }catch{/* Keep the original Functions error message. */}
  }
  if (/fetch failed|failed to fetch|failed to send a request|network request failed|networkerror|network error|load failed/i.test(message)) {
   message = "Connection lost while SnapStudy was analyzing your notes. Your notes are still on this screen. Reconnect and tap Retry.";
  }
  throw new Error(message);
 }
 if(!data||typeof data.topic!=="string"||typeof data.summary!=="string"||!Array.isArray(data.flashcards)||!Array.isArray(data.quiz)||!Array.isArray(data.practiceTest))throw new Error("The AI returned an incomplete study session. Please try again.");
 return data as StudyResult;
}
export async function analyzeNotes(image:StudyImage|StudyImage[],language:OutputLanguage="auto"):Promise<StudyResult>{
 const images=(Array.isArray(image)?image:[image]).filter(item=>item?.base64);
 if(!images.length)throw new Error("Choose at least one clear photo of your notes.");
 return postStudy({images:images.map(item=>({imageBase64:item.base64,mimeType:item.mimeType})),imageBase64:images[0].base64,mimeType:images[0].mimeType,outputLanguage:language,action:"analyze"});
}
export async function analyzeNotesText(notesText:string,language:OutputLanguage="auto"):Promise<StudyResult>{
 const text=notesText.trim();
 if(text.length<20)throw new Error("Paste at least a few lines of notes (20 characters or more).");
 if(text.length>40000)throw new Error("Your notes are too long. Please paste up to 40,000 characters at a time.");
 return postStudy({notesText:text,outputLanguage:language,action:"analyze"});
}
export async function translateStudyResult(studyResult:StudyResult,language:StudyLanguage):Promise<StudyResult>{
 return postStudy({studyResult,language,action:"translate"});
}

export type WrittenAnswerEvaluation = {
 score: 0 | 1 | 2 | 3;
 verdict: "correct" | "partial" | "incorrect";
 feedback: string;
 strengths: string[];
 missing: string[];
};
export async function evaluateWrittenAnswer(input:{
 question:string; referenceAnswer:string; studentAnswer:string; language?:StudyLanguage;
}):Promise<WrittenAnswerEvaluation>{
 const question=input.question.trim();
 const referenceAnswer=input.referenceAnswer.trim();
 const studentAnswer=input.studentAnswer.trim();
 if(!question||!referenceAnswer||studentAnswer.length<3)throw new Error("A question, reference answer, and response are required.");
 if(question.length>1200||referenceAnswer.length>4000||studentAnswer.length>5000)throw new Error("Keep the question under 1,200 characters, reference answer under 4,000, and response under 5,000.");
 const {data,error}=await supabase.functions.invoke("study-chat",{body:{
  feature:"written_evaluation",
  messages:[{role:"user",content:"Evaluate this student's response using the supplied question and reference answer."}],
  context:{question,referenceAnswer,studentAnswer,language:input.language||"en"}
 }});
 if(error)throw new Error(error.message||"Could not evaluate this answer.");
 const raw=typeof data?.message==="string"?data.message:"";
 const cleaned=raw.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"").trim();
 let parsed:any;
 try{parsed=JSON.parse(cleaned);}catch{throw new Error("The answer evaluator returned an invalid result. Please try again.");}
 const score=Number(parsed.score);
 if(!Number.isInteger(score)||score<0||score>3||typeof parsed.feedback!=="string"||!Array.isArray(parsed.strengths)||!Array.isArray(parsed.missing))throw new Error("The answer evaluator returned an incomplete result.");
 return {score:score as 0|1|2|3,verdict:score===3?"correct":score===0||score===1?"incorrect":"partial",feedback:parsed.feedback.slice(0,1200),strengths:parsed.strengths.filter((x:any)=>typeof x==="string").slice(0,4),missing:parsed.missing.filter((x:any)=>typeof x==="string").slice(0,4)};
}

export async function analyzeYouTubeVideo(videoUrl:string,language:OutputLanguage="auto"):Promise<StudyResult>{
 const url=videoUrl.trim();
 if(!/^https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(url))throw new Error("Enter a valid YouTube video URL.");
 const {data,error}=await supabase.functions.invoke("analyze-notes",{body:{action:"youtube",videoUrl:url,outputLanguage:language}});
 if(error){
  let message=error.message||"Could not create a study set from this video.";
  const response=(error as any).context;
  if(response&&typeof response.json==="function"){try{const details=await response.json();if(typeof details?.error==="string")message=details.error;}catch{}}
  throw new Error(message);
 }
 if(!data||typeof data.topic!=="string"||typeof data.summary!=="string"||!Array.isArray(data.flashcards)||!Array.isArray(data.quiz)||!Array.isArray(data.practiceTest))throw new Error("The video did not produce a complete study set. Please try another video.");
 return data as StudyResult;
}

export async function refreshStudySummaryImage(path:string):Promise<string|null>{
 const safePath=path.trim();
 if(!safePath||safePath.length>180||safePath.includes(".."))return null;
 const {data,error}=await supabase.functions.invoke("generate-image",{body:{action:"signed-urls",paths:[safePath]}});
 if(error)throw new Error(error.message||"Could not refresh the study illustration.");
 const url=data?.urls?.[safePath];
 return typeof url==="string"&&url.length?url:null;
}
