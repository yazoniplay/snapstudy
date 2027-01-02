import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { supabase } from "./supabase";

import { APP_LANGUAGES, setCurrentLanguage, tr, type AppLanguage } from "./i18n/translate";

export { tr, msg, locale, currentLanguage, type AppLanguage } from "./i18n/translate";

// Short keys used with t(); their English text is what gets translated.
const english = {
  dashboardScan:"Scan notes",dashboardScanSub:"Photo to study set",dashboardText:"Create from text",dashboardTextSub:"Paste your notes",dashboardFocus:"Focus room",dashboardFocusSub:"Pomodoro · 25 min",dashboardSets:"Study sets",dashboardSetsSub:"Review and continue",dashboardLevel:"Your level",dashboardXP:"Total XP",dashboardTip:"Study tip",dashboardRecall:"Test yourself",dashboardRecallSub:"Try recalling the answer before flipping a flashcard. Retrieval practice helps make it stick.",dashboardProgress:"Keep earning XP",dashboardViewProgress:"View your progress",dashboardWelcome:"What would you like to learn today?",
  home:"Home",studyHub:"My Study",history:"History",friends:"Friends",ranks:"Ranks",plusNavTitle:"SnapStudy Plus",plusNavSub:"More ways to study. More control.",plusNavAction:"Go Plus ↗",language:"App language",languageSub:"Choose your app language. Your choice is remembered.",english:"English",swedish:"Swedish",arabic:"Arabic",
  studySmarter:"Study smarter.",ready:"Ready to learn?",dayStreak:"day streak",sessions:"sessions",questions:"questions",
  turnNotes:"Turn notes into a study session",scanSub:"Scan a page for a summary, key concepts, an explanation, a study plan and practice.",
  scanNotes:"📷  Scan notes",choosePhotos:"Choose from photos",yourToolkit:"Your toolkit",recentSessions:"Recent sessions",historyTitle:"Study history",historySub:"Pick up where you left off.",libraryLabel:"YOUR LIBRARY",emptyHistory:"Nothing here yet",emptyHistorySub:"Scan your first page and your study session will show up here.",startStudying:"Start studying",viewAll:"View all →",
  flashcards:"Flashcards",recallFaster:"Recall faster",smartQuiz:"Smart quiz",instantFeedback:"Instant feedback",practiceTest:"Practice test",examMode:"Exam mode",summary:"Summary",keyIdeas:"Key ideas",
  betterScans:"Better scans = better answers",scanTip:"Use good lighting and keep the whole page inside the frame.",settings:"Account & settings →",
  back:"‹  Back",profile:"Your profile",manageAccount:"Manage your SnapStudy account.",name:"Name",yourName:"Your name",email:"Email",saveChanges:"Save changes",saving:"Saving…",appearance:"Appearance",appearanceSub:"Choose your look. Appearance settings sync to your SnapStudy account when online.",light:"☀ Light",dark:"☾ Dark",session:"Session",sessionSub:"You are signed in and your account session is stored securely on this device.",signOut:"Sign out",credits:"Credits",creditsDescription:"Made by Yazoni, with Expo, React Native, Supabase and Ionicons.",loading:"Loading…",saved:"Saved",profileUpdated:"Your profile was updated.",couldntSave:"Couldn't save",
  newScan:"‹  New scan",studySession:"STUDY SESSION",explain:"Explain simply",keyConcepts:"Key concepts",studyPlan:"Study plan",teachBack:"Teach it back",focusTimer:"Focus timer",tapReveal:"Tap to reveal answer",question:"Question",answer:"Answer",previous:"Previous",next:"Next",startFocus:"Start 25-minute focus",pause:"Pause",resume:"Resume",reset:"Reset",minutes:"minutes",writeExplanation:"Write an explanation in your own words…",teachBackTip:"Try explaining the topic without looking at your notes.",planStep1:"Read the summary once",planStep2:"Explain the key concepts aloud",planStep3:"Test yourself with flashcards",planStep4:"Finish by teaching it back",simpleExplanation:"In plain language",keyConceptHint:"These are the main ideas pulled from your generated flashcards.",focusDone:"Focus session complete 🎉",focusReady:"Put distractions away and work on this topic.",cameraHint:"Frame your notes",buildingSession:"Building your study session…",readingNotes:"Reading your notes and creating practice.",couldntAnalyze:"Couldn’t analyze notes",checkConnection:"Check your connection and AI service settings.",backHome:"Back home",card:"Card",of:"of",dueCards:"Due cards",showAllCards:"Show all cards",reviewDue:"Review due",allCaughtUp:"You’re all caught up 🎉",noCardsDue:"No cards are due right now. Switch back to all cards or return later.",studyAllCards:"Study all cards",howRemembered:"How well did you remember it?",again:"Again",hard:"Hard",good:"Good",easy:"Easy",minutesShort:"min",daysShort:"days",quiz:"Quiz",quizComplete:"Quiz complete 🎉",score:"Score",retakeQuiz:"Retake quiz",correct:"Correct ✓",notQuite:"Not quite",finish:"Finish",questionProgress:"Question",hideAnswer:"Hide answer",restartTest:"Restart test",seePlus:"See SnapStudy Plus",plusBanner:"Explore premium",plusTitle:"Get more from every study session",plusDescription:"More AI study tools and a cleaner study experience.",plusLink:"Explore Plus →", plusBack:"Back",plusHeroTitle:"Make every study session count.",plusHeroSub:"More room to practise. Less friction. Your notes stay the starting point.",currencyLabel:"Price currency",currencyNote:"Choose how the proposed monthly price is displayed.",perMonth:"/ month · proposed price",paymentsOff:"COMING LATER · PAYMENTS AREN’T ACTIVE",freeTitle:"Free, and always useful",free1:"Scan notes and get a summary",free2:"Flashcards, quizzes and practice tests",free3:"Key concepts, study plans and focus timer",free4:"Light/dark mode, languages and accent colors",benefitsTitle:"Planned Plus benefits",benefit1:"Higher daily AI scan limits",benefit2:"More saved study sessions and practice",benefit3:"An ad-free experience",benefit4:"Extra personalization options",plusDisclaimer:"These benefits and prices are ideas, not active subscription terms. Currency prices are proposed equivalents, not live exchange-rate conversions. Payments, usage limits and premium access will be built and tested before launch.",interestButton:"I’m interested",interestSaved:"You’re on the interest list ✓",interestNote:"This only saves your interest on this device. It does not start a subscription or send a notification.",freeButton:"Keep studying for free",savedInterestTitle:"Saved",savedInterestBody:"Your interest is saved on this device. No payment has been taken.",saveFailedTitle:"Not saved",saveFailedBody:"Please try again.",accountEyebrow:"ACCOUNT",usernameLabel:"Username (3–24 characters)",streakLeaderboard:"Streak leaderboard",leaderboardDescription:"Choose whether your name, avatar and study streak appear on the public leaderboard. Your email is never shown.",visibleLeaderboard:"Visible on leaderboard",privateProfile:"Private profile",streakVisible:"Other students can see your streak.",streakPrivate:"Opt in to compete with other students.",viewLeaderboard:"View streak leaderboard →",studyStreak:"Your study streak 🔥",currentDays:"Current days",personalBest:"Personal best",streakHelp:"Your streak updates when you open a study session. Study on consecutive days to keep it going.",accentColor:"Accent color",accentHelp:"Make SnapStudy yours. Pick a color or enter any HEX color.",applyColor:"Apply custom color",resetColor:"Reset to default purple",loadingAccount:"Loading account…",imageTooLarge:"Image too large",imageSizeHelp:"Choose an image smaller than 5 MB.",signInAgain:"Please sign in again.",avatarUpdated:"Avatar updated",avatarSaved:"Your new profile picture is saved.",uploadAvatarFailed:"Couldn’t upload avatar",tryDifferentImage:"Try a different image.",leaderboardUpdateFailed:"Couldn’t update leaderboard setting",colorUpdated:"Color updated",colorApplied:"Your accent color has been applied.",historyLoadFailed:"Couldn’t load history.",plusActiveStatus:"SnapStudy Plus is active",plusActiveBody:"Your subscription has been verified.",studySubject:"Study",weakTopics:"Weak topics",weakTopicsSub:"Review questions you keep missing.",examPlanner:"Exam study plan",examPlannerSub:"Set an exam date and daily goal.",weakTopicsTitle:"Topics to practise",weakTopicsEmpty:"No weak topics yet. Finish a quiz and missed questions will appear here.",startWeakReview:"Start focused review",missedCount:"misses",mastered:"Mastered",clearMastered:"Clear mastered",plannerTitle:"Your exam plan",examDate:"Exam date",examDateHint:"YYYY-MM-DD",dailyGoal:"Daily study goal",minutesUnit:"minutes/day",savePlan:"Save plan",planSaved:"Study plan saved.",daysLeft:"days until exam",planToday:"Your plan",dueReviewTask:"Review due flashcards",weakReviewTask:"Practise weak topics",savedMaterialTask:"Study saved material",scanToStart:"Scan notes to build your plan",noExamDate:"Set an exam date for a countdown.",plusStatusTitle:"Subscription status",freePlanActive:"Free plan · active",plusNotActive:"Plus is a preview. Payments and subscriptions are not active."
 } as const;
