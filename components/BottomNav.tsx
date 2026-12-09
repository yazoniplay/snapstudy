import { LocalizedText as Text } from "./LocalizedText";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import SpringPressable from "./SpringPressable";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, usePathname } from "expo-router";

import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import GlassSurface from "./GlassSurface";
export default function BottomNav({ safeBottom = 0 }: { safeBottom?: number }){
 const { colors:c } = useTheme(); const {width}=useWindowDimensions(); const compact=width<820; const s=makeStyles(c,compact,safeBottom); const {t,language}=useLanguage(); const sv=language==="sv";
 const path=usePathname();
 const studyRoutes=["/study-hub","/study","/focus","/planner","/progress","/weak-topics","/library"];
 const friendsRoutes=["/friends","/chat"];
 const fullItems=[["/","home-outline","home"],["/study-hub","book-outline","studyHub"],["/ai","sparkles-outline","AI"],["/history","albums-outline","history"],["/friends","people-outline","friends"],["/leaderboard","trophy-outline","ranks"],["/account","person-circle-outline","account"]] as const;
 const mobileItems=[["/","home-outline","home"],["/library","albums-outline","library"],["/ai-lab","sparkles-outline","AI"],["/progress","stats-chart-outline","progress"],["/account","person-circle-outline","account"]] as const;
 const items=compact?mobileItems:fullItems;
 return <View style={s.wrap}><GlassSurface style={s.bar} contentStyle={s.barContent} intensity={34} radius={compact?20:24}>{items.map(([href,icon,labelKey])=>{const active=path===href||(href==="/study-hub"&&studyRoutes.includes(path))||(href==="/ai"&&path==="/ai")||(href==="/friends"&&friendsRoutes.includes(path))||(href==="/account"&&(path==="/plus"||path==="/credits"));const label=labelKey==="AI"?"AI":labelKey==="progress"?(sv?"Framsteg":"Progress"):labelKey==="library"?(sv?"Bibliotek":"Library"):labelKey==="account"?(sv?"Konto":"Account"):t(labelKey as "home"|"studyHub"|"history"|"friends"|"ranks");return <SpringPressable key={href} onPress={()=>router.replace(href)} style={s.item} accessibilityRole="button" accessibilityLabel={label} pressScale={0.9}><View style={[s.icon,active&&s.activeIcon]}><Ionicons name={icon} size={19} color={active?c.accent:c.subtle}/></View><Text style={[s.label,active&&s.activeText]}>{label}</Text></SpringPressable>})}</GlassSurface></View>
}
const makeStyles = (c: ThemeColors,compact:boolean,safeBottom:number) => StyleSheet.create({wrap:{paddingHorizontal:compact?12:14,paddingTop:compact?5:8,paddingBottom:compact?Math.max(6,safeBottom):10,backgroundColor:c.bg},barContent:{flex:1,flexDirection:"row",alignItems:"center",justifyContent:"space-around"},bar:{height:compact?62:68,borderRadius:compact?21:24,backgroundColor:"transparent",borderWidth:1,borderColor:c.border,flexDirection:"row",alignItems:"center",justifyContent:"space-around",shadowColor:"#0B3550",shadowOpacity:compact?0.16:0.14,shadowRadius:compact?14:18,shadowOffset:{width:0,height:5},elevation:5},item:{flex:1,alignItems:"center",justifyContent:"center",gap:4,minHeight:52},icon:{width:compact?36:38,height:compact?30:30,borderRadius:11,alignItems:"center",justifyContent:"center"},activeIcon:{backgroundColor:c.accentSoft,transform:[{translateY:-1}]},activeText:{color:c.accent},label:{color:c.subtle,fontSize:compact?9:8.5,fontWeight:"800"}});