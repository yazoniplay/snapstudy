import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, SafeAreaView, ScrollView, StyleSheet, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams } from "expo-router";
import { LocalizedText as Text } from "../components/LocalizedText";
import { loadStudyData, saveStudyData } from "../lib/cloud-study-data";
import { saveAIStudyActivity } from "../lib/ai-study-activities";
import { supabase } from "../lib/supabase";
import { useTheme } from "../lib/theme";
import { useLanguage } from "../lib/language";

type Session = { id:string; topic:string; summary?:string; createdAt:number };
type Tool = "map" | "adaptive" | "revision";
type MapNode = { id:string; title:string; explanation:string; mastery:"strong"|"developing"|"review"; connections:string[] };
type KnowledgeMap = { title:string; overview:string; nodes:MapNode[] };
type RevisionPlan = { title:string; goal:string; days:{day:string;focus:string;tasks:string[]}[] };

const copy = {
 en: {
  title:"AI Learning Lab", subtitle:"Turn your study history into a smarter learning system.",
  map:"Knowledge map", mapDesc:"See how concepts connect and where your understanding is weak.",
  adaptive:"Adaptive practice", adaptiveDesc:"Get a diagnostic quiz that adjusts to your knowledge gaps.",
  revision:"Smart revision", revisionDesc:"Build a focused revision schedule from your study material.",
  source:"Study material", choose:"Choose a saved study set", none:"No saved study sets yet. Paste your notes below.",
  notes:"Add notes or extra context (optional)", placeholder:"Paste class notes, a topic, or exam objectives…",
  runMap:"Build knowledge map", runAdaptive:"Start adaptive quiz", runRevision:"Build revision plan",
  loading:"Analysing your learning context…", empty:"Choose a study set or add notes first.",
  mapOverview:"CONCEPT OVERVIEW", connections:"Connections", strong:"Strong", developing:"Developing", review:"Needs review",
  revisionGoal:"REVISION GOAL", day:"Day", noData:"No result yet", back:"Back to dashboard",
  error:"Something went wrong. Please try again.", saved:"Saved to your AI study library.",
  adaptiveReady:"Your adaptive quiz is ready. Opening it now…", retry:"Try again",
 },
 sv: {
  title:"AI Learning Lab", subtitle:"Gör din studiehistorik till ett smartare studiesystem.",
  map:"Kunskapskarta", mapDesc:"Se hur begrepp hänger ihop och var din förståelse brister.",
  adaptive:"Adaptiv övning", adaptiveDesc:"Gör ett diagnostiskt quiz utifrån dina kunskapsluckor.",
  revision:"Smart repetition", revisionDesc:"Skapa ett fokuserat repetitionsschema från ditt studiematerial.",
  source:"Studiematerial", choose:"Välj ett sparat studiepaket", none:"Inga sparade studiepaket ännu. Klistra in anteckningar nedan.",
  notes:"Lägg till anteckningar eller sammanhang (valfritt)", placeholder:"Klistra in anteckningar, ett ämne eller provmål…",
  runMap:"Skapa kunskapskarta", runAdaptive:"Starta adaptivt quiz", runRevision:"Skapa repetitionsplan",
  loading:"Analyserar ditt studiematerial…", empty:"Välj ett studiepaket eller lägg till anteckningar först.",
  mapOverview:"ÄMNESÖVERSIKT", connections:"Samband", strong:"Starkt", developing:"Under utveckling", review:"Behöver repeteras",
  revisionGoal:"REPETITIONS MÅL", day:"Dag", noData:"Inget resultat ännu", back:"Till startsidan",
  error:"Något gick fel. Försök igen.", saved:"Sparat i ditt AI-bibliotek.",
  adaptiveReady:"Ditt adaptiva quiz är klart. Öppnar det nu…", retry:"Försök igen",
 }
};

