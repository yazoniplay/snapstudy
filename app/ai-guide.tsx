import {useEffect,useState} from "react";
import {ActivityIndicator,Pressable,SafeAreaView,ScrollView,StyleSheet,View} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {router} from "expo-router";
import {LocalizedText as Text} from "../components/LocalizedText";
import MarkdownText from "../components/MarkdownText";
import {loadStudyData} from "../lib/cloud-study-data";
import {useTheme} from "../lib/theme";
import { useLanguage } from "../lib/language";
import { tr } from "../lib/i18n/translate";
type Guide={title:string;sections:{heading:string;body:string}[]};
export default function AIStudyGuide(){
 const {colors:c}=useTheme();const {language}=useLanguage();const sv=language==="sv";const s=styles(c);
 const [guide,setGuide]=useState<Guide|null>(null);const [loading,setLoading]=useState(true);
 useEffect(()=>{let alive=true;loadStudyData<Guide|null>("snapstudy:ai-guide-active",null).then(g=>{if(alive)setGuide(g)}).catch(()=>{}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[]);
 if(loading)return <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator color={c.accent}/><Text style={s.muted}>{tr("Loading study guide…")}</Text></View></SafeAreaView>;
 if(!guide||!guide.sections?.length)return <SafeAreaView style={s.safe}><View style={s.center}><Text style={s.title}>{tr("No guide found")}</Text><Pressable style={s.primary} onPress={()=>router.replace("/ai")}><Text style={s.primaryText}>{tr("Back to SnapStudy AI")}</Text></Pressable></View></SafeAreaView>;
 return <SafeAreaView style={s.safe}><View style={s.app}><View style={s.top}><Pressable onPress={()=>router.replace("/ai-activities")} style={s.icon}><Ionicons name="chevron-back" size={22} color={c.text}/></Pressable><View style={{flex:1}}><Text style={s.kicker}>{tr("STUDY GUIDE")}</Text><Text style={s.topTitle}>{guide.title}</Text></View><Pressable onPress={()=>router.replace("/ai")} style={s.icon}><Ionicons name="sparkles" size={20} color={c.accent}/></Pressable></View><ScrollView contentContainerStyle={s.content}>{guide.sections.map((section,i)=><View key={i} style={s.section}><Text style={s.sectionTitle}>{section.heading}</Text><MarkdownText>{section.body}</MarkdownText></View>)}<View style={s.tip}><Ionicons name="bulb-outline" size={20} color={c.accent}/><Text style={s.tipText}>{tr("Study actively: close the guide and try to explain each section from memory.")}</Text></View><Pressable style={s.primary} onPress={()=>router.push("/ai")}><Text style={s.primaryText}>{tr("Ask AI to quiz me")}</Text><Ionicons name="arrow-forward" size={16} color={c.onAccent}/></Pressable></ScrollView></View></SafeAreaView>;
}
const styles=(c:any)=>StyleSheet.create({safe:{flex:1,backgroundColor:c.bg},app:{flex:1,backgroundColor:c.bg},top:{minHeight:70,borderBottomWidth:1,borderBottomColor:c.border,flexDirection:"row",alignItems:"center",paddingHorizontal:15,gap:11},icon:{width:38,height:38,borderRadius:12,backgroundColor:c.surface,alignItems:"center",justifyContent:"center"},kicker:{color:c.accent,fontSize:8,fontWeight:"900",letterSpacing:1.4},topTitle:{color:c.text,fontSize:15,fontWeight:"900",marginTop:3},content:{width:"100%",maxWidth:760,alignSelf:"center",padding:18,paddingBottom:40,gap:13},section:{padding:17,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,gap:10},sectionTitle:{color:c.text,fontSize:18,fontWeight:"900"},tip:{padding:14,borderRadius:14,backgroundColor:c.accentSoft,flexDirection:"row",alignItems:"flex-start",gap:10},tipText:{flex:1,color:c.text,fontSize:12,lineHeight:19},primary:{minHeight:50,backgroundColor:c.accent,borderRadius:13,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8,paddingHorizontal:18,marginTop:7},primaryText:{color:c.onAccent,fontSize:13,fontWeight:"900"},center:{flex:1,alignItems:"center",justifyContent:"center",gap:14},title:{color:c.text,fontSize:25,fontWeight:"900",textAlign:"center"},muted:{color:c.muted,fontSize:12,marginTop:4}});
