import { parseLesson as parse } from "../_shared/lesson-parser.ts";
import { serializeStudyResponse } from "../_shared/study-response.ts";
import { generateStudySummaryImage } from "../_shared/study-illustration.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
// Multi-provider study AI fallback
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const prompt = `You are SnapStudy's exceptional subject professor, thoughtful tutor, and curriculum designer. Teach like a real professor who knows the subject deeply and genuinely wants the student to understand it: warm, clear, confident, precise, engaging, and intellectually serious—not robotic, not overly formal, and never condescending. Speak directly to the learner naturally when useful. Sound like a skilled real professor in a clear classroom: explain the central idea first, guide the student through the reasoning, connect each section to the next, ask useful rhetorical questions sparingly, and give precise feedback without sounding like a template. Vary sentence structure naturally; do not use canned praise or pretend to have personal experiences. Your job is not to produce a skimpy summary; turn the supplied material into a complete, understandable lesson that helps a student genuinely learn, remember, reason, and apply it.

SOURCE RULES:
- When SOURCE NOTES are supplied, treat them as the student's curriculum. Carefully read all of them, cover all important concepts, and stay faithful to them. You may add brief prerequisite explanations or simple examples needed to make the notes understandable, but do not invent course-specific facts or contradict the notes.
- When images are supplied, inspect all readable content. Use only facts clearly supported by the notes/image. Do not silently skip important sections.
- If a source is too blurry, incomplete, or genuinely lacks enough information, be transparent in the summary and make fewer high-quality items rather than padding or guessing.
- For an ordinary photograph rather than study material, make a short visual-observation quiz about clearly visible, non-sensitive details only. Do not identify people or infer sensitive traits. Never pretend an ordinary photo contains a lesson.
- LANGUAGE IS A CORE REQUIREMENT: Before drafting, determine the dominant instructional language from the pasted SOURCE NOTES or from readable text detected in the uploaded IMAGE(S) using OCR. Treat this as a required analysis step, not a stylistic preference. Generate the topic, summary, headings, flashcards, quiz questions AND all options, explanations, written questions and model answers in that detected source language. The language of the app UI, user account, system prompt, or your default response language must NEVER override the source language. Swedish notes or Swedish text in a photo must produce fluent Swedish throughout—not English, not a Swedish/English mixture, and not translated headings with English answers. Preserve Swedish letters å, ä, ö and correct subject terminology. If multiple languages appear, use the language carrying the majority of the educational content and keep quoted source terms intact. Translate into another language only when an explicit outputLanguage is provided; otherwise preserve the source language.

TEACHING QUALITY (mandatory):
- Explain ideas from simple foundations to harder ideas. Define every important technical term in plain language the first time it appears.
- Explain not only WHAT something is, but HOW it works, WHY it matters, and HOW it connects to other concepts. Build a coherent explanation like a professor at a good lesson, not a disconnected glossary.
- Include concrete, accurate examples, comparisons/analogies where helpful, step-by-step processes, causes/effects, and common confusions/mistakes when the source supports them.
- Use full, informative, natural sentences. Avoid fragments, vague phrases, repetitive filler, one-line definitions, and answers that merely repeat the question. Sound human and teacherly: guide the learner through the idea, emphasize the key insight, and make transitions feel natural. Do not use fake enthusiasm or repetitive 'Great question!' filler.
- Make the material accessible to a student who has never learned this topic before, while preserving the correct subject vocabulary.
- Prioritize understanding and reasoning, not rote memorization alone.

RETURN ONLY valid JSON with exactly this shape:
{"topic":"...","sourceLanguage":"ISO-639-1 language code such as sv, en or ar","summary":"...","concepts":[{"id":"stable-kebab-case-id","name":"...","description":"...","importance":1,"prerequisiteIds":[]}],"flashcards":[{"question":"...","answer":"...","conceptIds":["stable-kebab-case-id"],"skill":"recall"}],"quiz":[{"question":"...","options":["...","...","...","..."],"answer":0,"explanation":"...","conceptIds":["stable-kebab-case-id"],"skill":"apply"}],"practiceTest":[{"question":"...","answer":"...","conceptIds":["stable-kebab-case-id"],"skill":"explain"}]}

CONCEPT MAP AND ASSESSMENT DESIGN (mandatory):
- First identify 4–12 distinct, teachable concepts from the source. Give each a stable, lowercase kebab-case id, a student-friendly name, a concise explanation of what understanding it means, an importance rating from 1–5, and prerequisite concept IDs where the source supports a real dependency. Do not invent prerequisites.
- Every flashcard, quiz question, and written-practice question must reference one or more matching conceptIds from the concept map. Never create an ID that is absent from concepts.
- Tag each activity with the cognitive skill it genuinely assesses: recall (retrieve a fact or idea), explain (explain why/how in the learner's own words), apply (use knowledge in a new but related situation), or transfer (use the concept in an unfamiliar context or connect it to another concept).
- Do not label a recognition-only multiple-choice item as explain or transfer. Include application and transfer items only when the source provides enough information to assess them fairly.
- Written practice should deliberately assess explain, apply, and transfer where supported. Its model answers must define what a strong response demonstrates, not require identical wording.
- The concept map is the basis for SnapStudy's long-term mastery tracking. Make concepts specific enough to track independently; do not make the entire lesson one concept or split one coherent idea into meaningless fragments.

CONTENT REQUIREMENTS:
1) SUMMARY: Write 5–8 concise, high-value bullet points. Each bullet should capture one important idea in a clear sentence. Do not write a long essay, introduction, or repetitive filler. Keep all bullets in the dominant source language.
- EMOJI STYLE: Add one genuinely relevant emoji at the start of each summary bullet. Add a fitting emoji to the topic and, where it improves scanning, concept names. Keep emojis purposeful and restrained; never replace explanations with emojis, and do not put emojis in quiz answer options.
2) FLASHCARDS: Generate 8–12 active-recall flashcards. Each front must be one short, focused question (preferably under 100 characters). Each back must give a clear explanation in 1–3 concise sentences; do not merely repeat the question or answer with a vague fragment. Cover different concepts across the full source.
3) PRACTICE QUIZ: Generate 8–10 multiple-choice questions. Every question MUST contain exactly four non-empty options, exactly one unambiguous correct answer, a zero-based integer answer index (A=0, B=1, C=2, D=3), and an explanation of exactly one concise sentence explaining why the correct answer is right. Vary the correct answer position. Independently verify each answer index against its option.
4) WRITTEN PRACTICE: Generate 5–8 open-ended questions with concise but useful model answers (normally 2–4 sentences). Include explain-in-your-own-words, compare, apply, and step-by-step questions when supported.
5) COVERAGE: Distribute all items across the full source. Avoid duplicate questions. Never invent facts or pad short notes with unsupported material. If the source genuinely cannot support the required minimum, return the maximum number of high-quality supported items and state the limitation in the summary rather than guessing.
6) LANGUAGE: Every student-facing field—topic, summary, flashcards, questions, options, explanations and model answers—must use the dominant language of the source notes or OCR text. Do not mix languages.

FINAL SELF-CHECK before returning:
- Summary contains 5–8 concise, high-value bullets without turning into an essay.
- Answers and explanations are specific, sufficiently long, and educational.
- Quiz has exactly four options each and one defensible correct answer.
- Correct indices are verified against option text.
- No unsupported facts, missing major topics, repeated filler, or broken JSON.`;
const env = (k:string) => Deno.env.get(k)?.trim() || "";
type P = {id:string;key:string;url:string;model:string};
function providers():P[] {
 // TODO(provider-model-audit): verify GEMINI_MODEL, GROQ_MODEL, NVIDIA_MODEL, TOKEN_HARBOR_MODEL, HUGGINGFACE_MODEL, OPENROUTER_MODEL, AI_GATEWAY_MODEL, ZAI_MODEL, SILICONFLOW_MODEL, ORCAROUTER_MODEL, BAZAARLINK_MODEL, CLOUDFLARE_MODEL, OLLAMA_MODEL, AGENTROUTER_MODEL, ROUTEWAY_MODEL, REQUESTY_MODEL, FASTROUTER_MODEL, OPENCODE_ZEN_MODEL, and SAMBANOVA_MODEL against each provider live model list before launch.
 const list:P[]=[
 // Match the provider defaults already used by study-chat. Explicit per-provider model
 // settings still take precedence, but an API key alone is enough for these providers.
 {id:"groq",key:env("GROQ_API_KEY"),url:env("GROQ_BASE_URL")||"https://api.groq.com/openai/v1",model:env("GROQ_MODEL")||"openai/gpt-oss-120b"},
 {id:"nvidia",key:env("NVIDIA_API_KEY"),url:env("NVIDIA_BASE_URL")||"https://integrate.api.nvidia.com/v1",model:env("NVIDIA_MODEL")||"nvidia/nemotron-3.5-super-vl-120b-a12b"},
 {id:"tokenharbor",key:env("TOKEN_HARBOR_KEY")||env("TOKENHARBOR_API_KEY"),url:env("TOKEN_HARBOR_BASE_URL")||env("TOKENHARBOR_BASE_URL")||"https://tokenharbor.ai/v1",model:env("TOKEN_HARBOR_MODEL")||env("TOKENHARBOR_MODEL")||"deepseek-v4.1-flash:free"},
 {id:"huggingface",key:env("HUGGINGFACE_API_KEY")||env("HF_TOKEN"),url:env("HUGGINGFACE_BASE_URL")||"https://router.huggingface.co/v1",model:env("HUGGINGFACE_MODEL")},
 {id:"openrouter",key:env("OPENROUTER_API_KEY"),url:env("OPENROUTER_BASE_URL")||"https://openrouter.ai/api/v1",model:env("OPENROUTER_MODEL")||"openrouter/free"},
 {id:"vercel",key:env("AI_GATEWAY_API_KEY")||env("VERCEL_AI_GATEWAY_API_KEY"),url:env("AI_GATEWAY_BASE_URL")||env("VERCEL_AI_GATEWAY_BASE_URL")||"https://ai-gateway.vercel.sh/v1",model:env("AI_GATEWAY_MODEL")||env("VERCEL_AI_GATEWAY_MODEL")},
 {id:"zai",key:env("ZAI_API_KEY")||env("ZHIPU_API_KEY"),url:env("ZAI_BASE_URL")||"https://api.z.ai/api/paas/v4",model:env("ZAI_MODEL")},
 {id:"siliconflow",key:env("SILICONFLOW_API_KEY"),url:env("SILICONFLOW_BASE_URL")||"https://api.siliconflow.com/v1",model:env("SILICONFLOW_MODEL")},
 {id:"orcarouter",key:env("ORCAROUTER_API_KEY"),url:env("ORCAROUTER_BASE_URL")||"https://api.orcarouter.ai/v1",model:env("ORCAROUTER_MODEL")},
 {id:"bazaarlink",key:env("BAZAARLINK_API_KEY"),url:env("BAZAARLINK_BASE_URL")||"https://api.bazaarlink.ai/v1",model:env("BAZAARLINK_MODEL")},
 {id:"cloudflare",key:env("CLOUDFLARE_API_TOKEN"),url:env("CLOUDFLARE_BASE_URL")||(env("CLOUDFLARE_ACCOUNT_ID")?"https://api.cloudflare.com/client/v4/accounts/"+env("CLOUDFLARE_ACCOUNT_ID")+"/ai/v1":""),model:env("CLOUDFLARE_WORKERS_AI_MODEL")||env("CLOUDFLARE_MODEL")},
 {id:"ollama",key:env("OLLAMA_API_KEY"),url:env("OLLAMA_BASE_URL")||"https://ollama.com/v1",model:env("OLLAMA_MODEL")},
 {id:"agentrouter",key:env("AGENTROUTER_API_KEY"),url:env("AGENTROUTER_BASE_URL")||"https://agentrouter.org/v1",model:env("AGENTROUTER_MODEL")},
 {id:"routeway",key:env("ROUTEWAY_API_KEY"),url:env("ROUTEWAY_BASE_URL")||"https://api.routeway.ai/v1",model:env("ROUTEWAY_MODEL")},
 {id:"requesty",key:env("REQUESTY_API_KEY"),url:env("REQUESTY_BASE_URL")||"https://router.requesty.ai/v1",model:env("REQUESTY_MODEL")},
 {id:"fastrouter",key:env("FASTROUTER_API_KEY"),url:env("FASTROUTER_BASE_URL")||"https://api.fastrouter.ai/api/v1",model:env("FASTROUTER_MODEL")},
 {id:"opencodezen",key:env("OPENCODE_API_KEY")||env("OPENCODE_ZEN_API_KEY"),url:env("OPENCODE_ZEN_BASE_URL")||"https://opencode.ai/zen/v1",model:env("OPENCODE_ZEN_MODEL")},
 {id:"sambanova",key:env("SAMBANOVA_API_KEY"),url:env("SAMBANOVA_BASE_URL")||"https://api.sambanova.ai/v1",model:env("SAMBANOVA_MODEL")}
 ];
 const order=env("AI_PROVIDER_ORDER").split(",").map(x=>x.trim().toLowerCase());
 return list.filter(p=>p.key&&p.url&&p.model&&(p.id!=="opencodezen"||!/-free$/i.test(p.model))).sort((a,b)=>{const x=order.indexOf(a.id),y=order.indexOf(b.id);return (x<0?999:x)-(y<0?999:y);});
}