export default function AILearningLab(){
 const {colors:c}=useTheme();const {language}=useLanguage();const sv=language==="sv";const t=sv?copy.sv:copy.en;
 const params=useLocalSearchParams<{tool?:string}>();const [tool,setTool]=useState<Tool>(params.tool==="adaptive"||params.tool==="revision"?params.tool:"map");
 const [sessions,setSessions]=useState<Session[]>([]);const [selectedId,setSelectedId]=useState("");
 const [extra,setExtra]=useState("");const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const [map,setMap]=useState<KnowledgeMap|null>(null);const [plan,setPlan]=useState<RevisionPlan|null>(null);
 const s=styles(c);
 useEffect(()=>{let alive=true;(async()=>{const saved=await loadStudyData<Session[]>("sessions",[]);if(!alive)return;const rows=Array.isArray(saved)?[...saved].sort((a,b)=>b.createdAt-a.createdAt):[];setSessions(rows);setSelectedId(rows[0]?.id||"");const [oldMap,oldPlan]=await Promise.all([loadStudyData<KnowledgeMap|null>("snapstudy:knowledge-map-active",null),loadStudyData<RevisionPlan|null>("snapstudy:revision-plan-active",null)]);if(alive){setMap(oldMap);setPlan(oldPlan);}})().catch(()=>{});return()=>{alive=false}},[]);
 const selected=useMemo(()=>sessions.find(x=>x.id===selectedId),[sessions,selectedId]);
 async function getContext(){
  const weak=await loadStudyData<any[]>("weakTopics",[]);
  const result=selected?await loadStudyData<any>("session:"+selected.id,null):null;
  const source=[selected?.topic||"",selected?.summary||"",result?.summary||"",...(Array.isArray(result?.flashcards)?result.flashcards.slice(0,40).map((x:any)=>String(x.question||"")+" — "+String(x.answer||"")):[]),...(Array.isArray(result?.quiz)?result.quiz.slice(0,20).map((x:any)=>String(x.question||"")):[])].filter(Boolean).join("\n");
  return {source,weakTopics:Array.isArray(weak)?weak.filter(x=>!x.mastered).slice(0,20):[],topic:selected?.topic||"My study material",language};
 }
 function parseJson(raw:string){
  const cleaned=raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
  const start=cleaned.indexOf("{"),end=cleaned.lastIndexOf("}");
  if(start<0||end<=start)throw new Error("The AI returned an invalid structured result. Try again.");
  return JSON.parse(cleaned.slice(start,end+1));
 }
 async function generate(){
  if(busy)return;setBusy(true);setError("");setNotice("");
  try{
   const context=await getContext();
   const material=[context.source,extra.trim()].filter(Boolean).join("\n\nADDITIONAL NOTES:\n");
   if(material.trim().length<20)throw new Error(t.empty);
   if(tool==="adaptive"){
    const prompt="Create a quiz with exactly 8 questions based on the student's material below. Make it adaptive in spirit: begin with core understanding, then test deeper application and misconceptions. Include 3 or 4 choices per question, exactly one correct choice, and a concise explanation for every choice. Return the interactive SnapStudy quiz action marker and valid JSON only, using the required format.\n\nSTUDY MATERIAL:\n"+material+"\n\nWEAK TOPICS:\n"+JSON.stringify(context.weakTopics);
    const {data,error}=await supabase.functions.invoke("study-chat",{body:{messages:[{role:"user",content:prompt}],context:{language,studyLab:true,topic:context.topic}}});
    if(error)throw error;const answer=String(data?.message||"");const marker="[[SNAPSTUDY_QUIZ]]";const at=answer.indexOf(marker);if(at<0)throw new Error(data?.error||"The AI did not return a quiz. Please try again.");
    const quiz=parseJson(answer.slice(at+marker.length));if(!Array.isArray(quiz.questions)||quiz.questions.length!==8||!quiz.questions.every((q:any)=>typeof q.question==="string"&&Array.isArray(q.choices)&&q.choices.length>=3&&q.choices.filter((x:any)=>x.correct===true).length===1))throw new Error("The generated quiz did not pass validation. Try again.");
    const activity=await saveAIStudyActivity("quiz",quiz);await saveStudyData("snapstudy:ai-quiz-active",{...quiz,activityId:activity.id});setNotice(t.adaptiveReady);router.push("/ai-quiz");return;
   }
   if(tool==="map"){
    const prompt="Create a concise knowledge map from the supplied study material. Return ONLY valid JSON, no markdown. Schema: {title:string,overview:string,nodes:[{id:string,title:string,explanation:string,mastery:'strong'|'developing'|'review',connections:string[]}]} Include 5 to 9 important concepts. Connections must reference other node ids. Use mastery 'review' only for concepts clearly listed in the student's weak topics; use 'developing' for all other concepts unless actual mastery evidence is explicitly supplied. Never infer that a concept is 'strong' from notes alone. Student weak topics: "+JSON.stringify(context.weakTopics)+"\nSTUDY MATERIAL:\n"+material;
    const {data,error}=await supabase.functions.invoke("study-chat",{body:{messages:[{role:"user",content:prompt}],context:{language,studyLab:true,topic:context.topic}}});
    if(error)throw error;const parsed=parseJson(String(data?.message||""));if(!Array.isArray(parsed.nodes)||parsed.nodes.length<3||!parsed.nodes.every((n:any)=>typeof n.title==="string"&&typeof n.explanation==="string"))throw new Error("The knowledge map was incomplete. Try again.");
    const normalized:KnowledgeMap={title:String(parsed.title||context.topic),overview:String(parsed.overview||""),nodes:parsed.nodes.slice(0,10).map((n:any,i:number)=>({id:String(n.id||"concept-"+i),title:n.title,explanation:n.explanation,mastery:["strong","developing","review"].includes(n.mastery)?n.mastery:"developing",connections:Array.isArray(n.connections)?n.connections.map(String):[]}))};
    await saveStudyData("snapstudy:knowledge-map-active",normalized);setMap(normalized);setNotice(t.saved);
   }else{
    const prompt="Create a practical 5-day revision plan using ONLY the supplied study material. Return ONLY valid JSON, no markdown. Schema: {title:string,goal:string,days:[{day:string,focus:string,tasks:string[]}]} Include 3 to 5 short tasks per day, mix active recall, practice questions, and spaced review. Prioritize the student's weak topics but do not invent exam dates or claim a guaranteed grade. Weak topics: "+JSON.stringify(context.weakTopics)+"\nSTUDY MATERIAL:\n"+material;
    const {data,error}=await supabase.functions.invoke("study-chat",{body:{messages:[{role:"user",content:prompt}],context:{language,studyLab:true,topic:context.topic}}});
    if(error)throw error;const parsed=parseJson(String(data?.message||""));if(!Array.isArray(parsed.days)||parsed.days.length<3||!parsed.days.every((d:any)=>typeof d.day==="string"&&typeof d.focus==="string"&&Array.isArray(d.tasks)))throw new Error("The revision plan was incomplete. Try again.");
    const normalized:RevisionPlan={title:String(parsed.title||"5-day revision plan"),goal:String(parsed.goal||""),days:parsed.days.slice(0,7).map((d:any)=>({day:d.day,focus:d.focus,tasks:d.tasks.map(String).slice(0,6)}))};
    await saveStudyData("snapstudy:revision-plan-active",normalized);setPlan(normalized);setNotice(t.saved);
   }
  }catch(e:any){setError(e?.message||t.error);}finally{setBusy(false);}
 }
 const activeMap=map;const activePlan=plan;
 return <SafeAreaView style={s.safe}><View style={s.page}>
  <View style={s.header}><Pressable onPress={()=>router.back()} style={s.back}><Ionicons name="chevron-back" size={21} color={c.text}/></Pressable><View style={{flex:1}}><Text style={s.kicker}>OPENMINDE AI · SNAPSTUDY</Text><Text style={s.title}>{t.title}</Text><Text style={s.subtitle}>{t.subtitle}</Text></View><View style={s.headerIcon}><Ionicons name="sparkles" size={21} color={c.accent}/></View></View>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
   <View style={s.toolGrid}>
    {([{id:"map" as Tool,icon:"git-network-outline",title:t.map,desc:t.mapDesc},{id:"adaptive" as Tool,icon:"analytics-outline",title:t.adaptive,desc:t.adaptiveDesc},{id:"revision" as Tool,icon:"calendar-clear-outline",title:t.revision,desc:t.revisionDesc}]).map((item,i)=><Pressable key={item.id} onPress={()=>{setTool(item.id);setError("");setNotice("");}} style={[s.toolCard,tool===item.id&&s.toolCardActive]}><View style={[s.toolIcon,{backgroundColor:["rgba(32,191,192,.14)","rgba(22,127,166,.14)","rgba(82,121,199,.14)"][i]}]}><Ionicons name={item.icon as any} size={21} color={["#20BFC0","#167FA6","#5279C7"][i]}/></View><Text style={s.toolTitle}>{item.title}</Text><Text style={s.toolDesc}>{item.desc}</Text><View style={s.toolArrow}><Ionicons name={(tool===item.id?"checkmark-circle":"arrow-up-right-box") as any} size={17} color={c.accent}/></View></Pressable>)}
   </View>
   <View style={s.sourceCard}>
    <Text style={s.sectionTitle}>{t.source}</Text><Text style={s.label}>{t.choose}</Text>
    {sessions.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:5}}>{sessions.slice(0,12).map(item=><Pressable key={item.id} onPress={()=>setSelectedId(item.id)} style={[s.sessionChip,selectedId===item.id&&s.sessionChipActive]}><Ionicons name="document-text-outline" size={14} color={selectedId===item.id?c.onAccent:c.muted}/><Text numberOfLines={1} style={[s.sessionChipText,selectedId===item.id&&{color:c.onAccent}]}>{item.topic}</Text></Pressable>)}</ScrollView>:<Text style={s.helper}>{t.none}</Text>}
    <Text style={s.label}>{t.notes}</Text><TextInput value={extra} onChangeText={setExtra} multiline placeholder={t.placeholder} placeholderTextColor={c.subtle} style={s.input}/>
    <Pressable disabled={busy} onPress={generate} style={[s.generate,busy&&{opacity:.6}]}>{busy?<ActivityIndicator color={c.onAccent}/>:<><Ionicons name="sparkles" size={17} color={c.onAccent}/><Text style={s.generateText}>{tool==="map"?t.runMap:tool==="adaptive"?t.runAdaptive:t.runRevision}</Text><Ionicons name="arrow-forward" size={16} color={c.onAccent}/></>}</Pressable>
    {error?<Text style={s.error}>{error}</Text>:null}{notice?<Text style={s.notice}>{notice}</Text>:null}
   </View>
   {tool==="map"&&activeMap?<View style={s.resultCard}><Text style={s.resultKicker}>{t.mapOverview}</Text><Text style={s.resultTitle}>{activeMap.title}</Text><Text style={s.resultBody}>{activeMap.overview}</Text>{activeMap.nodes.map((node,i)=><View key={node.id} style={s.nodeRow}><View style={s.nodeRail}><View style={[s.nodeDot,{backgroundColor:node.mastery==="strong"?"#20BFC0":node.mastery==="review"?"#D69A50":"#167FA6"}]}/>{i<activeMap.nodes.length-1?<View style={s.nodeLine}/>:null}</View><View style={s.nodeContent}><View style={s.nodeHeading}><Text style={s.nodeTitle}>{node.title}</Text><Text style={[s.mastery,{color:node.mastery==="strong"?"#20BFC0":node.mastery==="review"?"#D69A50":"#167FA6"}]}>{node.mastery==="strong"?t.strong:node.mastery==="review"?t.review:t.developing}</Text></View><Text style={s.nodeDesc}>{node.explanation}</Text>{node.connections.length?<Text style={s.connection}>{t.connections}: {node.connections.map((id)=>activeMap.nodes.find((target)=>target.id===id)?.title||id).join(" · ")}</Text>:null}</View></View>)}</View>:null}
   {tool==="revision"&&activePlan?<View style={s.resultCard}><Text style={s.resultKicker}>{t.revisionGoal}</Text><Text style={s.resultTitle}>{activePlan.title}</Text><Text style={s.resultBody}>{activePlan.goal}</Text>{activePlan.days.map((d,i)=><View key={i} style={s.dayCard}><Text style={s.dayLabel}>{t.day} {i+1} · {d.day}</Text><Text style={s.dayFocus}>{d.focus}</Text>{d.tasks.map((task,j)=><View key={j} style={s.taskRow}><Ionicons name="checkbox-outline" size={17} color={c.accent}/><Text style={s.taskText}>{task}</Text></View>)}</View>)}</View>:null}
   <Pressable onPress={()=>router.push("/ai")} style={s.chatLink}><Ionicons name="chatbubbles-outline" size={18} color={c.accent}/><Text style={s.chatLinkText}>{sv?"Öppna SnapStudy AI-chat":"Open SnapStudy AI chat"}</Text><Ionicons name="arrow-forward" size={15} color={c.accent}/></Pressable>
  </ScrollView>
 </View></SafeAreaView>;
}

