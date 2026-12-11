import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import {ActivityIndicator,Animated,Modal,Platform,ScrollView,StyleSheet,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import {router} from "expo-router";
import {Audio} from "expo-av";
import {ExpoSpeechRecognitionModule,useSpeechRecognitionEvent} from "expo-speech-recognition";
import {LocalizedText as Text} from "../components/LocalizedText";
import MarkdownText from "../components/MarkdownText";
import SpringPressable from "../components/SpringPressable";
import DailyAIUsage from "../components/DailyAIUsage";
import {loadStudyData,saveStudyData} from "../lib/cloud-study-data";
import {springTo,useReducedMotion} from "../lib/motion";
import {supabase} from "../lib/supabase";
import {useTheme,type ThemeColors} from "../lib/theme";
import {useLanguage} from "../lib/language";

type Message={role:"user"|"assistant";content:string};
type CoachVoice={id:string;name:string;style:string;gender:"Feminine"|"Masculine";initials:string;accent:string};
type IconName=keyof typeof Ionicons.glyphMap;
const VOICE_ACCENTS=["#20BFC0","#167FA6","#4777B8","#79C9B6"];
const COACH_CONSENT_VERSION="2026-12-01-v2";
const BAR_DURATIONS=[420,560,360,620,480];

async function getFunctionErrorMessage(error:any,fallback:string){
 const response=error?.context;
 if(response&&typeof response.clone==="function"){
  try{
   const body=await response.clone().json();
   if(typeof body?.error==="string"&&body.error.trim())return body.error;
   if(typeof body?.message==="string"&&body.message.trim())return body.message;
  }catch{}
 }
 return typeof error?.message==="string"&&error.message.trim()?error.message:fallback;
}

/** Springs a conversation item into place when it first appears. */
function Rise({children,align}:{children:ReactNode;align:"flex-start"|"flex-end"}){
 const reduced=useReducedMotion();
 const value=useRef(new Animated.Value(reduced?1:0)).current;
 useEffect(()=>{if(reduced){value.setValue(1);return;}springTo(value,1,"snappy").start();},[reduced,value]);
 return <Animated.View style={{alignSelf:align,maxWidth:"88%",opacity:value,transform:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[14,0]})},{scale:value.interpolate({inputRange:[0,1],outputRange:[.97,1]})}]}}>{children}</Animated.View>;
}

/** Five bars that move while the coach is listening or speaking and rest otherwise. */
function WaveBars({active,color}:{active:boolean;color:string}){
 const reduced=useReducedMotion();
 const bars=useRef(BAR_DURATIONS.map(()=>new Animated.Value(.3))).current;
 useEffect(()=>{
  if(!active||reduced){bars.forEach(bar=>springTo(bar,.3,"smooth").start());return;}
  const loops=bars.map((bar,i)=>Animated.loop(Animated.sequence([Animated.timing(bar,{toValue:1,duration:BAR_DURATIONS[i],useNativeDriver:true}),Animated.timing(bar,{toValue:.25,duration:BAR_DURATIONS[i],useNativeDriver:true})])));
  loops.forEach(loop=>loop.start());
  return()=>loops.forEach(loop=>loop.stop());
 },[active,reduced,bars]);
 return <View style={{flexDirection:"row",alignItems:"center",gap:4,height:28}}>{bars.map((bar,i)=><Animated.View key={i} style={{width:4,height:28,borderRadius:2,backgroundColor:color,transform:[{scaleY:bar}]}}/>)}</View>;
}

/** Three dots that rise in turn while the coach is thinking. */
function ThinkingDots({color}:{color:string}){
 const reduced=useReducedMotion();
 const dots=useRef([0,1,2].map(()=>new Animated.Value(0))).current;
 useEffect(()=>{
  if(reduced)return;
  const loops=dots.map((dot,i)=>Animated.loop(Animated.sequence([Animated.delay(i*140),springTo(dot,1,"snappy"),springTo(dot,0,"snappy"),Animated.delay((2-i)*140+300)])));
  loops.forEach(loop=>loop.start());
  return()=>loops.forEach(loop=>loop.stop());
 },[reduced,dots]);
 return <View style={{flexDirection:"row",gap:5,height:14,alignItems:"flex-end"}}>{dots.map((dot,i)=><Animated.View key={i} style={{width:7,height:7,borderRadius:4,backgroundColor:color,opacity:reduced?.7:dot.interpolate({inputRange:[0,1],outputRange:[.4,1]}),transform:[{translateY:dot.interpolate({inputRange:[0,1],outputRange:[0,-5]})}]}}/>)}</View>;
}

