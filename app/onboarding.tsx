import { LocalizedText as Text } from "../components/LocalizedText";
import SpringPressable from "../components/SpringPressable";
import { GoalStep, RankStep, ReadyStep, SubjectsStep, TryStep } from "../components/onboarding/Steps";
import { GOALS, STEP_COUNT, SUBJECTS, onboardingCopy, sampleCard, type Goal } from "../lib/onboarding-content";
import { useLanguage } from "../lib/language";
import { springTo, useReducedMotion } from "../lib/motion";
import { playSound } from "../lib/sounds";
import { useEffect, useRef, useState } from "react";
import { Animated, Modal, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, View, ActivityIndicator } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { supabase } from "../lib/supabase";
import { useTheme, type ThemeColors } from "../lib/theme";

const subjectValues:string[]=SUBJECTS.map(item=>item.value);

export default function Onboarding() {
 const {colors:c,mode,setMode}=useTheme(); const s=makeStyles(c);
 const {language}=useLanguage(); const copy=onboardingCopy(language);
 const reduced=useReducedMotion();
 const scroll=useRef<ScrollView>(null);
 const [result,setResult]=useState<"got"|"missed"|null>(null);
 const [draftUserId,setDraftUserId]=useState("");
 const [draftReady,setDraftReady]=useState(false);
 const [step,setStep]=useState(0);
 const enter=useRef(new Animated.Value(1)).current;
 const [selected,setSelected]=useState<string[]>([]);
 const [goal,setGoal]=useState<Goal>("20");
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
      if(Array.isArray(draft.selected))setSelected(draft.selected.filter((item:string)=>subjectValues.includes(item)));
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
 // Each step slides in from the side you're heading to.
 const direction=useRef(1);
 useEffect(()=>{
  scroll.current?.scrollTo({y:0,animated:false});
  if(reduced){enter.setValue(1);return;}
  enter.setValue(0);
  springTo(enter,1,"smooth").start();
 },[step,reduced,enter]);
 function toggle(subject:string){void playSound("tap");setResult(null);setSelected(old=>old.includes(subject)?old.filter(x=>x!==subject):[...old,subject]);}
 function go(next:number){
  direction.current=next>step?1:-1;
  void playSound(next>step?"pageForward":"pageBack");
  setError("");setStep(next);
 }
 async function finish(){
  setBusy(true);setError("");
  // The year is only needed for the leaderboard, so it is only kept for students who join.
  const parsedBirthYear=leaderboardChoice&&birthYearInput?Number(birthYearInput):null;
  const prefs={subjects:selected,study_goal_minutes:Number(goal),onboarding_completed:true,theme:mode,birth_year:parsedBirthYear};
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
  }catch(e:any){setError(e?.message||copy.saveFailed);}
  finally{setBusy(false);}
 }
 const minutes=GOALS.find(item=>item.value===goal)?.minutes??20;
 const card=sampleCard(language,selected);
 // A draft saved on a later step must not skip the required subject.
 const current=selected.length?step:0;
 const blocked=current===0&&!selected.length;
 const years=Array.from({length:100},(_,index)=>new Date().getFullYear()-index);
 return <SafeAreaView style={s.safe}>
  <View style={s.header}>
   <SpringPressable accessibilityRole="button" accessibilityLabel={copy.back} onPress={()=>go(current-1)} disabled={current===0} style={[s.iconButton,current===0&&s.hidden]}><Ionicons name="chevron-back" size={22} color={c.text}/></SpringPressable>
   <View style={s.progress} accessible accessibilityLabel={copy.progress(current+1)}>{Array.from({length:STEP_COUNT},(_,index)=><View key={index} style={[s.segment,index<=current&&s.segmentDone]}/>)}</View>
   <SpringPressable accessibilityRole="button" accessibilityLabel={copy.theme} onPress={()=>setMode(mode==="dark"?"light":"dark")} style={s.iconButton}><Ionicons name={mode==="dark"?"sunny-outline":"moon-outline"} size={20} color={c.muted}/></SpringPressable>
   <SpringPressable accessibilityRole="button" accessibilityLabel={copy.exit} onPress={saveAndExit} style={s.iconButton}><Ionicons name="close" size={22} color={c.muted}/></SpringPressable>
  </View>
  <ScrollView ref={scroll} style={s.flex} contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
   <Animated.View style={{opacity:enter,transform:[{translateX:enter.interpolate({inputRange:[0,1],outputRange:[36*direction.current,0]})}]}}>
    {current===0?<SubjectsStep copy={copy} colors={c} selected={selected} onToggle={toggle}/>
    :current===1?<TryStep copy={copy} colors={c} question={card.question} answer={card.answer} result={result} onResult={value=>{void playSound("tap");setResult(value);}}/>
    :current===2?<GoalStep copy={copy} colors={c} goal={goal} onGoal={value=>{void playSound("tap");setGoal(value);}}/>
    :current===3?<RankStep copy={copy} colors={c} compete={leaderboardChoice} birthYear={birthYearInput} onCompete={setLeaderboardChoice} onPickYear={()=>setBirthYearPickerOpen(true)}/>
    :<ReadyStep copy={copy} colors={c} selected={selected} minutes={minutes} compete={leaderboardChoice} onPlans={()=>router.push("/plus")}/>}
   </Animated.View>
  </ScrollView>
  <View style={s.footer}>
   {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
   <SpringPressable accessibilityRole="button" accessibilityState={{disabled:blocked||busy}} disabled={blocked||busy} onPress={current===STEP_COUNT-1?finish:()=>go(current+1)} style={[s.primary,blocked&&s.primaryBlocked]}>
    {busy?<ActivityIndicator color={c.onAccent}/>:<Text style={[s.primaryText,blocked&&s.primaryTextBlocked]}>{blocked?copy.pickOne:current===STEP_COUNT-1?copy.start:current===1&&!result?copy.skip:copy.continue}</Text>}
   </SpringPressable>
  </View>
  <Modal visible={birthYearPickerOpen} transparent animationType="slide" onRequestClose={()=>setBirthYearPickerOpen(false)}>
   <View style={s.backdrop}>
    <Pressable style={StyleSheet.absoluteFill} accessibilityLabel={copy.back} onPress={()=>setBirthYearPickerOpen(false)}/>
    <View style={s.sheet}>
     <Text style={s.sheetTitle}>{copy.birthSheet}</Text>
     <ScrollView style={s.years} contentContainerStyle={s.yearGrid}>
      {years.map(year=><Pressable key={year} accessibilityRole="button" onPress={()=>{setBirthYearInput(String(year));setBirthYearPickerOpen(false);}} style={[s.yearOption,String(year)===birthYearInput&&s.yearOptionActive]}><Text style={[s.yearText,String(year)===birthYearInput&&s.yearTextActive]}>{year}</Text></Pressable>)}
     </ScrollView>
     <Pressable accessibilityRole="button" onPress={()=>{setBirthYearInput("");setBirthYearPickerOpen(false);}} style={s.clear}><Text style={s.clearText}>{copy.clear}</Text></Pressable>
    </View>
   </View>
  </Modal>
 </SafeAreaView>;
}