const styles=(c:any)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},page:{flex:1,backgroundColor:c.bg},header:{minHeight:82,paddingHorizontal:18,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:12,borderBottomWidth:1,borderBottomColor:c.border},back:{width:36,height:36,borderRadius:11,backgroundColor:c.surface,alignItems:"center",justifyContent:"center"},kicker:{fontSize:8,color:c.accent,fontWeight:"900",letterSpacing:1.4},title:{fontSize:22,color:c.text,fontWeight:"900",marginTop:3},subtitle:{fontSize:10,color:c.muted,marginTop:3},headerIcon:{width:42,height:42,borderRadius:14,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},content:{width:"100%",maxWidth:1050,alignSelf:"center",padding:18,paddingBottom:42,gap:16},toolGrid:{flexDirection:"row",flexWrap:"wrap",gap:10},toolCard:{flexGrow:1,flexBasis:210,minWidth:190,minHeight:140,padding:15,borderRadius:18,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,shadowColor:"#0B3550",shadowOpacity:.09,shadowRadius:14,shadowOffset:{width:0,height:7},elevation:3,transform:[{perspective:900},{rotateX:"1deg"}]},toolCardActive:{borderColor:c.accent,backgroundColor:c.accentSoft},toolIcon:{width:40,height:40,borderRadius:13,alignItems:"center",justifyContent:"center",marginBottom:10},toolTitle:{fontSize:13,fontWeight:"900",color:c.text},toolDesc:{fontSize:10,lineHeight:15,color:c.muted,marginTop:5,maxWidth:260},toolArrow:{position:"absolute",right:13,top:13},sourceCard:{padding:17,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},sectionTitle:{fontSize:15,fontWeight:"900",color:c.text},label:{fontSize:10,fontWeight:"800",color:c.muted,marginTop:14,marginBottom:7},helper:{fontSize:11,color:c.subtle,marginTop:7},sessionChip:{maxWidth:210,minHeight:36,paddingHorizontal:11,borderRadius:11,flexDirection:"row",alignItems:"center",gap:6,backgroundColor:c.input,borderWidth:1,borderColor:c.border},sessionChipActive:{backgroundColor:c.accent,borderColor:c.accent},sessionChipText:{fontSize:10,fontWeight:"800",color:c.text,flexShrink:1},input:{minHeight:95,maxHeight:190,padding:13,borderRadius:13,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text,fontSize:12,lineHeight:18,textAlignVertical:"top"},generate:{minHeight:48,paddingHorizontal:15,borderRadius:13,backgroundColor:c.accent,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,marginTop:13},generateText:{fontSize:12,fontWeight:"900",color:c.onAccent},error:{fontSize:11,color:c.danger,marginTop:9},notice:{fontSize:11,color:"#20A080",fontWeight:"800",marginTop:9},resultCard:{padding:18,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},resultKicker:{fontSize:9,fontWeight:"900",letterSpacing:1.2,color:c.accent},resultTitle:{fontSize:20,fontWeight:"900",color:c.text,marginTop:7},resultBody:{fontSize:12,lineHeight:19,color:c.muted,marginTop:7,marginBottom:12},nodeRow:{flexDirection:"row",gap:12,minHeight:76},nodeRail:{width:14,alignItems:"center"},nodeDot:{width:11,height:11,borderRadius:6,marginTop:4},nodeLine:{width:2,flex:1,backgroundColor:c.border,marginTop:3},nodeContent:{flex:1,paddingBottom:17},nodeHeading:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},nodeTitle:{fontSize:13,fontWeight:"900",color:c.text,flex:1},mastery:{fontSize:9,fontWeight:"900"},nodeDesc:{fontSize:11,lineHeight:17,color:c.muted,marginTop:5},connection:{fontSize:9,color:c.accent,marginTop:6},dayCard:{padding:13,borderRadius:13,backgroundColor:c.input,borderWidth:1,borderColor:c.border,marginTop:10},dayLabel:{fontSize:9,fontWeight:"900",color:c.accent,letterSpacing:.6},dayFocus:{fontSize:13,fontWeight:"900",color:c.text,marginTop:5,marginBottom:7},taskRow:{flexDirection:"row",alignItems:"flex-start",gap:8,paddingVertical:5},taskText:{flex:1,fontSize:11,lineHeight:17,color:c.muted},chatLink:{minHeight:48,paddingHorizontal:14,borderRadius:13,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,flexDirection:"row",alignItems:"center",gap:9},chatLinkText:{flex:1,color:c.text,fontSize:11,fontWeight:"800"}
});