export default function AICoach(){
 const {colors:c}=useTheme();const {language}=useLanguage();const sv=language==="sv";const s=styles(c);
 const [weak,setWeak]=useState<any[]>([]);const [sessions,setSessions]=useState<any[]>([]);const [selectedSessionId,setSelectedSessionId]=useState("");const [messages,setMessages]=useState<Message[]>([]);const [consentLoaded,setConsentLoaded]=useState(false);const [consentAccepted,setConsentAccepted]=useState(false);const [includeSessionTopics,setIncludeSessionTopics]=useState(false);const [consentSaving,setConsentSaving]=useState(false);const [consentError,setConsentError]=useState("");
 const [listening,setListening]=useState(false);const [speaking,setSpeaking]=useState(false);const [busy,setBusy]=useState(false);const [progressIndex,setProgressIndex]=useState(0);const [lastPrompt,setLastPrompt]=useState("");const [error,setError]=useState("");const [heard,setHeard]=useState("");const [draft,setDraft]=useState("");
 const [voices,setVoices]=useState<CoachVoice[]>([]);const [voicesLoading,setVoicesLoading]=useState(true);const [voiceLoadError,setVoiceLoadError]=useState("");const [selectedVoice,setSelectedVoice]=useState("");const [voiceModal,setVoiceModal]=useState(false);const [voiceConfirmed,setVoiceConfirmed]=useState(false);const [previewing,setPreviewing]=useState<string|null>(null);
 const sound=useRef<Audio.Sound|null>(null);const messagesRef=useRef<Message[]>([]);const scrollRef=useRef<ScrollView>(null);
 useEffect(()=>{messagesRef.current=messages;},[messages]);
 const progressMessages=sv?["Läser ditt studiepaket…","Förklarar huvudidén…","Kontrollerar att du förstått…"]:["Reading your study set…","Explaining the key idea…","Checking your understanding…"];
 useEffect(()=>{if(!busy){setProgressIndex(0);return;}const timer=setInterval(()=>setProgressIndex(v=>Math.min(progressMessages.length-1,v+1)),1700);return()=>clearInterval(timer);},[busy,progressMessages.length]);
 useEffect(()=>{const timer=setTimeout(()=>scrollRef.current?.scrollToEnd({animated:true}),80);return()=>clearTimeout(timer);},[messages.length,busy,heard]);
 useEffect(()=>{let alive=true;(async()=>{const [w,h,voice,userResult]=await Promise.all([loadStudyData<any[]>("weakTopics",[]),loadStudyData<any[]>("sessions",[]),loadStudyData<string>("coachVoiceId",""),supabase.auth.getUser()]);if(!alive)return;setWeak(Array.isArray(w)?w.filter(item=>!item.mastered&&(item.misses||0)>0).slice(0,20):[]);const sessionRows=Array.isArray(h)?h.slice(0,8).filter(item=>item?.id&&item?.topic).map(item=>({id:item.id,topic:item.topic})):[];setSessions(sessionRows);setSelectedSessionId(sessionRows[0]?.id||"");setSelectedVoice(voice||"");const user=userResult.data.user;if(user){const {data:profile,error:profileError}=await supabase.rpc("get_ai_coach_consent");if(profileError)throw profileError;if(!alive)return;const accepted=profile?.accepted===true&&profile?.version===COACH_CONSENT_VERSION;setConsentAccepted(accepted);setIncludeSessionTopics(accepted&&profile?.sessionTopicsOptIn===true);}setConsentLoaded(true);})().catch((e:any)=>{if(alive){setConsentError(e?.message||"Could not load privacy settings. Please retry.");setConsentLoaded(true);}});return()=>{alive=false;ExpoSpeechRecognitionModule.abort();sound.current?.unloadAsync().catch(()=>{});};},[]);
 useEffect(()=>{if(!consentAccepted)return;let alive=true;(async()=>{setVoicesLoading(true);const {data,error}=await supabase.functions.invoke("coach-tts",{body:{action:"list-voices"}});if(!alive)return;const catalog=Array.isArray(data?.voices)?data.voices:[];const mapped:CoachVoice[]=catalog.slice(0,4).map((v:any,i:number)=>({id:v.id,name:v.name,style:v.style||"Natural voice",gender:v.gender==="feminine"?"Feminine":"Masculine",initials:String(v.name||"V").charAt(0).toUpperCase(),accent:VOICE_ACCENTS[i]||"#79C9B6"}));setVoices(mapped);setVoicesLoading(false);if(error||data?.error||mapped.length!==4){const detail=error?await getFunctionErrorMessage(error,"Voice catalogue request failed."):data?.error;setVoiceLoadError(detail||"Voice service did not return four available voices.");setVoiceModal(true);}else if(mapped.some(v=>v.id===selectedVoice)){setVoiceConfirmed(true);}else{setSelectedVoice(mapped[0].id);setVoiceModal(true);}})();return()=>{alive=false;};// eslint-disable-next-line react-hooks/exhaustive-deps -- only reload the catalogue when consent changes
 },[consentAccepted]);
 const startListening=useCallback(async()=>{if(!consentAccepted||!voiceConfirmed)return;try{const permission=await ExpoSpeechRecognitionModule.requestPermissionsAsync();if(!permission.granted){setError("Microphone permission is needed to continue the conversation.");return;}setError("");setHeard("");ExpoSpeechRecognitionModule.start({lang:language==="sv"?"sv-SE":language==="ar"?"ar-SA":"en-US",interimResults:true,continuous:false,addsPunctuation:true});setListening(true);}catch(e:any){setError(e?.message||"Speech recognition is unavailable on this device.");}},[language,voiceConfirmed,consentAccepted]);
 const speakText=useCallback(async(text:string,voiceId:string,autoListen=false)=>{const {data,error}=await supabase.functions.invoke("coach-tts",{body:{text,language,voiceId}});if(error)throw new Error(await getFunctionErrorMessage(error,"Voice synthesis request failed."));if(!data?.audioBase64)throw new Error(data?.error||"Cartesia did not return audio.");await sound.current?.unloadAsync().catch(()=>{});await Audio.setAudioModeAsync({playsInSilentModeIOS:true,shouldDuckAndroid:true,staysActiveInBackground:false});const created=await Audio.Sound.createAsync({uri:"data:audio/mp3;base64,"+data.audioBase64},{shouldPlay:true});sound.current=created.sound;setSpeaking(true);created.sound.setOnPlaybackStatusUpdate(status=>{if(status.isLoaded&&status.didJustFinish){setSpeaking(false);created.sound.unloadAsync().catch(()=>{});if(sound.current===created.sound)sound.current=null;if(autoListen)void startListening();}});},[language,startListening]);
 const chooseVoice=async(id:string)=>{if(!voices.some(v=>v.id===id))return;setSelectedVoice(id);await saveStudyData("coachVoiceId",id);setVoiceConfirmed(true);setVoiceModal(false);setError("");setVoiceLoadError("");};
 const previewVoice=async(id:string)=>{try{setPreviewing(id);setError("");await speakText(sv?"Hej! Jag är din studiecoach. Vi kan lära oss det här tillsammans.":"Hey! I'm your study coach. Let's work through this together.",id);}catch(e:any){setError(e?.message||"Voice preview failed.");}finally{setPreviewing(null);}};
 /** `spoken` is true for questions asked by voice: the coach answers aloud and then listens again. Typed questions get a written answer only. */
 const ask=useCallback(async(text:string,spoken=true)=>{if(!text.trim()||busy||!consentAccepted||(spoken&&!voiceConfirmed))return;const next=[...messagesRef.current,{role:"user" as const,content:text.trim()}];messagesRef.current=next;setMessages(next);setHeard("");setLastPrompt(text.trim());setBusy(true);setError("");try{
  const weakTopics=weak.filter(item=>!item?.mastered&&(item?.misses||0)>0).map(item=>typeof item==="string"?item:item?.topic||item?.title).filter(Boolean).slice(0,20);
  let selectedStudySet=null;
  if(includeSessionTopics&&selectedSessionId){
   const selected=sessions.find(item=>item.id===selectedSessionId);
   const saved=await loadStudyData<any>("session:"+selectedSessionId,null);
   if(selected&&saved)selectedStudySet={topic:selected.topic,summary:String(saved.summary||"").slice(0,1800),flashcards:Array.isArray(saved.flashcards)?saved.flashcards.slice(0,8).map((item:any)=>({question:String(item.question||"").slice(0,180),answer:String(item.answer||"").slice(0,260)})):[],quiz:Array.isArray(saved.quiz)?saved.quiz.slice(0,5).map((item:any)=>({question:String(item.question||"").slice(0,180)})):[]};
  }
  const {data,error}=await supabase.functions.invoke("study-chat",{body:{feature:"ai_coach",messages:next.slice(-12),context:{weakTopics,sessionTopics:includeSessionTopics?sessions.filter(item=>item.id===selectedSessionId).map(item=>item.topic).filter(Boolean):[],includeSessionTopics,selectedStudySet}}});if(error)throw error;const answer=typeof data?.message==="string"?data.message.trim():"";if(!answer)throw new Error(data?.error||"AI returned no answer");const updated=[...next,{role:"assistant" as const,content:answer}];messagesRef.current=updated;setMessages(updated);setLastPrompt("");if(spoken)await speakText(answer,selectedVoice,true);
 }catch(e:any){setError(e?.message||"The coach couldn't respond. Try again.");}finally{setBusy(false);}},[busy,consentAccepted,includeSessionTopics,selectedSessionId,selectedVoice,sessions,speakText,voiceConfirmed,weak]);
 useSpeechRecognitionEvent("result",event=>{const transcript=event.results?.[0]?.transcript||"";if(transcript)setHeard(transcript);if(event.isFinal&&transcript.trim())void ask(transcript.trim());});
 useSpeechRecognitionEvent("end",()=>setListening(false));
 useSpeechRecognitionEvent("error",event=>{setListening(false);if(event.error!=="aborted")setError(event.message||"Microphone unavailable. Check permissions and try again.");});
 const stopAudio=()=>{sound.current?.stopAsync().catch(()=>{});setSpeaking(false);};
 const toggleMic=async()=>{if(!voiceConfirmed){setVoiceModal(true);return;}if(listening){ExpoSpeechRecognitionModule.stop();return;}if(busy||speaking)return;await sound.current?.stopAsync().catch(()=>{});setSpeaking(false);await startListening();};
 const send=()=>{const text=draft.trim();if(!text||busy)return;stopAudio();setDraft("");void ask(text,false);};
 const saveCoachConsent=async(accepted:boolean,sessionTopics=false)=>{setConsentSaving(true);setConsentError("");try{const {data:{user},error:authError}=await supabase.auth.getUser();if(authError)throw authError;if(!user)throw new Error("Please sign in again before saving your privacy choice.");const {data,error}=await supabase.rpc("save_ai_coach_consent",{p_accepted:accepted,p_session_topics_opt_in:accepted&&sessionTopics,p_version:COACH_CONSENT_VERSION});if(error)throw error;if(data!==true)throw new Error("Your privacy choice was not saved. Refresh SnapStudy and try again.");setConsentAccepted(accepted);setIncludeSessionTopics(accepted&&sessionTopics);setConsentError("");if(!accepted)router.back();}catch(e:any){setConsentError(e?.message||"Could not save your consent choice. Please try again.");}finally{setConsentSaving(false);}};

 const activeVoice=voices.find(v=>v.id===selectedVoice)||voices[0];
 const voiceActive=listening||speaking;
 const selectedTopic=includeSessionTopics?sessions.find(item=>item.id===selectedSessionId)?.topic||"":"";
 const firstWeak=weak.length?(typeof weak[0]==="string"?weak[0]:weak[0]?.topic||weak[0]?.title||""):"";
 const starters:{icon:IconName;text:string}[]=[
  selectedTopic?{icon:"albums-outline",text:sv?`Förklara ${selectedTopic} enkelt`:`Explain ${selectedTopic} simply`}:{icon:"bulb-outline",text:sv?"Förklara ett svårt begrepp enkelt":"Explain a hard concept simply"},
  selectedTopic?{icon:"help-circle-outline",text:sv?`Fråga ut mig på ${selectedTopic}`:`Quiz me on ${selectedTopic}`}:{icon:"help-circle-outline",text:sv?"Fråga ut mig på det jag pluggar":"Quiz me on what I'm studying"},
  firstWeak?{icon:"trending-up-outline",text:sv?`Hjälp mig med ${firstWeak}`:`Help me with ${firstWeak}`}:{icon:"calendar-outline",text:sv?"Gör en studieplan för i morgon":"Plan my study session for tomorrow"},
 ];
 const voiceLabel=listening?(sv?"Lyssnar…":"Listening…"):(sv?"Coachen pratar":"Coach is speaking");

 return <SafeAreaView edges={Platform.OS==="ios"?["top","left","right","bottom"]:["left","right","bottom"]} style={s.safe}>
  <View style={s.header}>
   <SpringPressable onPress={()=>router.back()} accessibilityRole="button" accessibilityLabel={sv?"Tillbaka":"Back"} style={s.iconButton}><Ionicons name="chevron-back" size={22} color={c.text}/></SpringPressable>
   <View style={s.headerTitleWrap}>
    <Text style={s.headerTitle}>{sv?"Studiecoach":"Study coach"}</Text>
    <Text numberOfLines={1} style={s.headerSub}>{selectedTopic||(sv?"Prata eller skriv":"Talk it through or type")}</Text>
   </View>
   <SpringPressable onPress={()=>setVoiceModal(true)} accessibilityRole="button" accessibilityLabel={sv?"Välj röst":"Choose voice"} style={s.voiceChip}>
    <Ionicons name="volume-medium-outline" size={17} color={c.accent}/><Text numberOfLines={1} style={s.voiceChipText}>{activeVoice?.name||(sv?"Röst":"Voice")}</Text>
   </SpringPressable>
  </View>

  <ScrollView ref={scrollRef} style={s.flex} contentContainerStyle={s.conversation} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
   <DailyAIUsage />
   {sessions.length>0?<View style={s.studySets}>
    <Text style={s.sectionLabel}>{sv?"Studiepaket för coachen":"Study set for this session"}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>{sessions.map(item=>{const active=selectedSessionId===item.id;return <SpringPressable key={item.id} onPress={()=>setSelectedSessionId(item.id)} pressScale={0.96} style={[s.chip,active&&s.chipActive]}><Text numberOfLines={1} style={[s.chipText,active&&s.chipTextActive]}>{item.topic}</Text></SpringPressable>;})}</ScrollView>
   </View>:null}

   {messages.length===0&&!busy&&!heard?<View style={s.empty}>
    <View style={s.emptyMark}><Ionicons name="sparkles" size={24} color={c.accent}/></View>
    <Text style={s.emptyTitle}>{sv?"Hej! Vad ska vi lära oss?":"Hey! What shall we learn?"}</Text>
    <Text style={s.emptySub}>{sv?"Fråga med rösten eller skriv. Coachen känner till dina svaga ämnen.":"Ask with your voice or type. Your coach knows your weak topics."}</Text>
    <View style={s.starters}>{starters.map(item=><SpringPressable key={item.text} onPress={()=>void ask(item.text,false)} pressScale={0.98} style={s.starter}><View style={s.starterIcon}><Ionicons name={item.icon} size={18} color={c.accent}/></View><Text numberOfLines={2} style={s.starterText}>{item.text}</Text><Ionicons name="arrow-forward" size={15} color={c.subtle}/></SpringPressable>)}</View>
   </View>:null}

   {messages.map((message,index)=>message.role==="assistant"
    ?<Rise key={index} align="flex-start"><View style={s.assistantRow}><View style={s.avatar}><Ionicons name="sparkles" size={14} color={c.accent}/></View><View style={s.assistantBubble}><MarkdownText>{message.content}</MarkdownText></View></View></Rise>
    :<Rise key={index} align="flex-end"><View style={s.userBubble}><Text style={s.userText}>{message.content}</Text></View></Rise>)}

   {heard?<Rise align="flex-end"><View style={[s.userBubble,s.heardBubble]}><Text style={s.userText}>{heard}</Text></View></Rise>:null}
   {busy?<Rise align="flex-start"><View style={s.assistantRow}><View style={s.avatar}><Ionicons name="sparkles" size={14} color={c.accent}/></View><View style={[s.assistantBubble,s.thinking]}><ThinkingDots color={c.accent}/><Text style={s.thinkingText}>{progressMessages[progressIndex]}</Text></View></View></Rise>:null}

   {error?<View style={s.errorBox}><Ionicons name="alert-circle-outline" size={17} color={c.danger}/><View style={{flex:1}}><Text style={s.errorText}>{error}</Text>{lastPrompt&&!busy?<SpringPressable onPress={()=>void ask(lastPrompt,false)} style={s.retry}><Ionicons name="refresh" size={14} color={c.accent}/><Text style={s.retryText}>{sv?"Försök igen":"Try again"}</Text></SpringPressable>:null}</View></View>:null}
  </ScrollView>

  {voiceActive?<View style={s.voiceStrip}>
   <WaveBars active color={c.accent}/>
   <Text style={s.voiceStripText}>{voiceLabel}</Text>
   <SpringPressable onPress={()=>{if(listening)ExpoSpeechRecognitionModule.stop();else stopAudio();}} accessibilityRole="button" style={s.stopButton}><Ionicons name="stop" size={13} color={c.text}/><Text style={s.stopText}>{listening?(sv?"Klar":"Done"):(sv?"Stoppa":"Stop")}</Text></SpringPressable>
  </View>:null}

  <View style={s.composer}>
   <View style={s.inputWrap}>
    <TextInput value={draft} onChangeText={setDraft} placeholder={sv?"Fråga din coach…":"Ask your coach…"} placeholderTextColor={c.subtle} multiline style={s.input} editable={!busy}/>
   </View>
   {draft.trim()?<SpringPressable onPress={send} disabled={busy} accessibilityRole="button" accessibilityLabel={sv?"Skicka":"Send"} style={s.roundButton}><Ionicons name="arrow-up" size={20} color={c.onAccent}/></SpringPressable>
    :<SpringPressable onPress={()=>void toggleMic()} disabled={busy||(speaking&&!listening)} accessibilityRole="button" accessibilityLabel={listening?(sv?"Sluta lyssna":"Stop listening"):(sv?"Prata med coachen":"Speak to your coach")} style={[s.roundButton,(busy||(speaking&&!listening))&&{opacity:.5}]}><Ionicons name={listening?"stop":"mic"} size={20} color={c.onAccent}/></SpringPressable>}
  </View>

  <Modal visible={voiceModal} transparent animationType="fade" onRequestClose={()=>{if(voiceConfirmed)setVoiceModal(false);}}>
   <View style={s.modalBackdrop}><SpringPressable style={s.modalOutside} pressScale={1} onPress={()=>{if(voiceConfirmed)setVoiceModal(false);}}><View style={StyleSheet.absoluteFill}/></SpringPressable><View style={s.sheet}>
    <View style={s.sheetHandle}/>
    <View style={s.sheetHeader}><View style={{flex:1}}><Text style={s.sheetTitle}>{sv?"Välj en röst":"Choose a voice"}</Text><Text style={s.sheetSub}>{sv?"Lyssna på rösterna och välj din coach.":"Preview the voices and choose your coach."}</Text></View>{voiceConfirmed?<SpringPressable onPress={()=>setVoiceModal(false)} accessibilityRole="button" accessibilityLabel={sv?"Stäng":"Close"} style={s.iconButton}><Ionicons name="close" size={20} color={c.text}/></SpringPressable>:null}</View>
    <ScrollView style={s.voiceList} contentContainerStyle={{gap:9}} showsVerticalScrollIndicator={false}>
     {voices.map(v=>{const selected=selectedVoice===v.id;return <SpringPressable key={v.id} onPress={()=>setSelectedVoice(v.id)} pressScale={0.98} style={[s.voiceOption,selected&&s.voiceOptionSelected]}>
      <View style={[s.voiceAvatar,{backgroundColor:v.accent+"25",borderColor:v.accent+"70"}]}><Text style={[s.voiceInitial,{color:v.accent}]}>{v.initials}</Text></View>
      <View style={s.voiceInfo}><Text style={s.voiceName}>{v.name}</Text><Text numberOfLines={1} style={s.voiceStyle}>{v.style} · {v.gender==="Feminine"?(sv?"kvinnlig":"feminine"):(sv?"manlig":"masculine")}</Text></View>
      <SpringPressable onPress={()=>void previewVoice(v.id)} disabled={previewing!==null} accessibilityRole="button" accessibilityLabel={sv?"Lyssna":"Preview"} style={s.previewButton}>{previewing===v.id?<ActivityIndicator size="small" color={c.accent}/>:<Ionicons name="play" size={15} color={c.accent}/>}</SpringPressable>
      <View style={[s.radioOuter,selected&&s.radioSelected]}>{selected?<View style={s.radioInner}/>:null}</View>
     </SpringPressable>;})}
    </ScrollView>
    {voicesLoading?<View style={s.voiceLoading}><ActivityIndicator color={c.accent}/><Text style={s.sheetSub}>{sv?"Hämtar röster…":"Loading voices…"}</Text></View>:null}
    {voiceLoadError?<Text style={s.modalError}>{voiceLoadError}</Text>:null}{error?<Text style={s.modalError}>{error}</Text>:null}
    <SpringPressable disabled={!voices.length||voicesLoading} onPress={()=>void chooseVoice(selectedVoice)} accessibilityRole="button" style={[s.primaryButton,(!voices.length||voicesLoading)&&{opacity:.45}]}><Text style={s.primaryText}>{sv?"Använd den här rösten":"Use this voice"}</Text></SpringPressable>
   </View></View>
  </Modal>

  <Modal visible={!consentLoaded||!consentAccepted} animationType="fade" onRequestClose={()=>router.back()}>
   <SafeAreaView style={s.consentScreen}>
    {!consentLoaded?<View style={{alignItems:"center",gap:12}}><ActivityIndicator color={c.accent}/><Text style={s.consentBody}>{sv?"Laddar integritetsinställningar…":"Loading privacy settings…"}</Text></View>:<ScrollView contentContainerStyle={s.consentContent}>
     <View style={s.emptyMark}><Ionicons name="shield-checkmark-outline" size={24} color={c.accent}/></View>
     <Text style={s.consentTitle}>{sv?"Innan du börjar":"Before your first session"}</Text>
     <Text style={s.consentBody}>{sv?"Svaga ämnen skickas till AI-leverantören för att anpassa handledningen. Om du aktiverar valet nedan delas även det valda studiepaketets sammanfattning, ett urval flashcards och quizfrågor. Coachens svarstext skickas till en extern rösttjänst om du använder uppläsning. Vissa leverantörer kan behandla data utanför EU/EES.":"Weak-topic names are sent to the AI provider to personalize tutoring. If you enable the optional choice below, the selected study set's summary, a small selection of flashcards and quiz questions are also shared. The Coach's reply text is sent to an external voice service if you use speech output. Some providers may process data outside the EU/EEA."}</Text>
     <Text style={s.consentBody}>{sv?"Dela inte namn eller känsliga personuppgifter i dina anteckningar. Du kan tacka nej och fortsätta använda resten av SnapStudy.":"Avoid including names or sensitive personal information in study notes. You can decline and continue using every other part of SnapStudy."}</Text>
     <SpringPressable onPress={()=>setIncludeSessionTopics(v=>!v)} pressScale={0.98} accessibilityRole="button" style={s.consentOption}>
      <Ionicons name={includeSessionTopics?"checkbox":"square-outline"} size={22} color={c.accent}/>
      <View style={{flex:1}}><Text style={s.consentOptionTitle}>{sv?"Dela valt studiepaket med coachen":"Share the selected study set with Coach"}</Text><Text style={s.consentOptionSub}>{sv?"Delar sammanfattning, upp till åtta flashcards och fem quizfrågor.":"Shares its summary, up to eight flashcards and five quiz questions—not your entire study history."}</Text></View>
     </SpringPressable>
     {!!consentError&&<Text style={s.modalError}>{consentError}</Text>}
     <SpringPressable disabled={consentSaving} onPress={()=>void saveCoachConsent(true,includeSessionTopics)} accessibilityRole="button" style={s.primaryButton}>{consentSaving?<ActivityIndicator color={c.onAccent}/>:<Text style={s.primaryText}>{sv?"Jag godkänner":"Agree and continue"}</Text>}</SpringPressable>
     <SpringPressable disabled={consentSaving} onPress={()=>void saveCoachConsent(false,false)} accessibilityRole="button" style={s.secondaryButton}><Text style={s.secondaryText}>{sv?"Nej tack – tillbaka":"Decline and go back"}</Text></SpringPressable>
    </ScrollView>}
   </SafeAreaView>
  </Modal>
 </SafeAreaView>;
}