const makeStyles=(c:ThemeColors)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},flex:{flex:1},
 header:{flexDirection:"row",alignItems:"center",gap:4,paddingHorizontal:10,paddingTop:Platform.OS==="android"?36:10,width:"100%",maxWidth:560,alignSelf:"center"},
 iconButton:{width:44,height:44,alignItems:"center",justifyContent:"center"},hidden:{opacity:0},
 progress:{flex:1,flexDirection:"row",gap:5,marginHorizontal:6},segment:{flex:1,height:8,borderRadius:4,backgroundColor:c.border},segmentDone:{backgroundColor:c.accent},
 body:{padding:20,paddingTop:18,paddingBottom:24,width:"100%",maxWidth:560,alignSelf:"center"},
 footer:{paddingHorizontal:20,paddingTop:10,paddingBottom:18,width:"100%",maxWidth:560,alignSelf:"center"},
 primary:{minHeight:56,borderRadius:18,backgroundColor:c.accent,alignItems:"center",justifyContent:"center"},primaryBlocked:{backgroundColor:c.surfaceAlt},primaryText:{color:c.onAccent,fontSize:17,fontWeight:"900"},primaryTextBlocked:{color:c.muted,fontSize:14},
 error:{color:c.danger,fontSize:13,lineHeight:18,marginBottom:10,textAlign:"center"},
 backdrop:{flex:1,justifyContent:"flex-end",backgroundColor:"rgba(3,14,24,0.6)"},
 sheet:{maxHeight:"65%",backgroundColor:c.surface,borderTopLeftRadius:26,borderTopRightRadius:26,padding:20,width:"100%",maxWidth:560,alignSelf:"center"},
 sheetTitle:{color:c.text,fontSize:18,fontWeight:"900",marginBottom:14},
 years:{flexGrow:0},yearGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",rowGap:8},
 yearOption:{width:"23%",minHeight:44,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:c.surfaceAlt},yearOptionActive:{backgroundColor:c.accent},
 yearText:{color:c.text,fontSize:15,fontWeight:"700"},yearTextActive:{color:c.onAccent},
 clear:{minHeight:46,alignItems:"center",justifyContent:"center",marginTop:8},clearText:{color:c.muted,fontSize:14,fontWeight:"800"},
});