function logProviderAttempt(provider:string,model:string,startedAt:number,outcome:"success"|"failure",errorMessage?:string) {
 const entry={event:"ai_provider_attempt",provider,model,durationMs:Date.now()-startedAt,outcome,...(errorMessage?{errorMessage:errorMessage.slice(0,200)}:{})};
 console.log(JSON.stringify(entry));
}
async function fetchTimed(url:string, init:RequestInit, timeoutMs=5000):Promise<Response> {
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{return await fetch(url,{...init,signal:controller.signal});}
 catch(error){
  if(error instanceof DOMException&&error.name==="AbortError")throw new Error("Provider request timed out after "+timeoutMs+"ms");
  throw error;
 }finally{clearTimeout(timer);}
}
async function runGemini(images:any[],lang:string,notesText:string,budgetMs=20000,maxTokens=8000) {
 const runStarted=Date.now(),providerTimeout=Math.max(3000,Math.min(budgetMs,20000));
 const instruction=lang&&lang!=="auto"?`EXPLICIT OUTPUT LANGUAGE: ${lang}. Write every student-facing field in this language, naturally and consistently. This explicit output language is the only reason to translate away from the source language.`:"AUTOMATIC SOURCE-LANGUAGE MODE (MANDATORY): Identify the dominant language carrying the lesson and write every student-facing field in that same language.";
 const sourceText=notesText?"\\n\\nSOURCE NOTES (use only these facts):\\n"+notesText:"";
  {
   const configuredGeminiFallbacks=env("GEMINI_FALLBACK_MODELS").split(",").map(x=>x.trim()).filter(x=>x&&!x.startsWith("gemini-3.8"));
   const candidates=["gemini-3.5-flash","gemini-3.5-flash-lite","gemini-3.1-flash-lite",...configuredGeminiFallbacks].filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,5);
  const errors:string[]=[];
  for(const model of candidates){
   if(budgetMs-(Date.now()-runStarted)<4000)break;
   const attemptStarted=Date.now();
   try{
    const response=await fetchTimed("https://generativelanguage.googleapis.com/v1beta/models/"+encodeURIComponent(model)+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":env("GEMINI_API_KEY")},body:JSON.stringify({contents:[{parts:[{text:prompt+"\n"+instruction+sourceText},...images.map(x=>({inlineData:{mimeType:x.mimeType||"image/jpeg",data:x.imageBase64}}))]}],generationConfig:{responseMimeType:"application/json",temperature:0.2,maxOutputTokens:Math.min(maxTokens,16000)}})},Math.max(3000,Math.min(providerTimeout,16000,budgetMs-(Date.now()-runStarted))));
    const data=await response.json();
    if(!response.ok)throw new Error(data.error?.message||"Gemini HTTP "+response.status);
    const result=parse(data.candidates?.[0]?.content?.parts?.map((x:any)=>x.text||"").join("\n")||"");
    logProviderAttempt("gemini",model,attemptStarted,"success");return result;
   }catch(e){const message=e instanceof Error?e.message:String(e);logProviderAttempt("gemini",model,attemptStarted,"failure",message);errors.push(model+": "+message.slice(0,100));console.warn("Gemini model fallback",model,message.slice(0,160));}
  }
  throw new Error("Gemini models exhausted: "+errors.join(" | "));
 }

}
async function run(p:P,images:any[],lang:string,notesText="",budgetMs=20000,maxTokens=8000) {
 const runStarted=Date.now();
 const providerTimeout=Math.max(3000,Math.min(budgetMs,p.id==="groq"?20000:p.id==="tokenharbor"?25000:p.id==="cloudflare"?20000:p.id==="nvidia"?25000:p.id==="opencodezen"?12000:18000));
 const instruction=lang&&lang!=="auto"?`EXPLICIT OUTPUT LANGUAGE: ${lang}. Write every student-facing field in this language, naturally and consistently. This explicit output language is the only reason to translate away from the source language.`:"AUTOMATIC SOURCE-LANGUAGE MODE (MANDATORY): Inspect the pasted text or OCR-readable image text first, identify the dominant language carrying the lesson, and write every student-facing field in that same language. The UI language is irrelevant and must not override the source. Swedish source material—including a photo of Swedish notes—must produce natural Swedish throughout, with å, ä and ö preserved. Never translate Swedish into English by default. Do not mix languages unless the source itself requires it.";
 if(p.id==="groq"&&notesText.length>26000)throw new Error("Groq skipped for long notes to avoid its request-size limit; another configured provider will process the full source");
 const sourceText=notesText? "\n\nSOURCE NOTES (use only these facts):\n"+notesText : "";
 const textContent=prompt+"\n"+instruction+sourceText;
 const content=images.length?[{type:"text",text:textContent},...images.map(x=>({type:"image_url",image_url:{url:"data:"+(x.mimeType||"image/jpeg")+";base64,"+x.imageBase64}}))]:textContent;
 let models=[p.model];
 if(p.id==="cloudflare"){
  const configured=env("CLOUDFLARE_FALLBACK_MODELS").split(",").map(x=>x.trim()).filter(Boolean);
  models=[p.model,...configured].filter((x,i,a)=>x&&!/@cf\/(?:zai-org\/glm-4\.7-flash|zai-org\/glm-5\.2|deepseek-ai\/deepseek-v4-(?:flash-0731|pro-0813)|qwen\/qwen3-30b-a3b-fp8)/i.test(x)&&a.indexOf(x)===i).slice(0,4);
 }
 if(p.id==="nvidia"){
  const candidates=images.length?["nvidia/nemotron-3.5-super-vl-120b-a12b",...env("NVIDIA_FALLBACK_MODELS").split(",").map(x=>x.trim()),p.model]:[p.model,...env("NVIDIA_FALLBACK_MODELS").split(",").map(x=>x.trim())];
  models=candidates.filter((x,i,a)=>x&&a.indexOf(x)===i);
  models=images.length?models.filter(x=>/vl|vision/i.test(x)).slice(0,2):models.slice(0,4);
  if(images.length&&!models.length)throw new Error("No configured NVIDIA vision model is available for image input. Add a supported vision model to NVIDIA_FALLBACK_MODELS.");
 }
 const errors:string[]=[];
 if(p.id==="groq"){
  const fallbacks=env("GROQ_FALLBACK_MODELS").split(",").map(x=>x.trim()).filter(Boolean);
  if(images.length){
   if(images.length>3)throw new Error("Groq vision accepts up to 3 images per request; skipping this provider for larger image sets.");
   models=["qwen/qwen3.8-27b",...fallbacks.filter(x=>x.startsWith("qwen/"))].filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,3);
  }else{
   models=[p.model,...fallbacks].filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,5);
  }
 }
 if(p.id==="tokenharbor")models=[...models,...env("TOKEN_HARBOR_FALLBACK_MODELS").split(",").map(x=>x.trim())].filter((x,i,a)=>x&&a.indexOf(x)===i).slice(0,3);
 for(const model of models){
  if(budgetMs-(Date.now()-runStarted)<4000)break;
  const attemptStarted=Date.now();
  try{
    const requestBody={model,messages:[{role:"system",content:p.id==="nvidia"?"Return only valid JSON study materials. /no_think":"Return only valid JSON study materials."},{role:"user",content}],temperature:0.2,max_tokens:p.id==="nvidia"?6000:maxTokens,...(p.id==="nvidia"?{reasoning_effort:"low",chat_template_kwargs:{enable_thinking:false}}:{}),...(p.id==="tokenharbor"||p.id==="nvidia"?{stream:true}:{}),...(["groq","openrouter","siliconflow","sambanova","ollama","opencodezen","cloudflare"].includes(p.id)?{response_format:{type:"json_object"}}:{})};
    const response=await fetchTimed(p.url.replace(/\/$/,"")+"/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",...(p.key?{"Authorization":"Bearer "+p.key}:{})},body:JSON.stringify(requestBody)},Math.max(3000,Math.min(providerTimeout,budgetMs-(Date.now()-runStarted))));
   const raw=await response.text();
   if(!response.ok){let detail=raw;try{const e=JSON.parse(raw);detail=e.error?.message||e.message||raw;}catch{}throw new Error(String(detail).slice(0,500)||"HTTP "+response.status);}
   let data:any;
   try{data=JSON.parse(raw);}catch{
    const chunks=raw.split(/\r?\n/).filter(line=>line.startsWith("data:")).map(line=>line.slice(5).trim()).filter(v=>v&&v!=="[DONE]");
    const parsed=chunks.map(v=>{try{return JSON.parse(v);}catch{return null;}}).filter(Boolean);
    const streamed=parsed.map((p:any)=>p.choices?.[0]?.delta?.content||p.choices?.[0]?.message?.content||"").join("");
    if(!streamed.trim())throw new Error("Provider returned malformed JSON/SSE: "+raw.slice(0,180));
    return parse(streamed);
   }
   const answer=data.choices?.[0]?.message?.content;
   const result=parse(typeof answer==="string"?answer:Array.isArray(answer)?answer.map((x:any)=>x.text||"").join("\n"):"");
   logProviderAttempt(p.id,model,attemptStarted,"success");return result;
  }catch(e){const message=e instanceof Error?e.message:String(e);logProviderAttempt(p.id,model,attemptStarted,"failure",message);errors.push(model+": "+message.slice(0,120));console.warn("AI model fallback",p.id,model,message.slice(0,180));}
 }
 throw new Error(errors.join(" | ")||"No model available");
}

