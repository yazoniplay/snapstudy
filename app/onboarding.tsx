import { LocalizedText as Text } from "../components/LocalizedText";
import { useEffect, useRef, useState } from "react";
import { Animated, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, View, ActivityIndicator } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { supabase } from "../lib/supabase";
import { useTheme, type ThemeColors } from "../lib/theme";

const subjects = ["Maths","Science","English","Languages","History","Geography","Other"];
const goals = [{value:"10",title:"10 minutes",sub:"A quick daily session"},{value:"20",title:"20 minutes",sub:"A solid study habit"},{value:"30",title:"30 minutes",sub:"Go a little deeper"}];

export default function Onboarding() {
 const {colors:c,mode,setMode}=useTheme(); const s=makeStyles(c);
 const [draftUserId,setDraftUserId]=useState("");
 const [draftReady,setDraftReady]=useState(false);
 const [step,setStep]=useState(0);
 const progressMotion=useRef(new Animated.Value(0)).current;
 const [selected,setSelected]=useState<string[]>(["Maths","Science"]);
 const [goal,setGoal]=useState("20");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [birthYearInput,setBirthYearInput]=useState("");
 const [birthYearPickerOpen,setBirthYearPickerOpen]=useState(false);
 const [leaderboardChoice,setLeaderboardChoice]=useState(false);
 useEffect(()=>{
  let active=true;
  async function restoreDraft(){
   try{
    const {data,error}=await supabase.auth.getUser();
    if(!active)return;
    if(error||!data.user){router.replace("/auth");return;}
    if(data.user.user_metadata?.onboarding_completed){router.replace("/");return;}
    const userId=data.user.id;
    setDraftUserId(userId);
    try{
     const raw=await AsyncStorage.getItem("snapstudy:onboarding:"+userId);
     if(raw){
      const draft=JSON.parse(raw);
      if(Number.isInteger(draft.step)&&draft.step>=0&&draft.step<=4)setStep(draft.step);
      if(Array.isArray(draft.selected))setSelected(draft.selected.filter((item:string)=>subjects.includes(item)));
      if(["10","20","30"].includes(draft.goal))setGoal(draft.goal);
      if(typeof draft.birthYearInput==="string")setBirthYearInput(draft.birthYearInput);
      if(typeof draft.leaderboardChoice==="boolean")setLeaderboardChoice(draft.leaderboardChoice);
     }
    }catch{/* Ignore a damaged local draft and keep the safe defaults. */}
    if(active)setDraftReady(true);
   }catch{
    if(active)router.replace("/auth");
   }
  }
  void restoreDraft();
  return()=>{active=false;};
 },[]);
 useEffect(()=>{
  if(!draftReady||!draftUserId)return;
  const draft={step,selected,goal,birthYearInput,leaderboardChoice};
  AsyncStorage.setItem("snapstudy:onboarding:"+draftUserId,JSON.stringify(draft)).catch(()=>{});
 },[draftReady,draftUserId,step,selected,goal,birthYearInput,leaderboardChoice]);
 async function saveAndExit(){
  if(draftUserId){
   await AsyncStorage.setItem("snapstudy:onboarding:"+draftUserId,JSON.stringify({step,selected,goal,birthYearInput,leaderboardChoice})).catch(()=>{});
  }
  await supabase.auth.signOut({scope:"local"}).catch(()=>{});
  router.replace("/auth");
 }
 useEffect(()=>{Animated.spring(progressMotion,{toValue:step,friction:9,tension:55,useNativeDriver:false}).start();},[step,progressMotion]);
 function toggle(subject:string){setSelected(old=>old.includes(subject)?old.filter(x=>x!==subject):[...old,subject]);}
 async function finish(){
  if(!selected.length){setError("Pick at least one subject.");return;}
  setBusy(true);setError("");
  const parsedBirthYear=birthYearInput.trim()?Number(birthYearInput):null;const prefs={subjects:selected,study_goal_minutes:Number(goal),onboarding_completed:true,theme:mode,birth_year:parsedBirthYear};
  try{
   const {data:{user},error:getError}=await supabase.auth.getUser();
   if(getError) throw getError;
   if(!user){router.replace("/auth");return;}
   const eligible=parsedBirthYear!==null&&parsedBirthYear<=new Date().getFullYear()-17;
   const {data:profile,error:profileError}=await supabase.from("profiles").update({birth_year:parsedBirthYear,leaderboard_opt_in:leaderboardChoice&&eligible,show_name_avatar:false,show_streak_xp:false,consent_set_at:new Date().toISOString()}).eq("id",user.id).select("id").maybeSingle();
   if(profileError) throw profileError;
   if(!profile) throw new Error("Your privacy settings could not be saved. Please try again.");
   const {error:updateError}=await supabase.auth.updateUser({data:prefs});
   if(updateError) throw updateError;
   await AsyncStorage.setItem("snapstudy:preferences",JSON.stringify(prefs));
   await AsyncStorage.removeItem("snapstudy:onboarding:"+user.id).catch(()=>{});
   router.replace("/");
  }catch(e:any){setError(e?.message||"Couldn't save your setup. Try again.");}
  finally{setBusy(false);}
 }
 return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.wrap}>
  <View style={s.top}><View style={s.brandLockup}><View style={s.brandMark}><Text style={s.brandMarkText}>✦</Text></View><View><Text style={s.brandName}>SNAPSTUDY</Text><Text style={s.eyebrow}>YOUR STUDY SPACE</Text></View></View><View style={s.headerActions}><Pressable onPress={saveAndExit} accessibilityRole="button" accessibilityLabel="Save setup and exit" style={s.exitButton}><Ionicons name="close" size={18} color={c.muted}/></Pressable><View style={s.stepPill}><Text style={s.step}>0{step+1}<Text style={s.stepTotal}> / 05</Text></Text></View></View></View>
  <Text style={s.stepCaption}>{["YOUR SUBJECTS","DAILY ROUTINE","PRIVACY SETTINGS","HOW IT WORKS","CHOOSE YOUR PLAN"][step]}</Text>
  <View style={s.progressTrack}><Animated.View style={[s.progressFill,{width:progressMotion.interpolate({inputRange:[0,1,2,3,4],outputRange:["20%","40%","60%","80%","100%"]})}]}/></View>
  {step===0?<>
    <Text style={s.title}>What are you studying?</Text><Text style={s.sub}>Choose the subjects you want to focus on first.</Text>
    <View style={s.grid}>{subjects.map((subject,i)=>{const active=selected.includes(subject);return <Pressable key={subject} onPress={()=>toggle(subject)} style={[s.subject,active&&s.subjectActive]}><View style={[s.check,active&&s.checkActive]}><Ionicons name={(active?"checkmark":["calculator-outline","flask-outline","book-outline","language-outline","time-outline","globe-outline","add-outline"][i]) as any} size={16} color={active?c.onAccent:c.muted}/></View><Text style={[s.subjectText,active&&s.subjectTextActive]}>{subject}</Text></Pressable>})}</View>
    <Text style={s.note}>Pick more than one if you want.</Text><Pressable style={s.primary} onPress={()=>{if(!selected.length){setError("Pick at least one subject.");return;}setError("");setStep(1);}}><Text style={s.primaryText}>Continue →</Text></Pressable>
   </>:step===1?<>
    <Text style={s.title}>Set a daily goal.</Text><Text style={s.sub}>Small, consistent sessions beat cramming the night before.</Text>
    <View style={s.goalList}>{goals.map(g=><Pressable key={g.value} onPress={()=>setGoal(g.value)} style={[s.goal,goal===g.value&&s.goalActive]}><View style={{flex:1}}><Text style={[s.goalTitle,goal===g.value&&s.goalTitleActive]}>{g.title}</Text><Text style={s.goalSub}>{g.sub}</Text></View><View style={[s.radio,goal===g.value&&s.radioActive]}>{goal===g.value&&<View style={s.radioDot}/>}</View></Pressable>)}</View>
    <View style={s.themeCard}><View style={{flex:1}}><Text style={s.goalTitle}>App appearance</Text><Text style={s.goalSub}>Switch whenever you want in settings.</Text></View><View style={s.themeRow}><Pressable onPress={()=>setMode("light")} style={[s.themeBtn,mode==="light"&&s.themeBtnActive]}><View style={{flexDirection:"row",alignItems:"center",gap:6}}><Ionicons name="sunny-outline" size={15} color={mode==="light"?c.accent:c.muted}/><Text style={[s.themeBtnText,mode==="light"&&s.themeBtnTextActive]}>Light</Text></View></Pressable><Pressable onPress={()=>setMode("dark")} style={[s.themeBtn,mode==="dark"&&s.themeBtnActive]}><View style={{flexDirection:"row",alignItems:"center",gap:6}}><Ionicons name="moon-outline" size={15} color={mode==="dark"?c.accent:c.muted}/><Text style={[s.themeBtnText,mode==="dark"&&s.themeBtnTextActive]}>Dark</Text></View></Pressable></View></View>
    <View style={s.actions}><Pressable style={s.back} onPress={()=>setStep(0)}><Text style={s.backText}>← Back</Text></Pressable><Pressable style={[s.primary,s.finish]} onPress={()=>setStep(2)}><Text style={s.primaryText}>Continue →</Text></Pressable></View>
   </>:step===2?<>
    <Text style={s.title}>Your privacy comes first.</Text><Text style={s.sub}>Want to compete on the weekly leaderboard? You can change this anytime.</Text>
    <Text style={s.goalTitle}>Birth year (optional)</Text><Pressable accessibilityRole="button" accessibilityLabel="Choose birth year" onPress={()=>setBirthYearPickerOpen(true)} style={s.birthInputButton}><Text style={[s.birthInputText,!birthYearInput&&{color:c.subtle}]}>{birthYearInput||"Choose your birth year"}</Text><Ionicons name="calendar-outline" size={19} color={c.accent}/></Pressable>
    <Text style={s.goalSub}>We use this to apply age-appropriate privacy defaults. If you skip it, leaderboard visibility stays off.</Text>
    <Pressable onPress={()=>setLeaderboardChoice(false)} style={[s.goal,!leaderboardChoice&&s.goalActive]}><View style={{flex:1}}><Text style={s.goalTitle}>Not now</Text><Text style={s.goalSub}>Keep me off the leaderboard.</Text></View><View style={[s.radio,!leaderboardChoice&&s.radioActive]}>{!leaderboardChoice&&<View style={s.radioDot}/>}</View></Pressable>
    <Pressable onPress={()=>setLeaderboardChoice(true)} style={[s.goal,leaderboardChoice&&s.goalActive]}><View style={{flex:1}}><Text style={s.goalTitle}>Yes, I want to compete</Text><Text style={s.goalSub}>If you are under 16 or your age is uncertain, guardian consent is required before appearing.</Text></View><View style={[s.radio,leaderboardChoice&&s.radioActive]}>{leaderboardChoice&&<View style={s.radioDot}/>}</View></Pressable>
    <View style={s.actions}><Pressable style={s.back} onPress={()=>setStep(1)}><Text style={s.backText}>← Back</Text></Pressable><Pressable style={[s.primary,s.finish]} onPress={()=>{if(birthYearInput.trim()&&(!/^\d{4}$/.test(birthYearInput)||Number(birthYearInput)<1900||Number(birthYearInput)>new Date().getFullYear())){setError("Enter a valid four-digit birth year, or leave it blank.");return;}setError("");setStep(3);}}><Text style={s.primaryText}>Continue →</Text></Pressable></View>
   </>:step===3?<>
    <Text style={s.title}>Your study space, ready.</Text><Text style={s.sub}>Here’s the simple loop that turns your notes into progress.</Text>
    <View style={s.tourList}><View style={s.tourItem}><View style={s.tourIcon}><Ionicons name="camera-outline" size={23} color={c.accent}/></View><View style={{flex:1}}><Text style={s.goalTitle}>1. Add your notes</Text><Text style={s.goalSub}>Scan pages or choose photos. SnapStudy turns them into study materials.</Text></View></View><View style={s.tourItem}><View style={s.tourIcon}><Ionicons name="bulb-outline" size={23} color={c.accent}/></View><View style={{flex:1}}><Text style={s.goalTitle}>2. Learn actively</Text><Text style={s.goalSub}>Review flashcards, take quizzes and practise the topics you find difficult.</Text></View></View><View style={s.tourItem}><View style={s.tourIcon}><Ionicons name="flash-outline" size={23} color={c.accent}/></View><View style={{flex:1}}><Text style={s.goalTitle}>3. Build your streak</Text><Text style={s.goalSub}>Focus, complete daily quests and earn XP as you improve.</Text></View></View></View>
    <View style={s.themeCard}><Text style={s.goalTitle}>You’re in control</Text><Text style={s.goalSub}>Your theme, daily goal and study preferences can all be changed later in settings.</Text></View>
    <View style={s.actions}><Pressable style={s.back} onPress={()=>setStep(2)}><Text style={s.backText}>← Back</Text></Pressable><Pressable style={[s.primary,s.finish]} onPress={()=>setStep(4)}><Text style={s.primaryText}>Choose my plan →</Text></Pressable></View>
   </>:<>
    <Text style={s.title}>Pick how you want to study.</Text><Text style={s.sub}>Start with Free, or see what Plus adds. You can change your mind later.</Text>
    <View style={s.planCard}>
     <View style={s.planHeading}><View><Text style={s.planName}>SnapStudy Free</Text><Text style={s.planPrice}>0 kr <Text style={s.planPeriod}>/ forever</Text></Text></View><View style={s.freePill}><Text style={s.freePillText}>FREE</Text></View></View>
     <Text style={s.planDescription}>Everything you need to build a consistent study habit.</Text>
     {["50 AI chats each day","5 study generations each day","Flashcards, quizzes and focus sessions","Your study progress and daily goals"].map(item=><View key={item} style={s.planFeature}><Ionicons name="checkmark-circle" size={17} color={c.accent}/><Text style={s.planFeatureText}>{item}</Text></View>)}
     <View style={s.planSelected}><Ionicons name="checkmark-circle" size={17} color={c.accent}/><Text style={s.planSelectedText}>No payment details. Start straight away.</Text></View>
    </View>
    <View style={s.plusPlanCard}>
     <View style={s.planHeading}><View><View style={s.plusPlanEyebrow}><Ionicons name="sparkles" size={12} color={c.accent}/><Text style={s.plusPlanEyebrowText}>MORE ROOM TO LEARN</Text></View><Text style={s.planName}>SnapStudy Plus</Text><Text style={s.planPrice}>29 kr <Text style={s.planPeriod}>/ month</Text></Text></View><View style={s.plusPill}><Text style={s.plusPillText}>PLUS</Text></View></View>
     <Text style={s.planDescription}>For students who want higher limits and more powerful study tools.</Text>
     {["300 AI chats and 50 study generations each day","AI Study Coach and Exam Prep","Smart review, longer history and study exports","Ad-free sessions for verified paid subscribers"].map(item=><View key={item} style={s.planFeature}><Ionicons name="checkmark-circle" size={17} color={c.accent}/><Text style={s.planFeatureText}>{item}</Text></View>)}
     <Pressable onPress={()=>router.push("/plus")} style={s.compareButton}><Text style={s.compareButtonText}>Explore Plus details <Ionicons name="arrow-forward" size={13} color={c.accent}/></Text></Pressable>
    </View>
    <Text style={s.planFinePrint}>Plus is 29 kr/month on the website. In-app purchases are not available yet. No subscription is started during onboarding. If you choose to purchase later, review the terms with a parent or guardian if needed.</Text>
    <View style={s.actions}><Pressable style={s.back} onPress={()=>setStep(3)}><Text style={s.backText}>← Back</Text></Pressable><Pressable style={[s.primary,s.finish]} onPress={finish} disabled={busy}>{busy?<ActivityIndicator color={c.onAccent}/>:<Text style={s.primaryText}>Continue with Free ✓</Text>}</Pressable></View>
   </>}
  {!!error&&<Text style={s.error}>{error}</Text>}
  <Text style={s.footer}>You only do this once. Your setup is saved to your account.</Text>
 </ScrollView>
  <Modal visible={birthYearPickerOpen} transparent animationType="fade" onRequestClose={()=>setBirthYearPickerOpen(false)}>
   <View style={s.birthPickerBackdrop}>
    <Pressable style={StyleSheet.absoluteFill} onPress={()=>setBirthYearPickerOpen(false)}/>
    <View style={s.birthPickerSheet}>
     <View style={s.birthPickerHeader}><View><Text style={s.birthPickerTitle}>Choose your birth year</Text><Text style={s.birthPickerHint}>Only the year is saved for age-appropriate privacy settings.</Text></View><Pressable onPress={()=>setBirthYearPickerOpen(false)} style={s.birthPickerClose}><Ionicons name="close" size={19} color={c.muted}/></Pressable></View>
     <ScrollView style={s.birthYearList} showsVerticalScrollIndicator={false}>
      {Array.from({length:new Date().getFullYear()-1900+1},(_,index)=>new Date().getFullYear()-index).map(year=><Pressable key={year} onPress={()=>{setBirthYearInput(String(year));setBirthYearPickerOpen(false);setError("");}} style={[s.birthYearOption,String(year)===birthYearInput&&s.birthYearOptionActive]}><Text style={[s.birthYearOptionText,String(year)===birthYearInput&&s.birthYearOptionTextActive]}>{year}</Text>{String(year)===birthYearInput?<Ionicons name="checkmark" size={17} color={c.accent}/>:null}</Pressable>)}
     </ScrollView>
     <Pressable onPress={()=>{setBirthYearInput("");setBirthYearPickerOpen(false);setLeaderboardChoice(false);}} style={s.birthPickerClear}><Text style={s.birthPickerClearText}>Skip birth year</Text></Pressable>
    </View>
   </View>
  </Modal>
 </SafeAreaView>;
}

