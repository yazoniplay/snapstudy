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
import DailyAIUsage from "../components/DailyAIUsage";

type Session = { id:string; topic:string; summary?:string; createdAt:number };
type Tool = "map" | "adaptive" | "revision";
type MapNode = { id:string; title:string; explanation:string; parentId?:string|null; mastery:"strong"|"developing"|"review"; badge:"Weak spot"|"Key takeaway"; connections:string[] };
type KnowledgeMap = { title:string; overview:string; nodes:MapNode[] };
type RevisionBlock = { durationMinutes:15|20; activity:string; studySetId:string|null };
type RevisionPlan = { title:string; goal:string; examDate?:string; days:{day:string;focus:string;blocks?:RevisionBlock[];tasks?:string[]}[] };

const copy = {
 en: {
  title:"AI Learning Lab", subtitle:"Turn your study history into a smarter learning system.",
  map:"Knowledge map", mapDesc:"See how concepts connect and where your understanding is weak.",
  adaptive:"Adaptive practice", adaptiveDesc:"Get a diagnostic quiz that adjusts to your knowledge gaps.",
  revision:"Smart revision", revisionDesc:"Build a focused revision schedule from your study material.",
  source:"Study material", choose:"Choose a saved study set", none:"No saved study sets yet. Paste your notes below.",
  notes:"Add notes or extra context (optional)", placeholder:"Paste class notes, a topic, or exam objectives…", examDate:"Exam date", examDatePlaceholder:"YYYY-MM-DD", revisionNeedsDate:"Enter your exam date to build a day-by-day plan.", revisionNeedsSet:"Choose a saved study set so each revision block can open its material.", reading:"Reading your study set", extracting:"Extracting key concepts", building:"Building your learning tool", validating:"Checking the structured result",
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
  notes:"Lägg till anteckningar eller sammanhang (valfritt)", placeholder:"Klistra in anteckningar, ett ämne eller provmål…", examDate:"Provdatum", examDatePlaceholder:"ÅÅÅÅ-MM-DD", revisionNeedsDate:"Ange provdatum för att skapa ett schema dag för dag.", revisionNeedsSet:"Välj ett sparat studiepaket så att varje repetitionspass kan öppna materialet.", reading:"Läser ditt studiepaket", extracting:"Hämtar viktiga begrepp", building:"Bygger ditt studieverktyg", validating:"Kontrollerar resultatet",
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
 const [extra,setExtra]=useState("");const [examDate,setExamDate]=useState("");const [busy,setBusy]=useState(false);const [progressIndex,setProgressIndex]=useState(0);const [error,setError]=useState("");const [notice,setNotice]=useState("");
 const [map,setMap]=useState<KnowledgeMap|null>(null);const [plan,setPlan]=useState<RevisionPlan|null>(null);
 const s=styles(c);
 const progressLabels=[t.reading,t.extracting,t.building,t.validating];
 useEffect(()=>{if(!busy){setProgressIndex(0);return;}const timer=setInterval(()=>setProgressIndex(v=>Math.min(3,v+1)),1800);return()=>clearInterval(timer);},[busy]);
 useEffect(()=>{let alive=true;(async()=>{const saved=await loadStudyData<Session[]>("sessions",[]);if(!alive)return;const rows=Array.isArray(saved)?[...saved].sort((a,b)=>b.createdAt-a.createdAt):[];setSessions(rows);setSelectedId(rows[0]?.id||"");const [oldMap,oldPlan]=await Promise.all([loadStudyData<KnowledgeMap|null>("snapstudy:knowledge-map-active",null),loadStudyData<RevisionPlan|null>("snapstudy:revision-plan-active",null)]);if(alive){setMap(oldMap);setPlan(oldPlan);}})().catch(()=>{});return()=>{alive=false}},[]);
 const selected=useMemo(()=>sessions.find(x=>x.id===selectedId),[sessions,selectedId]);
 async function getContext(){
  const weak=await loadStudyData<any[]>("weakTopics",[]);
  const result=selected?await loadStudyData<any>("session:"+selected.id,null):null;
  const source=[selected?.topic||"",selected?.summary||"",result?.summary||"",...(Array.isArray(result?.flashcards)?result.flashcards.slice(0,40).map((x:any)=>String(x.question||"")+" — "+String(x.answer||"")):[]),...(Array.isArray(result?.quiz)?result.quiz.slice(0,20).map((x:any)=>String(x.question||"")):[])].filter(Boolean).join("\n");
  return {source,weakTopics:Array.isArray(weak)?weak.filter(x=>!x.mastered).slice(0,20):[],topic:selected?.topic||"My study material",language,studySetId:selected?.id||null};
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
    const prompt="Return ONLY valid JSON with schema {title:string,questions:[{id:string,question:string,choices:[{label:string,correct:boolean,explanation:string},{label:string,correct:boolean,explanation:string},{label:string,correct:boolean,explanation:string},{label:string,correct:boolean,explanation:string}],difficulty:'foundation'|'core'|'challenge',hints:string[],topic:string}]}. Create exactly 12 diagnostic questions in the dominant language of the supplied notes: 4 foundation, 4 core and 4 challenge. Order them from foundation to challenge. Every question must have exactly four choices and exactly one correct choice; every choice needs a concise explanation. Include two progressive hints per question that guide reasoning without revealing the answer. Cover the full source, use plausible distractors, and never invent facts. The quiz app will select harder questions after correct answers and simpler questions after incorrect answers.\n\nSTUDY MATERIAL:\n"+material+"\n\nWEAK TOPICS:\n"+JSON.stringify(context.weakTopics);
    const {data,error}=await supabase.functions.invoke("study-chat",{body:{messages:[{role:"user",content:prompt}],context:{language,studyLab:true,topic:context.topic}}});
    if(error)throw error;const quiz=parseJson(String(data?.message||""));if(!Array.isArray(quiz.questions)||quiz.questions.length!==12||!quiz.questions.every((q:any)=>typeof q.question==="string"&&Array.isArray(q.choices)&&q.choices.length===4&&q.choices.filter((x:any)=>x.correct===true).length===1&&["foundation","core","challenge"].includes(q.difficulty)&&Array.isArray(q.hints)&&q.hints.length>=2))throw new Error("The generated adaptive quiz did not pass schema validation. Try again.");
    const activity=await saveAIStudyActivity("quiz",quiz);await saveStudyData("snapstudy:ai-quiz-active",{...quiz,activityId:activity.id});setNotice(t.adaptiveReady);router.push("/ai-quiz");return;
   }
   if(tool==="map"){
    const prompt="Return ONLY valid JSON with schema {title:string,overview:string,nodes:[{id:string,title:string,explanation:string,parentId:string|null,mastery:'strong'|'developing'|'review',badge:'Weak spot'|'Key takeaway',connections:string[]} ]}. Build a visual hierarchy with 1-3 main parent concepts and child subtopics. parentId must reference an existing node id or be null. connections must reference existing node ids and represent meaningful relationships. Every concept must have a badge: use 'Weak spot' for concepts in the supplied weak-topic list, otherwise 'Key takeaway'. Never claim mastery from notes alone; use 'developing' unless actual performance evidence exists. Use the dominant language of the source notes throughout. Include 6-12 concepts and avoid duplicate nodes. Student weak topics: "+JSON.stringify(context.weakTopics)+"\nSTUDY MATERIAL:\n"+material;
    const {data,error}=await supabase.functions.invoke("study-chat",{body:{messages:[{role:"user",content:prompt}],context:{language,studyLab:true,topic:context.topic}}});
    if(error)throw error;const parsed=parseJson(String(data?.message||""));if(!Array.isArray(parsed.nodes)||parsed.nodes.length<6||parsed.nodes.length>12||!parsed.nodes.every((n:any)=>typeof n.id==="string"&&typeof n.title==="string"&&typeof n.explanation==="string"&&["Weak spot","Key takeaway"].includes(n.badge)))throw new Error("The knowledge map was incomplete or invalid. Try again.");
    const ids=new Set(parsed.nodes.map((n:any)=>n.id));if(parsed.nodes.some((n:any)=>n.parentId&&!ids.has(n.parentId)||!Array.isArray(n.connections)||n.connections.some((id:string)=>!ids.has(id))))throw new Error("The knowledge map contains a broken node connection. Try again.");
    const normalized:KnowledgeMap={title:String(parsed.title||context.topic),overview:String(parsed.overview||""),nodes:parsed.nodes.map((n:any,i:number)=>({id:n.id||"concept-"+i,title:n.title,explanation:n.explanation,parentId:n.parentId||null,badge:n.badge,mastery:["strong","developing","review"].includes(n.mastery)?n.mastery:"developing",connections:n.connections}))};
    await saveStudyData("snapstudy:knowledge-map-active",normalized);setMap(normalized);setNotice(t.saved);
   }else{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(examDate)||new Date(examDate+"T23:59:59Z").getTime()<=Date.now())throw new Error(t.revisionNeedsDate);
    if(!context.studySetId)throw new Error(t.revisionNeedsSet);
    const prompt="Create a day-by-day revision schedule from tomorrow through the exam date "+examDate+". Return ONLY valid JSON with schema {title:string,goal:string,examDate:string,days:[{day:string,focus:string,blocks:[{durationMinutes:15|20,activity:string,studySetId:string}]}]}. Every day must have 2-4 actionable active-study blocks, each exactly 15 or 20 minutes. Mix retrieval practice, explaining from memory, targeted practice, spaced review and short self-tests. Every block's studySetId MUST equal "+JSON.stringify(context.studySetId)+" so the app can open the saved set directly. Keep each activity specific and doable, prioritize these weak topics: "+JSON.stringify(context.weakTopics)+". Use only the study material; don't invent exam topics or promise a grade. Use the dominant language of the notes for all student-facing text.\nSTUDY MATERIAL:\n"+material;
    const {data,error}=await supabase.functions.invoke("study-chat",{body:{messages:[{role:"user",content:prompt}],context:{language,studyLab:true,topic:context.topic}}});
    if(error)throw error;const parsed=parseJson(String(data?.message||""));if(!Array.isArray(parsed.days)||parsed.days.length<1||!parsed.days.every((d:any)=>typeof d.day==="string"&&typeof d.focus==="string"&&Array.isArray(d.blocks)&&d.blocks.length>=2&&d.blocks.every((b:any)=>[15,20].includes(b.durationMinutes)&&typeof b.activity==="string"&&b.studySetId===context.studySetId)))throw new Error("The revision schedule did not pass validation. Try again.");
    const normalized:RevisionPlan={title:String(parsed.title||"Revision plan"),goal:String(parsed.goal||""),examDate,days:parsed.days.map((d:any)=>({day:d.day,focus:d.focus,blocks:d.blocks.map((b:any)=>({durationMinutes:b.durationMinutes,activity:b.activity,studySetId:b.studySetId}))}))};
    await saveStudyData("snapstudy:revision-plan-active",normalized);setPlan(normalized);setNotice(t.saved);
   }
  }catch(e:any){setError(e?.message||t.error);}finally{setBusy(false);}
 }
 const activeMap=map;const activePlan=plan;
 return <SafeAreaView style={s.safe}><View style={s.page}><DailyAIUsage />
  <View style={s.header}><Pressable onPress={()=>router.back()} style={s.back}><Ionicons name="chevron-back" size={21} color={c.text}/></Pressable><View style={{flex:1}}><Text style={s.kicker}>OPENMINDE AI · SNAPSTUDY</Text><Text style={s.title}>{t.title}</Text><Text style={s.subtitle}>{t.subtitle}</Text></View><View style={s.headerIcon}><Ionicons name="sparkles" size={21} color={c.accent}/></View></View>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
   <View style={s.toolGrid}>
    {([{id:"map" as Tool,icon:"git-network-outline",title:t.map,desc:t.mapDesc},{id:"adaptive" as Tool,icon:"analytics-outline",title:t.adaptive,desc:t.adaptiveDesc},{id:"revision" as Tool,icon:"calendar-clear-outline",title:t.revision,desc:t.revisionDesc}]).map((item,i)=><Pressable key={item.id} onPress={()=>{setTool(item.id);setError("");setNotice("");}} style={[s.toolCard,tool===item.id&&s.toolCardActive]}><View style={[s.toolIcon,{backgroundColor:["rgba(32,191,192,.14)","rgba(22,127,166,.14)","rgba(82,121,199,.14)"][i]}]}><Ionicons name={item.icon as any} size={21} color={["#20BFC0","#167FA6","#5279C7"][i]}/></View><Text style={s.toolTitle}>{item.title}</Text><Text style={s.toolDesc}>{item.desc}</Text><View style={s.toolArrow}><Ionicons name={(tool===item.id?"checkmark-circle":"arrow-up-right-box") as any} size={17} color={c.accent}/></View></Pressable>)}
   </View>
   <View style={s.sourceCard}>
    <Text style={s.sectionTitle}>{t.source}</Text><Text style={s.label}>{t.choose}</Text>
    {sessions.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:5}}>{sessions.slice(0,12).map(item=><Pressable key={item.id} onPress={()=>setSelectedId(item.id)} style={[s.sessionChip,selectedId===item.id&&s.sessionChipActive]}><Ionicons name="document-text-outline" size={14} color={selectedId===item.id?c.onAccent:c.muted}/><Text numberOfLines={1} style={[s.sessionChipText,selectedId===item.id&&{color:c.onAccent}]}>{item.topic}</Text></Pressable>)}</ScrollView>:<Text style={s.helper}>{t.none}</Text>}
    <Text style={s.label}>{t.notes}</Text><TextInput value={extra} onChangeText={setExtra} multiline placeholder={t.placeholder} placeholderTextColor={c.subtle} style={s.input}/>
    {tool==="revision"?<><Text style={s.label}>{t.examDate}</Text><TextInput value={examDate} onChangeText={setExamDate} placeholder={t.examDatePlaceholder} placeholderTextColor={c.subtle} autoCapitalize="none" style={[s.input,{minHeight:46,maxHeight:46}]}/></>:null}
    <Pressable disabled={busy} onPress={generate} style={[s.generate,busy&&{opacity:.6}]}>{busy?<ActivityIndicator color={c.onAccent}/>:<><Ionicons name="sparkles" size={17} color={c.onAccent}/><Text style={s.generateText}>{tool==="map"?t.runMap:tool==="adaptive"?t.runAdaptive:t.runRevision}</Text><Ionicons name="arrow-forward" size={16} color={c.onAccent}/></>}</Pressable>
    {busy?<View style={s.progressCard}>{progressLabels.map((label,i)=><View key={label} style={s.progressRow}><Ionicons name={i<progressIndex?"checkmark-circle":i===progressIndex?"sync-circle":"ellipse-outline"} size={16} color={i<=progressIndex?c.accent:c.subtle}/><Text style={[s.progressText,{color:i<=progressIndex?c.text:c.subtle}]}>{label}</Text></View>)}</View>:null}
    {error?<View><Text style={s.error}>{error}</Text><Pressable onPress={()=>void generate()} style={s.retry}><Ionicons name="refresh" size={15} color={c.accent}/><Text style={s.retryText}>{t.retry}</Text></Pressable></View>:null}{notice?<Text style={s.notice}>{notice}</Text>:null}
   </View>
   {tool==="map"&&activeMap?<View style={s.resultCard}><Text style={s.resultKicker}>{t.mapOverview}</Text><Text style={s.resultTitle}>{activeMap.title}</Text><Text style={s.resultBody}>{activeMap.overview}</Text>{activeMap.nodes.map((node,i)=><View key={node.id} style={[s.nodeRow,node.parentId&&{marginLeft:18,borderLeftWidth:2,borderLeftColor:c.border,paddingLeft:12}]}><View style={s.nodeRail}><View style={[s.nodeDot,{backgroundColor:node.mastery==="strong"?"#20BFC0":node.mastery==="review"?"#D69A50":"#167FA6"}]}/>{i<activeMap.nodes.length-1?<View style={s.nodeLine}/>:null}</View><View style={s.nodeContent}><View style={s.nodeHeading}><Text style={s.nodeTitle}>{node.title}</Text><Text style={[s.mastery,{color:node.badge==="Weak spot"?"#D69A50":"#167FA6"}]}>{node.badge==="Weak spot"?(sv?"Svag punkt":"Weak spot"):(sv?"Viktig insikt":"Key takeaway")}</Text></View><Text style={s.nodeDesc}>{node.explanation}</Text>{node.connections.length?<View style={s.connectionWrap}><Text style={s.connection}>{t.connections}</Text><View style={s.connectionChips}>{node.connections.map((id)=><View key={id} style={s.connectionPill}><Ionicons name="git-branch-outline" size={11} color={c.accent}/><Text style={s.connectionPillText}>{activeMap.nodes.find((target)=>target.id===id)?.title||id}</Text></View>)}</View></View>:null}</View></View>)}</View>:null}
   {tool==="revision"&&activePlan?<View style={s.resultCard}><Text style={s.resultKicker}>{t.revisionGoal}</Text><Text style={s.resultTitle}>{activePlan.title}</Text><Text style={s.resultBody}>{activePlan.goal}</Text>{activePlan.days.map((d,i)=><View key={i} style={s.dayCard}><Text style={s.dayLabel}>{t.day} {i+1} · {d.day}</Text><Text style={s.dayFocus}>{d.focus}</Text>{(d.blocks||[]).map((block,j)=><Pressable key={j} onPress={()=>block.studySetId&&router.push({pathname:"/study",params:{id:block.studySetId}})} style={s.taskRow}><Ionicons name="time-outline" size={17} color={c.accent}/><View style={{flex:1}}><Text style={s.taskText}>{block.activity}</Text><Text style={s.blockMeta}>{block.durationMinutes} min · {sv?"Öppna studiepaket":"Open study set"}</Text></View><Ionicons name="arrow-up-right-box" size={15} color={c.accent}/></Pressable>)}{(d.tasks||[]).map((task,j)=><View key={"task-"+j} style={s.taskRow}><Ionicons name="checkbox-outline" size={17} color={c.accent}/><Text style={s.taskText}>{task}</Text></View>)}</View>)}</View>:null}
   <Pressable onPress={()=>router.push("/ai")} style={s.chatLink}><Ionicons name="chatbubbles-outline" size={18} color={c.accent}/><Text style={s.chatLinkText}>{sv?"Öppna SnapStudy AI-chat":"Open SnapStudy AI chat"}</Text><Ionicons name="arrow-forward" size={15} color={c.accent}/></Pressable>
  </ScrollView>
 </View></SafeAreaView>;
}

