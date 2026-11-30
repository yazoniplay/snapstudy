import {useCallback,useEffect,useRef,useState} from "react";
import {ActivityIndicator,Animated,Modal,Platform,Pressable,SafeAreaView,ScrollView,StyleSheet,View} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {router} from "expo-router";
import {Audio} from "expo-av";
import {ExpoSpeechRecognitionModule,useSpeechRecognitionEvent} from "expo-speech-recognition";
import {LocalizedText as Text} from "../components/LocalizedText";
import {loadStudyData,saveStudyData} from "../lib/cloud-study-data";
import {supabase} from "../lib/supabase";
import {useTheme,type ThemeColors} from "../lib/theme";
import {useLanguage} from "../lib/language";

type Message={role:"user"|"assistant";content:string};
type CoachVoice={id:string;name:string;style:string;gender:"Feminine"|"Masculine";initials:string;accent:string};
const VOICE_ACCENTS=["#E8A6C4","#C6A7F2","#7DB9E8","#79C9B6"];

export default function AICoach(){
 const {colors:c}=useTheme();const {language}=useLanguage();const sv=language==="sv";const s=styles(c);
 const [weak,setWeak]=useState<any[]>([]);const [sessions,setSessions]=useState<any[]>([]);const [messages,setMessages]=useState<Message[]>([]);
 const [listening,setListening]=useState(false);const [speaking,setSpeaking]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [heard,setHeard]=useState("");
 const [voices,setVoices]=useState<CoachVoice[]>([]);const [voicesLoading,setVoicesLoading]=useState(true);const [voiceLoadError,setVoiceLoadError]=useState("");const [selectedVoice,setSelectedVoice]=useState("");const [voiceModal,setVoiceModal]=useState(false);const [voiceConfirmed,setVoiceConfirmed]=useState(false);const [previewing,setPreviewing]=useState<string|null>(null);
 const entrance=useRef(new Animated.Value(0)).current;const pulse=useRef(new Animated.Value(1)).current;const ring=useRef(new Animated.Value(0)).current;const orbRotate=useRef(new Animated.Value(0)).current;const orbDrift=useRef(new Animated.Value(0)).current;
 const sound=useRef<Audio.Sound|null>(null);const messagesRef=useRef<Message[]>([]);
 useEffect(()=>{messagesRef.current=messages;},[messages]);
 useEffect(()=>{let alive=true;(async()=>{const [w,h,voice,voiceResult]=await Promise.all([loadStudyData<any[]>("weakTopics",[]),loadStudyData<any[]>("sessions",[]),loadStudyData<string>("coachVoiceId",""),supabase.functions.invoke("coach-tts",{body:{action:"list-voices"}})]);if(!alive)return;setWeak(Array.isArray(w)?w.filter(x=>!x.mastered).slice(0,20):[]);setSessions(Array.isArray(h)?h.slice(-8).map(x=>({topic:x.topic,summary:x.summary})):[]);const catalog=Array.isArray(voiceResult.data?.voices)?voiceResult.data.voices:[];const mapped:CoachVoice[]=catalog.slice(0,4).map((v:any,i:number)=>({id:v.id,name:v.name,style:v.style||"Natural voice",gender:v.gender==="feminine"?"Feminine":"Masculine",initials:String(v.name||"V").charAt(0).toUpperCase(),accent:VOICE_ACCENTS[i]||"#79C9B6"}));setVoices(mapped);setVoicesLoading(false);if(voiceResult.error||voiceResult.data?.error||mapped.length!==4){setVoiceLoadError(voiceResult.data?.error||voiceResult.error?.message||"Cartesia did not return four available voices.");setVoiceModal(true);}else if(mapped.some(v=>v.id===voice)){setSelectedVoice(voice);setVoiceConfirmed(true);}else{setSelectedVoice(mapped[0].id);setVoiceModal(true);}})();Animated.spring(entrance,{toValue:1,useNativeDriver:true,damping:18,stiffness:135}).start();return()=>{alive=false;ExpoSpeechRecognitionModule.abort();sound.current?.unloadAsync().catch(()=>{});};},[]);
  const startListening=useCallback(async()=>{if(!voiceConfirmed)return;try{const permission=await ExpoSpeechRecognitionModule.requestPermissionsAsync();if(!permission.granted){setError("Microphone permission is needed to continue the conversation.");return;}setError("");setHeard("");ExpoSpeechRecognitionModule.start({lang:language==="sv"?"sv-SE":language==="ar"?"ar-SA":"en-US",interimResults:true,continuous:false,addsPunctuation:true});setListening(true);}catch(e:any){setError(e?.message||"Speech recognition is unavailable on this device.");}},[language,voiceConfirmed]);
 const speakText=useCallback(async(text:string,voiceId:string,autoListen=false)=>{const {data,error}=await supabase.functions.invoke("coach-tts",{body:{text,language,voiceId}});if(error)throw error;if(!data?.audioBase64)throw new Error(data?.error||"Cartesia did not return audio. Check the CARTESIA_API_KEY secret.");await sound.current?.unloadAsync().catch(()=>{});await Audio.setAudioModeAsync({playsInSilentModeIOS:true,shouldDuckAndroid:true,staysActiveInBackground:false});const created=await Audio.Sound.createAsync({uri:"data:audio/mp3;base64,"+data.audioBase64},{shouldPlay:true});sound.current=created.sound;setSpeaking(true);created.sound.setOnPlaybackStatusUpdate(status=>{if(status.isLoaded&&status.didJustFinish){setSpeaking(false);created.sound.unloadAsync().catch(()=>{});if(sound.current===created.sound)sound.current=null;if(autoListen)void startListening();}});},[language,startListening]);
 const chooseVoice=async(id:string)=>{if(!voices.some(v=>v.id===id))return;setSelectedVoice(id);await saveStudyData("coachVoiceId",id);setVoiceConfirmed(true);setVoiceModal(false);setError("");setVoiceLoadError("");};
 const previewVoice=async(id:string)=>{try{setPreviewing(id);setError("");await speakText(sv?"Hej! Jag är din studiecoach. Vi kan lära oss det här tillsammans.":"Hey! I'm your study coach. Let's work through this together.",id);}catch(e:any){setError(e?.message||"Voice preview failed.");}finally{setPreviewing(null);}};
 const ask=useCallback(async(text:string)=>{if(!text.trim()||busy||!voiceConfirmed)return;const next=[...messagesRef.current,{role:"user" as const,content:text.trim()}];messagesRef.current=next;setMessages(next);setHeard("");setBusy(true);setError("");try{
  const weakTopics=weak.filter(item=>!item?.mastered&&(item?.misses||0)>0).map(item=>typeof item==="string"?item:item?.topic||item?.title).filter(Boolean).slice(0,20);
  const {data,error}=await supabase.functions.invoke("study-chat",{body:{messages:next.slice(-12),context:{weakTopics,sessionTopics:[],includeSessionTopics:false}}});if(error)throw error;const answer=typeof data?.message==="string"?data.message.trim():"";if(!answer)throw new Error(data?.error||"AI returned no answer");const updated=[...next,{role:"assistant" as const,content:answer}];messagesRef.current=updated;setMessages(updated);await speakText(answer,selectedVoice,true);
 }catch(e:any){setError(e?.message||"The coach couldn't respond. Try again.");}finally{setBusy(false);}},[busy,language,selectedVoice,sessions,speakText,sv,voiceConfirmed,weak]);
 useEffect(()=>{const active=listening||speaking||busy;const a=Animated.loop(Animated.sequence([Animated.timing(pulse,{toValue:active?1.12:1.035,duration:active?720:1900,useNativeDriver:true}),Animated.timing(pulse,{toValue:1,duration:active?720:1900,useNativeDriver:true})]));const b=Animated.loop(Animated.timing(ring,{toValue:1,duration:active?2100:4200,useNativeDriver:true}));const r=Animated.loop(Animated.timing(orbRotate,{toValue:1,duration:speaking?5200:11000,useNativeDriver:true}));const d=Animated.loop(Animated.sequence([Animated.timing(orbDrift,{toValue:1,duration:2400,useNativeDriver:true}),Animated.timing(orbDrift,{toValue:0,duration:2400,useNativeDriver:true})]));a.start();b.start();r.start();d.start();return()=>{a.stop();b.stop();r.stop();d.stop();};},[listening,speaking,busy,pulse,ring,orbRotate,orbDrift]);
 useSpeechRecognitionEvent("result",event=>{const transcript=event.results?.[0]?.transcript||"";if(transcript)setHeard(transcript);if(event.isFinal&&transcript.trim())void ask(transcript.trim());});
 useSpeechRecognitionEvent("end",()=>setListening(false));
 useSpeechRecognitionEvent("error",event=>{setListening(false);if(event.error!=="aborted")setError(event.message||"Microphone unavailable. Check permissions and try again.");});
 const toggleMic=async()=>{if(!voiceConfirmed){setVoiceModal(true);return;}if(listening){ExpoSpeechRecognitionModule.stop();return;}if(busy||speaking)return;await sound.current?.stopAsync().catch(()=>{});setSpeaking(false);await startListening();};
 const stopAudio=()=>{sound.current?.stopAsync().catch(()=>{});setSpeaking(false);};
 const status=busy?(sv?"Coach tänker…":"Thinking"):listening?(sv?"Lyssnar…":"Listening…"):speaking?(sv?"Coach pratar":"Speaking"):(sv?"Redo att hjälpa":"Ready to help");
 const activeVoice=voices.find(v=>v.id===selectedVoice)||voices[0];const ringScale=ring.interpolate({inputRange:[0,1],outputRange:[.92,1.48]});const ringOpacity=ring.interpolate({inputRange:[0,.75,1],outputRange:[.24,.08,0]});const orbRotation=orbRotate.interpolate({inputRange:[0,1],outputRange:["0deg","360deg"]});const orbY=orbDrift.interpolate({inputRange:[0,1],outputRange:[4,-4]});
 return <SafeAreaView style={s.safe}>
  <LinearGradient colors={["#F8FBFF","#F2F7FC","#F7F8FF"]} style={StyleSheet.absoluteFillObject}/>
  <View style={s.header}>
   <Pressable onPress={()=>router.back()} style={s.back}><Text style={s.backGlyph}>‹</Text></Pressable>
   <View style={s.brand}><View style={s.brandMark}><Text style={s.brandMarkText}>✦</Text></View><View><Text style={s.brandTitle}>SNAPSTUDY</Text><Text style={s.brandSub}>AI STUDY COACH</Text></View></View>
   <Pressable onPress={()=>setVoiceModal(true)} style={s.voiceTop}><Text style={s.voiceTopGlyph}>♫</Text></Pressable>
  </View>
  <View style={s.content}>
   <View style={s.heading}>
    <Text style={s.headingEyebrow}>{sv?"DIN PERSONLIGA STUDIECOACH":"YOUR PERSONAL STUDY COACH"}</Text>
    <Text style={s.headingTitle}>{sv?"Hej! Vad ska vi lära oss?":"Hey! What shall we learn?"}</Text>
    <Text style={s.headingSub}>{sv?"Fråga vad som helst. Jag lyssnar.":"Ask anything. I'm listening."}</Text>
   </View>
   <View style={s.orbStage}>
    <Animated.View style={[s.orbOuterHalo,{transform:[{scale:ringScale}],opacity:ringOpacity}]}/>
    <Animated.View style={[s.orbShell,{transform:[{scale:pulse},{translateY:orbY}]}]}>
     <LinearGradient colors={["#FFFFFF","#E7F5FF","#EEF0FF"]} style={s.orbRim}>
      <View style={s.orbCore}>
       <Animated.View style={[s.orbColorLayer,{transform:[{rotate:orbRotation},{scale:1.08}]}]}>
        <LinearGradient colors={["#73E2DB","#67B6EC","#8C86F1","#C0A2EF","#73E2DB"]} locations={[0,.25,.52,.78,1]} style={s.orbGradient}/>
       </Animated.View>
       <Animated.View style={[s.orbColorLayer,s.orbColorLayerTwo,{transform:[{rotate:orbRotation},{scale:.92}]}]}>
        <LinearGradient colors={["rgba(255,255,255,.82)","rgba(118,224,220,.15)","rgba(116,137,239,.12)","rgba(255,255,255,.58)"]} style={s.orbGradient}/>
       </Animated.View>
       <View style={s.orbHighlight}/>
      </View>
     </LinearGradient>
    </Animated.View>
    <View style={s.orbCaption}><View style={[s.orbStateDot,{backgroundColor:listening?"#21B99A":speaking?"#8178E8":busy?"#6F9FE4":"#8DA0B8"}]}/><Text style={s.orbState}>{listening?(sv?"LYSSNAR PÅ DIG":"LISTENING TO YOU"):speaking?(sv?"COACHEN TALAR":"COACH IS SPEAKING"):busy?(sv?"TÄNKER":"THINKING"):sv?"RÖSTCOACH":"VOICE COACH"}</Text></View>
   </View>
   {error?<Text style={s.error}>{error}</Text>:null}
   <View style={s.bottom}>
    <Text style={s.status}>{status}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={listening?"Stop listening":"Speak to your AI Coach"} onPress={()=>void toggleMic()} disabled={busy||speaking} style={[s.micButton,(listening||speaking)&&s.micActive]}>
     <LinearGradient colors={listening?["#4DC7C3","#358CC7"]:["#687FE0","#9277E8"]} start={{x:0,y:0}} end={{x:1,y:1}} style={s.micGradient}>
      <Text style={s.micGlyph}>{listening?"Ⅱ":"🎙"}</Text>
     </LinearGradient>
    </Pressable>
    <Text style={s.bottomHint}>{listening?(sv?"Tryck igen när du är klar":"Tap again when you're done"):speaking?(sv?"Coachen svarar med röst":"Your coach is speaking"):sv?"Tryck för att prata":"Tap to speak"}</Text>
    <View style={s.bottomActions}>
     <Pressable style={s.action} onPress={stopAudio}><Text style={s.actionGlyph}>Ⅱ</Text><Text style={s.actionText}>{sv?"STOPPA":"STOP"}</Text></Pressable>
     <View style={s.actionDivider}/>
     <Pressable style={s.action} onPress={()=>setVoiceModal(true)}><Text style={s.actionGlyph}>♫</Text><Text style={s.actionText}>{activeVoice?.name||"VOICE"}</Text></Pressable>
     <View style={s.actionDivider}/>
     <View style={s.action}><Text style={s.actionGlyph}>✧</Text><Text style={s.actionText}>{weak.length} {sv?"ÄMNEN":"TOPICS"}</Text></View>
    </View>
   </View>
  </View>
  <Modal visible={voiceModal} transparent animationType="fade" onRequestClose={()=>{if(voiceConfirmed)setVoiceModal(false);}}>
   <View style={s.modalBackdrop}><Pressable style={s.modalOutside} onPress={()=>{if(voiceConfirmed)setVoiceModal(false);}}/><View style={s.voiceSheet}>
    <View style={s.sheetHandle}/><View style={s.sheetHeader}><View><Text style={s.sheetEyebrow}>{sv?"PERSONLIG INSTÄLLNING":"PERSONALISE YOUR COACH"}</Text><Text style={s.sheetTitle}>{sv?"Välj en röst":"Choose a voice"}</Text><Text style={s.sheetSubtitle}>{sv?"Lyssna på rösterna och välj din coach.":"Preview the voices and choose your coach."}</Text></View>{voiceConfirmed?<Pressable onPress={()=>setVoiceModal(false)} style={s.closeButton}><Text style={s.closeText}>×</Text></Pressable>:null}</View>
    <ScrollView style={s.voiceList} contentContainerStyle={{gap:9}} showsVerticalScrollIndicator={false}>
     {voices.map(v=>{const selected=selectedVoice===v.id;return <View key={v.id} style={[s.voiceOption,selected&&s.voiceOptionSelected]}><View style={[s.voiceAvatar,{backgroundColor:v.accent+"25",borderColor:v.accent+"70"}]}><Text style={[s.voiceInitial,{color:v.accent}]}>{v.initials}</Text></View><View style={s.voiceInfo}><Text style={s.voiceName}>{v.name}</Text><Text style={s.voiceStyle}>{v.style}</Text><Text style={s.voiceGender}>{v.gender==="Feminine"?(sv?"KVINNLIG RÖST":"FEMININE VOICE"):(sv?"MANLIG RÖST":"MASCULINE VOICE")}</Text></View><Pressable style={s.previewButton} onPress={()=>void previewVoice(v.id)} disabled={previewing!==null}><Text style={s.previewIcon}>{previewing===v.id?"…":"▶"}</Text><Text style={s.previewText}>{previewing===v.id?(sv?"SPELAR":"PLAYING"):(sv?"LYSSNA":"PREVIEW")}</Text></Pressable><Pressable onPress={()=>setSelectedVoice(v.id)} style={[s.radioOuter,selected&&s.radioSelected]}>{selected?<View style={s.radioInner}/>:null}</Pressable></View>;})}
    </ScrollView>
    {voicesLoading?<View style={s.voiceLoading}><ActivityIndicator color="#658FE0"/><Text style={s.voiceLoadingText}>{sv?"Hämtar röster…":"Loading voices…"}</Text></View>:null}
    {voiceLoadError?<Text style={s.modalError}>{voiceLoadError}</Text>:null}{error?<Text style={s.modalError}>{error}</Text>:null}
    <Pressable style={[s.confirmButton,(!voices.length||voicesLoading)?{opacity:.45}:null]} disabled={!voices.length||voicesLoading} onPress={()=>void chooseVoice(selectedVoice)}><LinearGradient colors={["#687FE0","#9277E8"]} style={s.confirmGradient}><Text style={s.confirmText}>{sv?"ANVÄND DEN HÄR RÖSTEN":"USE THIS VOICE"}</Text><Text style={s.confirmArrow}>→</Text></LinearGradient></Pressable>
   </View></View>
  </Modal>
 </SafeAreaView>;
}

