import { LocalizedText as Text } from "./LocalizedText";
import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, View, useWindowDimensions } from "react-native";
import SpringPressable from "./SpringPressable";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, usePathname } from "expo-router";

import { springTo, useReducedMotion } from "../lib/motion";
import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { tr } from "../lib/i18n/translate";
import GlassSurface from "./GlassSurface";
export default function BottomNav({ safeBottom = 0 }: { safeBottom?: number }){
 const { colors:c } = useTheme(); const {width}=useWindowDimensions(); const compact=width<820; const s=makeStyles(c,compact,safeBottom); const {t,language}=useLanguage(); const sv=language==="sv";
 const path=usePathname();
 const studyRoutes=["/study-hub","/study","/focus","/planner","/progress","/weak-topics","/library"];
 const friendsRoutes=["/friends","/chat"];
 const fullItems=[["/","home-outline","home"],["/study-hub","book-outline","studyHub"],["/ai","sparkles-outline","AI"],["/history","albums-outline","history"],["/friends","people-outline","friends"],["/leaderboard","trophy-outline","ranks"],["/account","person-circle-outline","account"]] as const;
 const mobileItems=[["/","home-outline","home"],["/library","albums-outline","library"],["/ai-lab","sparkles-outline","AI"],["/progress","stats-chart-outline","progress"],["/account","person-circle-outline","account"]] as const;
 const items=compact?mobileItems:fullItems;
 const isActive=(href:string)=>path===href||(href==="/study-hub"&&studyRoutes.includes(path))||(href==="/ai"&&path==="/ai")||(href==="/friends"&&friendsRoutes.includes(path))||(href==="/account"&&(path==="/plus"||path==="/credits"));
 const activeIndex=items.findIndex(([href])=>isActive(href));
 const labelFor=(labelKey:string)=>labelKey==="AI"?"AI":labelKey==="progress"?(tr("Progress")):labelKey==="library"?(tr("Library")):labelKey==="account"?(tr("Account")):t(labelKey as "home"|"studyHub"|"history"|"friends"|"ranks");
 const [rowWidth,setRowWidth]=useState(0);
 const reduced=useReducedMotion();
 const slot=rowWidth/items.length;
 const position=useRef(new Animated.Value(Math.max(0,activeIndex))).current;
 const visible=useRef(new Animated.Value(activeIndex>=0?1:0)).current;
 useEffect(()=>{
  if(activeIndex<0){if(reduced)visible.setValue(0);else springTo(visible,0,"smooth").start();return;}
  if(reduced){position.setValue(activeIndex);visible.setValue(1);return;}
  springTo(position,activeIndex,"bouncy").start();springTo(visible,1,"smooth").start();
 },[activeIndex,reduced,position,visible]);
 return <View style={s.wrap}><GlassSurface style={s.bar} contentStyle={s.barContent} intensity={34} radius={compact?20:24}>
  <View style={s.row} onLayout={event=>setRowWidth(event.nativeEvent.layout.width)}>
   {slot>0?<Animated.View pointerEvents="none" style={[s.thumb,{width:slot-8,opacity:visible,transform:[{translateX:position.interpolate({inputRange:items.map((_,i)=>i),outputRange:items.map((_,i)=>i*slot+4)})}]}]}/>:null}
   {items.map(([href,icon,labelKey],index)=>{const active=index===activeIndex;const label=labelFor(labelKey);return <SpringPressable key={href} onPress={()=>router.replace(href)} style={s.item} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:active}} pressScale={0.9}><View style={s.icon}><Ionicons name={icon} size={19} color={active?c.accent:c.subtle}/></View><Text style={[s.label,active&&s.activeText]}>{label}</Text></SpringPressable>})}
  </View>
 </GlassSurface></View>
}
const makeStyles = (c: ThemeColors,compact:boolean,safeBottom:number) => StyleSheet.create({wrap:{paddingHorizontal:compact?12:14,paddingTop:compact?5:8,paddingBottom:compact?Math.max(6,safeBottom):10,backgroundColor:c.bg},barContent:{flex:1,flexDirection:"row",alignItems:"center",justifyContent:"space-around"},bar:{height:compact?62:68,borderRadius:compact?21:24,backgroundColor:"transparent",borderWidth:1,borderColor:c.border,flexDirection:"row",alignItems:"center",justifyContent:"space-around",shadowColor:"#0B3550",shadowOpacity:compact?0.16:0.14,shadowRadius:compact?14:18,shadowOffset:{width:0,height:5},elevation:5},item:{flex:1,alignItems:"center",justifyContent:"center",gap:4,minHeight:52},icon:{width:compact?36:38,height:compact?30:30,borderRadius:11,alignItems:"center",justifyContent:"center"},row:{flex:1,flexDirection:"row",alignItems:"center",alignSelf:"stretch"},thumb:{position:"absolute",top:5,bottom:5,left:0,borderRadius:compact?16:18,backgroundColor:c.accentSoft},activeText:{color:c.accent},label:{color:c.subtle,fontSize:compact?9:8.5,fontWeight:"800"}});