const styles=(c:any)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},page:{flex:1,backgroundColor:c.bg},header:{minHeight:82,paddingHorizontal:18,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:12,borderBottomWidth:1,borderBottomColor:c.border},back:{width:36,height:36,borderRadius:11,backgroundColor:c.surface,alignItems:"center",justifyContent:"center"},kicker:{fontSize:8,color:c.accent,fontWeight:"900",letterSpacing:1.4},title:{fontSize:22,color:c.text,fontWeight:"900",marginTop:3},subtitle:{fontSize:10,color:c.muted,marginTop:3},headerIcon:{width:42,height:42,borderRadius:14,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},content:{width:"100%",maxWidth:1050,alignSelf:"center",padding:18,paddingBottom:42,gap:16},toolGrid:{flexDirection:"row",flexWrap:"wrap",gap:10},toolCard:{flexGrow:1,flexBasis:210,minWidth:190,minHeight:140,padding:15,borderRadius:18,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,shadowColor:"#0B3550",shadowOpacity:.09,shadowRadius:14,shadowOffset:{width:0,height:7},elevation:3,transform:[{perspective:900},{rotateX:"1deg"}]},toolCardActive:{borderColor:c.accent,backgroundColor:c.accentSoft},toolIcon:{width:40,height:40,borderRadius:13,alignItems:"center",justifyContent:"center",marginBottom:10},toolTitle:{fontSize:13,fontWeight:"900",color:c.text},toolDesc:{fontSize:10,lineHeight:15,color:c.muted,marginTop:5,maxWidth:260},toolArrow:{position:"absolute",right:13,top:13},sourceCard:{padding:17,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},sectionTitle:{fontSize:15,fontWeight:"900",color:c.text},label:{fontSize:10,fontWeight:"800",color:c.muted,marginTop:14,marginBottom:7},helper:{fontSize:11,color:c.subtle,marginTop:7},sessionChip:{maxWidth:210,minHeight:36,paddingHorizontal:11,borderRadius:11,flexDirection:"row",alignItems:"center",gap:6,backgroundColor:c.input,borderWidth:1,borderColor:c.border},sessionChipActive:{backgroundColor:c.accent,borderColor:c.accent},sessionChipText:{fontSize:10,fontWeight:"800",color:c.text,flexShrink:1},input:{minHeight:95,maxHeight:190,padding:13,borderRadius:13,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text,fontSize:12,lineHeight:18,textAlignVertical:"top"},generate:{minHeight:48,paddingHorizontal:15,borderRadius:13,backgroundColor:c.accent,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,marginTop:13},generateText:{fontSize:12,fontWeight:"900",color:c.onAccent},progressCard:{marginTop:13,padding:12,borderRadius:12,backgroundColor:c.input,borderWidth:1,borderColor:c.border,gap:9},progressRow:{flexDirection:"row",alignItems:"center",gap:9},progressText:{fontSize:11,fontWeight:"700"},retry:{flexDirection:"row",alignItems:"center",gap:7,alignSelf:"flex-start",paddingVertical:9,paddingHorizontal:12,borderRadius:10,backgroundColor:c.accentSoft,marginTop:7},retryText:{color:c.accent,fontSize:11,fontWeight:"900"},blockMeta:{color:c.muted,fontSize:9,fontWeight:"800",marginTop:3},error:{fontSize:11,color:c.danger,marginTop:9},notice:{fontSize:11,color:"#20A080",fontWeight:"800",marginTop:9},resultCard:{padding:18,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},resultKicker:{fontSize:9,fontWeight:"900",letterSpacing:1.2,color:c.accent},resultTitle:{fontSize:20,fontWeight:"900",color:c.text,marginTop:7},resultBody:{fontSize:12,lineHeight:19,color:c.muted,marginTop:7,marginBottom:12},nodeRow:{flexDirection:"row",gap:12,minHeight:76},nodeRail:{width:14,alignItems:"center"},nodeDot:{width:11,height:11,borderRadius:6,marginTop:4},nodeLine:{width:2,flex:1,backgroundColor:c.border,marginTop:3},nodeContent:{flex:1,paddingBottom:17},nodeHeading:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},nodeTitle:{fontSize:13,fontWeight:"900",color:c.text,flex:1},mastery:{fontSize:9,fontWeight:"900"},nodeDesc:{fontSize:11,lineHeight:17,color:c.muted,marginTop:5},connection:{fontSize:8,color:c.subtle,fontWeight:"900",textTransform:"uppercase",letterSpacing:.8,marginTop:7},connectionWrap:{gap:5},connectionChips:{flexDirection:"row",flexWrap:"wrap",gap:5},connectionPill:{flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:8,paddingVertical:5,borderRadius:8,borderWidth:1,borderColor:c.border,backgroundColor:c.input},connectionPillText:{fontSize:9,fontWeight:"800",color:c.text},dayCard:{padding:13,borderRadius:13,backgroundColor:c.input,borderWidth:1,borderColor:c.border,marginTop:10},dayLabel:{fontSize:9,fontWeight:"900",color:c.accent,letterSpacing:.6},dayFocus:{fontSize:13,fontWeight:"900",color:c.text,marginTop:5,marginBottom:7},taskRow:{flexDirection:"row",alignItems:"flex-start",gap:8,paddingVertical:5},taskText:{flex:1,fontSize:11,lineHeight:17,color:c.muted},chatLink:{minHeight:48,paddingHorizontal:14,borderRadius:13,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,flexDirection:"row",alignItems:"center",gap:9},chatLinkText:{flex:1,color:c.text,fontSize:11,fontWeight:"800"}
});
