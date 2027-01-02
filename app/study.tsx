import SlidingTabs from "../components/SlidingTabs";
import { recordWeakTopicAttempt } from "../lib/weak-topic-mastery";
import { addMasteryEvidence, type MasteryEvidence } from "../lib/knowledge-mastery";
import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../components/LocalizedText";
import {useEffect,useMemo,useRef,useState} from "react";
import {Animated,Image,Pressable,SafeAreaView,ScrollView,Share,StyleSheet,View} from "react-native";
import {Audio} from "expo-av";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { loadStudyData, saveStudyData } from "../lib/cloud-study-data";
import {router, useLocalSearchParams} from "expo-router";
import {takePendingImages} from "../lib/image";
import {analyzeNotes, analyzeNotesText, analyzeYouTubeVideo, evaluateWrittenAnswer, refreshStudySummaryImage, type WrittenAnswerEvaluation} from "../lib/api";
import type {StudyLanguage, StudyResult} from "../lib/api";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { tr, msg } from "../lib/i18n/translate";
import { supabase } from "../lib/supabase";
import { awardXP, getLevel, loadGamification, localDate } from "../lib/gamification";
import AdBanner from "../components/AdBanner";
import StudyBuildScreen from "../components/StudyBuildScreen";
import MarkdownText from "../components/MarkdownText";
import SessionComplete from "../components/SessionComplete";
import AnimatedBar from "../components/AnimatedBar";
import FlipCard from "../components/FlipCard";
import AnswerSheet from "../components/AnswerSheet";
import QuizOption, { type OptionState } from "../components/QuizOption";
import SpringPressable from "../components/SpringPressable";
import { playSound } from "../lib/sounds";
import DailyAIUsage from "../components/DailyAIUsage";
import { hasPlusFeature, loadPlusEntitlement, NO_PLUS_ENTITLEMENT, type PlusEntitlement } from "../lib/plus";

const percentWidth = (value: number): `${number}%` => `${value}%` as `${number}%`;
type Mode="summary"|"flashcards"|"recall"|"quiz"|"podcast"|"concepts"|"written"|"cloze"|"matching"|"speed"|"plan"|"teach"|"focus";
const MODES:Mode[]=["summary","flashcards","recall","quiz","podcast","concepts","written","plan","teach","focus"];
const PODCAST_VOICE_ID = "db6b0ed5-d5d3-463d-ae85-518a07d3c2b4";

