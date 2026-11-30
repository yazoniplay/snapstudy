import { LocalizedText as Text } from "./LocalizedText";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, usePathname } from "expo-router";

import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import GlassSurface from "./GlassSurface";
export default function BottomNav(){
 const { colors:c } = useTheme(); const {width}=useWindowDimensions(); const compact=width<600; const s=makeStyles(c,compact); const {t}=useLanguage();
 const path=usePathname();
 const studyRoutes=["/study-hub","/study","/focus","/planner","/progress","/weak-topics","/library"];
 const friendsRoutes=["/friends","/chat"];
 const fullItems=[["/","home-outline","home"],["/study-hub","book-outline","studyHub"],["/ai","sparkles-outline","AI"],["/history","albums-outline","history"],["/friends","people-outline","friends"],["/leaderboard","trophy-outline","ranks"],["/account","person-circle-outline","account"]] as const;
 const mobileItems=[["/","home-outline","home"],["/study-hub","book-outline","studyHub"],["/ai","sparkles-outline","AI"],["/friends","people-outline","friends"],["/account","person-circle-outline","account"]] as const;
 const items=compact?mobileItems:fullItems;
 return <View style={s.wrap}><GlassSurface style={s.bar} contentStyle={s.barContent} intensity={34} radius={compact?20:24}>{items.map(([href,icon,labelKey])=>{const active=path===href||(href==="/study-hub"&&studyRoutes.includes(path))||(href==="/ai"&&path==="/ai")||(href==="/friends"&&friendsRoutes.includes(path))||(href==="/account"&&(path==="/plus"||path==="/credits"));const label=labelKey==="AI"?"AI":t(labelKey);return <Pressable key={href} onPress={()=>router.replace(href)} style={s.item}><View style={[s.icon,active&&s.activeIcon]}><Ionicons name={icon} size={19} color={active?c.accent:c.subtle}/></View><Text style={[s.label,active&&s.activeText]}>{label}</Text></Pressable>})}</GlassSurface></View>
}
const makeStyles = (c: ThemeColors,compact:boolean) => StyleSheet.create({wrap:{paddingHorizontal:compact?8:14,paddingTop:compact?5:8,paddingBottom:compact?6:10,backgroundColor:c.bg},barContent:{flex:1,flexDirection:"row",alignItems:"center",justifyContent:"space-around"},bar:{height:compact?60:68,borderRadius:compact?20:24,backgroundColor:"transparent",borderWidth:1,borderColor:c.border,flexDirection:"row",alignItems:"center",justifyContent:"space-around",shadowColor:c.accent,shadowOpacity:0.14,shadowRadius:18,elevation:5},item:{flex:1,alignItems:"center",justifyContent:"center",gap:4},icon:{width:compact?31:38,height:compact?27:30,borderRadius:10,alignItems:"center",justifyContent:"center"},activeIcon:{backgroundColor:c.accentSoft},activeText:{color:c.accent},label:{color:c.subtle,fontSize:compact?8:8.5,fontWeight:"800"}});