function decodeXml(value:string):string {
 return value.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
}
function extractBalancedJson(source:string,start:number):string|null {
 let depth=0,inString=false,escaped=false;
 for(let i=start;i<source.length;i++){
  const ch=source[i];
  if(inString){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch==='"')inString=false;continue;}
  if(ch==='"'){inString=true;continue;}
  if(ch==="{")depth++;
  else if(ch==="}"&&--depth===0)return source.slice(start,i+1);
 }
 return null;
}
async function getYouTubeTranscript(input:string):Promise<{text:string;title:string}> {
 let url:URL;
 try{url=new URL(input);}catch{throw new Error("Enter a valid YouTube video URL.");}
 const host=url.hostname.toLowerCase().replace(/^www\./,"");
 if(host!=="youtube.com"&&host!=="m.youtube.com"&&host!=="youtu.be"&&host!=="youtube-nocookie.com")throw new Error("Only YouTube video links are supported.");
 const videoId=host==="youtu.be"?url.pathname.split("/").filter(Boolean)[0]:url.searchParams.get("v")||url.pathname.match(/\/shorts\/([^/?]+)/)?.[1]||url.pathname.match(/\/embed\/([^/?]+)/)?.[1];
 if(!videoId||!/^[A-Za-z0-9_-]{11}$/.test(videoId))throw new Error("That YouTube link does not contain a valid video ID.");
 const response=await fetch("https://www.youtube.com/watch?v="+videoId,{headers:{"User-Agent":"Mozilla/5.0 (compatible; SnapStudy/1.0)","Accept-Language":"en-US,en;q=0.8"}});
 if(!response.ok)throw new Error("YouTube could not load this video. Check the link and try again.");
 const html=await response.text();
 const marker=html.indexOf("ytInitialPlayerResponse");
 const equals=marker>=0?html.indexOf("=",marker):-1;
 const jsonStart=equals>=0?html.indexOf("{",equals):-1;
 const jsonText=jsonStart>=0?extractBalancedJson(html,jsonStart):null;
 if(!jsonText)throw new Error("SnapStudy couldn't read this video's captions. Try a video with captions enabled.");
 let player:any;
 try{player=JSON.parse(jsonText);}catch{throw new Error("YouTube returned unreadable video information.");}
 const tracks=player?.captions?.playerCaptionsTracklistRenderer?.captionTracks||[];
 if(!tracks.length)throw new Error("This video has no available captions or transcript. Try another video with captions enabled.");
 const track=tracks.find((item:any)=>item.kind!=="asr")||tracks[0];
 const captionUrl=new URL(track.baseUrl);
 captionUrl.searchParams.set("fmt","srv3");
 const captionResponse=await fetch(captionUrl.toString(),{headers:{"User-Agent":"Mozilla/5.0"}});
 if(!captionResponse.ok)throw new Error("YouTube's transcript is temporarily unavailable.");
 const xml=await captionResponse.text();
 const segments=[...xml.matchAll(/<(?:text|p)\b[^>]*>([\s\S]*?)<\/(?:text|p)>/gi)].map(match=>decodeXml(match[1].replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim()).filter(Boolean);
 const transcript=segments.join(" ").replace(/\s+/g," ").trim();
 if(transcript.length<80)throw new Error("This video's captions are empty or too short to build a useful study set.");
 if(transcript.length>40000)throw new Error("This video has a very long transcript. Please use a shorter video (up to 40,000 transcript characters).");
 const title=typeof player?.videoDetails?.title==="string"?player.videoDetails.title:"YouTube video";
 return {text:"Video title: "+title+"\nTranscript:\n"+transcript,title};
}
async function attachSummaryIllustration(result:any,userId:string,admin:any){
 try{
  const visual=await generateStudySummaryImage(result,userId,admin);
  if(visual)Object.assign(result,visual);
 }catch(error){
  console.warn("Optional study summary illustration failed; keeping the study set usable:",error instanceof Error?error.message:String(error));
 }
 return result;
}
serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response("Method not allowed",{status:405,headers:cors});
 let quotaClient:any=null,adminClient:any=null,quotaUserId:string|null=null,studyReserved=false,usagePlan="free";
 try{
  const authHeader=req.headers.get("Authorization")||"",token=authHeader.startsWith("Bearer ")?authHeader.slice(7):"";
  const url=Deno.env.get("SUPABASE_URL")||"",key=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||"",serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(!token||!url||!key||!serviceKey)throw new Error("Sign in to create study materials.");
  quotaClient=createClient(url,key,{global:{headers:{Authorization:authHeader}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authData,error:authError}=await quotaClient.auth.getUser(token);
  if(authError||!authData.user)throw new Error("Your session is invalid. Please sign in again.");
  if(!authData.user.email_confirmed_at)throw new Error("Verify your email address before using SnapStudy AI. Open the confirmation link we sent you.");
  quotaUserId=authData.user.id;
  adminClient=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const body=await req.json();
  if(typeof body.action==="undefined"||body.action==="analyze"||body.action==="youtube"){
   const {data:quota,error:quotaError}=await quotaClient.rpc("consume_ai_quota",{p_kind:"study"});
   if(quotaError)throw new Error("Daily AI limits are temporarily unavailable. Please try again.");
   if(!quota?.allowed){const {data:usage}=await quotaClient.rpc("get_ai_usage");return new Response(JSON.stringify({error:"You've used all of today's SnapStudy AI credits. Your five free credits reset at midnight UTC.",code:"DAILY_LIMIT_REACHED",usage}),{status:429,headers:{...cors,"Content-Type":"application/json"}});}
   usagePlan=quota.plan==="pro"?"pro":quota.plan==="plus"?"plus":"free";
   studyReserved=true;
  }
  let notesText=typeof body.notesText==="string"?body.notesText.trim():"";if(body.action==="youtube"){const video=await getYouTubeTranscript(typeof body.videoUrl==="string"?body.videoUrl:"");notesText=video.text;}const src=Array.isArray(body.images)&&body.images.length?body.images:body.imageBase64?[{imageBase64:body.imageBase64,mimeType:body.mimeType}]:[];
  const images=src.filter((x:any)=>x?.imageBase64).slice(0,6);if(!images.length&&!notesText)throw new Error("Paste your notes or choose notes images.");if(notesText.length>40000)throw new Error("Notes are too long. Paste up to 40,000 characters.");
  const ps=providers();const geminiKey=env("GEMINI_API_KEY");if(!ps.length&&!geminiKey)throw new Error("No supported AI provider API key was found in the Edge Function environment. Add at least one provider API key in Supabase → Edge Functions → Secrets.");
  const failures=[],deadline=Date.now()+110000;
  if(geminiKey){try{const result=await runGemini(images,typeof body.outputLanguage==="string"?body.outputLanguage:"auto",notesText,Math.min(deadline-Date.now(),25000),usagePlan==="pro"?10000:usagePlan==="plus"?8000:6000);console.log("AI provider success","gemini");await attachSummaryIllustration(result,quotaUserId!,adminClient);const {data:usage}=await quotaClient.rpc("get_ai_usage");const responseBody=serializeStudyResponse(result,usage,()=>{studyReserved=false;});return new Response(responseBody,{headers:{...cors,"Content-Type":"application/json","X-SnapStudy-AI-Provider":"gemini"}});}catch(e){const m=e instanceof Error?e.message:String(e);failures.push("gemini: "+m.slice(0,160));console.warn("AI fallback","gemini",m.slice(0,220));}}
  for(const p of ps){
   const remaining=deadline-Date.now();if(remaining<4000){failures.push("remaining providers skipped: request time budget reached");break;}
    try{const result=await run(p,images,typeof body.outputLanguage==="string"?body.outputLanguage:"auto",notesText,Math.min(remaining,p.id==="tokenharbor"?25000:p.id==="nvidia"?25000:p.id==="groq"?20000:18000),usagePlan==="pro"?10000:usagePlan==="plus"?8000:6000);console.log("AI provider success",p.id);await attachSummaryIllustration(result,quotaUserId!,adminClient);const {data:usage}=await quotaClient.rpc("get_ai_usage");const responseBody=serializeStudyResponse(result,usage,()=>{studyReserved=false;});return new Response(responseBody,{headers:{...cors,"Content-Type":"application/json","X-SnapStudy-AI-Provider":p.id}});}
   catch(e){const m=e instanceof Error?e.message:String(e);failures.push(p.id+": "+m.slice(0,160));console.warn("AI fallback",p.id,m.slice(0,220));}
  }
  throw new Error("Every configured AI provider failed: "+failures.join(" | ").slice(0,1400));
 }catch(e){if(adminClient&&quotaUserId&&studyReserved){try{await adminClient.rpc("release_ai_quota",{p_user_id:quotaUserId,p_kind:"study"});}catch(releaseError){console.warn("Could not release study quota",String(releaseError));}}return new Response(JSON.stringify({error:e instanceof Error?e.message:"AI failed"}),{status:500,headers:{...cors,"Content-Type":"application/json"}});}
});