export default function Study(){
 const { colors:c } = useTheme(); const {t,language}=useLanguage(); const studyLanguage: StudyLanguage = language === "sv" || language === "ar" ? language : "en"; const s=makeStyles(c,studyLanguage);
 const { id, mode: initialMode, due: dueParam, weak: weakParam, notes: notesParam, youtube: youtubeParam } = useLocalSearchParams<{id?: string; mode?: string; due?: string; weak?: string; notes?: string; youtube?: string}>();
 const [images]=useState(()=>takePendingImages());
  const [motionEnabled,setMotionEnabled]=useState(true);
 useEffect(()=>{AsyncStorage.getItem("snapstudy:motion").then(value=>{if(value==="off")setMotionEnabled(false);}).catch(()=>{});},[]);
 const [plusAccess,setPlusAccess]=useState<PlusEntitlement>(NO_PLUS_ENTITLEMENT);
 const [data,setData]=useState<StudyResult|null>(null),[error,setError]=useState(""),[retryCount,setRetryCount]=useState(0),[progressIndex,setProgressIndex]=useState(0),[mode,setMode]=useState<Mode>(()=>MODES.includes(initialMode as Mode)?initialMode as Mode:"summary");
 const [inARow,setInARow]=useState(0);
 const [flashDone,setFlashDone]=useState(false),[card,setCard]=useState(0),[showAnswer,setShowAnswer]=useState(false),[quizIndex,setQuizIndex]=useState(0),[score,setScore]=useState(0),[selected,setSelected]=useState<number|null>(null),[quizConfidence,setQuizConfidence]=useState<1|2|3>(2);
 const [reviewSchedule,setReviewSchedule]=useState<Record<string,{dueAt:number;intervalDays:number;repetitions:number;lastRating:string}>>({});
 const [dueOnly,setDueOnly]=useState(dueParam==="1");
 const [teachText,setTeachText]=useState("");
 const [podcastLoading,setPodcastLoading]=useState(false),[podcastSpeaking,setPodcastSpeaking]=useState(false),[podcastPaused,setPodcastPaused]=useState(false),[podcastPosition,setPodcastPosition]=useState(0),[podcastDuration,setPodcastDuration]=useState(0),[podcastBarWidth,setPodcastBarWidth]=useState(1),[podcastError,setPodcastError]=useState("");
 const [podcastAudioBase64,setPodcastAudioBase64]=useState<string|null>(null),[podcastCacheLoading,setPodcastCacheLoading]=useState(false);
 const podcastCacheKey=useMemo(()=>{const raw=String(data?.topic||"")+"\\n"+String(data?.summary||"");let hash=2166136261;for(let i=0;i<raw.length;i++){hash^=raw.charCodeAt(i);hash=Math.imul(hash,16777619);}return "podcast-audio:"+(hash>>>0).toString(36);},[data?.topic,data?.summary]);
 useEffect(()=>{if(!data)return;let active=true;setPodcastCacheLoading(true);setPodcastAudioBase64(null);loadStudyData<string|null>(podcastCacheKey,null).then(saved=>{if(active)setPodcastAudioBase64(saved);}).catch(error=>console.warn("Could not load saved podcast:",error)).finally(()=>{if(active)setPodcastCacheLoading(false);});return()=>{active=false;};},[data,podcastCacheKey]);
 const podcastSound=useRef<Audio.Sound|null>(null);
 useEffect(()=>()=>{podcastSound.current?.unloadAsync().catch(()=>{});},[]);
 const formatPodcastTime=(ms:number)=>{const total=Math.max(0,Math.floor(ms/1000));return Math.floor(total/60)+":"+String(total%60).padStart(2,"0")};
 const [writtenIndex,setWrittenIndex]=useState(0),[writtenText,setWrittenText]=useState(""),[writtenReveal,setWrittenReveal]=useState(false),[writtenEvaluation,setWrittenEvaluation]=useState<WrittenAnswerEvaluation|null>(null),[writtenEvaluating,setWrittenEvaluating]=useState(false),[writtenError,setWrittenError]=useState("");
 const [flashRecallText,setFlashRecallText]=useState(""),[flashRecallEvaluation,setFlashRecallEvaluation]=useState<WrittenAnswerEvaluation|null>(null),[flashRecallEvaluating,setFlashRecallEvaluating]=useState(false),[flashRecallError,setFlashRecallError]=useState("");
 const [recallIndex,setRecallIndex]=useState(0),[recallText,setRecallText]=useState(""),[recallEvaluation,setRecallEvaluation]=useState<WrittenAnswerEvaluation|null>(null),[recallEvaluating,setRecallEvaluating]=useState(false),[recallError,setRecallError]=useState("");
 const [clozeIndex,setClozeIndex]=useState(0),[clozeText,setClozeText]=useState(""),[clozeReveal,setClozeReveal]=useState(false);
 const [matchSelected,setMatchSelected]=useState<number|null>(null),[matchFirst,setMatchFirst]=useState<number|null>(null),[matchSolved,setMatchSolved]=useState<number[]>([]),[matchWrong,setMatchWrong]=useState<number[]>([]);
 const matchMotion=useRef(new Animated.Value(1)).current;const matchAwarded=useRef(false);
 const [speedSeconds,setSpeedSeconds]=useState(60),[speedRunning,setSpeedRunning]=useState(false),[speedIndex,setSpeedIndex]=useState(0),[speedScore,setSpeedScore]=useState(0),[speedAnswered,setSpeedAnswered]=useState(false);const speedAwarded=useRef(false);
 const [focusSeconds,setFocusSeconds]=useState(1500),[focusRunning,setFocusRunning]=useState(false);
 const [gameXP,setGameXP]=useState(0),[usageVersion,setUsageVersion]=useState(0);
 const focusAwarded=useRef(false); const focusRunId=useRef("focus-"+Date.now());
 const masterySessionId=useRef("study-"+Date.now().toString(36));
 const modeMotion=useRef(new Animated.Value(1)).current;
 const flashMotion=useRef(new Animated.Value(1)).current;
 const questionMotion=useRef(new Animated.Value(1)).current;
 const revealMotion=useRef(new Animated.Value(0)).current;
 useEffect(()=>{modeMotion.setValue(motionEnabled?0:1);if(motionEnabled)Animated.spring(modeMotion,{toValue:1,friction:8,tension:100,useNativeDriver:true}).start();},[mode,modeMotion,motionEnabled]);
 useEffect(()=>{matchMotion.setValue(motionEnabled?0:1);if(motionEnabled)Animated.spring(matchMotion,{toValue:1,friction:7,tension:130,useNativeDriver:true}).start();},[matchSelected,matchSolved,matchMotion,motionEnabled]);
 useEffect(()=>{flashMotion.setValue(motionEnabled?0:1);if(motionEnabled)Animated.spring(flashMotion,{toValue:1,friction:8,tension:120,useNativeDriver:true}).start();},[card,flashMotion,motionEnabled]);
 useEffect(()=>{questionMotion.setValue(motionEnabled?0:1);if(motionEnabled)Animated.spring(questionMotion,{toValue:1,friction:8,tension:110,useNativeDriver:true}).start();},[quizIndex,questionMotion,motionEnabled]);
 useEffect(()=>{let active=true;loadPlusEntitlement().then(value=>{if(active)setPlusAccess(value)}).catch(()=>{});return()=>{active=false};},[]);
 useEffect(()=>{if(!focusRunning)return;const timer=setInterval(()=>setFocusSeconds(v=>Math.max(0,v-1)),1000);return()=>clearInterval(timer);},[focusRunning]);
 useEffect(()=>{if(mode!=="speed"||!speedRunning)return;const timer=setInterval(()=>setSpeedSeconds(v=>{if(v<=1){setSpeedRunning(false);return 0;}return v-1;}),1000);return()=>clearInterval(timer);},[mode,speedRunning]);
 useEffect(()=>{if(mode!=="speed"||speedSeconds!==0||speedAwarded.current)return;speedAwarded.current=true;const today=localDate();awardXP("speed:"+today+":"+data?.topic,Math.min(30,speedScore),"speed","Speed round completed",{quizzesCompleted:1,tasksCompleted:1}).then(value=>setGameXP(value.totalXp)).catch(()=>{});},[mode,speedSeconds,speedScore,data?.topic]);

 useEffect(()=>{if(focusSeconds===0){setFocusRunning(false);if(!focusAwarded.current){focusAwarded.current=true;awardXP(focusRunId.current,40,"focus","25-minute focus session",{focusSessions:1,focusMinutes:25}).then(next=>setGameXP(next.totalXp)).catch(e=>console.warn("Could not award focus XP",e));}}},[focusSeconds]);
 const isGenerating=!id&&weakParam!=="1"&&(images.some(item=>item.base64)||notesParam==="1"||youtubeParam==="1")&&!data&&!error;
 const progressSteps=[tr("Reading your notes"),tr("Extracting key concepts"),tr("Building flashcards and quiz"),tr("Validating your study set")];
 useEffect(()=>{if(!isGenerating){setProgressIndex(0);return;}const timer=setInterval(()=>setProgressIndex(v=>Math.min(progressSteps.length-1,v+1)),1900);return()=>clearInterval(timer);},[isGenerating,progressSteps.length]);
 useEffect(()=>{
  let active=true;
  async function load(){
   setData(null);
   setError("");
   try{
    if(weakParam==="1"){
      const weakItems=await loadStudyData<any[]>("weakTopics",[]);
      const activeWeak=Array.isArray(weakItems)?weakItems.filter((item:any)=>!item.mastered):[];
      if(!activeWeak.length) throw new Error(tr("No weak topics to review yet. Complete a quiz first."));
      const focused:StudyResult={
        topic:tr("Focused review"),
        summary:tr("Practice questions you previously missed."),
        flashcards:activeWeak.map((item:any)=>({question:item.question,answer:item.options?.[item.answer]||""})),
        quiz:activeWeak.map((item:any)=>({question:item.question,options:item.options,answer:item.answer,explanation:item.explanation,topic:item.topic})),
        practiceTest:activeWeak.map((item:any)=>({question:item.question,answer:item.options?.[item.answer]||""}))
      };
      if(active)setData(focused);
      return;
    }
    if(id){
      const saved = await AsyncStorage.getItem("snapstudy:session:"+id);
      let original: StudyResult;
      if(saved) {
        original = JSON.parse(saved) as StudyResult;
      } else if(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        const { data: cloudSession, error: cloudError } = await supabase.from("study_sessions").select("result").eq("id", id).maybeSingle();
        if(cloudError) throw cloudError;
        if(cloudSession?.result) {
          original = cloudSession.result as StudyResult;
          await AsyncStorage.setItem("snapstudy:session:"+id, JSON.stringify(original));
        } else {
          const cloudCopy = await loadStudyData<StudyResult | null>("session:"+id, null);
          if(!cloudCopy) throw new Error("This saved study session could not be found.");
          original = cloudCopy;
        }
      } else {
        const cloudCopy = await loadStudyData<StudyResult | null>("session:"+id, null);
        if(!cloudCopy) throw new Error("This saved study session could not be found on this device.");
        original = cloudCopy;
      }
      if(active)setData(original);
      return;
    }
    if(images.some(item=>item.base64)||notesParam==="1"||youtubeParam==="1"){
      let x:StudyResult;
      const generationLanguage = "auto" as const;
      if(youtubeParam==="1"){
        const videoUrl=await AsyncStorage.getItem("snapstudy:pending-youtube-url");
        if(!videoUrl?.trim())throw new Error("Your YouTube link was missing. Go back and paste it again.");
        x=await analyzeYouTubeVideo(videoUrl,generationLanguage);
        await AsyncStorage.removeItem("snapstudy:pending-youtube-url");
      }else if(notesParam==="1"){
        const pasted=await AsyncStorage.getItem("snapstudy:pending-notes");
        if(!pasted?.trim())throw new Error("Your pasted notes were empty. Go back and paste them again.");
        x=await analyzeNotesText(pasted,generationLanguage);
        await AsyncStorage.removeItem("snapstudy:pending-notes");
      }else{x=await analyzeNotes(images,generationLanguage);}
      if(!active) return;
      setData(x);setUsageVersion(v=>v+1);
      try{
       const createdAt=Date.now();
       const last=JSON.stringify({topic:x.topic,summary:x.summary,createdAt,result:x});
       await AsyncStorage.setItem("snapstudy:last",last);
       let sessionId=String(createdAt);
       const {data:authData}=await supabase.auth.getUser();
       if(authData.user){
         const sourceLanguage=x.sourceLanguage||"und";const {data:cloudSession,error:cloudSaveError}=await supabase.from("study_sessions").insert({user_id:authData.user.id,title:x.topic,subject:x.topic,result:{...x,_language:sourceLanguage}}).select("id").single();
         if(!cloudSaveError&&cloudSession?.id) sessionId=cloudSession.id;
         else console.warn("Study session cloud save failed:",cloudSaveError?.message);
       }
       const sessions=await loadStudyData<any[]>("sessions",[]);
       sessions.unshift({id:sessionId,topic:x.topic,summary:x.summary,createdAt});
       const entitlement=await loadPlusEntitlement();
       const historyLimit=hasPlusFeature(entitlement,"extended_history")?200:50;
       await saveStudyData("sessions",sessions.slice(0,historyLimit));
       await AsyncStorage.setItem("snapstudy:session:"+sessionId,JSON.stringify(x));
       await saveStudyData("session:"+sessionId,{...x,_language:x.sourceLanguage||"und"});
       await AsyncStorage.setItem("snapstudy:session-language:"+sessionId,x.sourceLanguage||"und");
       await awardXP("study-set:"+sessionId,35,"study","Study set created",{studySetsCreated:1}).then(value=>setGameXP(value.totalXp)).catch(e=>console.warn("Study set XP award failed",e));
      }catch{}
    }else{
      throw new Error("No scan was found. Go back and scan your notes again.");
    }
   }catch(e:any){if(active)setError(e?.message||"Something went wrong.");}
  }
  load();
  return()=>{active=false};
 },[images,id,language,weakParam,notesParam,youtubeParam,retryCount]);
 useEffect(()=>{
  const path=data?.summaryImagePath;
  if(!path)return;
  let active=true;
  refreshStudySummaryImage(path).then(url=>{
   if(active&&url)setData(current=>current?.summaryImagePath===path?{...current,summaryImageUrl:url}:current);
  }).catch(error=>console.warn("Could not refresh saved study illustration:",error));
  return()=>{active=false;};
 },[data?.summaryImagePath]);
 const quizDone=!!data&&quizIndex>=data.quiz.length; const currentQuiz=data?.quiz[quizIndex];
 const speedQuiz=data?.quiz.length?data.quiz[speedIndex%data.quiz.length]:undefined;
 const keyConcepts=useMemo(()=>data?.flashcards.slice(0,8)||[],[data]);
 const cardKey=(question:string)=>String(data?.topic||"topic")+"::"+question;
 const matchTiles=useMemo(()=>{if(!data)return [];const pairs=data.flashcards.slice(0,Math.min(8,data.flashcards.length));return pairs.flatMap((item,index)=>[{id:index*2,pair:index,text:item.question,side:"q" as const},{id:index*2+1,pair:index,text:item.answer,side:"a" as const}]).sort(()=>Math.random()-0.5);},[data?.topic]);
 useEffect(()=>{setMatchSelected(null);setMatchFirst(null);setMatchSolved([]);setMatchWrong([]);matchAwarded.current=false;},[data?.topic]);
 useEffect(()=>{if(matchSelected===null)return;const tile=matchTiles.find(x=>x.id===matchSelected);if(!tile)return;if(matchFirst===null){setMatchFirst(matchSelected);setMatchSelected(null);return;}if(matchFirst===matchSelected){setMatchSelected(null);setMatchFirst(null);return;}const first=matchTiles.find(x=>x.id===matchFirst);if(first&&first.pair===tile.pair&&first.side!==tile.side){setMatchSolved(old=>old.includes(tile.pair)?old:[...old,tile.pair]);setMatchWrong([]);}else{void playSound("clickError");setMatchWrong([matchFirst,matchSelected]);}const timer=setTimeout(()=>{setMatchSelected(null);setMatchFirst(null);setMatchWrong([]);},650);return()=>clearTimeout(timer);},[matchSelected,matchFirst,matchTiles]);
 useEffect(()=>{if(!matchTiles.length||matchSolved.length!==matchTiles.length/2||matchAwarded.current)return;matchAwarded.current=true;const today=localDate();awardXP("match:"+today+":"+data?.topic,20,"matching","Matching game completed",{tasksCompleted:1}).then(value=>setGameXP(value.totalXp)).catch(()=>{});},[matchSolved,matchTiles,data?.topic]);

 const visibleCardIndices=useMemo(()=>{if(!data)return [];const all=data.flashcards.map((_,i)=>i);return dueOnly?all.filter(i=>{const entry=reviewSchedule[cardKey(data.flashcards[i].question)];return !entry||entry.dueAt<=Date.now()}):all;},[data,dueOnly,reviewSchedule]);
 const activeCardIndex=visibleCardIndices.length?visibleCardIndices[Math.min(card,visibleCardIndices.length-1)]:0;
 const activeCard=data?.flashcards[activeCardIndex];
 useEffect(()=>{if(!data)return;let active=true;loadStudyData<typeof reviewSchedule>("reviewSchedule",{}).then(value=>{if(active)setReviewSchedule(value||{});}).catch(()=>{});loadGamification().then(value=>{if(active)setGameXP(value.totalXp);}).catch(()=>{});return()=>{active=false};},[data?.topic]);
 async function rateCard(rating:"again"|"hard"|"good"|"easy"){
  void playSound("tap");
  if(!activeCard)return;
  const key=cardKey(activeCard.question),old=reviewSchedule[key];
  const intervals={again:0,hard:old?Math.max(1,Math.floor(old.intervalDays*1.2)):1,good:old?(old.repetitions===0?1:old.repetitions===1?3:old.repetitions===2?7:14):1,easy:old?(old.repetitions===0?4:old.repetitions===1?7:old.repetitions===2?14:30):4};
  const intervalDays=intervals[rating];
  const dueAt=Date.now()+(rating==="again"?10*60*1000:intervalDays*24*60*60*1000);
  const next={...reviewSchedule,[key]:{dueAt,intervalDays,repetitions:rating==="again"?0:(old?.repetitions||0)+1,lastRating:rating}};
  setReviewSchedule(next);
  await saveStudyData("reviewSchedule",next).catch(()=>{});
  const today=localDate();
  await awardXP("card:"+today+":"+key,5,"card","Flashcard reviewed",{cardsReviewed:1}).then(value=>setGameXP(value.totalXp)).catch(e=>console.warn("Could not award flashcard XP",e));
  if(card>=visibleCardIndices.length-1){void playSound("complete");setFlashDone(true);setShowAnswer(false);return;}
  if(visibleCardIndices.length>1){setCard((card+1)%visibleCardIndices.length);setShowAnswer(false);setFlashRecallText("");setFlashRecallEvaluation(null);setFlashRecallError("");}else if(dueOnly){setShowAnswer(false);}
 }
 useEffect(()=>{if(mode!=="flashcards")setFlashDone(false);},[mode]);
 function leaveStudy(){if(router.canGoBack())router.back();else router.replace("/");}
 const dueCount=data?data.flashcards.filter(x=>{const entry=reviewSchedule[cardKey(x.question)];return !entry||entry.dueAt<=Date.now()}).length:0;
 async function exportStudyPack(){
  const entitlement=await loadPlusEntitlement();
  setPlusAccess(entitlement);
  if(!hasPlusFeature(entitlement,"export")){router.push({pathname:"/pro-feature",params:{feature:"export"}});return;}
  if(!data)return;
  const parts=[data.topic,"","SUMMARY",data.summary,"","FLASHCARDS",...data.flashcards.flatMap((item,index)=>[`${index+1}. ${item.question}`,item.answer,""]),"QUIZ",...data.quiz.flatMap((item,index)=>[`${index+1}. ${item.question}`,...item.options.map((option,i)=>`${String.fromCharCode(65+i)}. ${option}`),`Answer: ${item.options[item.answer]}`,item.explanation,""])];
  try{await Share.share({title:`${data.topic} · SnapStudy`,message:parts.join("\n")});}catch(error){console.warn("Study pack export failed",error);}
 }
 const planSteps=[t("planStep1"),t("planStep2"),t("planStep3"),t("planStep4")];
 const clock=String(Math.floor(focusSeconds/60)).padStart(2,"0")+":"+String(focusSeconds%60).padStart(2,"0");
 useEffect(()=>{if(data){supabase.auth.getUser().then(({data:{user}})=>{if(user)supabase.from("study_activity").insert({user_id:user.id}).then(({error})=>{if(error&&error.code!=="23505")console.warn("Study streak was not saved:",error.message);});});}},[data]);
 async function recordQuizAnswer(q:{question:string;options:string[];answer:number;explanation:string;topic?:string;conceptIds?:string[];skill?:"recall"|"explain"|"apply"|"transfer"},choice:number,fallbackTopic:string,confidence:1|2|3){
  try{
   const topic=q.topic||fallbackTopic;
   const idKey=topic+"::"+q.question;
   const list:any[]=await loadStudyData<any[]>("weakTopics",[]);
   const next=recordWeakTopicAttempt(list,{id:idKey,topic,question:q.question,options:q.options,answer:q.answer,explanation:q.explanation},choice===q.answer);
   await saveStudyData("weakTopics",next.slice(0,200));
   if(Array.isArray(q.conceptIds)&&q.conceptIds.length){
    let evidence:MasteryEvidence[]=await loadStudyData<MasteryEvidence[]>("masteryEvidence",[]);
    const occurredAt=Date.now();
    for(const conceptId of q.conceptIds){
     evidence=addMasteryEvidence(evidence,{
      id:masterySessionId.current+":"+idKey+":"+occurredAt+":"+conceptId,
      conceptId,
      sessionId:masterySessionId.current,
      activityId:idKey,
      skill:q.skill||"recall",
      outcome:choice===q.answer?"demonstrated":"missed",
      assistance:"none",
      confidence,
      occurredAt,
     });
    }
    await saveStudyData("masteryEvidence",evidence);
   }
  }catch(e){console.warn("Could not save study knowledge evidence",e);}
 }

 async function evaluateFlashcardRecall(){
  if(!activeCard||!flashRecallText.trim()||flashRecallEvaluating||flashRecallEvaluation)return;
  setFlashRecallEvaluating(true);setFlashRecallError("");
  try{
   const result=await evaluateWrittenAnswer({question:activeCard.question,referenceAnswer:activeCard.answer,studentAnswer:flashRecallText,language:studyLanguage});
   setFlashRecallEvaluation(result);setShowAnswer(true);
   await recordMasteryEvaluation(activeCard.conceptIds||[],activeCard.skill||"recall",result,"flashcard:"+cardKey(activeCard.question));
  }catch(e:any){setFlashRecallError(e?.message||"Could not evaluate recall. Try again.");}
  finally{setFlashRecallEvaluating(false);}
 }
 async function evaluateActiveRecall(){
  const item=data?.flashcards[recallIndex];
  if(!item||!recallText.trim()||recallEvaluating||recallEvaluation)return;
  setRecallEvaluating(true);setRecallError("");
  try{
   const result=await evaluateWrittenAnswer({question:item.question,referenceAnswer:item.answer,studentAnswer:recallText,language:studyLanguage});
   setRecallEvaluation(result);
   await recordMasteryEvaluation(item.conceptIds||[],item.skill||"recall",result,"active-recall:"+recallIndex+":"+item.question);
  }catch(e:any){setRecallError(e?.message||"Could not evaluate your recall. Try again.");}
  finally{setRecallEvaluating(false);}
 }
 async function evaluatePracticeAnswer(){
  const item=data?.practiceTest[writtenIndex];
  if(!item||!writtenText.trim()||writtenEvaluating||writtenEvaluation)return;
  setWrittenEvaluating(true);setWrittenError("");
  try{
   const result=await evaluateWrittenAnswer({question:item.question,referenceAnswer:item.answer,studentAnswer:writtenText,language:studyLanguage});
   setWrittenEvaluation(result);setWrittenReveal(true);
   await recordMasteryEvaluation(item.conceptIds||[],item.skill||"explain",result,"written:"+writtenIndex+":"+item.question);
  }catch(e:any){setWrittenError(e?.message||"Could not evaluate this answer. Try again.");}
  finally{setWrittenEvaluating(false);}
 }
 async function recordMasteryEvaluation(conceptIds:string[],skill:MasteryEvidence["skill"],result:WrittenAnswerEvaluation,activityId:string){
  if(!conceptIds.length)return;
  try{
   let evidence:MasteryEvidence[]=await loadStudyData<MasteryEvidence[]>("masteryEvidence",[]);
   const occurredAt=Date.now();
   const outcome:MasteryEvidence["outcome"]=result.score===3?"demonstrated":result.score===2?"partial":"missed";
   for(const conceptId of conceptIds){
    evidence=addMasteryEvidence(evidence,{id:masterySessionId.current+":"+activityId+":"+occurredAt+":"+conceptId,conceptId,sessionId:masterySessionId.current,activityId,skill,outcome,assistance:"none",confidence:2,occurredAt});
   }
   await saveStudyData("masteryEvidence",evidence);
  }catch(e){console.warn("Could not save evaluated mastery evidence",e);}
 }
 const modeIcons:Record<Mode,React.ComponentProps<typeof Ionicons>["name"]>={speed:"flash-outline",matching:"git-compare-outline",summary:"sparkles-outline",flashcards:"copy-outline",recall:"bulb-outline",quiz:"checkmark-circle-outline",podcast:"headset-outline",concepts:"bulb-outline",written:"create-outline",cloze:"text-outline",plan:"calendar-outline",teach:"chatbubble-ellipses-outline",focus:"timer-outline"};
 const modeLabel=(m:Mode)=>m==="recall"?(tr("Active recall")):m==="podcast"?(tr("Podcast")):m==="concepts"?t("keyConcepts"):m==="written"?(tr("Written practice")):m==="cloze"?(tr("Fill the blanks")):m==="matching"?(tr("Match pairs")):m==="speed"?(tr("Speed round")):m==="plan"?t("studyPlan"):m==="teach"?t("teachBack"):m==="focus"?t("focusTimer"):m==="summary"?t("summary"):m==="flashcards"?t("flashcards"):m==="quiz"?t("quiz"):m;
 if(error)return <SafeAreaView style={s.safe}><View style={s.center}><Text style={s.title}>{t("couldntAnalyze")}</Text><Text style={s.error}>{error}</Text><Text style={s.muted}>{t("checkConnection")}</Text><DailyAIUsage key={usageVersion}/><Pressable style={s.button} onPress={()=>{setError("");setData(null);setRetryCount(v=>v+1);}}><Ionicons name="refresh" size={16} color={c.onAccent}/><Text style={s.buttonText}>{tr("Retry")}</Text></Pressable><Pressable style={s.secondaryBtn} onPress={()=>router.replace("/history")}><Text style={s.btnText}>{t("backHome")}</Text></Pressable></View></SafeAreaView>;
 if(!data)return <StudyBuildScreen steps={progressSteps} index={progressIndex} language={language} hint={t("readingNotes")}/>;
 return <SafeAreaView style={[s.safe,{direction:language==="ar"?"rtl":"ltr"}]}><View style={{paddingHorizontal:16,paddingTop:8}}><DailyAIUsage key={usageVersion} /></View><Animated.ScrollView style={{flex:1,opacity:modeMotion,transform:[{translateY:modeMotion.interpolate({inputRange:[0,1],outputRange:[8,0]})}]}} contentContainerStyle={[s.container, mode === "quiz" && selected !== null && s.sheetSpace]} showsVerticalScrollIndicator={false}>
  <Pressable onPress={()=>router.replace("/")}><Text style={s.back}>{t("newScan")}</Text></Pressable>
  <Text style={s.eyebrow}>{t("studySession")}</Text><Text style={s.title}>{data.topic}</Text>
  {data.partial?<View style={{flexDirection:"row",alignItems:"flex-start",gap:10,padding:13,marginTop:10,marginBottom:4,borderRadius:14,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.border}}><Ionicons name="information-circle-outline" size={19} color={c.accent}/><View style={{flex:1,gap:4}}><Text style={{color:c.text,fontSize:12,fontWeight:"900"}}>{tr("Partial study set")}</Text><Text style={{color:c.muted,fontSize:11,lineHeight:17}}>{tr("We generated {cards} flashcards, {quiz} quiz questions and {written} written questions. You can use the material that is ready.",{cards:data.flashcards.length,quiz:data.quiz.length,written:data.practiceTest.length})}</Text></View></View>:null}
  <Pressable onPress={()=>router.push("/progress")} style={{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:14,padding:12,marginTop:9,marginBottom:10,flexDirection:"row",alignItems:"center",gap:10}}><View style={{flex:1}}><Text style={{color:c.accent,fontSize:11,fontWeight:"900"}}>{tr("LEVEL {level}",{level:getLevel(gameXP).level})} · {gameXP.toLocaleString()} XP</Text><View style={{height:6,backgroundColor:c.border,borderRadius:6,overflow:"hidden",marginTop:8}}><View style={{height:"100%",width:percentWidth(getLevel(gameXP).progress*100),backgroundColor:c.accent}}/></View><Text style={{color:c.muted,fontSize:10,marginTop:5}}>{tr("{xp} XP to next level",{xp:getLevel(gameXP).nextXp-gameXP})}</Text></View><Ionicons name="trophy-outline" size={20} color={c.accent}/></Pressable>
  <Pressable onPress={()=>router.push("/mastery")} style={{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:14,padding:12,marginBottom:10,flexDirection:"row",alignItems:"center",gap:10}}><Ionicons name="school-outline" size={19} color={c.accent}/><View style={{flex:1}}><Text style={{color:c.text,fontSize:12,fontWeight:"900"}}>{tr("Your mastery map")}</Text><Text style={{color:c.muted,fontSize:10,marginTop:3}}>{tr("See what you can genuinely demonstrate")}</Text></View><Ionicons name="chevron-forward" size={17} color={c.muted}/></Pressable>
  <Pressable style={s.goPlus} onPress={()=>router.push("/plus")}><Text style={s.goPlusText}>SNAPSTUDY PLUS</Text><Text style={s.goPlusArrow}>↗</Text></Pressable>
  <AdBanner />
  <SlidingTabs accessibilityLabel="Study modes" active={mode} onPress={m=>m==="focus"?router.push("/focus"):setMode(m)} tabs={MODES.map(m=>({key:m,label:modeLabel(m),icon:modeIcons[m]}))}/>
  {podcastSound.current&&podcastDuration>0&&mode!=="podcast"&&<View style={{marginTop:10,marginBottom:8,padding:12,borderRadius:15,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,gap:9}}>
   <View style={{flexDirection:"row",alignItems:"center",gap:10}}>
    <Pressable onPress={()=>setMode("podcast")} style={{width:36,height:36,borderRadius:11,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"}}><Ionicons name="headset-outline" size={19} color={c.accent}/></Pressable>
    <Pressable onPress={()=>setMode("podcast")} style={{flex:1,minWidth:0}}>
     <Text style={{color:c.text,fontSize:12,fontWeight:"900"}} numberOfLines={1}>{tr("Your study podcast")}</Text>
     <Text style={{color:c.muted,fontSize:10,marginTop:2}}>{formatPodcastTime(podcastPosition)} / {formatPodcastTime(podcastDuration)}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={podcastPaused?tr("Resume podcast"):tr("Pause podcast")} onPress={async()=>{if(!podcastSound.current)return;if(podcastPaused){await podcastSound.current.playAsync();setPodcastPaused(false);setPodcastSpeaking(true);}else{await podcastSound.current.pauseAsync();setPodcastPaused(true);setPodcastSpeaking(false);}}} style={{width:38,height:38,borderRadius:19,backgroundColor:c.accent,alignItems:"center",justifyContent:"center"}}><Ionicons name={podcastPaused?"play":"pause"} size={18} color={c.onAccent}/></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={tr("Stop podcast")} onPress={async()=>{const sound=podcastSound.current;if(sound){await sound.stopAsync().catch(()=>{});await sound.unloadAsync().catch(()=>{});}podcastSound.current=null;setPodcastSpeaking(false);setPodcastPaused(false);setPodcastPosition(0);setPodcastDuration(0);}} style={{width:32,height:36,alignItems:"center",justifyContent:"center"}}><Ionicons name="close" size={19} color={c.muted}/></Pressable>
   </View>
   <Pressable onLayout={event=>setPodcastBarWidth(Math.max(1,event.nativeEvent.layout.width))} onPress={event=>{const target=Math.max(0,Math.min(1,event.nativeEvent.locationX/podcastBarWidth));void podcastSound.current?.setPositionAsync(target*podcastDuration);setPodcastPosition(target*podcastDuration);}} style={{height:8,justifyContent:"center"}}>
    <View style={{height:3,backgroundColor:c.border,borderRadius:99,overflow:"hidden"}}><View style={{height:3,width:percentWidth(Math.min(100,podcastPosition/Math.max(1,podcastDuration)*100)),backgroundColor:c.accent,borderRadius:99}}/></View>
   </Pressable>
  </View>}
  {mode==="summary"&&<><View style={s.hero}><Text style={s.heading}>{t("summary")}</Text>{data.summaryImageUrl?<Image source={{uri:data.summaryImageUrl}} style={s.summaryImage} resizeMode="cover" accessibilityLabel={tr("AI-generated illustration for this summary")}/>:null}<View style={{gap:10}}><MarkdownText style={s.body}>{data.summary}</MarkdownText></View></View><View style={s.stats}><Stat n={data.flashcards.length} label={t("flashcards")}/><Stat n={data.quiz.length} label="Quiz"/><Stat n={data.flashcards.length} label={t("flashcards")}/></View><Pressable style={[s.primaryBtn,{flexDirection:"row",gap:9,marginTop:14}]} onPress={exportStudyPack}><Ionicons name={hasPlusFeature(plusAccess,"export")?"download-outline":"lock-closed-outline"} size={17} color={c.onAccent}/><Text style={s.primaryText}>{hasPlusFeature(plusAccess,"export")?(tr("Export study pack")):(tr("Unlock study pack export · Pro"))}</Text></Pressable></>}
  {mode==="concepts"&&<View style={s.sectionStack}><Text style={s.heading}>{t("keyConcepts")}</Text><Text style={s.mutedLeft}>{t("keyConceptHint")}</Text>{keyConcepts.map((item,i)=><View style={s.conceptCard} key={i}><Text style={s.conceptNumber}>{String(i+1).padStart(2,"0")}</Text><View style={{flex:1}}><Text style={s.conceptQuestion}>{item.question}</Text><MarkdownText style={s.body}>{item.answer}</MarkdownText></View></View>)}</View>}
  {mode==="recall"&&<View style={s.sectionStack}>
   <Text style={s.heading}>{tr("Active recall")}</Text>
   <Text style={s.mutedLeft}>{tr("Answer from memory without looking at the notes. AI checks your understanding, not exact wording.")}</Text>
   {data.flashcards.length>0?<View style={s.card}>
    <Text style={s.progress}>{recallIndex+1} / {data.flashcards.length}</Text>
    <Text style={s.q}>{data.flashcards[recallIndex]?.question}</Text>
    <Text style={s.mutedLeft}>{tr("Write everything important you can remember.")}</Text>
    <TextInput multiline value={recallText} onChangeText={value=>{setRecallText(value);setRecallEvaluation(null);setRecallError("");}} placeholder={tr("Explain in your own words…")} placeholderTextColor={c.subtle} style={s.teachInput}/>
    {recallError?<Text style={s.error}>{recallError}</Text>:null}
    <Pressable disabled={recallEvaluating||recallText.trim().length<3||!!recallEvaluation} style={[s.primaryBtn,(recallEvaluating||recallText.trim().length<3||!!recallEvaluation)&&{opacity:0.55}]} onPress={evaluateActiveRecall}><Text style={s.primaryText}>{recallEvaluating?(tr("Evaluating…")):(tr("Check my recall"))}</Text></Pressable>
    {recallEvaluation&&<View style={s.answerBox}>
     <Text style={s.flashLabel}>{tr("RECALL")} · {recallEvaluation.score}/3</Text>
     <Text style={s.body}>{recallEvaluation.feedback}</Text>
     {recallEvaluation.strengths.map((item,index)=><Text key={"recall-good-"+index} style={s.feedback}>✓ {item}</Text>)}
     {recallEvaluation.missing.map((item,index)=><Text key={"recall-missing-"+index} style={s.mutedLeft}>• {item}</Text>)}
     <Text style={[s.flashLabel,{marginTop:10}]}>{tr("REFERENCE ANSWER")}</Text>
     <MarkdownText style={s.body}>{data.flashcards[recallIndex]?.answer||""}</MarkdownText>
    </View>}
    <Pressable disabled={recallEvaluating} style={[s.secondaryBtn,recallEvaluating&&{opacity:0.5}]} onPress={()=>{setRecallIndex(v=>(v+1)%data.flashcards.length);setRecallText("");setRecallEvaluation(null);setRecallError("");setRecallEvaluating(false);}}><Text style={s.btnText}>{tr("Next prompt")}</Text></Pressable>
   </View>:<Text style={s.body}>{tr("No recall prompts were generated for this set.")}</Text>}
  </View>}
  {mode==="written"&&<View style={s.sectionStack}><Text style={s.heading}>{tr("Written practice")}</Text><Text style={s.mutedLeft}>{tr("Explain it in your own words. AI evaluates understanding, not exact phrasing.")}</Text>{data.practiceTest.length>0?<View style={s.card}><Text style={s.progress}>{writtenIndex+1} / {data.practiceTest.length}</Text><Text style={s.q}>{data.practiceTest[writtenIndex]?.question}</Text><TextInput multiline value={writtenText} onChangeText={value=>{setWrittenText(value);setWrittenEvaluation(null);setWrittenError("");setWrittenReveal(false);}} placeholder={tr("Write your answer…")} placeholderTextColor={c.subtle} style={s.teachInput}/>{writtenError?<Text style={s.error}>{writtenError}</Text>:null}<Pressable disabled={writtenEvaluating||writtenText.trim().length<3||!!writtenEvaluation} style={[s.primaryBtn,(writtenEvaluating||writtenText.trim().length<3||!!writtenEvaluation)&&{opacity:0.55}]} onPress={evaluatePracticeAnswer}><Text style={s.primaryText}>{writtenEvaluating?(tr("Evaluating…")):(tr("Evaluate my answer"))}</Text></Pressable>{writtenEvaluation&&<View style={s.answerBox}><Text style={s.flashLabel}>{tr("AI EVALUATION")} · {writtenEvaluation.score}/3</Text><Text style={s.body}>{writtenEvaluation.feedback}</Text>{writtenEvaluation.strengths.map((item,index)=><Text key={"s"+index} style={s.feedback}>✓ {item}</Text>)}{writtenEvaluation.missing.map((item,index)=><Text key={"m"+index} style={s.mutedLeft}>• {item}</Text>)}</View>}{writtenReveal&&<View style={s.answerBox}><Text style={s.flashLabel}>{tr("MODEL ANSWER")}</Text><MarkdownText style={s.body}>{data.practiceTest[writtenIndex]?.answer||""}</MarkdownText></View>}<Pressable style={s.secondaryBtn} onPress={()=>{setWrittenIndex(v=>(v+1)%data.practiceTest.length);setWrittenText("");setWrittenReveal(false);setWrittenEvaluation(null);setWrittenError("");}}><Text style={s.btnText}>{tr("Next question")}</Text></Pressable></View>:<Text style={s.body}>{tr("No written practice questions were generated for this set.")}</Text>}</View>}
  {mode==="cloze"&&<View style={s.sectionStack}><Text style={s.heading}>{tr("Fill in the blank")}</Text><Text style={s.mutedLeft}>{tr("Recall the key word and type it before revealing the answer.")}</Text>{data.flashcards.length>0?(()=>{const item=data.flashcards[clozeIndex%data.flashcards.length];const words=item.answer.split(/\s+/);const wordIndex=words.findIndex((w:string)=>w.replace(/[^\p{L}\p{N}]/gu,"").length>=5);const target=wordIndex>=0?words[wordIndex]:words[0]||"";const masked=words.map((w:string,i:number)=>i===wordIndex&&wordIndex>=0?"_____":w).join(" ");return <View style={s.card}><Text style={s.progress}>{clozeIndex+1} / {data.flashcards.length}</Text><Text style={s.q}>{item.question}</Text><View style={s.flashcard}><MarkdownText style={s.flashText}>{masked}</MarkdownText></View><TextInput value={clozeText} onChangeText={setClozeText} placeholder={tr("Type the missing word…")} placeholderTextColor={c.subtle} style={s.teachInput}/>{clozeReveal&&<View style={s.answerBox}><Text style={s.flashLabel}>{tr("CORRECT ANSWER")}</Text><Text style={s.body}>{target}</Text><Text style={[s.feedback,{color:clozeText.trim().toLowerCase().replace(/[.,!?]/g,"")===target.toLowerCase().replace(/[.,!?]/g,"")?"#34A56A":c.muted}]}>{clozeText.trim().toLowerCase().replace(/[.,!?]/g,"")===target.toLowerCase().replace(/[.,!?]/g,"")?(tr("Correct!")):(tr("Compare with the answer above"))}</Text></View>}<Pressable style={s.secondaryBtn} onPress={()=>setClozeReveal(v=>!v)}><Text style={s.btnText}>{clozeReveal?(tr("Hide answer")):(tr("Reveal answer"))}</Text></Pressable><Pressable style={s.primaryBtn} onPress={()=>{setClozeIndex(v=>(v+1)%data.flashcards.length);setClozeText("");setClozeReveal(false);}}><Text style={s.primaryText}>{tr("Next card")}</Text></Pressable></View>;})():<Text style={s.body}>No flashcards available.</Text>}</View>}
  {mode==="matching"&&<View style={s.sectionStack}>
    <Text style={s.heading}>{tr("Match concepts and answers")}</Text>
    <Text style={s.mutedLeft}>{tr("Tap a concept, then its matching answer. Find all pairs.")}</Text>
    <View style={s.matchProgress}><Text style={s.progress}>{matchSolved.length} / {matchTiles.length/2} {tr("pairs")}</Text><View style={s.progressTrack}><View style={[s.progressFill,{width:percentWidth(matchSolved.length/Math.max(1,matchTiles.length/2)*100)}]}/></View></View>
    {matchSolved.length===matchTiles.length/2&&matchTiles.length>0?<Animated.View style={[s.hero,{transform:[{scale:matchMotion.interpolate({inputRange:[0,1],outputRange:[0.92,1]})}]}]}><Ionicons name="trophy" size={34} color={c.accent}/><Text style={s.heading}>{tr("All pairs matched!")}</Text><Text style={s.body}>{tr("You earned 20 XP. Nice work!")}</Text><Pressable style={s.primaryBtn} onPress={()=>{setMatchSolved([]);setMatchSelected(null);setMatchFirst(null);setMatchWrong([]);matchAwarded.current=false;}}><Text style={s.primaryText}>{tr("Play again")}</Text></Pressable></Animated.View>:<View style={{flexDirection:"row",flexWrap:"wrap",gap:9}}>{matchTiles.map(tile=>{const solved=matchSolved.includes(tile.pair),selected=matchSelected===tile.id,wrong=matchWrong.includes(tile.id),revealed=solved||selected||matchFirst===tile.id||wrong;return <Animated.View key={tile.id} style={{width:"48%",transform:[{scale:matchMotion.interpolate({inputRange:[0,1],outputRange:[0.94,1]})}]}}><Pressable disabled={solved} onPress={()=>setMatchSelected(tile.id)} style={[s.matchTile,solved&&s.matchTileSolved,selected&&s.matchTileSelected,wrong&&s.matchTileWrong]}><Text style={[s.matchTileText,solved&&{color:"#16A34A"}]} numberOfLines={5}>{solved?"✓":revealed?tile.text:(tr("Tap to reveal"))}</Text></Pressable></Animated.View>;})}</View>}
  </View>}
  {mode==="speed"&&<View style={s.sectionStack}>
    <Text style={s.heading}>{tr("60-second speed round")}</Text>
    <Text style={s.mutedLeft}>{tr("Answer as many questions as you can before the timer runs out.")}</Text>
    <View style={s.timerCard}><Text style={s.clock}>{Math.floor(speedSeconds/60)}:{String(speedSeconds%60).padStart(2,"0")}</Text><Text style={s.timerCaption}>{tr("Score")} · {speedScore}</Text><View style={s.progressTrack}><View style={[s.progressFill,{width:percentWidth(speedSeconds/60*100)}]}/></View></View>
    {!speedRunning&&speedSeconds>0&&<Pressable style={s.primaryBtn} onPress={()=>setSpeedRunning(true)}><Text style={s.primaryText}>{tr("Start speed round")}</Text></Pressable>}
    {speedSeconds===0?<View style={s.hero}><Ionicons name="trophy" size={32} color={c.accent}/><Text style={s.heading}>{tr("Time's up!")}</Text><Text style={s.bigScore}>{speedScore}</Text><Text style={s.body}>{tr("You earned XP based on your score.")}</Text><Pressable style={s.primaryBtn} onPress={()=>{setSpeedSeconds(60);setSpeedRunning(false);setSpeedIndex(0);setSpeedScore(0);setSpeedAnswered(false);speedAwarded.current=false;}}><Text style={s.primaryText}>{tr("Play again")}</Text></Pressable></View>:speedRunning&&speedQuiz&&<Animated.View style={[s.card,{opacity:questionMotion,transform:[{translateX:questionMotion.interpolate({inputRange:[0,1],outputRange:[25,0]})}]}]}><Text style={s.progress}>{tr("Question")} {speedIndex+1}</Text><Text style={s.q}>{speedQuiz.question}</Text>{speedQuiz.options.map((option,index)=><Pressable key={index} disabled={speedAnswered} onPress={()=>{setSpeedAnswered(true);if(index===speedQuiz.answer)setSpeedScore(v=>v+1);}} style={[s.secondaryBtn,speedAnswered&&index===speedQuiz.answer&&{borderColor:"#22C55E",backgroundColor:"#22C55E18"}]}><Text style={s.btnText}>{option}</Text></Pressable>)}{speedAnswered&&<><Text style={[s.feedback,{color:speedQuiz.answer!==undefined?c.accent:c.muted}]}>{tr("Answer locked in — keep going!")}</Text><Pressable style={s.primaryBtn} onPress={()=>{setSpeedIndex(v=>(v+1)%Math.max(1,data.quiz.length));setSpeedAnswered(false);}}><Text style={s.primaryText}>{tr("Next question")}</Text></Pressable></>}</Animated.View>}
  </View>}
  {mode==="plan"&&<View style={s.sectionStack}><Text style={s.heading}>{t("studyPlan")}</Text><Text style={s.mutedLeft}>{tr("A simple sequence to review the most important material.")}</Text>{planSteps.map((step,i)=><View style={s.planRow} key={step}><View style={s.planNumber}><Text style={s.planNumberText}>{i+1}</Text></View><Text style={s.planText}>{step}</Text></View>)}<Pressable style={s.primaryBtn} onPress={()=>router.push("/focus")}><Text style={s.primaryText}>{t("startFocus")}</Text></Pressable></View>}
  {mode==="teach"&&<View style={s.sectionStack}><Text style={s.heading}>{t("teachBack")}</Text><Text style={s.mutedLeft}>{t("teachBackTip")}</Text><TextInput multiline value={teachText} onChangeText={setTeachText} placeholder={t("writeExplanation")} placeholderTextColor={c.subtle} style={s.teachInput}/><Text style={s.mutedLeft}>{tr("When you're done, compare your explanation with the summary.")}</Text><Pressable style={s.secondaryBtn} onPress={()=>setMode("summary")}><Text style={s.btnText}>{tr("Review summary")}</Text></Pressable></View>}
  {mode==="focus"&&<View style={s.sectionStack}><Text style={s.heading}>{t("focusTimer")}</Text><Text style={s.mutedLeft}>{t("focusReady")}</Text><View style={s.timerCard}><Text style={s.clock}>{clock}</Text><Text style={s.timerCaption}>{focusSeconds===0?t("focusDone"):t("minutes")}</Text><View style={s.row}><Pressable style={s.secondaryBtn} onPress={()=>setFocusRunning(v=>!v)}><Text style={s.btnText}>{focusRunning?t("pause"):focusSeconds===0?t("resume"):t("startFocus")}</Text></Pressable><Pressable style={s.primaryBtn} onPress={()=>{setFocusRunning(false);setFocusSeconds(1500);focusAwarded.current=false;focusRunId.current="focus-"+Date.now();}}><Text style={s.primaryText}>{t("reset")}</Text></Pressable></View></View></View>}
  {mode === "flashcards" && flashDone && (
   <SessionComplete
    title={tr("Deck complete")}
    summary={tr("You reviewed {count} cards.",{count:visibleCardIndices.length})}
    onDone={leaveStudy}
    againLabel={tr("Review again")}
    onAgain={()=>{setFlashDone(false);setCard(0);setShowAnswer(false);}}
   />
  )}
  {mode === "flashcards" && !flashDone && (
   <View>
    <View style={s.reviewHeader}>
     <Text style={s.progress}>{dueOnly ? t("dueCards") + " · " + visibleCardIndices.length : t("card") + " " + Math.min(card + 1, data.flashcards.length) + " " + t("of") + " " + data.flashcards.length}</Text>
     <Pressable style={[s.dueToggle, dueOnly && s.dueToggleActive]} onPress={() => { setDueOnly(value => !value); setFlashDone(false); setCard(0); setShowAnswer(false); setFlashRecallText(""); setFlashRecallEvaluation(null); setFlashRecallError(""); }}>
      <Text style={[s.dueToggleText, dueOnly && s.dueToggleTextActive]}>{dueOnly ? t("showAllCards") : t("reviewDue") + " · " + dueCount}</Text>
     </Pressable>
    </View>
    {visibleCardIndices.length === 0 ? (
     <View style={s.hero}>
      <Text style={s.heading}>{t("allCaughtUp")}</Text>
      <Text style={s.body}>{t("noCardsDue")}</Text>
      <Pressable style={s.primaryBtn} onPress={() => { setDueOnly(false); setCard(0); }}>
       <Text style={s.primaryText}>{t("studyAllCards")}</Text>
      </Pressable>
     </View>
    ) : (
     <View>
      <Animated.View style={{ opacity: flashMotion, transform: [{ translateX: flashMotion.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }] }}>
       <FlipCard
        resetKey={card}
        flipped={showAnswer}
        onPress={() => { void playSound(showAnswer ? "pageBack" : "pageForward"); setShowAnswer(value => !value); }}
        accessibilityLabel={showAnswer ? (tr("Show question")) : (tr("Reveal answer"))}
        faceStyle={s.flashcardFace}
        front={<>
         <Text style={s.flashLabel}>{t("question").toLocaleUpperCase()}</Text>
         <MarkdownText style={[s.flashText,{writingDirection:language==="ar"?"rtl":"auto"}]}>{activeCard?.question||""}</MarkdownText>
         <Text style={s.tap}>{tr("Tap the card to reveal the answer.")}</Text>
        </>}
        back={<>
         <Text style={s.flashLabel}>{t("answer").toLocaleUpperCase()}</Text>
         <MarkdownText style={[s.flashText,{writingDirection:language==="ar"?"rtl":"auto"}]}>{activeCard?.answer||""}</MarkdownText>
         <Text style={s.tap}>{tr("Tap the card to show the question.")}</Text>
        </>}
       />
      </Animated.View>
      {!showAnswer&&<View style={{gap:9,marginTop:10}}>
       <TextInput multiline value={flashRecallText} onChangeText={value=>{setFlashRecallText(value);setFlashRecallEvaluation(null);setFlashRecallError("");}} placeholder={tr("Recall the answer from memory…")} placeholderTextColor={c.subtle} style={s.teachInput}/>
       {flashRecallError?<Text style={s.error}>{flashRecallError}</Text>:null}
       <Pressable disabled={flashRecallEvaluating||flashRecallText.trim().length<3||!!flashRecallEvaluation} style={[s.primaryBtn,(flashRecallEvaluating||flashRecallText.trim().length<3||!!flashRecallEvaluation)&&{opacity:0.55}]} onPress={evaluateFlashcardRecall}><Text style={s.primaryText}>{flashRecallEvaluating?(tr("Checking recall…")):(tr("Check my recall"))}</Text></Pressable>
      </View>}
      {showAnswer&&flashRecallEvaluation&&<View style={[s.answerBox,{marginTop:10}]}><Text style={s.flashLabel}>{tr("RECALL CHECK")} · {flashRecallEvaluation.score}/3</Text><Text style={s.body}>{flashRecallEvaluation.feedback}</Text>{flashRecallEvaluation.strengths.map((item,index)=><Text key={"fs"+index} style={s.feedback}>✓ {item}</Text>)}{flashRecallEvaluation.missing.map((item,index)=><Text key={"fm"+index} style={s.mutedLeft}>• {item}</Text>)}</View>}
      {showAnswer&&(
       <View style={s.ratingWrap}>
        <Text style={s.ratingTitle}>{t("howRemembered")}</Text>
        <View style={s.ratingRow}>
         <SpringPressable accessibilityRole="button" style={[s.ratingButton,s.ratingAgain]} onPress={()=>rateCard("again")}><Text style={s.ratingText}>{t("again")}</Text><Text style={s.ratingSub}>10 {t("minutesShort")}</Text></SpringPressable>
         <SpringPressable accessibilityRole="button" style={s.ratingButton} onPress={()=>rateCard("hard")}><Text style={s.ratingText}>{t("hard")}</Text><Text style={s.ratingSub}>1+ {t("daysShort")}</Text></SpringPressable>
         <SpringPressable accessibilityRole="button" style={s.ratingButton} onPress={()=>rateCard("good")}><Text style={s.ratingText}>{t("good")}</Text><Text style={s.ratingSub}>1–14 {t("daysShort")}</Text></SpringPressable>
         <SpringPressable accessibilityRole="button" style={[s.ratingButton,s.ratingEasy]} onPress={()=>rateCard("easy")}><Text style={s.ratingText}>{t("easy")}</Text><Text style={s.ratingSub}>4+ {t("daysShort")}</Text></SpringPressable>
        </View>
       </View>
      )}
      <View style={s.row}>
       <Pressable style={s.secondaryBtn} onPress={() => { setCard(Math.max(0, card - 1)); setShowAnswer(false); setFlashRecallText(""); setFlashRecallEvaluation(null); setFlashRecallError(""); }}><Text style={s.btnText}>{t("previous")}</Text></Pressable>
       <Pressable style={s.primaryBtn} onPress={() => { setCard((card + 1) % visibleCardIndices.length); setShowAnswer(false); setFlashRecallText(""); setFlashRecallEvaluation(null); setFlashRecallError(""); }}><Text style={s.primaryText}>{t("next")}</Text></Pressable>
      </View>
     </View>
    )}
   </View>
  )}
   {mode === "quiz" && (
    <View>
      {quizDone ? (
        <SessionComplete
          title={t("quizComplete")}
          result={score + "/" + data.quiz.length}
          summary={t("score") + ": " + Math.round(score / Math.max(1, data.quiz.length) * 100) + "%"}
          xp={25}
          onDone={leaveStudy}
          againLabel={t("retakeQuiz")}
          onAgain={() => { setQuizIndex(0); setScore(0); setSelected(null); setQuizConfidence(2); setInARow(0); }}
        />
      ) : (
        <>
          <Text style={s.progress}>{t("questionProgress")} {quizIndex + 1} {t("of")} {data.quiz.length}</Text>
          <AnimatedBar value={(quizIndex + 1) / Math.max(1, data.quiz.length)} trackStyle={s.progressTrack} fillStyle={s.progressFill} />
          <Animated.View style={{ opacity: questionMotion, transform: [{ translateX: questionMotion.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }, { scale: questionMotion.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) }] }}>
            <View style={s.card}>
              <Text style={s.q}>{currentQuiz?.question}</Text>
              <View style={{marginBottom:10,gap:7}}>
                <Text style={{color:c.muted,fontSize:10,fontWeight:"800"}}>{tr("HOW CONFIDENT ARE YOU?")}</Text>
                <View style={{flexDirection:"row",gap:7}}>
                  {([{value:1,label:tr("Guessing")},{value:2,label:tr("Fairly sure")},{value:3,label:tr("Very sure")}] as const).map(item=><Pressable key={item.value} disabled={selected!==null} onPress={()=>setQuizConfidence(item.value)} style={{flex:1,opacity:selected!==null?0.65:1,minHeight:38,paddingHorizontal:5,borderRadius:10,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:quizConfidence===item.value?c.accent:c.border,backgroundColor:quizConfidence===item.value?c.accentSoft:c.surface}}><Text style={{fontSize:10,fontWeight:"800",color:quizConfidence===item.value?c.accent:c.muted}}>{item.label}</Text></Pressable>)}
                </View>
              </View>
              {currentQuiz?.options.map((option, index) => {
                const picked = selected === index;
                const locked = selected !== null;
                const optionState: OptionState = !locked ? "idle" : picked ? (index === currentQuiz?.answer ? "correct" : "wrong") : index === currentQuiz?.answer ? "missed" : "dim";
                return (
                  <QuizOption
                    key={index}
                    disabled={locked}
                    accessibilityLabel={String.fromCharCode(65 + index) + ". " + option}
                    state={optionState}
                    onPress={async () => {
                      if (index !== currentQuiz.answer) void playSound("clickError");
                      setSelected(index);
                      if (index === currentQuiz.answer) setScore(value => value + 1);
                      setInARow(value => index === currentQuiz.answer ? value + 1 : 0);
                      await recordQuizAnswer(currentQuiz, index, data.topic, quizConfidence);
                    }}
                    style={[s.optionBtn, picked && s.picked, selected !== null && index === currentQuiz?.answer && s.correctOption, picked && selected !== null && selected !== currentQuiz?.answer && s.wrongOption]}
                  >
                    <Text style={s.optionText}>{String.fromCharCode(65 + index)}. {option}</Text>
                  </QuizOption>
                );
              })}
            </View>
          </Animated.View>
        </>
      )}
    </View>
  )}

  {mode==="podcast"&&<View style={s.sectionStack}>
   <View style={s.card}>
    <View style={{width:54,height:54,borderRadius:17,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center",marginBottom:14}}><Ionicons name="headset-outline" size={27} color={c.accent}/></View>
    <Text style={s.heading}>{tr("Your study podcast")}</Text>
    <Text style={s.mutedLeft}>{tr("Turn this study set into a narrated episode with a dedicated podcast voice.")}</Text>
    <View style={{marginTop:16,padding:13,borderRadius:13,backgroundColor:c.input,gap:5}}>
     <Text style={s.flashLabel}>{tr("EPISODE")}</Text><Text style={s.conceptQuestion}>{data.topic}</Text>
     <Text style={s.mutedLeft}>{tr("A guided explanation of the key ideas, with examples and a quick recap.")}</Text>
    </View>
    {podcastError?<Text style={s.error}>{podcastError}</Text>:null}
    {podcastDuration>0&&<View style={{marginTop:17,gap:10}}>
     <Pressable onLayout={event=>setPodcastBarWidth(Math.max(1,event.nativeEvent.layout.width))} onPress={event=>{const target=Math.max(0,Math.min(1,event.nativeEvent.locationX/podcastBarWidth));void podcastSound.current?.setPositionAsync(target*podcastDuration);setPodcastPosition(target*podcastDuration);}} style={{height:24,justifyContent:"center"}} accessibilityRole="adjustable" accessibilityLabel={tr("Podcast playback position")}>
      <View style={{height:4,backgroundColor:c.border,borderRadius:99,overflow:"hidden"}}><View style={{height:4,width:percentWidth(Math.min(100,podcastPosition/Math.max(1,podcastDuration)*100)),backgroundColor:c.accent,borderRadius:99}}/></View>
      <View style={{position:"absolute",left:Math.max(0,Math.min(podcastBarWidth-12,podcastPosition/Math.max(1,podcastDuration)*podcastBarWidth-6)),width:12,height:12,borderRadius:6,backgroundColor:c.accent,borderWidth:2,borderColor:c.surface}}/>
     </Pressable>
     <View style={{flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:c.muted,fontSize:11,fontVariant:["tabular-nums"]}}>{formatPodcastTime(podcastPosition)}</Text><Text style={{color:c.muted,fontSize:11,fontVariant:["tabular-nums"]}}>-{formatPodcastTime(Math.max(0,podcastDuration-podcastPosition))}</Text></View>
     <View style={{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:28}}>
      <Pressable accessibilityRole="button" accessibilityLabel={tr("Back 15 seconds")} onPress={()=>{const next=Math.max(0,podcastPosition-15000);setPodcastPosition(next);void podcastSound.current?.setPositionAsync(next);}}><Ionicons name="play-back" size={23} color={c.text}/><Text style={{color:c.muted,fontSize:9,textAlign:"center"}}>15</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={podcastPaused?tr("Resume podcast"):tr("Pause podcast")} onPress={async()=>{if(!podcastSound.current)return;if(podcastPaused){await podcastSound.current.playAsync();setPodcastPaused(false);setPodcastSpeaking(true);}else{await podcastSound.current.pauseAsync();setPodcastPaused(true);setPodcastSpeaking(false);}}} style={{width:54,height:54,borderRadius:27,backgroundColor:c.accent,alignItems:"center",justifyContent:"center"}}><Ionicons name={podcastPaused?"play":"pause"} size={25} color={c.onAccent}/></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={tr("Forward 15 seconds")} onPress={()=>{const next=Math.min(podcastDuration,podcastPosition+15000);setPodcastPosition(next);void podcastSound.current?.setPositionAsync(next);}}><Ionicons name="play-forward" size={23} color={c.text}/><Text style={{color:c.muted,fontSize:9,textAlign:"center"}}>15</Text></Pressable>
     </View>
    </View>}
    <Pressable disabled={podcastLoading||podcastCacheLoading} style={[s.primaryBtn,{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,marginTop:16,opacity:podcastLoading||podcastCacheLoading ? 0.65 : 1}]} onPress={async()=>{
      if(podcastSound.current){await podcastSound.current.stopAsync().catch(()=>{});await podcastSound.current.unloadAsync().catch(()=>{});podcastSound.current=null;setPodcastSpeaking(false);setPodcastPaused(false);setPodcastPosition(0);setPodcastDuration(0);return;}
      setPodcastLoading(true);setPodcastError("");
      try{
       const voiceId=PODCAST_VOICE_ID;
       await AsyncStorage.removeItem("podcastVoiceId").catch(()=>{});
       const cards=data.flashcards.slice(0,8).map((item,i)=>"Idea "+(i+1)+": "+item.question+". "+item.answer).join("\n\n");
       const script=("Welcome to your SnapStudy podcast about "+data.topic+".\n\nLet's break down the topic.\n\n"+data.summary+"\n\nHere are some important ideas to remember.\n\n"+cards+"\n\nTo recap, review the main ideas and try explaining them in your own words. Thanks for listening.").slice(0,1800);
       let audioBase64=podcastAudioBase64;
       if(!audioBase64){
        const {data:audioData,error:audioError}=await supabase.functions.invoke("podcast-tts",{body:{action:"podcast",text:script,language:studyLanguage,voiceId}});
        if(audioError)throw new Error(audioError.message||tr("Podcast audio could not be created."));
        if(typeof audioData?.audioBase64!=="string")throw new Error(audioData?.error||tr("Podcast audio was not returned."));
        audioBase64=audioData.audioBase64;
        setPodcastAudioBase64(audioBase64);
        await saveStudyData(podcastCacheKey,audioBase64);
       }
       await podcastSound.current?.unloadAsync().catch(()=>{});
       await Audio.setAudioModeAsync({playsInSilentModeIOS:true,shouldDuckAndroid:true,staysActiveInBackground:true});
       const created=await Audio.Sound.createAsync({uri:"data:audio/mp3;base64,"+audioBase64},{shouldPlay:true,progressUpdateIntervalMillis:500});
       podcastSound.current=created.sound;setPodcastSpeaking(true);setPodcastPaused(false);setPodcastPosition(0);
       created.sound.setOnPlaybackStatusUpdate(status=>{if(status.isLoaded){setPodcastPosition(status.positionMillis);setPodcastDuration(status.durationMillis||0);if(status.didJustFinish){setPodcastSpeaking(false);setPodcastPaused(false);setPodcastPosition(0);created.sound.unloadAsync().catch(()=>{});if(podcastSound.current===created.sound)podcastSound.current=null;}}});
      }catch(e:any){setPodcastError(e?.message||tr("Could not create the podcast."));}
      finally{setPodcastLoading(false);}
    }}>
     {podcastLoading||podcastCacheLoading?<Ionicons name="hourglass-outline" size={18} color={c.onAccent}/>:<Ionicons name={podcastSound.current?"stop-circle-outline":"play-circle-outline"} size={19} color={c.onAccent}/>}
     <Text style={s.primaryText}>{podcastLoading?tr("Creating podcast…"):podcastCacheLoading?tr("Loading saved podcast…"):podcastSound.current?tr("Stop podcast"):podcastAudioBase64?tr("Play saved podcast"):tr("Generate podcast")}</Text>
    </Pressable>
   </View>
  </View>}
  <Pressable style={s.plusCard} onPress={()=>router.push("/plus")}><Text style={s.plusEyebrow}>SNAPSTUDY PLUS</Text><Text style={s.plusTitle}>{t("plusHeroTitle")}</Text><Text style={s.plusText}>{t("plusHeroSub")}</Text><Text style={s.plusLink}>{tr("Explore Plus →")}</Text></Pressable>
 </Animated.ScrollView>
 {mode === "quiz" && !quizDone && selected !== null && (
   <AnswerSheet key={quizIndex} correct={selected === currentQuiz?.answer} turn={quizIndex} inARow={inARow}
     actionLabel={quizIndex === data.quiz.length - 1 ? t("finish") : t("next")}
     onContinue={async () => { if(quizIndex===data.quiz.length-1){void playSound("complete");const today=localDate();await awardXP("quiz:"+today+":"+data.topic+":"+Date.now(),25,"quiz","Quiz completed",{quizzesCompleted:1,tasksCompleted:1,perfectQuizzes:(score===data.quiz.length?1:0)}).then(value=>setGameXP(value.totalXp)).catch(e=>console.warn("Could not award quiz XP",e));} setQuizIndex(value => value + 1); setSelected(null); setQuizConfidence(2); }}>
     <MarkdownText style={s.explain}>{currentQuiz?.explanation || ""}</MarkdownText>
   </AnswerSheet>
 )}
 </SafeAreaView>
}
function Stat({n,label}:{n:number;label:string}){const {colors:c}=useTheme();const s=makeStyles(c);return <View style={s.stat}><Text style={s.statN}>{n}</Text><Text style={s.statL}>{label}</Text></View>}
const makeStyles = (c: ThemeColors, language:"en"|"sv"|"ar"="en") => StyleSheet.create({matchProgress:{gap:7,marginBottom:12},matchTile:{minHeight:88,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:16,padding:12,alignItems:"center",justifyContent:"center"},matchTileSolved:{backgroundColor:c.surface,borderColor:"#22C55E",borderWidth:2,opacity:0.8},matchTileSelected:{borderColor:c.accent,borderWidth:2,backgroundColor:c.accent+"18"},matchTileWrong:{borderColor:"#EF4444",backgroundColor:"#EF444418"},matchTileText:{color:c.text,fontSize:13,fontWeight:"700",textAlign:"center"},
 safe:{flex:1,backgroundColor:c.bg},feedback:{color:c.text,fontSize:16,fontWeight:"800",marginTop:15},sheetSpace:{paddingBottom:340},loadingScreen:{flex:1,backgroundColor:"#F8F4FF",overflow:"hidden",alignItems:"center",justifyContent:"center",padding:28},glowOne:{position:"absolute",width:290,height:290,borderRadius:145,backgroundColor:"#E6D9FF",top:-80,right:-100},glowTwo:{position:"absolute",width:250,height:250,borderRadius:125,backgroundColor:"#FFD9E9",bottom:-70,left:-80},loadingContent:{alignItems:"center",justifyContent:"center",width:"100%",maxWidth:360},loadingLogo:{width:90,height:90,borderRadius:30,backgroundColor:"#8D6AF5",alignItems:"center",justifyContent:"center",marginBottom:22,shadowColor:"#8D6AF5",shadowOpacity:0.3,shadowRadius:24,elevation:8},loadingBrand:{color:"#8D6AF5",fontSize:12,fontWeight:"900",letterSpacing:3},loadingTitle:{color:"#29233A",fontSize:25,fontWeight:"900",textAlign:"center",lineHeight:32,marginTop:17},loadingSteps:{width:"100%",gap:8,marginTop:18},loadingStep:{flexDirection:"row",alignItems:"center",gap:9},loadingStepText:{fontSize:10,fontWeight:"700"},loadingSubtitle:{color:"#81778F",fontSize:14,textAlign:"center",lineHeight:21,marginTop:10},loadingDots:{flexDirection:"row",gap:8,marginTop:28},loadingDot:{width:8,height:8,borderRadius:4,backgroundColor:"#8D6AF5"},loadingFoot:{color:"#9B91A8",fontSize:11,marginTop:28},goPlus:{alignSelf:"flex-end",flexDirection:"row",alignItems:"center",gap:10,paddingHorizontal:13,paddingVertical:8,borderRadius:999,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.accent,marginBottom:14},goPlusText:{color:c.accent,fontSize:11,fontWeight:"900"},goPlusArrow:{color:c.accent,fontSize:13,fontWeight:"900"},container:{padding:22,paddingTop:36,paddingBottom:55},center:{flex:1,alignItems:"center",justifyContent:"center",padding:30},back:{color:c.muted,fontSize:15,marginBottom:24},eyebrow:{color:c.muted,fontSize:11,fontWeight:"800",letterSpacing:1.8},title:{color:c.text,fontSize:31,fontWeight:"800",marginTop:7,marginBottom:16,writingDirection:language==="ar"?"rtl":"auto"},loading:{color:c.text,fontSize:17,fontWeight:"700",marginTop:18},muted:{color:c.subtle,textAlign:"center",lineHeight:20,marginTop:7},mutedLeft:{color:c.muted,fontSize:13,lineHeight:20,marginTop:5,marginBottom:12},error:{color:c.text,textAlign:"center",lineHeight:21,marginVertical:15},button:{backgroundColor:c.accent,paddingHorizontal:22,paddingVertical:13,borderRadius:12,marginTop:20},buttonText:{color:c.onAccent,fontWeight:"800"},tabs:{flexDirection:"row",gap:7,paddingBottom:15},tab:{flexDirection:"row",gap:7,paddingHorizontal:13,paddingVertical:10,alignItems:"center",borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:c.surface},tabActive:{backgroundColor:c.accent,borderColor:c.accent},tabText:{color:c.muted,fontSize:12,fontWeight:"800"},tabTextActive:{color:c.onAccent},hero:{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:20,padding:18},summaryImage:{width:"100%",height:210,borderRadius:16,marginBottom:14,backgroundColor:c.border},heading:{color:c.text,fontSize:20,fontWeight:"800",marginBottom:10},body:{color:c.muted,fontSize:14,lineHeight:22,writingDirection:language==="ar"?"rtl":"auto"},stats:{flexDirection:"row",gap:9,marginTop:12},stat:{flex:1,backgroundColor:c.surface,borderRadius:16,borderWidth:1,borderColor:c.border,padding:14},statN:{color:c.text,fontSize:22,fontWeight:"900"},statL:{color:c.subtle,fontSize:11,marginTop:3},progress:{color:c.subtle,fontSize:12,fontWeight:"700",marginBottom:8,writingDirection:language==="ar"?"rtl":"auto"},progressTrack:{height:5,borderRadius:99,backgroundColor:c.border,overflow:"hidden",marginBottom:16},progressFill:{height:"100%",borderRadius:99,backgroundColor:c.accent},flashcardFace:{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:24,padding:25},flashcard:{minHeight:300,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:24,padding:25,justifyContent:"center",alignItems:"center"},flashLabel:{color:c.subtle,fontSize:11,fontWeight:"900",letterSpacing:1.5},flashText:{color:c.text,fontSize:25,fontWeight:"800",textAlign:"center",lineHeight:33,marginTop:18,writingDirection:language==="ar"?"rtl":"auto"},tap:{color:c.subtle,fontSize:12,marginTop:28},row:{flexDirection:"row",gap:10,marginTop:12},primaryBtn:{backgroundColor:c.accent,paddingVertical:14,paddingHorizontal:14,borderRadius:12,alignItems:"center",justifyContent:"center",marginTop:12,flex:1},secondaryBtn:{borderWidth:1,borderColor:c.border,paddingVertical:13,paddingHorizontal:14,borderRadius:12,alignItems:"center",justifyContent:"center",marginTop:12,flex:1},primaryText:{color:c.onAccent,fontWeight:"800",textAlign:"center"},btnText:{color:c.text,fontWeight:"800",textAlign:"center"},card:{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:18,padding:17},q:{color:c.text,fontSize:16,fontWeight:"800",lineHeight:23,marginBottom:12,writingDirection:language==="ar"?"rtl":"auto"},optionBtn:{borderWidth:1,borderColor:c.border,borderRadius:15,padding:15,marginTop:9,minHeight:54,justifyContent:"center"},picked:{borderColor:c.accent,backgroundColor:c.accentSoft},correctOption:{borderColor:"#34A56A",backgroundColor:"#34A56A18"},wrongOption:{borderColor:"#E05A5A",backgroundColor:"#E05A5A18"},optionText:{color:c.muted,fontSize:13,lineHeight:19,writingDirection:language==="ar"?"rtl":"auto"},explain:{color:c.muted,fontSize:13,lineHeight:19,marginTop:5,writingDirection:language==="ar"?"rtl":"auto"},bigScore:{color:c.text,fontSize:52,fontWeight:"900",marginVertical:8},answerBox:{marginTop:10,padding:14,borderRadius:13,backgroundColor:c.input},sectionStack:{gap:8},conceptCard:{flexDirection:"row",gap:12,alignItems:"flex-start",padding:15,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,borderRadius:16,marginBottom:9},conceptNumber:{color:c.accent,fontSize:12,fontWeight:"900",paddingTop:2},conceptQuestion:{color:c.text,fontSize:14,fontWeight:"800",lineHeight:20,marginBottom:6,writingDirection:language==="ar"?"rtl":"auto"},planRow:{flexDirection:"row",alignItems:"center",gap:12,marginTop:8,padding:14,borderRadius:15,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},planNumber:{width:32,height:32,borderRadius:11,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},planNumberText:{color:c.accent,fontWeight:"900"},planText:{color:c.text,fontSize:13,lineHeight:20,flex:1,writingDirection:language==="ar"?"rtl":"auto"},teachInput:{minHeight:160,borderWidth:1,borderColor:c.border,borderRadius:15,padding:14,color:c.text,textAlignVertical:"top",marginTop:8,marginBottom:8,backgroundColor:c.surface},timerCard:{marginTop:8,padding:20,borderRadius:22,borderWidth:1,borderColor:c.border,backgroundColor:c.surface},clock:{color:c.text,fontSize:58,fontWeight:"900",textAlign:"center",fontVariant:["tabular-nums"],marginVertical:20},timerCaption:{color:c.muted,fontSize:13,textAlign:"center"},reviewHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8,marginBottom:10},dueToggle:{paddingHorizontal:11,paddingVertical:8,borderRadius:11,borderWidth:1,borderColor:c.border},dueToggleActive:{backgroundColor:c.accentSoft,borderColor:c.accent},dueToggleText:{color:c.muted,fontSize:10,fontWeight:"900"},dueToggleTextActive:{color:c.accent},ratingWrap:{marginTop:12,marginBottom:6,padding:13,borderRadius:16,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},ratingTitle:{color:c.text,fontSize:12,fontWeight:"900",marginBottom:10},ratingRow:{flexDirection:"row",gap:6},ratingButton:{flex:1,minHeight:48,borderRadius:11,backgroundColor:c.surfaceAlt,borderWidth:1,borderColor:c.border,alignItems:"center",justifyContent:"center",paddingVertical:7},ratingAgain:{backgroundColor:"#FDECEC",borderColor:"#F2C2C2"},ratingEasy:{backgroundColor:c.accentSoft,borderColor:c.accent},ratingText:{color:c.text,fontSize:11,fontWeight:"900"},ratingSub:{color:c.muted,fontSize:8,marginTop:3},plusCard:{marginTop:16,borderRadius:19,padding:17,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.accent},plusEyebrow:{color:c.accent,fontSize:10,fontWeight:"900",letterSpacing:1.5},plusTitle:{color:c.text,fontSize:17,fontWeight:"900",marginTop:8},plusText:{color:c.muted,fontSize:12,lineHeight:18,marginTop:5},plusLink:{color:c.accent,fontWeight:"900",fontSize:13,marginTop:12}
});
