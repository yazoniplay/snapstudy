import {useState} from "react";
import {ActivityIndicator,Pressable,SafeAreaView,ScrollView,StyleSheet,TextInput,View} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {router} from "expo-router";
import {LocalizedText as Text} from "../components/LocalizedText";
import {loadStudyData} from "../lib/cloud-study-data";
import {supabase} from "../lib/supabase";
import {useTheme} from "../lib/theme";
import {useLanguage} from "../lib/language";

export default function AIAnswerChecker(){
 const {colors:c}=useTheme();const {language}=useLanguage();const sv=language==="sv";
 const [question,setQuestion]=useState(""),[answer,setAnswer]=useState(""),[subject,setSubject]=useState(""),[result,setResult]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const s=styles(c);
 async function check(){
  if(question.trim().length<5||answer.trim().length<5){setError(sv?"Lägg till frågan och ditt eget svar först.":"Add the question and your own attempt first.");return;}
  setBusy(true);setError("");setResult("");
  try{
   const [sessions,weakTopics]=await Promise.all([loadStudyData<any[]>("sessions",[]),loadStudyData<any[]>("weakTopics",[])]);
   const context={language,subject:subject.trim(),recentStudyTopics:(Array.isArray(sessions)?sessions.slice(0,5):[]).map(x=>x.topic),weakTopics:(Array.isArray(weakTopics)?weakTopics.slice(0,8):[]).map(x=>x.topic)};
   const prompt="You are SnapStudy's answer checker. Evaluate the student's own attempt against the question. Be accurate, age-appropriate, constructive, and concise. Do not invent a teacher's rubric or claim certainty where the question is ambiguous. Start with a clear verdict (Correct, Mostly correct, Partly correct, or Needs work). Then give: 1) what they got right, 2) what is missing or inaccurate, 3) a corrected model answer in language appropriate to the student's level, 4) one short follow-up question to check understanding. If this is a school assignment, teach rather than simply doing unrelated work for them. If the student is close, say exactly how to improve. Match the user's language.\n\nSUBJECT: "+(subject.trim()||"Not specified")+"\nQUESTION:\n"+question.trim()+"\n\nSTUDENT'S ANSWER:\n"+answer.trim();
   const {data,error:invokeError}=await supabase.functions.invoke("study-chat",{body:{messages:[{role:"user",content:prompt}],context:{...context,answerChecker:true}}});
   if(invokeError)throw invokeError;
   const message=typeof data?.message==="string"?data.message:typeof data?.reply==="string"?data.reply:"";
   if(!message.trim())throw new Error(sv?"AI gav inget svar. Försök igen.":"The AI returned an empty response. Try again.");
   setResult(message);
  }catch(e:any){setError(e?.message||"Could not check this answer. Try again.");}
  finally{setBusy(false);}
 }
 return <SafeAreaView style={s.safe}><View style={s.page}>
  <View style={s.header}><Pressable onPress={()=>router.back()} style={s.back}><Ionicons name="chevron-back" size={21} color={c.text}/></Pressable><View style={{flex:1}}><Text style={s.kicker}>OPENMINDE AI · SNAPSTUDY</Text><Text style={s.title}>{sv?"AI-svarskontroll":"AI Answer Checker"}</Text><Text style={s.subtitle}>{sv?"Få tydlig feedback på ditt eget svar.":"Get precise feedback on your own attempt."}</Text></View><View style={s.headerIcon}><Ionicons name="checkmark-done-outline" size={22} color={c.accent}/></View></View>
  <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
   <View style={s.intro}><Text style={s.introTitle}>{sv?"Förstå vad som saknas":"Understand what you're missing"}</Text><Text style={s.introText}>{sv?"Skriv in uppgiften och försök själv först. AI:n granskar ditt svar och förklarar hur du kan förbättra det.":"Paste the question and your own attempt. AI checks the reasoning, points out gaps, and shows how to improve."}</Text></View>
   <View style={s.formCard}>
    <Text style={s.label}>{sv?"ÄMNE (VALFRITT)":"SUBJECT (OPTIONAL)"}</Text><TextInput value={subject} onChangeText={setSubject} placeholder={sv?"T.ex. biologi":"e.g. Biology"} placeholderTextColor={c.subtle} style={s.input}/>
    <Text style={s.label}>{sv?"FRÅGA / UPPGIFT":"QUESTION / PROMPT"}</Text><TextInput value={question} onChangeText={setQuestion} multiline placeholder={sv?"Klistra in frågan här…":"Paste the question here…"} placeholderTextColor={c.subtle} style={[s.input,s.multiline]}/>
    <Text style={s.label}>{sv?"DITT SVAR":"YOUR ANSWER"}</Text><TextInput value={answer} onChangeText={setAnswer} multiline placeholder={sv?"Skriv ditt eget försök här…":"Write your own attempt here…"} placeholderTextColor={c.subtle} style={[s.input,s.multiline,s.answerInput]}/>
    {error?<Text style={s.error}>{error}</Text>:null}
    <Pressable onPress={check} disabled={busy} style={[s.submit,busy&&{opacity:.65}]}>{busy?<ActivityIndicator color={c.onAccent}/>:<><Ionicons name="sparkles" size={17} color={c.onAccent}/><Text style={s.submitText}>{sv?"Kontrollera mitt svar":"Check my answer"}</Text><Ionicons name="arrow-forward" size={16} color={c.onAccent}/></>}</Pressable>
   </View>
   {result?<View style={s.resultCard}><View style={s.resultHeader}><View style={s.resultIcon}><Ionicons name="clipboard" size={19} color={c.accent}/></View><View style={{flex:1}}><Text style={s.resultEyebrow}>{sv?"DIN FEEDBACK":"YOUR FEEDBACK"}</Text><Text style={s.resultTitle}>{sv?"Svaranalys":"Answer review"}</Text></View><Pressable onPress={()=>setResult("")} style={s.clear}><Ionicons name="close" size={17} color={c.muted}/></Pressable></View><Text selectable style={s.resultText}>{result}</Text></View>:null}
   <Pressable onPress={()=>router.push("/ai")} style={s.chatLink}><Ionicons name="chatbubbles-outline" size={18} color={c.accent}/><Text style={s.chatText}>{sv?"Öppna AI-chatten":"Open AI chat"}</Text><Ionicons name="arrow-forward" size={15} color={c.accent}/></Pressable>
  </ScrollView>
 </View></SafeAreaView>;
}
const styles=(c:any)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},page:{flex:1,backgroundColor:c.bg},header:{minHeight:82,paddingHorizontal:18,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:12,borderBottomWidth:1,borderBottomColor:c.border},back:{width:36,height:36,borderRadius:11,backgroundColor:c.surface,alignItems:"center",justifyContent:"center"},kicker:{fontSize:8,color:c.accent,fontWeight:"900",letterSpacing:1.4},title:{fontSize:22,color:c.text,fontWeight:"900",marginTop:3},subtitle:{fontSize:10,color:c.muted,marginTop:3},headerIcon:{width:42,height:42,borderRadius:14,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},content:{width:"100%",maxWidth:900,alignSelf:"center",padding:18,paddingBottom:42,gap:15},intro:{padding:17,borderRadius:17,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.accent+"44"},introTitle:{fontSize:15,fontWeight:"900",color:c.text},introText:{fontSize:11,lineHeight:17,color:c.muted,marginTop:6},formCard:{padding:17,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},label:{fontSize:9,fontWeight:"900",letterSpacing:1,color:c.accent,marginTop:12,marginBottom:7},input:{minHeight:44,padding:12,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text,fontSize:12},multiline:{minHeight:105,maxHeight:210,textAlignVertical:"top",lineHeight:18},answerInput:{minHeight:135},submit:{minHeight:49,paddingHorizontal:14,borderRadius:13,backgroundColor:c.accent,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,marginTop:14},submitText:{fontSize:12,fontWeight:"900",color:c.onAccent},error:{fontSize:11,color:c.danger,marginTop:9},resultCard:{padding:17,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.accent+"55"},resultHeader:{flexDirection:"row",alignItems:"center",gap:10,marginBottom:13},resultIcon:{width:39,height:39,borderRadius:12,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},resultEyebrow:{fontSize:8,fontWeight:"900",letterSpacing:1.3,color:c.accent},resultTitle:{fontSize:15,fontWeight:"900",color:c.text,marginTop:3},clear:{width:30,height:30,borderRadius:9,backgroundColor:c.input,alignItems:"center",justifyContent:"center"},resultText:{fontSize:12,lineHeight:20,color:c.text},chatLink:{minHeight:48,paddingHorizontal:14,borderRadius:13,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,flexDirection:"row",alignItems:"center",gap:9},chatText:{flex:1,color:c.text,fontSize:11,fontWeight:"800"}
});