type TranslationKey = keyof typeof english;
type LanguageContextValue = { language: AppLanguage; setLanguage: (language: AppLanguage) => void; t: (key: TranslationKey) => string };
const Context = createContext<LanguageContextValue>({language:"en",setLanguage:()=>{},t:(key)=>english[key]});
export function LanguageProvider({children}:{children:React.ReactNode}) {
 const [language,setLanguageState]=useState<AppLanguage>("en");
 const languageRef=useRef<AppLanguage>(language);languageRef.current=language;
 setCurrentLanguage(language);
 useEffect(()=>{const alertAny=Alert as any;const original=alertAny.alert;alertAny.alert=(title:string,message?:string,buttons?:any[],options?:any)=>original(translateUiText(title,languageRef.current),message?translateUiText(message,languageRef.current):message,buttons?.map(button=>({...button,text:button.text?translateUiText(button.text,languageRef.current):button.text})),options);return()=>{alertAny.alert=original;};},[]);

 useEffect(()=>{
  let active=true;
  async function restoreLanguage(){
   try{
    const local=await AsyncStorage.getItem("snapstudy:language");
    if(!active)return;
    const supported=APP_LANGUAGES;
    if(supported.includes(local as AppLanguage))setLanguageState(local as AppLanguage);
    const {data}=await supabase.auth.getSession();
    if(!active)return;
    const metadata=data.session?.user.user_metadata||{};
    const remote=metadata.app_language||metadata.language;
    if(supported.includes(remote as AppLanguage)){
     setLanguageState(remote as AppLanguage);
     await AsyncStorage.setItem("snapstudy:language",remote as AppLanguage).catch(()=>{});
    }
   }catch{
    // Keep the locally cached language when session or storage is unavailable.
   }
  }
  void restoreLanguage();
  return()=>{active=false;};
 },[]);
 const setLanguage=(next:AppLanguage)=>{setLanguageState(next);AsyncStorage.setItem("snapstudy:language",next).catch(()=>{});};
 const value=useMemo(()=>({language,setLanguage,t:(key:TranslationKey)=>tr(english[key],undefined,language)}),[language]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useLanguage(){return useContext(Context);}
/** Translate a rendered string that matches a catalog entry, keeping surrounding space. */
export function translateUiText(value:string,language:AppLanguage):string{
 const normalized=value.trim();
 if(!normalized)return value;
 const translated=tr(normalized,undefined,language);
 return translated===normalized?value:value.replace(normalized,()=>translated);
}
