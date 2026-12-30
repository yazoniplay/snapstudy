import { LocalizedText as Text } from "../components/LocalizedText";
import { useCallback, useState } from "react";
import { ActivityIndicator, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "../lib/supabase";
import { deleteStudySession, loadStudyData, saveStudyData } from "../lib/cloud-study-data";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import PlusUpsell from "../components/PlusUpsell";

type Session={id:string;title:string;subject:string|null;created_at:string};

export default function History(){
 const { colors:c } = useTheme(); const s=makeStyles(c); const {t,language}=useLanguage();const sv=language==="sv";
 const [sessions,setSessions]=useState<Session[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [deleting,setDeleting]=useState<Session|null>(null);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const load=useCallback(async()=>{
  setLoading(true);setError("");
  try{
   const {data:user}=await supabase.auth.getUser();if(!user.user){router.replace("/auth");return;}
   const [{data,error},legacySessions]=await Promise.all([
    supabase.from("study_sessions").select("id,title,subject,created_at").order("created_at",{ascending:false}),
    loadStudyData<Array<{id:string;topic:string;summary?:string;createdAt:number}>>("sessions",[])
   ]);
   if(error)throw error;
   const cloudRows=data||[];const cloudIds=new Set(cloudRows.map(item=>item.id));
   const legacyRows=(Array.isArray(legacySessions)?legacySessions:[]).filter(item=>!cloudIds.has(item.id)).map(item=>({id:item.id,title:item.topic,subject:item.topic,created_at:new Date(item.createdAt).toISOString()}));
   setSessions([...cloudRows,...legacyRows].sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime()));
  }catch(e:any){setError(e?.message||t("historyLoadFailed"));}
  finally{setLoading(false);}
 },[]);
 useFocusEffect(useCallback(()=>{void load();},[load]));
 async function confirmDelete(){
  if(!deleting||busy)return;setBusy(true);setNotice("");setError("");
  try{
   await deleteStudySession(deleting.id);
   const saved=await loadStudyData<Array<{id:string;topic:string;summary?:string;createdAt:number}>>("sessions",[]);
   await saveStudyData("sessions",(Array.isArray(saved)?saved:[]).filter(item=>item.id!==deleting.id));
   setSessions(items=>items.filter(item=>item.id!==deleting.id));
   setDeleting(null);setNotice(sv?"Studiepasset har tagits bort.":"Study session deleted.");
  }catch(e:any){setError(e?.message|| (sv?"Kunde inte ta bort studiepasset.":"Could not delete this study session."));}
  finally{setBusy(false);}
 }
 const date=(d:string)=>new Date(d).toLocaleDateString(language==="sv"?"sv-SE":language==="ar"?"ar":"en-US",{month:"short",day:"numeric",year:"numeric"});
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.container}>
  <Pressable onPress={()=>router.replace("/")} style={s.backRow}><Ionicons name="chevron-back" size={17} color={c.muted}/><Text style={s.back}>{t("back")}</Text></Pressable>
  <Text style={s.eyebrow}>{t("libraryLabel")}</Text><Text style={s.title}>{t("historyTitle")}</Text><Text style={s.sub}>{sv?"Öppna eller ta bort sparade studiepass för att hålla ordning.":language==="ar"?"افتح جلسات الدراسة المحفوظة أو احذفها لتنظيم سجلك.":"Open or delete saved study sessions to keep your history organized."}</Text>
  {notice?<View style={s.notice}><Ionicons name="checkmark-circle" size={16} color={c.accent}/><Text style={s.noticeText}>{notice}</Text></View>:null}
  {loading?<View style={s.center}><ActivityIndicator color={c.accent}/></View>:error?<Text style={s.error}>{error}</Text>:sessions.length===0?<View style={s.empty}><View style={s.emptyIcon}><Ionicons name="time-outline" size={22} color={c.accent}/></View><Text style={s.emptyTitle}>{t("emptyHistory")}</Text><Text style={s.emptyText}>{t("emptyHistorySub")}</Text><Pressable style={s.primary} onPress={()=>router.replace("/")}><Text style={s.primaryText}>{t("startStudying")}</Text></Pressable></View>:
   <View style={s.list}>{sessions.map(item=><View key={item.id} style={s.row}><Pressable style={s.openRow} onPress={()=>router.push({pathname:"/study",params:{id:item.id}})}><View style={s.icon}><Ionicons name="document-text-outline" size={18} color={c.accent}/></View><View style={{flex:1,minWidth:0}}><Text style={s.itemTitle} numberOfLines={1}>{item.title}</Text><Text style={s.meta}>{item.subject||t("studySubject")} · {date(item.created_at)}</Text></View><Ionicons name="chevron-forward" size={17} color={c.subtle}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={sv?"Ta bort studiepass":"Delete study session"} onPress={()=>setDeleting(item)} style={s.deleteButton}><Ionicons name="trash-outline" size={17} color={c.danger}/></Pressable></View>)}</View>}
 <PlusUpsell context="history" /></ScrollView>
 <Modal transparent visible={!!deleting} animationType="fade" onRequestClose={()=>!busy&&setDeleting(null)}><View style={s.modalShade}><View style={s.modal}><View style={s.modalIcon}><Ionicons name="trash-outline" size={21} color={c.danger}/></View><Text style={s.modalTitle}>{sv?"Ta bort studiepass?":"Delete this study session?"}</Text><Text style={s.modalBody}>{sv?"Det sparade studiepasset och dess material tas bort från din historik.":"This saved session and its associated study material will be removed from your history. This cannot be undone."}</Text><View style={s.modalActions}><Pressable disabled={busy} onPress={()=>setDeleting(null)} style={s.cancel}><Text style={s.cancelText}>{sv?"Avbryt":"Cancel"}</Text></Pressable><Pressable disabled={busy} onPress={confirmDelete} style={s.confirm}>{busy?<ActivityIndicator color="#FFFFFF"/>:<><Ionicons name="trash-outline" size={15} color="#FFFFFF"/><Text style={s.confirmText}>{sv?"Ta bort":"Delete"}</Text></>}</Pressable></View></View></View></Modal>
 </SafeAreaView>
}
const makeStyles=(c:ThemeColors)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},container:{padding:22,paddingTop:20,paddingBottom:30,gap:5},backRow:{flexDirection:"row",alignItems:"center",gap:4,marginBottom:20},back:{color:c.muted,fontSize:14,fontWeight:"700"},eyebrow:{color:c.accent,fontSize:10,fontWeight:"900",letterSpacing:1.6},title:{color:c.text,fontSize:32,fontWeight:"900",letterSpacing:-1,marginTop:5},sub:{color:c.muted,fontSize:12,lineHeight:19,marginTop:7,marginBottom:19},center:{padding:30,alignItems:"center"},error:{color:c.danger,fontSize:12,lineHeight:19,marginVertical:8},notice:{flexDirection:"row",alignItems:"center",gap:8,padding:12,borderRadius:12,backgroundColor:c.accentSoft,marginBottom:12},noticeText:{color:c.text,fontSize:11,fontWeight:"700"},list:{gap:9},row:{flexDirection:"row",alignItems:"center",gap:8,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:15,padding:9},openRow:{flex:1,minWidth:0,flexDirection:"row",alignItems:"center",gap:11,padding:5},icon:{width:39,height:39,borderRadius:12,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},itemTitle:{color:c.text,fontSize:13,fontWeight:"900"},meta:{color:c.subtle,fontSize:10,marginTop:4},deleteButton:{width:39,height:39,borderRadius:11,backgroundColor:c.input,alignItems:"center",justifyContent:"center"},empty:{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:19,padding:20,marginTop:5,alignItems:"flex-start"},emptyIcon:{width:42,height:42,borderRadius:13,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},emptyTitle:{color:c.text,fontSize:17,fontWeight:"900",marginTop:12},emptyText:{color:c.muted,fontSize:12,lineHeight:19,marginTop:7},primary:{backgroundColor:c.accent,paddingVertical:13,paddingHorizontal:15,borderRadius:12,alignItems:"center",marginTop:15},primaryText:{color:c.onAccent,fontWeight:"900",fontSize:12},modalShade:{flex:1,backgroundColor:"#06172599",alignItems:"center",justifyContent:"center",padding:22},modal:{width:"100%",maxWidth:410,padding:20,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},modalIcon:{width:43,height:43,borderRadius:13,backgroundColor:c.input,alignItems:"center",justifyContent:"center"},modalTitle:{color:c.text,fontSize:18,fontWeight:"900",marginTop:13},modalBody:{color:c.muted,fontSize:12,lineHeight:19,marginTop:7},modalActions:{flexDirection:"row",gap:9,marginTop:18},cancel:{flex:1,padding:12,borderRadius:11,backgroundColor:c.input,alignItems:"center"},cancelText:{color:c.text,fontSize:12,fontWeight:"800"},confirm:{flex:1,padding:12,borderRadius:11,backgroundColor:c.danger,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7},confirmText:{color:"#FFFFFF",fontSize:12,fontWeight:"900"}
});