const styles=(c:ThemeColors)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:"#F5F8FC"},header:{height:68,paddingHorizontal:22,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:"#E5EAF2",backgroundColor:"rgba(255,255,255,.82)"},back:{width:38,height:38,borderRadius:13,alignItems:"center",justifyContent:"center",backgroundColor:"#F0F3FA"},backGlyph:{fontSize:29,color:"#56647C",marginTop:-3},brand:{flexDirection:"row",alignItems:"center",gap:10},brandMark:{width:34,height:34,borderRadius:12,backgroundColor:"#E9ECFF",alignItems:"center",justifyContent:"center"},brandMarkText:{fontSize:18,color:"#777FE0"},brandTitle:{fontSize:11,fontWeight:"900",letterSpacing:1.5,color:"#26334A"},brandSub:{fontSize:8,fontWeight:"800",letterSpacing:1.4,color:"#8995A9",marginTop:3},voiceTop:{width:38,height:38,borderRadius:13,alignItems:"center",justifyContent:"center",backgroundColor:"#F0F3FA",borderWidth:1,borderColor:"#E5EAF2"},voiceTopGlyph:{fontSize:20,color:"#6575D7"},
 content:{flex:1,width:"100%",maxWidth:760,alignSelf:"center",paddingHorizontal:24,alignItems:"center",justifyContent:"space-between"},heading:{alignItems:"center",paddingTop:34},headingEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:2,color:"#7B86D9"},headingTitle:{fontSize:27,fontWeight:"800",letterSpacing:-.8,color:"#25334B",marginTop:12,textAlign:"center"},headingSub:{fontSize:13,color:"#8793A7",marginTop:8,textAlign:"center"},
 orbStage:{flex:1,width:"100%",minHeight:250,alignItems:"center",justifyContent:"center",position:"relative"},orbOuterHalo:{position:"absolute",width:220,height:220,borderRadius:120,borderWidth:1.5,borderColor:"#9DCBEF"},orbShell:{width:196,height:196,borderRadius:110,shadowColor:"#7188D8",shadowOpacity:.24,shadowRadius:35,shadowOffset:{width:0,height:16},elevation:14},orbRim:{flex:1,borderRadius:110,padding:7,borderWidth:1,borderColor:"rgba(255,255,255,.95)"},orbCore:{flex:1,borderRadius:100,overflow:"hidden",backgroundColor:"#8ACDDC"},orbColorLayer:{...StyleSheet.absoluteFillObject},orbColorLayerTwo:{opacity:.72},orbGradient:{flex:1,borderRadius:100},orbHighlight:{position:"absolute",top:15,left:34,width:76,height:34,borderRadius:50,backgroundColor:"rgba(255,255,255,.32)",transform:[{rotate:"-28deg"}]},orbCaption:{position:"absolute",bottom:5,flexDirection:"row",alignItems:"center",gap:8},orbStateDot:{width:7,height:7,borderRadius:5},orbState:{fontSize:9,fontWeight:"900",letterSpacing:1.8,color:"#8492AA"},error:{fontSize:11,color:"#C45E75",textAlign:"center",paddingHorizontal:12,paddingTop:8},
 bottom:{width:"100%",alignItems:"center",paddingBottom:Platform.OS==="web"?22:18},status:{fontSize:10,fontWeight:"800",letterSpacing:.6,color:"#7C89A1",marginBottom:13},micButton:{width:78,height:78,borderRadius:44,shadowColor:"#7283DC",shadowOpacity:.28,shadowRadius:20,shadowOffset:{width:0,height:8},elevation:9},micActive:{transform:[{scale:1.07}]},micGradient:{flex:1,borderRadius:44,borderWidth:3,borderColor:"#FFFFFF",alignItems:"center",justifyContent:"center"},micGlyph:{fontSize:25,color:"#FFFFFF"},bottomHint:{fontSize:10,color:"#929DB0",marginTop:12},bottomActions:{width:"100%",maxWidth:370,marginTop:22,height:52,borderRadius:18,backgroundColor:"rgba(255,255,255,.92)",borderWidth:1,borderColor:"#E6EAF2",flexDirection:"row",alignItems:"center",justifyContent:"space-evenly"},action:{flex:1,alignItems:"center",justifyContent:"center",gap:3},actionGlyph:{fontSize:15,color:"#7181D2"},actionText:{fontSize:7,fontWeight:"900",letterSpacing:.7,color:"#8490A5"},actionDivider:{height:22,width:1,backgroundColor:"#E9EDF4"},
 modalBackdrop:{flex:1,backgroundColor:"rgba(21,29,49,.46)",justifyContent:"flex-end",paddingTop:30},modalOutside:{...StyleSheet.absoluteFillObject},voiceSheet:{width:"100%",maxWidth:560,maxHeight:"88%",alignSelf:"center",paddingHorizontal:22,paddingTop:11,paddingBottom:Platform.OS==="web"?20:28,borderTopLeftRadius:27,borderTopRightRadius:27,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E6EAF2"},sheetHandle:{width:38,height:4,borderRadius:3,backgroundColor:"#C6CCDA",alignSelf:"center",marginBottom:19},sheetHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start",marginBottom:18},sheetEyebrow:{fontSize:8,fontWeight:"900",letterSpacing:1.5,color:"#7B86D9"},sheetTitle:{fontSize:24,fontWeight:"900",letterSpacing:-.6,color:"#29364F",marginTop:5},sheetSubtitle:{fontSize:11,color:"#8995A9",marginTop:5},closeButton:{width:31,height:31,borderRadius:12,backgroundColor:"#F0F3FA",alignItems:"center",justifyContent:"center"},closeText:{fontSize:23,color:"#56647C",marginTop:-2},voiceList:{flexGrow:0,maxHeight:330},voiceLoading:{minHeight:110,alignItems:"center",justifyContent:"center",gap:10},voiceLoadingText:{fontSize:11,color:"#8995A9"},voiceOption:{minHeight:76,padding:11,borderRadius:16,backgroundColor:"#F7F9FC",borderWidth:1,borderColor:"#E8ECF3",flexDirection:"row",alignItems:"center",gap:10},voiceOptionSelected:{borderColor:"#8B91E3",backgroundColor:"#F0F1FF"},voiceAvatar:{width:42,height:42,borderRadius:15,alignItems:"center",justifyContent:"center",borderWidth:1},voiceInitial:{fontSize:16,fontWeight:"900"},voiceInfo:{flex:1,minWidth:0},voiceName:{fontSize:13,fontWeight:"900",color:"#29364F"},voiceStyle:{fontSize:10,color:"#8995A9",marginTop:2},voiceGender:{fontSize:7,fontWeight:"900",letterSpacing:.6,color:"#8995A9",marginTop:5},previewButton:{paddingHorizontal:10,paddingVertical:8,borderRadius:10,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5EAF2",alignItems:"center",minWidth:66},previewIcon:{fontSize:11,color:"#7181D2"},previewText:{fontSize:7,fontWeight:"900",letterSpacing:.7,color:"#8995A9",marginTop:3},radioOuter:{width:18,height:18,borderRadius:10,borderWidth:1.5,borderColor:"#AAB3C3",alignItems:"center",justifyContent:"center"},radioSelected:{borderColor:"#7181D2"},radioInner:{width:9,height:9,borderRadius:5,backgroundColor:"#7181D2"},modalError:{fontSize:10,color:"#C45E75",paddingTop:10},confirmButton:{marginTop:17,borderRadius:14,overflow:"hidden"},confirmGradient:{height:50,paddingHorizontal:17,flexDirection:"row",alignItems:"center",justifyContent:"space-between"},confirmText:{fontSize:10,fontWeight:"900",letterSpacing:1,color:"#FFFFFF"},confirmArrow:{fontSize:20,color:"#FFFFFF"}
});