const makeStyles=(c:ThemeColors)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},wrap:{padding:22,paddingTop:30,paddingBottom:36,maxWidth:620,width:"100%",alignSelf:"center",flexGrow:1},
 top:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},headerActions:{flexDirection:"row",alignItems:"center",gap:9},exitButton:{width:36,height:36,borderRadius:12,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,alignItems:"center",justifyContent:"center"},brandLockup:{flexDirection:"row",alignItems:"center",gap:10},brandMark:{width:38,height:38,borderRadius:13,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.border,alignItems:"center",justifyContent:"center"},brandMarkText:{color:c.accent,fontSize:21,fontWeight:"900"},brandName:{color:c.text,fontSize:12,fontWeight:"900",letterSpacing:1.3},eyebrow:{color:c.muted,fontSize:9,fontWeight:"900",letterSpacing:1.5,marginTop:3},stepPill:{paddingHorizontal:11,paddingVertical:8,borderRadius:11,backgroundColor:c.surface,borderWidth:1,borderColor:c.border},step:{color:c.text,fontSize:12,fontWeight:"900"},stepTotal:{color:c.subtle,fontWeight:"700"},stepCaption:{color:c.accent,fontSize:9,fontWeight:"900",letterSpacing:1.4,marginBottom:8},
 progressTrack:{height:5,borderRadius:9,backgroundColor:c.border,marginTop:15,marginBottom:30,overflow:"hidden"},progressFill:{height:5,borderRadius:9,backgroundColor:c.accent},
 birthInputButton:{minHeight:52,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,borderRadius:14,paddingHorizontal:14,flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8,marginBottom:10},
 birthInputText:{color:c.text,fontSize:15,fontWeight:"800"},
 birthPickerBackdrop:{flex:1,backgroundColor:"rgba(7,22,34,0.42)",justifyContent:"center",padding:22},
 birthPickerSheet:{width:"100%",maxWidth:420,maxHeight:"78%",alignSelf:"center",backgroundColor:c.surface,borderRadius:22,borderWidth:1,borderColor:c.border,padding:18,shadowColor:"#0B3550",shadowOpacity:0.18,shadowRadius:24,shadowOffset:{width:0,height:10},elevation:10},
 birthPickerHeader:{flexDirection:"row",alignItems:"flex-start",justifyContent:"space-between",gap:12,marginBottom:12},
 birthPickerTitle:{color:c.text,fontSize:19,fontWeight:"900",letterSpacing:-0.35},
 birthPickerHint:{color:c.muted,fontSize:11,lineHeight:16,marginTop:5,maxWidth:280},
 birthPickerClose:{width:32,height:32,borderRadius:10,backgroundColor:c.surfaceAlt,alignItems:"center",justifyContent:"center"},
 birthYearList:{maxHeight:300,borderTopWidth:1,borderBottomWidth:1,borderColor:c.border},
 birthYearOption:{minHeight:42,paddingHorizontal:12,flexDirection:"row",alignItems:"center",justifyContent:"space-between",borderBottomWidth:1,borderBottomColor:c.border},
 birthYearOptionActive:{backgroundColor:c.accentSoft},
 birthYearOptionText:{color:c.text,fontSize:13,fontWeight:"700"},
 birthYearOptionTextActive:{color:c.accent,fontWeight:"900"},
 birthPickerClear:{minHeight:42,alignItems:"center",justifyContent:"center",marginTop:9},
 birthPickerClearText:{color:c.muted,fontSize:12,fontWeight:"800"},title:{color:c.text,fontSize:32,fontWeight:"900",letterSpacing:-1,marginTop:5},sub:{color:c.muted,fontSize:14,lineHeight:21,marginTop:8,marginBottom:22},
 grid:{flexDirection:"row",flexWrap:"wrap",gap:10},subject:{width:"48%",minHeight:78,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,padding:13,flexDirection:"row",alignItems:"center",gap:10},subjectActive:{borderColor:c.accent,backgroundColor:c.accentSoft},
 check:{width:30,height:30,borderRadius:10,backgroundColor:c.input,alignItems:"center",justifyContent:"center"},checkActive:{backgroundColor:c.accent},checkText:{color:c.muted,fontSize:15,fontWeight:"900"},checkTextActive:{color:c.onAccent},
 subjectText:{color:c.muted,fontSize:13,fontWeight:"800"},subjectTextActive:{color:c.text},note:{color:c.subtle,fontSize:11,marginTop:13},
 primary:{height:52,borderRadius:14,backgroundColor:c.accent,alignItems:"center",justifyContent:"center",marginTop:22,flex:1},primaryText:{color:c.onAccent,fontWeight:"900",fontSize:14},
 goalList:{gap:10},goal:{borderWidth:1,borderColor:c.border,backgroundColor:c.surface,borderRadius:16,padding:16,flexDirection:"row",alignItems:"center",gap:12},goalActive:{borderColor:c.accent,backgroundColor:c.accentSoft},goalTitle:{color:c.text,fontSize:14,fontWeight:"900"},goalTitleActive:{color:c.text},goalSub:{color:c.muted,fontSize:12,marginTop:4},
 radio:{width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:c.border,alignItems:"center",justifyContent:"center"},radioActive:{borderColor:c.accent},radioDot:{width:11,height:11,borderRadius:6,backgroundColor:c.accent},
 themeCard:{marginTop:15,padding:15,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,gap:14},themeRow:{flexDirection:"row",gap:8},themeBtn:{paddingHorizontal:13,paddingVertical:10,borderRadius:11,borderWidth:1,borderColor:c.border},themeBtnActive:{backgroundColor:c.accentSoft,borderColor:c.accent},themeBtnText:{color:c.muted,fontSize:12,fontWeight:"800"},themeBtnTextActive:{color:c.text},
 tourList:{gap:11},tourItem:{flexDirection:"row",alignItems:"center",gap:13,padding:15,borderRadius:16,borderWidth:1,borderColor:c.border,backgroundColor:c.surface},tourIcon:{width:38,height:38,borderRadius:13,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},
 planCard:{padding:17,borderRadius:19,borderWidth:1.5,borderColor:c.accent,backgroundColor:c.surface,gap:10,marginBottom:12},plusPlanCard:{padding:17,borderRadius:19,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceAlt,gap:10,marginBottom:8},planHeading:{flexDirection:"row",justifyContent:"space-between",alignItems:"flex-start",gap:12},planName:{color:c.text,fontSize:18,fontWeight:"900",letterSpacing:-.35},planPrice:{color:c.text,fontSize:25,fontWeight:"900",marginTop:5},planPeriod:{color:c.muted,fontSize:12,fontWeight:"600"},planDescription:{color:c.muted,fontSize:12,lineHeight:18,marginBottom:2},freePill:{paddingHorizontal:10,paddingVertical:6,borderRadius:9,backgroundColor:c.accentSoft},freePillText:{color:c.accent,fontSize:9,fontWeight:"900",letterSpacing:1},plusPill:{paddingHorizontal:10,paddingVertical:6,borderRadius:9,backgroundColor:c.accent},plusPillText:{color:c.onAccent,fontSize:9,fontWeight:"900",letterSpacing:1},plusPlanEyebrow:{flexDirection:"row",alignItems:"center",gap:5,marginBottom:6},plusPlanEyebrowText:{color:c.accent,fontSize:9,fontWeight:"900",letterSpacing:1.1},planFeature:{flexDirection:"row",alignItems:"flex-start",gap:9},planFeatureText:{color:c.text,fontSize:12,lineHeight:18,flex:1},planSelected:{flexDirection:"row",alignItems:"center",gap:8,borderTopWidth:1,borderTopColor:c.border,paddingTop:11,marginTop:2},planSelectedText:{color:c.accent,fontSize:11,fontWeight:"800"},compareButton:{alignSelf:"flex-start",paddingVertical:8},compareButtonText:{color:c.accent,fontSize:12,fontWeight:"900"},planFinePrint:{color:c.subtle,fontSize:10,lineHeight:15,marginTop:5,marginBottom:4},
 actions:{flexDirection:"row",alignItems:"center",gap:10,marginTop:10},back:{paddingHorizontal:15,paddingVertical:15},backText:{color:c.muted,fontWeight:"800"},finish:{marginTop:10},error:{color:c.danger,fontSize:12,lineHeight:18,marginTop:12},footer:{color:c.subtle,fontSize:11,textAlign:"center",lineHeight:17,marginTop:26}
});