const styles=(c:ThemeColors)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},flex:{flex:1},
 header:{flexDirection:"row",alignItems:"center",gap:12,paddingHorizontal:16,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:c.border},
 iconButton:{width:40,height:40,borderRadius:13,alignItems:"center",justifyContent:"center",backgroundColor:c.surface,borderWidth:1,borderColor:c.border},
 headerTitleWrap:{flex:1,minWidth:0},headerTitle:{fontSize:18,fontWeight:"800",letterSpacing:-.3,color:c.text},headerSub:{fontSize:12,color:c.muted,marginTop:2},
 voiceChip:{flexDirection:"row",alignItems:"center",gap:6,height:40,maxWidth:130,paddingHorizontal:12,borderRadius:13,backgroundColor:c.accentSoft},voiceChipText:{fontSize:13,fontWeight:"700",color:c.text,flexShrink:1},
 conversation:{flexGrow:1,width:"100%",maxWidth:720,alignSelf:"center",paddingHorizontal:16,paddingTop:14,paddingBottom:18,gap:12},
 studySets:{gap:7},sectionLabel:{fontSize:12,fontWeight:"700",color:c.muted},chipRow:{gap:8,paddingRight:8},
 chip:{maxWidth:220,paddingHorizontal:14,paddingVertical:9,borderRadius:12,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},chipActive:{backgroundColor:c.accentSoft,borderColor:c.accent},chipText:{fontSize:13,fontWeight:"700",color:c.muted},chipTextActive:{color:c.text},
 empty:{alignItems:"center",paddingTop:22,gap:8},emptyMark:{width:52,height:52,borderRadius:17,alignItems:"center",justifyContent:"center",backgroundColor:c.accentSoft,marginBottom:6},
 emptyTitle:{fontSize:24,fontWeight:"800",letterSpacing:-.6,color:c.text,textAlign:"center"},emptySub:{fontSize:14,lineHeight:20,color:c.muted,textAlign:"center",maxWidth:320},
 starters:{width:"100%",gap:10,marginTop:18},starter:{flexDirection:"row",alignItems:"center",gap:12,padding:14,borderRadius:16,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},
 starterIcon:{width:36,height:36,borderRadius:11,alignItems:"center",justifyContent:"center",backgroundColor:c.accentSoft},starterText:{flex:1,fontSize:14,fontWeight:"700",color:c.text},
 assistantRow:{flexDirection:"row",alignItems:"flex-start",gap:9},avatar:{width:28,height:28,borderRadius:10,alignItems:"center",justifyContent:"center",backgroundColor:c.accentSoft,marginTop:2},
 assistantBubble:{flexShrink:1,paddingHorizontal:14,paddingVertical:11,borderRadius:18,borderTopLeftRadius:6,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},
 userBubble:{paddingHorizontal:14,paddingVertical:11,borderRadius:18,borderBottomRightRadius:6,backgroundColor:c.accent},heardBubble:{opacity:.7},userText:{fontSize:15,lineHeight:21,color:c.onAccent},
 thinking:{flexDirection:"row",alignItems:"center",gap:10},thinkingText:{fontSize:13,color:c.muted},
 errorBox:{flexDirection:"row",gap:10,padding:13,borderRadius:14,backgroundColor:c.surface,borderWidth:1,borderColor:c.dangerBorder},errorText:{fontSize:13,lineHeight:18,color:c.danger},
 retry:{flexDirection:"row",alignItems:"center",gap:6,alignSelf:"flex-start",marginTop:8,paddingVertical:4},retryText:{fontSize:13,fontWeight:"700",color:c.accent},
 voiceStrip:{flexDirection:"row",alignItems:"center",gap:12,marginHorizontal:16,marginBottom:8,paddingVertical:10,paddingHorizontal:14,borderRadius:16,backgroundColor:c.accentSoft},
 voiceStripText:{flex:1,fontSize:14,fontWeight:"700",color:c.text},stopButton:{flexDirection:"row",alignItems:"center",gap:6,paddingHorizontal:12,height:34,borderRadius:11,backgroundColor:c.surface},stopText:{fontSize:13,fontWeight:"700",color:c.text},
 composer:{flexDirection:"row",alignItems:"flex-end",gap:10,paddingHorizontal:16,paddingTop:10,paddingBottom:12,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:c.border,backgroundColor:c.bg},
 inputWrap:{flex:1,minHeight:48,maxHeight:120,borderRadius:24,paddingHorizontal:16,justifyContent:"center",backgroundColor:c.input,borderWidth:1,borderColor:c.border},
 input:{fontSize:15,color:c.text,paddingVertical:Platform.OS==="ios"?12:8,maxHeight:110},
 roundButton:{width:48,height:48,borderRadius:24,alignItems:"center",justifyContent:"center",backgroundColor:c.accent},
 modalBackdrop:{flex:1,backgroundColor:"rgba(7,24,39,.55)",justifyContent:"flex-end"},modalOutside:{...StyleSheet.absoluteFillObject},
 sheet:{width:"100%",maxWidth:560,maxHeight:"88%",alignSelf:"center",paddingHorizontal:20,paddingTop:10,paddingBottom:Platform.OS==="web"?20:28,borderTopLeftRadius:26,borderTopRightRadius:26,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},
 sheetHandle:{width:38,height:4,borderRadius:3,backgroundColor:c.border,alignSelf:"center",marginBottom:16},sheetHeader:{flexDirection:"row",alignItems:"flex-start",gap:12,marginBottom:16},
 sheetTitle:{fontSize:22,fontWeight:"800",letterSpacing:-.5,color:c.text},sheetSub:{fontSize:13,color:c.muted,marginTop:4},
 voiceList:{flexGrow:0,maxHeight:340},voiceLoading:{minHeight:100,alignItems:"center",justifyContent:"center",gap:10},
 voiceOption:{minHeight:72,padding:12,borderRadius:16,backgroundColor:c.surfaceAlt,borderWidth:1,borderColor:c.border,flexDirection:"row",alignItems:"center",gap:12},voiceOptionSelected:{borderColor:c.accent,backgroundColor:c.accentSoft},
 voiceAvatar:{width:42,height:42,borderRadius:14,alignItems:"center",justifyContent:"center",borderWidth:1},voiceInitial:{fontSize:16,fontWeight:"800"},voiceInfo:{flex:1,minWidth:0},voiceName:{fontSize:15,fontWeight:"800",color:c.text},voiceStyle:{fontSize:12,color:c.muted,marginTop:2},
 previewButton:{width:38,height:38,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:c.surface,borderWidth:1,borderColor:c.border},
 radioOuter:{width:20,height:20,borderRadius:10,borderWidth:1.5,borderColor:c.subtle,alignItems:"center",justifyContent:"center"},radioSelected:{borderColor:c.accent},radioInner:{width:10,height:10,borderRadius:5,backgroundColor:c.accent},
 modalError:{fontSize:13,lineHeight:18,color:c.danger,paddingTop:10},
 primaryButton:{marginTop:16,minHeight:52,borderRadius:16,alignItems:"center",justifyContent:"center",backgroundColor:c.accent},primaryText:{fontSize:15,fontWeight:"800",color:c.onAccent},
 secondaryButton:{marginTop:10,minHeight:48,borderRadius:16,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:c.border},secondaryText:{fontSize:14,fontWeight:"700",color:c.muted},
 consentScreen:{flex:1,backgroundColor:c.bg,justifyContent:"center",padding:24},consentContent:{flexGrow:1,justifyContent:"center",gap:14,maxWidth:520,width:"100%",alignSelf:"center"},
 consentTitle:{fontSize:28,fontWeight:"800",letterSpacing:-.7,color:c.text},consentBody:{fontSize:14,lineHeight:22,color:c.muted},
 consentOption:{flexDirection:"row",alignItems:"center",gap:12,padding:15,borderRadius:16,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},consentOptionTitle:{fontSize:14,fontWeight:"800",color:c.text},consentOptionSub:{fontSize:12,lineHeight:18,color:c.muted,marginTop:4},
});
