import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, StyleSheet, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { supabase } from "../lib/supabase";
import { useLanguage } from "../lib/language";
import { useTheme } from "../lib/theme";
import { LocalizedText as Text } from "./LocalizedText";
import Mascot from "./Mascot";

type Usage = { plan:"free"|"plus"; creditsUsed:number; creditsLimit:number; resetsAt:string };
export default function DailyAIUsage() {
  const { language } = useLanguage();
  const { colors:c } = useTheme();
  const sv = language === "sv";
  const ar = language === "ar";
  const [usage,setUsage] = useState<Usage|null>(null);
  const [upgradeOpen,setUpgradeOpen] = useState(false);
  const [limitModalShown,setLimitModalShown] = useState(false);
  const popupMotion = useRef(new Animated.Value(0)).current;
  const refreshUsage = useCallback(async () => {
    const { data,error } = await supabase.rpc("get_ai_usage");
    if (!error && data) {
      const next = data as Usage;
      setUsage(next);
      if (next.plan === "free" && next.creditsUsed >= next.creditsLimit) {
        if (!limitModalShown) { setUpgradeOpen(true); setLimitModalShown(true); }
      } else {
        setLimitModalShown(false);
      }
    }
  },[limitModalShown]);
  useEffect(() => {
    if (!upgradeOpen) { popupMotion.setValue(0); return; }
    Animated.spring(popupMotion, { toValue: 1, useNativeDriver: true, damping: 13, stiffness: 175, mass: 0.8 }).start();
  }, [upgradeOpen, popupMotion]);
  useFocusEffect(useCallback(() => { void refreshUsage(); },[refreshUsage]));
  useEffect(() => {
    const timer = setInterval(() => { void refreshUsage(); },10000);
    return () => clearInterval(timer);
  },[refreshUsage]);
  if (!usage) return null;
  const remaining = Math.max(0,usage.creditsLimit-usage.creditsUsed);
  const reset = new Date(usage.resetsAt);
  const resetLabel = Number.isNaN(reset.getTime()) ? "00:00 UTC" : reset.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",timeZone:"UTC"})+" UTC";
  return <>
    <Pressable onPress={() => usage.plan==="free" && remaining===0 ? setUpgradeOpen(true) : router.push("/plus")} style={[styles.wrap,{borderColor:c.border,backgroundColor:c.surfaceAlt}]}>
      <View style={styles.top}><View style={[styles.icon,{backgroundColor:c.accentSoft}]}><Ionicons name="sparkles" size={14} color={c.accent}/></View><View style={{flex:1}}><Text style={[styles.label,{color:c.muted}]}>{sv?"DAGLIGA AI-KREDITER":ar?"رصيد الذكاء الاصطناعي اليومي":"DAILY AI CREDITS"}</Text><Text style={[styles.value,{color:c.text}]}>{remaining} / {usage.creditsLimit} {sv?"kvar idag":ar?"متبقية اليوم":"remaining today"}</Text></View><Ionicons name="chevron-forward" size={15} color={c.subtle}/></View>
      <View style={[styles.track,{backgroundColor:c.border}]}><View style={[styles.fill,{backgroundColor:remaining===0?c.danger:c.accent,width:(Math.min(100,usage.creditsUsed/Math.max(1,usage.creditsLimit)*100)+"%") as any}]}/></View>
      <Text style={[styles.reset,{color:c.subtle}]}>{sv?"Återställs":"Resets"} {resetLabel}</Text>
    </Pressable>
    <Modal visible={upgradeOpen} transparent animationType="fade" onRequestClose={()=>setUpgradeOpen(false)}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={()=>setUpgradeOpen(false)}/>
        <Animated.View style={[styles.modal,{backgroundColor:c.surface,borderColor:c.border,opacity:popupMotion,transform:[{translateY:popupMotion.interpolate({inputRange:[0,1],outputRange:[34,0]})},{scale:popupMotion.interpolate({inputRange:[0,1],outputRange:[0.88,1]})}]}]}>
          <Pressable onPress={()=>setUpgradeOpen(false)} style={styles.close}><Ionicons name="close" size={19} color={c.muted}/></Pressable>
          <View style={styles.mascotStage}><Mascot pose="sad" size={116}/></View>
          <Text style={[styles.modalEyebrow,{color:c.accent}]}>SNAPSTUDY PLUS</Text>
          <Text style={[styles.modalTitle,{color:c.text}]}>{sv?"Dina AI-krediter är slut":ar?"انتهى رصيد الذكاء الاصطناعي":"You're out of AI credits"}</Text>
          <Text style={[styles.modalBody,{color:c.muted}]}>{sv?"Du har använt dagens fem gratis AI-krediter. De återställs vid midnatt UTC. Uppgradera för högre dagliga gränser.":ar?"لقد استخدمت رصيدك المجاني اليومي. يتجدد عند منتصف الليل UTC. قم بالترقية للحصول على حدود يومية أعلى.":"You've used today's five free AI credits. They reset at midnight UTC. Upgrade for a much higher daily allowance."}</Text>
          <View style={[styles.creditLine,{backgroundColor:c.surfaceAlt,borderColor:c.border}]}><Text style={[styles.creditLabel,{color:c.muted}]}>{sv?"Nästa återställning":"Next reset"}</Text><Text style={[styles.creditValue,{color:c.text}]}>{resetLabel}</Text></View>
          <Pressable style={[styles.primary,{backgroundColor:c.accent}]} onPress={()=>{setUpgradeOpen(false);router.push("/plus");}}><Text style={[styles.primaryText,{color:c.onAccent}]}>{sv?"Uppgradera till SnapStudy Plus":ar?"الترقية إلى SnapStudy Plus":"Upgrade to SnapStudy Plus"}</Text><Ionicons name="arrow-forward" size={17} color={c.onAccent}/></Pressable>
          <Pressable style={styles.secondary} onPress={()=>setUpgradeOpen(false)}><Text style={[styles.secondaryText,{color:c.muted}]}>{sv?"Inte nu":ar?"ليس الآن":"Not now"}</Text></Pressable>
        </Animated.View>
      </View>
    </Modal>
  </>;
}
const styles=StyleSheet.create({
 wrap:{marginHorizontal:10,marginTop:10,marginBottom:8,padding:11,borderRadius:13,borderWidth:1},
 top:{flexDirection:"row",alignItems:"center",gap:9},icon:{width:29,height:29,borderRadius:9,alignItems:"center",justifyContent:"center"},label:{fontSize:8,fontWeight:"900",letterSpacing:1},value:{fontSize:11,fontWeight:"900",marginTop:3},
 track:{height:4,borderRadius:5,overflow:"hidden",marginTop:10},fill:{height:4,borderRadius:5},reset:{fontSize:8,fontWeight:"700",marginTop:7},
 overlay:{flex:1,backgroundColor:"rgba(4,17,29,.62)",justifyContent:"center",alignItems:"center",padding:22},modal:{width:"100%",maxWidth:420,borderRadius:24,borderWidth:1,padding:23,alignItems:"center",shadowColor:"#001829",shadowOpacity:.2,shadowRadius:28,shadowOffset:{width:0,height:12},elevation:12},close:{position:"absolute",right:13,top:13,width:34,height:34,borderRadius:11,alignItems:"center",justifyContent:"center"},mascotStage:{width:138,height:128,alignItems:"center",justifyContent:"center",marginTop:5,marginBottom:8},modalEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1.7},modalTitle:{fontSize:22,fontWeight:"900",letterSpacing:-.6,textAlign:"center",marginTop:8},modalBody:{fontSize:13,lineHeight:20,textAlign:"center",marginTop:9},creditLine:{width:"100%",borderWidth:1,borderRadius:12,padding:12,marginTop:18,flexDirection:"row",justifyContent:"space-between"},creditLabel:{fontSize:11,fontWeight:"700"},creditValue:{fontSize:11,fontWeight:"900"},primary:{width:"100%",minHeight:49,borderRadius:13,marginTop:15,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9},primaryText:{fontSize:12,fontWeight:"900"},secondary:{padding:12,marginTop:3},secondaryText:{fontSize:11,fontWeight:"800"}
});