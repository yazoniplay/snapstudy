import { Pressable, SafeAreaView, ScrollView, StyleSheet, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { LocalizedText as Text } from "../components/LocalizedText";
import { useTheme } from "../lib/theme";
import { useLanguage } from "../lib/language";

type Section = { icon:string; title:string; body:string; accent:string };
export default function PrivacyPage() {
  const { colors:c } = useTheme();
  const { language } = useLanguage();
  const sv = language === "sv";
  const ar = language === "ar";
  const sections:Section[] = sv ? [
    {icon:"book-outline",title:"Dina studieuppgifter",body:"Dina studiepaket, anteckningar, flashcards, quiz och framsteg sparas för att driva SnapStudy och synkronisera din studieupplevelse. Dela inte lösenord eller känsliga personuppgifter i anteckningar.",accent:"#1685A6"},
    {icon:"sparkles-outline",title:"När du använder AI",body:"När du skapar studiematerial skickas texten eller bilderna du väljer till den AI-modellleverantör som är konfigurerad för tjänsten. AI-chattar skickar dina meddelanden och relevant sammanhang. AI-studiecoachen skickar namn på svaga ämnen; om du samtycker skickas även det valda studiepaketets sammanfattning, upp till åtta flashcards och fem quizfrågor. Leverantörernas lagring och behandling kan skilja sig åt.",accent:"#159B98"},
    {icon:"mic-outline",title:"AI-coachens röst",body:"Om du använder röstfunktionen skickas coachens genererade svarstext, vald röst och språk till en extern rösttjänst för att skapa ljud. Mikrofonåtkomst används bara när du startar taligenkänning.",accent:"#5279C7"},
    {icon:"people-outline",title:"Vänner och synlighet",body:"Vänskapsförfrågningar och privata meddelanden används för sociala funktioner. Profiluppgifter visas bara enligt åtkomstreglerna för vänner. Veckotavlan är avstängd som standard och kräver ett aktivt val.",accent:"#C18B43"},
    {icon:"speedometer-outline",title:"Dagliga AI-krediter",body:"Gratisplanen har fem AI-krediter per UTC-dygn. En AI-begäran använder en kredit. Räknaren återställs vid 00:00 UTC. SnapStudy Plus har en högre daglig gräns.",accent:"#159B98"},
    {icon:"notifications-outline",title:"Påminnelser",body:"Om du slår på streakpåminnelser schemaläggs de på telefonen. Om du är inloggad sparas även telefonens aviseringsadress, språk och tidszon så att vi kan påminna dig via Expos aviseringstjänst efter en längre frånvaro. Stäng av påminnelser för att ta bort dem.",accent:"#5279C7"},
    {icon:"database-outline",title:"Radering och export",body:"Du kan begära radering av kontots data från kontoinställningarna. Den nuvarande exportfunktionen innehåller lokala inställningar och studiedata; den är ännu inte en fullständig export av alla serverlagrade uppgifter.",accent:"#1685A6"},
  ] : [
    {icon:"book-outline",title:"Your study data",body:"Your study sets, notes, flashcards, quizzes and progress are stored to operate SnapStudy and sync your learning experience. Do not put passwords or sensitive personal information in study notes.",accent:"#1685A6"},
    {icon:"sparkles-outline",title:"When you use AI",body:"When you generate study material, the text or images you select are sent to the AI model provider configured for the service. AI chats send your messages and relevant context. AI Study Coach sends weak-topic names; if you opt in, it also sends the selected study set's summary, up to eight flashcards and up to five quiz prompts. Provider retention and processing practices can differ.",accent:"#159B98"},
    {icon:"mic-outline",title:"AI Coach voice",body:"If you use voice output, the Coach's generated reply text, selected voice and language are sent to an external voice service to create audio. Microphone access is used only when you start speech recognition.",accent:"#5279C7"},
    {icon:"people-outline",title:"Friends and visibility",body:"Friend requests and private messages support social features. Profile details are shown only under the access rules for friends. The weekly leaderboard is off by default and requires an explicit choice.",accent:"#C18B43"},
    {icon:"gauge-outline",title:"Daily AI credits",body:"The free plan includes five AI credits per UTC day. Each AI request uses one credit. The counter resets at 00:00 UTC. SnapStudy Plus has a higher daily allowance.",accent:"#159B98"},
    {icon:"card-outline",title:"Subscriptions",body:"Payments are handled by Stripe on the website and by Google Play in the Android app, so SnapStudy never sees your card. We keep the plan, its end date and the provider's purchase reference. Deleting your data does not cancel a subscription; cancel it where you bought it.",accent:"#3D9A78"},
    {icon:"notifications-outline",title:"Reminders",body:"If you turn on streak reminders, they are scheduled on your phone. When signed in, your phone's notification address, language and time zone are also stored so we can nudge you through Expo's push service after a longer absence. Turn reminders off to remove them.",accent:"#5279C7"},
    {icon:"database-outline",title:"Deletion and export",body:"You can request deletion of account data from account settings. The current export includes local preferences and study data; it is not yet a complete export of all server-stored information.",accent:"#1685A6"},
  ];
  return <SafeAreaView style={[s.safe,{backgroundColor:c.bg}]}>
    <View style={[s.header,{borderBottomColor:c.border,backgroundColor:c.surface}]}>
      <Pressable onPress={()=>router.back()} style={[s.back,{backgroundColor:c.surfaceAlt}]}><Ionicons name={ar?"chevron-forward":"chevron-back"} size={21} color={c.text}/></Pressable>
      <View style={{flex:1}}><Text style={[s.eyebrow,{color:c.accent}]}>SNAPSTUDY · OPENMINDE AI</Text><Text style={[s.title,{color:c.text}]}>{sv?"Integritet och data":ar?"الخصوصية والبيانات":"Privacy & data"}</Text></View>
      <View style={[s.headerIcon,{backgroundColor:c.accentSoft}]}><Ionicons name="shield-checkmark-outline" size={20} color={c.accent}/></View>
    </View>
    <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
      <View style={[s.intro,{backgroundColor:c.surface,borderColor:c.border}]}>
        <Text style={[s.introLabel,{color:c.accent}]}>{sv?"TYDLIGT OCH KONTROLLERBART":"PLAIN-LANGUAGE OVERVIEW"}</Text>
        <Text style={[s.introTitle,{color:c.text}]}>{sv?"Du ska veta vad som delas.":ar?"يجب أن تعرف ما تتم مشاركته.":"Know what leaves your account."}</Text>
        <Text style={[s.introBody,{color:c.muted}]}>{sv?"Här förklaras de viktigaste dataflödena och kontrollerna i SnapStudy.":"This page explains the main data flows and privacy controls in SnapStudy."}</Text>
      </View>
      <View style={s.sectionHeading}><Text style={[s.sectionTitle,{color:c.text}]}>{sv?"Så fungerar dina uppgifter":ar?"كيف تُستخدم بياناتك":"How your data is used"}</Text><Text style={[s.sectionSub,{color:c.muted}]}>{sv?"De viktigaste delarna av tjänsten": "The main parts of the product"}</Text></View>
      {sections.map((item)=><View key={item.title} style={[s.card,{backgroundColor:c.surface,borderColor:c.border}]}>
        <View style={[s.icon,{backgroundColor:item.accent+"18"}]}><Ionicons name={item.icon as any} size={19} color={item.accent}/></View>
        <View style={{flex:1}}><Text style={[s.cardTitle,{color:c.text}]}>{item.title}</Text><Text style={[s.cardBody,{color:c.muted}]}>{item.body}</Text></View>
         
      </View>)}
      <View style={[s.controlCard,{backgroundColor:c.surface,borderColor:c.border}]}>
        <View style={[s.icon,{backgroundColor:c.accentSoft}]}><Ionicons name="settings-outline" size={19} color={c.accent}/></View>
        <Text style={[s.controlTitle,{color:c.text}]}>{sv?"Dina val och kontroller":"Your choices and controls"}</Text>
        <Text style={[s.cardBody,{color:c.muted}]}>{sv?"Hantera veckotavlan, återkalla AI-coachens samtycke, exportera tillgängliga uppgifter eller begär radering i kontoinställningarna.":"Manage leaderboard visibility, withdraw AI Coach consent, export available data, or request deletion in account settings."}</Text>
        <Pressable onPress={()=>router.push("/account")} style={[s.primary,{backgroundColor:c.accent}]}><Text style={[s.primaryText,{color:c.onAccent}]}>{sv?"Öppna kontoinställningar":"Open account settings"}</Text><Ionicons name="arrow-forward" size={16} color={c.onAccent}/></Pressable>
      </View>
      <View style={[s.notice,{borderColor:c.border,backgroundColor:c.surfaceAlt}]}>
        <Ionicons name="information-circle-outline" size={18} color={c.accent}/>
        <View style={{flex:1}}><Text style={[s.noticeTitle,{color:c.text}]}>{sv?"Om den fullständiga integritetspolicyn":"About the full privacy notice"}</Text><Text style={[s.noticeBody,{color:c.muted}]}>{sv?"Den fullständiga policyn innehåller fortfarande punkter som kräver juridisk granskning, bland annat kontaktuppgifter, leverantörernas lagringstider och internationella dataöverföringar.":"The full notice still contains items that require legal review, including controller contact details, provider retention periods and international data transfers. Do not treat this overview as legal advice."}</Text>
        <Pressable onPress={()=>router.push("/account")} style={s.textLink}><Text style={[s.textLinkLabel,{color:c.accent}]}>{sv?"Hantera dina integritetsval":"Manage privacy choices"}</Text><Ionicons name="arrow-forward" size={14} color={c.accent}/></Pressable></View>
      </View>
      <Text style={[s.footer,{color:c.subtle}]}>OPENMINDE AI · SNAPSTUDY</Text>
    </ScrollView>
  </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1},header:{minHeight:78,paddingHorizontal:18,paddingVertical:12,flexDirection:"row",alignItems:"center",gap:12,borderBottomWidth:1},back:{width:38,height:38,borderRadius:12,alignItems:"center",justifyContent:"center"},eyebrow:{fontSize:8,fontWeight:"900",letterSpacing:1.4},title:{fontSize:21,fontWeight:"900",letterSpacing:-.5,marginTop:3},headerIcon:{width:39,height:39,borderRadius:13,alignItems:"center",justifyContent:"center"},content:{width:"100%",maxWidth:820,alignSelf:"center",padding:20,paddingBottom:48,gap:11},intro:{padding:22,borderRadius:21,borderWidth:1,marginBottom:10},introLabel:{fontSize:8,fontWeight:"900",letterSpacing:1.5},introTitle:{fontSize:24,lineHeight:30,fontWeight:"900",letterSpacing:-.8,marginTop:10},introBody:{fontSize:12,lineHeight:19,marginTop:8},sectionHeading:{marginTop:10,marginBottom:2},sectionTitle:{fontSize:16,fontWeight:"900"},sectionSub:{fontSize:10,marginTop:3},card:{padding:15,borderRadius:16,borderWidth:1,flexDirection:"row",alignItems:"flex-start",gap:12},icon:{width:38,height:38,borderRadius:12,alignItems:"center",justifyContent:"center"},cardTitle:{fontSize:13,fontWeight:"900"},cardBody:{fontSize:11,lineHeight:18,marginTop:5}, controlCard:{padding:18,borderRadius:18,borderWidth:1,marginTop:8},controlTitle:{fontSize:15,fontWeight:"900",marginTop:10},primary:{minHeight:46,borderRadius:12,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,marginTop:16,paddingHorizontal:15},primaryText:{fontSize:11,fontWeight:"900"},notice:{padding:14,borderRadius:15,borderWidth:1,flexDirection:"row",gap:10,marginTop:4},noticeTitle:{fontSize:11,fontWeight:"900"},noticeBody:{fontSize:10,lineHeight:16,marginTop:5},textLink:{flexDirection:"row",alignItems:"center",gap:6,marginTop:10},textLinkLabel:{fontSize:10,fontWeight:"900"},footer:{fontSize:8,fontWeight:"900",letterSpacing:1.3,textAlign:"center",marginTop:12}
});