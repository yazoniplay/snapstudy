import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../components/LocalizedText";
import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Alert, Animated, Image, Pressable, SafeAreaView, ScrollView, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { supabase } from "../lib/supabase";
import AdBanner from "../components/AdBanner";
import ConfirmActionModal from "../components/ConfirmActionModal";
import { LinkRow, SegmentedControl, SettingsGroup, SwitchRow } from "../components/SettingsControls";
import SpringPressable from "../components/SpringPressable";
import StreakCard from "../components/StreakCard";
import { springTo } from "../lib/motion";
import { useSoundEnabled } from "../lib/sounds";
import { useReminders } from "../lib/reminders";

import { useTheme, type ThemeColors } from "../lib/theme";
import { countWords, countUsernameCharacters, MAX_PROFILE_BIO_LENGTH, MAX_PROFILE_BIO_WORDS, MAX_USERNAME_GRAPHEMES, normalizeUsername } from "../lib/input-validation";
import { useLanguage, type AppLanguage } from "../lib/language";
import PlusUpsell from "../components/PlusUpsell";
import { forgetPushToken } from "../lib/push";
import { addStreakWidget, widgetSupported } from "../widgets/sync";
export default function Account() {
  const { colors:c, mode, setMode, accentColor, setAccentColor, fontScale, setFontScale } = useTheme();
  const { width: viewportWidth } = useWindowDimensions();
  const wideSettings = viewportWidth >= 820;
  const [selectedSettings, setSelectedSettings] = useState("Profile");
  const [openSection, setOpenSection] = useState<string | null>(null);
  const sectionMotion = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    sectionMotion.setValue(0);
    springTo(sectionMotion, 1, "smooth").start();
  }, [openSection, selectedSettings, sectionMotion]);
  const { language, setLanguage, t } = useLanguage();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmSignOut,setConfirmSignOut]=useState(false);const [confirmDeleteData,setConfirmDeleteData]=useState(false);const [deletingData,setDeletingData]=useState(false);
  const [signingOut,setSigningOut]=useState(false);
  const [colorDraft, setColorDraft] = useState(accentColor);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [profileAbout,setProfileAbout]=useState("");
  const [profileStatus,setProfileStatus]=useState("Ready to study");
  const [profileBanner,setProfileBanner]=useState("violet");
  const [avatarEffect,setAvatarEffect]=useState("glow");
  const [handle, setHandle] = useState("");
  const [soundOn, setSoundOn] = useSoundEnabled();
  const reminders = useReminders(language);
  const [leaderboardOptIn,setLeaderboardOptIn]=useState(false);
  const [showNameAvatar,setShowNameAvatar]=useState(false);
  const [showStreakXp,setShowStreakXp]=useState(false);
  const [birthYear,setBirthYear]=useState<number|null>(null);
  const [guardianConsentAt,setGuardianConsentAt]=useState<string|null>(null);
  const [dailyGoal, setDailyGoal] = useState(30);
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [cardDensity,setCardDensity]=useState<"comfortable"|"compact">("comfortable");

  const [contentLanguage,setContentLanguage]=useState<"auto"|AppLanguage>("auto");
  const s = makeStyles(c);
  useEffect(() => { AsyncStorage.getItem("snapstudy:motion").then(value=>{if(value==="off")setMotionEnabled(false);}).catch(()=>{}); AsyncStorage.multiGet(["snapstudy:daily-goal","snapstudy:focus-minutes","snapstudy:break-minutes","snapstudy:card-density","snapstudy:font-scale","snapstudy:content-language"]).then(values => { const goal=Number(values[0]?.[1]); const focus=Number(values[1]?.[1]); const rest=Number(values[2]?.[1]); if([15,30,45,60,90].includes(goal))setDailyGoal(goal); if([15,20,25,30,45].includes(focus))setFocusMinutes(focus); if([5,10,15].includes(rest))setBreakMinutes(rest); if(values[3]?.[1]==="compact")setCardDensity("compact"); if(["small","normal","large","extra-large"].includes(values[4]?.[1]||""))setFontScale(values[4]?.[1] as "small"|"normal"|"large"|"extra-large"); if(["auto","en","sv","ar","es","fr","de","pt","hi","zh","ja","tr"].includes(values[5]?.[1]||""))setContentLanguage(values[5]?.[1] as "auto"|AppLanguage); }).catch(()=>{}); }, []);
  function savePreference(key: string, value: number, setter: (value:number)=>void) { setter(value); AsyncStorage.setItem(key,String(value)).catch(()=>{}); supabase.auth.updateUser({data:{[key.replace("snapstudy:","").replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase())]:value}}).then(()=>{}).catch(()=>{}); }
  const colorPresets = ["#8B5CF6","#EC4899","#EF4444","#F97316","#EAB308","#22C55E","#14B8A6","#06B6D4","#3B82F6","#6366F1","#A855F7","#F43F5E","#84CC16","#0F766E","#F8FAFC","#111827"];
  useEffect(() => { setColorDraft(accentColor); }, [accentColor]);
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) {
        router.replace("/auth");
        return;
      }
      setEmail(user.email ?? "");
      setName((user.user_metadata?.full_name as string) ?? "");
      const remoteFontScale = user.user_metadata?.fontScale;
      if (["small","normal","large","extra-large"].includes(remoteFontScale)) {
        setFontScale(remoteFontScale as "small"|"normal"|"large"|"extra-large");
      }
      setProfileAbout(typeof user.user_metadata?.profile_about==="string"?user.user_metadata.profile_about:"");
      setProfileStatus(typeof user.user_metadata?.profile_status==="string"?user.user_metadata.profile_status:"Ready to study");
      setProfileBanner(typeof user.user_metadata?.profile_banner==="string"?user.user_metadata.profile_banner:"violet");
      setAvatarEffect(typeof user.user_metadata?.avatar_effect==="string"?user.user_metadata.avatar_effect:"glow");
      const profileResult = await supabase.from("profiles").select("username,display_name,avatar_url,current_streak,longest_streak,profile_about,profile_status,leaderboard_opt_in,consent_set_at,show_name_avatar,show_streak_xp,birth_year,guardian_consent_at").eq("id", user.id).maybeSingle();
      const profile=profileResult.data;
      if(profile){
        setHandle(profile.username||"");
        if(profile.display_name)setName(profile.display_name);
        setAvatarUrl(profile.avatar_url||null);
        setProfileAbout(profile.profile_about||"");
        setProfileStatus(profile.profile_status||"Ready to study");
        setLeaderboardOptIn(profile.leaderboard_opt_in===true&&!!profile.consent_set_at);
        setShowNameAvatar(profile.show_name_avatar===true);
        setShowStreakXp(profile.show_streak_xp===true);
        setBirthYear(typeof profile.birth_year==="number"?profile.birth_year:null);
        setGuardianConsentAt(profile.guardian_consent_at||null);
        if(!profile.consent_set_at){
          const year=typeof profile.birth_year==="number"?profile.birth_year:null;
          const eligible=year!==null&&new Date().getFullYear()-year>=17;
          Alert.alert("Weekly leaderboard","Want to compete on the weekly leaderboard? You can change this anytime.",[
            {text:"Not now",style:"cancel",onPress:()=>updateLeaderboardConsent(false)},
            ...(eligible?[{text:"Join",onPress:()=>updateLeaderboardConsent(true,false,false,year)}]:[]),
          ]);
        }
      }
      const savedAccent = user.user_metadata?.accent_color;
      if (typeof savedAccent === "string" && /^#[0-9A-Fa-f]{6}$/.test(savedAccent)) { setAccentColor(savedAccent); setColorDraft(savedAccent.toUpperCase()); }
      setLoading(false);
    });
  }, []);

  async function withdrawCoachConsent(){
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError||!user){Alert.alert("Could not update consent","Please sign in again and retry.");return;}
    const {data,error}=await supabase.rpc("save_ai_coach_consent",{p_accepted:false,p_session_topics_opt_in:false,p_version:"2026-12-01-v2"});
    if(error||data!==true)Alert.alert("Could not update consent",error?.message||"Your privacy choice was not saved.");
    else Alert.alert("AI Study Coach consent withdrawn","The AI Coach will ask for consent again before another session.");
  }
  async function saveLeaderboardVisibility(nextName:boolean,nextStats:boolean){
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError||!user){Alert.alert("Could not save privacy settings","Please sign in again and retry.");return;}
    const {error}=await supabase.from("profiles").update({show_name_avatar:nextName,show_streak_xp:nextStats}).eq("id",user.id);
    if(error){Alert.alert("Could not save privacy settings",error.message);return;}
    setShowNameAvatar(nextName);setShowStreakXp(nextStats);
  }
  async function updateLeaderboardConsent(nextOptIn:boolean,nextName=showNameAvatar,nextStats=showStreakXp,yearOverride:number|null=birthYear){
    const currentYear=new Date().getFullYear();
    const isAdult=yearOverride!==null&&currentYear-yearOverride>=17;
    if(nextOptIn&&!isAdult&&!guardianConsentAt){
      Alert.alert("Parent or guardian approval required","If your age is unknown or you are under 17, a parent or guardian must approve participation before this account can appear. You can still view opted-in students without joining.");
      return;
    }
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError||!user){Alert.alert("Could not save privacy settings","Please sign in again and retry.");return;}
    const patch={leaderboard_opt_in:nextOptIn,show_name_avatar:nextOptIn&&nextName,show_streak_xp:nextOptIn&&nextStats,consent_set_at:new Date().toISOString()};
    const {error}=await supabase.from("profiles").update(patch).eq("id",user.id);
    if(error){Alert.alert("Could not save privacy settings",error.message);return;}
    setLeaderboardOptIn(nextOptIn);setShowNameAvatar(nextOptIn&&nextName);setShowStreakXp(nextOptIn&&nextStats);
  }
  async function save() {
    const cleanHandle = normalizeUsername(handle);
    const bioWords = countWords(profileAbout);
    if (bioWords > MAX_PROFILE_BIO_WORDS) {
      Alert.alert("Bio is too long", "Your bio can contain up to 5,000 words. Shorten it slightly and try again.");
      return;
    }
    if (profileAbout.length > MAX_PROFILE_BIO_LENGTH) {
      Alert.alert("Bio is too long", "Your bio exceeds the supported character limit. Shorten it slightly and try again.");
      return;
    }
    const handleCharacters = countUsernameCharacters(cleanHandle);
    if (handleCharacters > MAX_USERNAME_GRAPHEMES) {
      Alert.alert("Username is too long", "Your username can contain up to 24 characters, including emoji.");
      return;
    }
    setSaving(true);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error(t("signInAgain"));
      const cleanName = name.trim().slice(0, 60) || "Student";
      const { error: authError } = await supabase.auth.updateUser({
        data: { full_name: cleanName, profile_status: profileStatus.slice(0,80), profile_banner: profileBanner, avatar_effect: avatarEffect },
      });
      const { error: profileError } = await supabase.from("profiles").update({
        display_name: cleanName,
        profile_about: profileAbout,
        profile_status: profileStatus.slice(0,80),
        ...(cleanHandle ? { username: cleanHandle } : {}),
      }).eq("id", user.id);
      if (authError || profileError) throw authError || profileError;
      setName(cleanName);
      setHandle(cleanHandle);
      Alert.alert(t("saved"), t("profileUpdated"));
    } catch (error: any) {
      Alert.alert(t("couldntSave"), error?.message || "Couldn't update profile.");
    } finally {
      setSaving(false);
    }
  }

  async function chooseAvatar() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.82 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) { Alert.alert(t("imageTooLarge"), t("imageSizeHelp")); return; }
    setAvatarBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error(t("signInAgain"));
      const response = await fetch(asset.uri);
      const body = await response.arrayBuffer();
      const mime = asset.mimeType || "image/jpeg";
      const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : mime === "image/gif" ? "gif" : "jpg";
      const path = user.id + "/avatar-" + Date.now() + "." + ext;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, body, { contentType: mime, upsert: false });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage.from("avatars").getPublicUrl(path);
      const url = publicData.publicUrl;
      const { error: profileError } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
      if (profileError) throw profileError;
      setAvatarUrl(url);
      Alert.alert(t("avatarUpdated"), t("avatarSaved"));
    } catch (e: any) {
      Alert.alert(t("uploadAvatarFailed"), e?.message || t("tryDifferentImage"));
    } finally { setAvatarBusy(false); }
  }


  async function deleteMyData(){
    setDeletingData(true);
    try{
      const {data,error}=await supabase.functions.invoke("delete-my-data");
      if(error)throw error;
      if(data?.success!==true)throw new Error(data?.error||"Deletion was not confirmed.");
      await supabase.auth.signOut({ scope: "local" });
      const localKeys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith("snapstudy:"));
      if (localKeys.length) await AsyncStorage.multiRemove(localKeys);
      setMode("dark");
      setAccentColor("#20BFC0");
      setLanguage("en");
      setConfirmDeleteData(false);
      router.replace("/auth");
    }catch(error:any){Alert.alert("Deletion failed",error?.message||"Your data could not be fully deleted. Contact support before trying again.");}
    finally{setDeletingData(false);}
  }
  async function signOut() {
    setSigningOut(true);
    await forgetPushToken();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    setSigningOut(false);
    if (error) Alert.alert("Sign out failed", error.message);
    else {setConfirmSignOut(false);router.replace("/auth");}
  }

  async function exportStudyData(){
    try{
      const keys=(await AsyncStorage.getAllKeys()).filter(key=>key.startsWith("snapstudy:"));
      const pairs=await AsyncStorage.multiGet(keys);
      const payload={exportedAt:new Date().toISOString(),app:"SnapStudy",localData:Object.fromEntries(pairs.filter(([,value])=>value!==null))};
      await Share.share({title:"SnapStudy data export",message:JSON.stringify(payload,null,2)});
    }catch(error:any){Alert.alert("Export failed",error?.message||"Could not export your study data.");}
  }

  async function sendPasswordReset(){
    if(!email){Alert.alert("No email found","Sign in again to manage your password.");return;}
    const {error}=await supabase.auth.resetPasswordForEmail(email);
    if(error)Alert.alert("Password reset failed",error.message);
    else Alert.alert("Check your email","We sent a password reset link to your account email.");
  }

  if (loading) return <SafeAreaView style={s.safe}><View style={s.center}><Text style={s.muted}>{t("loadingAccount")}</Text></View><ConfirmActionModal visible={confirmSignOut} title={language==="sv"?"Vill du logga ut?":"Sign out?"} message={language==="sv"?"Du behöver logga in igen för att fortsätta använda SnapStudy. Dina sparade studier raderas inte.":"You’ll need to sign in again to use SnapStudy. Your saved study data will not be deleted."} confirmLabel={language==="sv"?"Logga ut":"Sign out"} cancelLabel={language==="sv"?"Stanna kvar":"Stay signed in"} busy={signingOut} onCancel={()=>setConfirmSignOut(false)} onConfirm={signOut}/>
    </SafeAreaView>;

  const show = (key: string) => (wideSettings ? selectedSettings === key : openSection === key);
  const settingsCategories = [
    { title: "Profile", subtitle: "Name, username and photo", icon: "person-outline" as const },
    { title: "Study activity", subtitle: "Streaks and leaderboard", icon: "trophy-outline" as const },
    { title: "Study preferences", subtitle: "Goals and focus timing", icon: "options-outline" as const },
    { title: "Language", subtitle: "App and learning language", icon: "globe-outline" as const },
    { title: "Appearance", subtitle: "Theme, motion and colors", icon: "color-palette-outline" as const },
    { title: "Customization", subtitle: "Layout, text size and study language", icon: "options-outline" as const },
    { title: "About & credits", subtitle: "Creator and open-source attribution", icon: "information-circle-outline" as const },
    { title: "Account", subtitle: "Security and sign out", icon: "shield-checkmark-outline" as const },
  ];

  const categoryLabel=(value:string)=>language==="sv"?(({"Profile":"Profil","Study activity":"Studieaktivitet","Study preferences":"Studieinställningar","Language":"Språk","Appearance":"Utseende","Customization":"Anpassning","About & credits":"Om och krediter","Account":"Konto"} as Record<string,string>)[value]||value):language==="ar"?(({"Profile":"الملف الشخصي","Study activity":"نشاط الدراسة","Study preferences":"تفضيلات الدراسة","Language":"اللغة","Appearance":"المظهر","Customization":"التخصيص","About & credits":"حول التطبيق والشكر","Account":"الحساب"} as Record<string,string>)[value]||value):value;
  const categorySubtitle=(value:string)=>language==="sv"?(({"Name, username and photo":"Namn, användarnamn och foto","Streaks and leaderboard":"Studievanor och ranking","Goals and focus timing":"Mål och fokustid","App and learning language":"Appens språk och studiespråk","Theme, motion and colors":"Tema, animationer och färger","Layout, text size and study language":"Layout, textstorlek och studiespråk","Creator and open-source attribution":"Skapare och attribution av öppen källkod","Security and sign out":"Säkerhet och utloggning"} as Record<string,string>)[value]||value):language==="ar"?(({"Name, username and photo":"الاسم واسم المستخدم والصورة","Streaks and leaderboard":"سلسلة الدراسة والترتيب","Goals and focus timing":"الأهداف ومدة التركيز","App and learning language":"لغة التطبيق والتعلم","Theme, motion and colors":"السمة والحركة والألوان","Layout, text size and study language":"التخطيط وحجم النص ولغة الدراسة","Creator and open-source attribution":"المطوّر وشكر المشاريع المفتوحة","Security and sign out":"الأمان وتسجيل الخروج"} as Record<string,string>)[value]||value):value;

  return (
    <SafeAreaView style={s.safe}>
      <View style={{ flex: 1, flexDirection: wideSettings ? "row" : "column" }}>
        {wideSettings && <View style={s.sidebar}>
          <View style={s.sidebarHeader}><Text style={s.sidebarTitle}>Settings</Text><Text style={s.sidebarSubtitle}>SnapStudy</Text></View>
          {settingsCategories.map(category => {
            const active = selectedSettings === category.title;
            return <Pressable key={category.title} onPress={() => setSelectedSettings(category.title)} style={[s.sidebarItem, active && s.sidebarItemActive]}>
              <View style={[s.sidebarIcon, active && s.sidebarIconActive]}><Ionicons name={category.icon} size={19} color={active ? c.accent : c.muted} /></View>
              <View style={{ flex: 1 }}><Text style={[s.sidebarItemTitle, active && s.sidebarItemTitleActive]}>{categoryLabel(category.title)}</Text><Text style={s.sidebarItemSubtitle}>{categorySubtitle(category.subtitle)}</Text></View>
              <Ionicons name="chevron-forward" size={15} color={active ? c.accent : c.subtle} />
            </Pressable>;
          })}
          <Pressable onPress={() => router.replace("/")} style={s.sidebarBack}><Ionicons name="arrow-back-outline" size={17} color={c.muted}/><Text style={s.sidebarBackText}>{t("back")}</Text></Pressable>
        </View>}
        <Animated.ScrollView style={{ flex: 1, opacity: sectionMotion, transform: [{ translateY: sectionMotion.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }} contentContainerStyle={[s.container, wideSettings ? s.desktopContent : s.phoneContent]}>
          {!wideSettings && <SpringPressable onPress={() => (openSection ? setOpenSection(null) : router.replace("/"))} style={s.backLink} accessibilityRole="button"><Text style={s.back}>{openSection ? "‹ " + (language==="sv"?"Inställningar":language==="ar"?"الإعدادات":"Settings") : t("back")}</Text></SpringPressable>}
          {wideSettings?<Text style={s.eyebrow}>{t("accountEyebrow")}</Text>:null}
          <Text style={s.title}>{wideSettings ? categoryLabel(selectedSettings) : openSection ? categoryLabel(openSection) : (language==="sv"?"Inställningar":language==="ar"?"الإعدادات":"Settings")}</Text>
          <Text style={s.sub}>{wideSettings ? categorySubtitle(settingsCategories.find(item => item.title === selectedSettings)?.subtitle || "") : openSection ? categorySubtitle(settingsCategories.find(item => item.title === openSection)?.subtitle || "") : (language==="sv"?"Anpassa din studieplats och ditt konto.":language==="ar"?"خصّص مساحة الدراسة وحسابك.":"Personalize your study space and account.")}</Text>
          {(wideSettings || openSection === null) && <PlusUpsell />}

        {!wideSettings && openSection === null && (<>
        <SpringPressable onPress={() => setOpenSection("Profile")} pressScale={0.98} style={s.profileCard}>
          <View style={s.profileAvatar}>{avatarUrl ? <Image source={{uri:avatarUrl}} style={s.avatarImage}/> : <Text style={s.avatarText}>{(name || email)[0]?.toUpperCase() ?? "S"}</Text>}</View>
          <View style={{ flex: 1 }}><Text numberOfLines={1} style={s.profileName}>{name || email}</Text><Text numberOfLines={1} style={s.profileEmail}>{email}</Text></View>
          <Ionicons name="chevron-forward" size={17} color={c.subtle} />
        </SpringPressable>
        <View style={s.settingsList}>
          {settingsCategories.filter(category => category.title !== "Profile").map((category, index) => (
            <SpringPressable key={category.title} onPress={() => setOpenSection(category.title)} pressScale={0.985} style={[s.settingsRow, index > 0 && s.settingsRowDivider]}>
              <View style={s.settingsRowIcon}><Ionicons name={category.icon} size={19} color={c.accent} /></View>
              <View style={{ flex: 1 }}><Text style={s.settingsRowTitle}>{categoryLabel(category.title)}</Text><Text numberOfLines={1} style={s.settingsRowSub}>{categorySubtitle(category.subtitle)}</Text></View>
              <Ionicons name="chevron-forward" size={16} color={c.subtle} />
            </SpringPressable>
          ))}
        </View>
        </>)}

        {show("Profile") && (<>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="person-outline" size={18} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>Profile</Text><Text style={s.sectionSub}>Your name, username and photo</Text></View></View>
        <Pressable style={s.avatarWrap} onPress={chooseAvatar} disabled={avatarBusy}><View style={s.avatar}>{avatarUrl ? <Image source={{uri:avatarUrl}} style={s.avatarImage}/> : <Text style={s.avatarText}>{(name || email)[0]?.toUpperCase() ?? "S"}</Text>}</View><Text style={s.avatarEdit}>{avatarBusy ? "Uploading…" : "Change photo ↗"}</Text></Pressable>

        <View style={s.card}>
          <Text style={s.cardTitle}>{language==="sv"?"Profilförhandsvisning":language==="ar"?"معاينة الملف الشخصي":"Profile preview"}</Text>
          <LinearGradient colors={(profileBanner==="ocean"?["#0EA5E9","#2563EB"]:profileBanner==="sunset"?["#F97316","#DB2777"]:profileBanner==="forest"?["#10B981","#047857"]:["#8B5CF6","#4F46E5"]) as [string,string]} style={{borderRadius:18,padding:16,minHeight:150,justifyContent:"flex-end",overflow:"hidden"}}>
            <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
              <View style={{padding:avatarEffect==="glow"?4:2,borderRadius:40,borderWidth:avatarEffect==="none"?0:2,borderColor:avatarEffect==="glow"?"#FFFFFFCC":avatarEffect==="aura"?"#FDE68A":"transparent",backgroundColor:avatarEffect==="glow"?"#FFFFFF33":"transparent"}}>
                <View style={{width:54,height:54,borderRadius:30,overflow:"hidden",backgroundColor:"#FFFFFF33",alignItems:"center",justifyContent:"center"}}>{avatarUrl?<Image source={{uri:avatarUrl}} style={{width:54,height:54}}/>:<Text style={{fontSize:22,fontWeight:"900",color:"#FFFFFF"}}>{(name||email)[0]?.toUpperCase()||"S"}</Text>}</View>
              </View>
              <View style={{flex:1}}><Text style={{fontSize:19,fontWeight:"900",color:"#FFFFFF"}}>{name||"Student"}</Text><Text style={{fontSize:12,color:"#FFFFFFDD"}}>@{handle||"your_handle"}</Text><View style={{alignSelf:"flex-start",marginTop:5,backgroundColor:"#00000030",paddingHorizontal:9,paddingVertical:4,borderRadius:12}}><Text style={{fontSize:11,color:"#FFFFFF"}}>{profileStatus}</Text></View></View>
            </View>
            {!!profileAbout.trim()&&<Text numberOfLines={2} style={{color:"#FFFFFF",fontSize:12,marginTop:10}}>{profileAbout}</Text>}
          </LinearGradient>
          <Text style={s.cardText}>{language==="sv"?"Profilbanner":"Profile banner"}</Text>
          <SegmentedControl accessibilityLabel="Profile banner" value={profileBanner} onChange={value=>{setProfileBanner(value);supabase.auth.updateUser({data:{profile_banner:value}}).catch(()=>{});}} options={[{value:"violet",label:"Violet"},{value:"ocean",label:"Ocean"},{value:"sunset",label:"Sunset"},{value:"forest",label:"Forest"}]}/>
          <Text style={s.cardText}>{language==="sv"?"Avatar-effekt":"Avatar effect"}</Text>
          <SegmentedControl accessibilityLabel="Avatar effect" value={avatarEffect} onChange={value=>{setAvatarEffect(value);supabase.auth.updateUser({data:{avatar_effect:value}}).catch(()=>{});}} options={[{value:"none",label:language==="sv"?"Ingen":"None"},{value:"glow",label:language==="sv"?"Glöd":"Glow"},{value:"aura",label:"Aura"}]}/>
        </View>
        <View style={s.card}>
          <Text style={s.label}>{language==="sv"?"Status":"Status"}</Text><TextInput value={profileStatus} onChangeText={setProfileStatus} maxLength={48} placeholder={language==="sv"?"Redo att plugga":"Ready to study"} placeholderTextColor={c.subtle} style={s.input}/>
          <Text style={s.label}>{language==="sv"?"Om mig":"About me"}</Text><Text style={s.cardText}>{countWords(profileAbout).toLocaleString()} / 5,000 words</Text><TextInput value={profileAbout} onChangeText={setProfileAbout} maxLength={MAX_PROFILE_BIO_LENGTH} multiline placeholder={language==="sv"?"Skriv något om dig…":"Write up to 5,000 words about yourself…"} placeholderTextColor={c.subtle} style={[s.input,{minHeight:180,textAlignVertical:"top"}]}/>
          <Text style={s.label}>{t("name")}</Text>
          <TextInput value={name} onChangeText={setName} placeholder={t("yourName")} placeholderTextColor={c.subtle} style={s.input} />
          <Text style={s.label}>{t("usernameLabel")}</Text><TextInput value={handle} onChangeText={setHandle} placeholder="your_handle or 🧠📚" autoCapitalize="none" autoCorrect={false} placeholderTextColor={c.subtle} style={s.input} /><Text style={s.label}>{t("email")}</Text>
          <TextInput value={email} editable={false} style={[s.input, s.disabled]} />
          <Pressable style={s.primary} onPress={save} disabled={saving}>
            <Text style={s.primaryText}>{saving ? t("saving") : t("saveChanges")}</Text>
          </Pressable>
        </View>


        </>)}
        {show("Study activity") && (<>
        <SettingsGroup title="Weekly leaderboard privacy" footer={"If enabled, other opted-in students in your league can see your leaderboard entry using the visibility settings below."+(((birthYear===null||new Date().getFullYear()-birthYear<17)&&!guardianConsentAt)?"\n\nA parent or guardian must approve participation before this account can appear. You can still view opted-in students in your league.":"")}>
          <SwitchRow label="Show me on the weekly leaderboard" value={leaderboardOptIn} onValueChange={next=>updateLeaderboardConsent(next)}/>
        </SettingsGroup>
        <SettingsGroup title="Choose what other opted-in students can see when you participate." footer={leaderboardOptIn?"Your streak and weekly XP are visible only when this option is enabled.":"These visibility choices are saved privately and do not appear on the leaderboard unless you join."}>
          <SwitchRow label="Show my display name and avatar" value={showNameAvatar} onValueChange={next=>saveLeaderboardVisibility(next,showStreakXp)}/>
          <SwitchRow label="Show my streak and XP" value={showStreakXp} onValueChange={next=>saveLeaderboardVisibility(showNameAvatar,next)}/>
        </SettingsGroup>
        {reminders.supported && <SettingsGroup title="Reminders" footer={reminders.blocked ? "Notifications are blocked. Allow them for SnapStudy in your phone's settings." : "One notification at 19:00 on days you haven't studied yet."}>
          <SwitchRow label="Streak reminders" value={reminders.on} onValueChange={reminders.change}/>
        </SettingsGroup>}
        {widgetSupported && <SettingsGroup title="Home screen" footer="See your streak without opening the app.">
          <LinkRow label="Add streak widget" chevron onPress={async()=>{if(!(await addStreakWidget().catch(()=>false)))Alert.alert("Add it from your home screen","Press and hold an empty space, choose Widgets, then SnapStudy.");}}/>
        </SettingsGroup>}
        <SettingsGroup title="Feedback" footer="Short sounds for flashcards, quizzes and streaks. They follow your phone's silent switch.">
          <SwitchRow label="Sound effects" value={soundOn} onValueChange={setSoundOn}/>
        </SettingsGroup>
        <SettingsGroup>
          <LinkRow label={t("viewLeaderboard")} chevron onPress={()=>router.push("/leaderboard")}/>
          <LinkRow label="Leave the leaderboard" tone="danger" disabled={!leaderboardOptIn} onPress={()=>updateLeaderboardConsent(false,false,false)}/>
        </SettingsGroup>

        <StreakCard/>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="person-circle-outline" size={19} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>Study activity</Text><Text style={s.sectionSub}>Your streaks and community progress</Text></View></View>

        </>)}
        {show("Study preferences") && (<>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="options-outline" size={19} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>Study preferences</Text><Text style={s.sectionSub}>Set the pace that works for you</Text></View></View>
        <View style={s.card}>
          <Text style={s.cardTitle}>Daily study goal</Text><Text style={s.cardText}>Choose how many minutes you want to study each day.</Text>
          <SegmentedControl accessibilityLabel="Daily goal" value={dailyGoal} onChange={value=>savePreference("snapstudy:daily-goal",value,setDailyGoal)} options={[15,30,45,60,90].map(value=>({value,label:value+"m"}))}/>
          <View style={s.preferenceDivider}/><Text style={s.cardTitle}>Focus session</Text><Text style={s.cardText}>Length of a single Pomodoro session.</Text>
          <SegmentedControl accessibilityLabel="Focus length" value={focusMinutes} onChange={value=>savePreference("snapstudy:focus-minutes",value,setFocusMinutes)} options={[15,20,25,30,45].map(value=>({value,label:value+"m"}))}/>
          <View style={s.preferenceDivider}/><Text style={s.cardTitle}>Short break</Text><Text style={s.cardText}>Take a breather between focus sessions.</Text>
          <SegmentedControl accessibilityLabel="Break length" value={breakMinutes} onChange={value=>savePreference("snapstudy:break-minutes",value,setBreakMinutes)} options={[5,10,15].map(value=>({value,label:value+"m"}))}/>
        </View>

        </>)}
        {show("Language") && (<>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="globe-outline" size={19} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>Language</Text><Text style={s.sectionSub}>App interface and learning language</Text></View></View>
        <View style={s.card}>
          <Text style={s.cardTitle}>{t("language")}</Text>
          <Text style={s.cardText}>{t("languageSub")}</Text>
          <View style={s.choiceRow}>
            {([["en","English"],["sv","Svenska"],["ar","العربية"],["es","Español"],["fr","Français"],["de","Deutsch"],["pt","Português"],["hi","हिन्दी"],["zh","中文"],["ja","日本語"],["tr","Türkçe"]] as [AppLanguage,string][]).map(([code,label])=><Pressable key={code} style={[s.choiceChip,language===code&&s.choiceChipActive]} onPress={()=>{setLanguage(code);supabase.auth.updateUser({data:{language:code}}).catch(()=>{});}}><Text style={[s.choiceText,language===code&&s.choiceTextActive]}>{label}</Text></Pressable>)}
          </View>
        </View>


        </>)}
        {show("Appearance") && (<>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="color-palette-outline" size={19} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>Appearance & personalization</Text><Text style={s.sectionSub}>Make SnapStudy feel like yours</Text></View></View>
        <View style={s.card}>
          <Text style={s.cardTitle}>{t("appearance")}</Text>
          <Text style={s.cardText}>{t("appearanceSub")}</Text>
          <Text style={[s.cardTitle,{marginTop:14}]}>{language==="sv"?"Appspråk":language==="ar"?"لغة التطبيق":"App language"}</Text>
          <Text style={s.cardText}>{language==="sv"?"Välj språket för SnapStudy. Ditt val synkas till andra enheter.":language==="ar"?"اختر لغة التطبيق. تتم مزامنة اختيارك مع أجهزتك الأخرى.":"Choose SnapStudy's interface language. Your choice syncs to your other devices."}</Text>
          <View style={s.choiceRow}>
            {([{value:"en",label:"English"},{value:"sv",label:"Svenska"},{value:"ar",label:"العربية"}] as const).map(option=><Pressable key={option.value} accessibilityRole="button" accessibilityState={{selected:language===option.value}} style={[s.choiceChip,language===option.value&&s.choiceChipActive]} onPress={()=>{setLanguage(option.value);supabase.auth.updateUser({data:{app_language:option.value}}).catch(()=>{});}}><Text style={[s.choiceText,language===option.value&&s.choiceTextActive]}>{option.label}</Text></Pressable>)}
          </View>
          <SwitchRow label="Animations" description={motionEnabled?"Subtle motion and breathing effects are on.":"Motion effects are reduced."} value={motionEnabled} onValueChange={next=>{setMotionEnabled(next);AsyncStorage.setItem("snapstudy:motion",next?"on":"off").catch(()=>{});supabase.auth.updateUser({data:{reduceMotion:!next}}).catch(()=>{});}}/>
          <SegmentedControl accessibilityLabel="Theme" value={mode} onChange={value=>{setMode(value);supabase.auth.updateUser({data:{theme:value}}).catch(()=>{});}} options={[{value:"light",label:t("light")},{value:"dark",label:t("dark")}]}/>
        </View>

        <View style={s.card}>
          <Text style={s.cardTitle}>{t("accentColor")}</Text>
          <Text style={s.cardText}>{t("accentHelp")}</Text>
          <View style={s.swatchGrid}>
            {colorPresets.map(color => <Pressable accessibilityLabel={`Use accent color ${color}`} key={color} onPress={() => { setColorDraft(color); setAccentColor(color); supabase.auth.updateUser({data:{accent_color:color}}).catch(()=>{}); }} style={[s.swatch,{backgroundColor:color},accentColor.toUpperCase()===color&&s.swatchSelected]} />)}
          </View>
          <View style={s.colorInputRow}>
            <View style={[s.colorPreview,{backgroundColor:/^#[0-9A-Fa-f]{6}$/.test(colorDraft)?colorDraft:c.accent}]} />
            <TextInput value={colorDraft} onChangeText={setColorDraft} autoCapitalize="characters" autoCorrect={false} maxLength={7} placeholder="#8B5CF6" placeholderTextColor={c.subtle} style={s.colorInput} />
          </View>
          <Pressable style={[s.primary,{opacity:/^#[0-9A-Fa-f]{6}$/.test(colorDraft)?1:0.45}]} disabled={!/^#[0-9A-Fa-f]{6}$/.test(colorDraft)} onPress={() => { const next=colorDraft.toUpperCase(); setAccentColor(next); supabase.auth.updateUser({data:{accent_color:next}}).catch(()=>{}); Alert.alert(t("colorUpdated"),t("colorApplied")); }}>
            <Text style={s.primaryText}>{t("applyColor")}</Text>
          </Pressable>
          <Pressable style={s.resetColor} onPress={() => { setColorDraft("#8B5CF6"); setAccentColor("#8B5CF6"); supabase.auth.updateUser({data:{accent_color:"#8B5CF6"}}).catch(()=>{}); }}>
            <Text style={{color:c.muted,fontSize:12,fontWeight:"800"}}>{t("resetColor")}</Text>
          </Pressable>
        </View>


        </>)}
        {show("Customization") && (<>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="options-outline" size={19} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>{language==="sv"?"Anpassning":"Customization"}</Text><Text style={s.sectionSub}>{language==="sv"?"Gör studieupplevelsen personlig":"Tune your study experience"}</Text></View></View>
        <View style={s.card}>
          <Text style={s.cardTitle}>{language==="sv"?"Kortlayout":"Card layout"}</Text><Text style={s.cardText}>{language==="sv"?"Välj hur tätt korten visas på startsidan.":"Choose how compact dashboard cards appear."}</Text>
          <SegmentedControl accessibilityLabel="Card density" value={cardDensity} onChange={value=>{setCardDensity(value);AsyncStorage.setItem("snapstudy:card-density",value).catch(()=>{});supabase.auth.updateUser({data:{cardDensity:value}}).catch(()=>{});}} options={[{value:"comfortable",label:language==="sv"?"Luftig":"Comfortable"},{value:"compact",label:language==="sv"?"Kompakt":"Compact"}]}/>
          <View style={s.preferenceDivider}/>
          <Text style={s.cardTitle}>{language==="sv"?"Textstorlek":"Text size"}</Text><Text style={s.cardText}>{language==="sv"?"Välj en storlek som är lätt att läsa.":"Choose a comfortable reading size."}</Text>
          <SegmentedControl accessibilityLabel="Text size" value={fontScale} onChange={value=>{setFontScale(value);supabase.auth.updateUser({data:{fontScale:value}}).catch(()=>{});}} options={[{value:"small",label:language==="sv"?"Liten":"Small"},{value:"normal",label:"Normal"},{value:"large",label:language==="sv"?"Stor":"Large"},{value:"extra-large",label:language==="sv"?"Extra stor":"Extra large"}]}/>
          <View style={s.preferenceDivider}/>
          <Text style={s.cardTitle}>{language==="sv"?"Språk för studiematerial":"Study material language"}</Text><Text style={s.cardText}>{language==="sv"?"Välj om AI ska följa anteckningarnas språk eller använda ett valt språk.":"Choose whether AI follows your notes or uses a preferred language."}</Text>
          <View style={s.choiceRow}>{(["auto","en","sv","ar","es","fr","de","pt","hi","zh","ja","tr"] as const).map(value=><Pressable key={value} style={[s.choiceChip,contentLanguage===value&&s.choiceChipActive]} onPress={()=>{setContentLanguage(value);AsyncStorage.setItem("snapstudy:content-language",value).catch(()=>{});supabase.auth.updateUser({data:{studyContentLanguage:value}}).catch(()=>{});}}><Text style={[s.choiceText,contentLanguage===value&&s.choiceTextActive]}>{({"auto":language==="sv"?"Automatiskt":"Auto","en":"English","sv":"Svenska","ar":"العربية","es":"Español","fr":"Français","de":"Deutsch","pt":"Português","hi":"हिन्दी","zh":"中文","ja":"日本語","tr":"Türkçe"} as Record<string,string>)[value]}</Text></Pressable>)}</View>
          <Text style={[s.cardText,{marginTop:9}]}>{language==="sv"?"Automatiskt behåller språket från dina anteckningar. Fler språk för studiematerial och gränssnitt läggs till i kommande uppdateringar.":"Auto preserves the language of your notes. More study and interface languages are being added in future updates."}</Text>
        </View>
        </>)}
        {show("About & credits") && (<>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="information-circle-outline" size={19} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>{language==="sv"?"Om SnapStudy och krediter":language==="ar"?"حول سناب ستدي والشكر":"About SnapStudy & credits"}</Text><Text style={s.sectionSub}>{language==="sv"?"Om skaparen och tekniken bakom appen":language==="ar"?"عن المطوّر والتقنيات المستخدمة":"Creator and technology attribution"}</Text></View></View>
        <View style={s.card}><Text style={s.cardTitle}>{language==="sv"?"Krediter och attribution":language==="ar"?"الشكر ونسب الفضل":"Credits & attribution"}</Text><Text style={s.cardText}>{language==="sv"?"Se information om SnapStudy, skaparen och de verktyg och open source-projekt som används.":language==="ar"?"اطّلع على معلومات سناب ستدي والمطوّر وأدوات ومشاريع المصدر المفتوح المستخدمة.":"Learn about SnapStudy, its creator, and the tools and open-source projects it uses."}</Text><Pressable style={s.secondary} onPress={()=>router.push("/credits")}><Text style={s.secondaryText}>{language==="sv"?"Öppna krediter":"Open credits"}</Text><Ionicons name="arrow-forward" size={16} color={c.accent}/></Pressable></View>
        </>)}
        {show("Account") && (<>
        <View style={s.sectionHeading}><View style={s.sectionIcon}><Ionicons name="shield-checkmark-outline" size={19} color={c.accent}/></View><View style={s.sectionCopy}><Text style={s.sectionTitle}>Account & security</Text><Text style={s.sectionSub}>Your sign-in and account controls</Text></View></View>
        <AdBanner />

        <View style={s.card}>
          <Text style={s.cardTitle}>{t("session")}</Text>
          <Text style={s.cardText}>{t("sessionSub")}</Text>
          <Pressable style={s.secondary} onPress={sendPasswordReset}><Text style={s.secondaryText}>{language==="sv"?"Skicka länk för lösenordsåterställning":"Send password reset link"}</Text></Pressable>
          <Pressable style={s.secondary} onPress={()=>router.push("/privacy")}><Text style={s.secondaryText}>Privacy policy</Text></Pressable>
          <Pressable style={s.secondary} onPress={withdrawCoachConsent}><Text style={s.secondaryText}>Withdraw AI Study Coach consent</Text></Pressable>
          <Pressable style={s.secondary} onPress={exportStudyData}><Text style={s.secondaryText}>{language==="sv"?"Exportera mina studiedata":"Export my study data"}</Text></Pressable>
          <Text style={s.cardText}>{language==="sv"?"Exporten innehåller lokalt sparade SnapStudy-inställningar och studiedata.":"This export contains local preferences and study data only. Full cloud profile and chat export is not yet available."}</Text>
          <Pressable style={s.danger} onPress={()=>setConfirmDeleteData(true)}><Text style={s.dangerText}>Delete my data</Text></Pressable>
          <Pressable style={s.danger} onPress={()=>setConfirmSignOut(true)}><Text style={s.dangerText}>{t("signOut")}</Text></Pressable>
        </View>

        </>)}
      </Animated.ScrollView>
      </View>
      
    <ConfirmActionModal visible={confirmSignOut} title="Sign out?" message="You’ll need to sign in again to use SnapStudy. Your saved study data will not be deleted." confirmLabel="Sign out" cancelLabel="Stay signed in" busy={signingOut} onCancel={()=>setConfirmSignOut(false)} onConfirm={signOut}/>
      <ConfirmActionModal visible={confirmDeleteData} title="Delete all my data?" message="Your profile, messages, reactions, avatar and chat images will be permanently deleted. This cannot be undone." confirmLabel="Delete data" cancelLabel="Cancel" busy={deletingData} onCancel={()=>setConfirmDeleteData(false)} onConfirm={deleteMyData}/>
      </SafeAreaView>
  );
}

const makeStyles = (c: ThemeColors, scale=1) => StyleSheet.create({
  safe:{flex:1,backgroundColor:c.bg},
  sidebar:{width:286,backgroundColor:c.surfaceAlt,borderRightWidth:1,borderRightColor:c.border,paddingHorizontal:14,paddingTop:24,paddingBottom:16},
  sidebarHeader:{paddingHorizontal:13,paddingBottom:20,borderBottomWidth:1,borderBottomColor:c.border,marginBottom:12},
  sidebarTitle:{color:c.text,fontSize:25*scale,fontWeight:"900",letterSpacing:-.7},
  sidebarSubtitle:{color:c.muted,fontSize:11*scale,fontWeight:"700",marginTop:4},
  sidebarItem:{flexDirection:"row",alignItems:"center",gap:10,paddingHorizontal:10,paddingVertical:11,borderRadius:12,marginBottom:4},
  sidebarItemActive:{backgroundColor:c.accentSoft},
  sidebarIcon:{width:30,height:30,borderRadius:9,backgroundColor:c.input,alignItems:"center",justifyContent:"center"},
  sidebarIconActive:{backgroundColor:c.surface},
  sidebarItemTitle:{color:c.text,fontSize:12*scale,fontWeight:"800"},
  sidebarItemTitleActive:{color:c.accent},
  sidebarItemSubtitle:{color:c.muted,fontSize:10*scale,marginTop:2},
  sidebarBack:{flexDirection:"row",alignItems:"center",gap:8,marginTop:"auto",padding:12,borderTopWidth:1,borderTopColor:c.border},
  sidebarBackText:{color:c.muted,fontSize:12*scale,fontWeight:"800"},
  desktopContent:{paddingHorizontal:34,paddingTop:30,paddingBottom:44,maxWidth:1050,flexGrow:1},

  
  sectionHeading:{flexDirection:"row",alignItems:"center",gap:10,marginTop:25,marginBottom:9,paddingHorizontal:3},sectionIcon:{width:29,height:29,borderRadius:9,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},sectionCopy:{flex:1},sectionTitle:{color:c.text,fontSize:14*scale,fontWeight:"800",letterSpacing:-.2},sectionSub:{color:c.muted,fontSize:11*scale,marginTop:2},choiceRow:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:12},choiceChip:{minWidth:47,paddingHorizontal:12,paddingVertical:10,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceAlt,alignItems:"center"},choiceChipActive:{backgroundColor:c.accentSoft,borderColor:c.accent},choiceText:{color:c.muted,fontSize:12*scale,fontWeight:"800"},choiceTextActive:{color:c.accent},preferenceDivider:{height:1,backgroundColor:c.border,marginVertical:16},
  container:{paddingHorizontal:22,paddingTop:22,paddingBottom:34,width:"100%",maxWidth:760,alignSelf:"center"},
  // The floating Home button sits over the bottom-right corner, so leave room to scroll past it.
  phoneContent:{paddingBottom:112},
  center:{flex:1,alignItems:"center",justifyContent:"center"},
  backLink:{alignSelf:"flex-start"},
  profileCard:{flexDirection:"row",alignItems:"center",gap:14,padding:16,borderRadius:20,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,marginTop:18,marginBottom:22},
  profileAvatar:{width:54,height:54,borderRadius:18,backgroundColor:c.accent,alignItems:"center",justifyContent:"center",overflow:"hidden"},
  profileName:{color:c.text,fontSize:17*scale,fontWeight:"800",letterSpacing:-0.3},
  profileEmail:{color:c.muted,fontSize:12*scale,marginTop:3},
  settingsList:{borderRadius:20,borderWidth:1,borderColor:c.border,backgroundColor:c.surface,overflow:"hidden"},
  settingsRow:{flexDirection:"row",alignItems:"center",gap:13,paddingHorizontal:16,paddingVertical:13,minHeight:64},
  settingsRowDivider:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:c.border},
  settingsRowIcon:{width:38,height:38,borderRadius:12,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},
  settingsRowTitle:{color:c.text,fontSize:15*scale,fontWeight:"700"},
  settingsRowSub:{color:c.muted,fontSize:12*scale,marginTop:2},
  back:{color:c.muted,fontSize:13*scale,fontWeight:"700",marginBottom:25},
  eyebrow:{color:c.muted,fontSize:10*scale,fontWeight:"900",letterSpacing:2},
  title:{color:c.text,fontSize:30*scale,fontWeight:"800",letterSpacing:-.8,marginTop:7},
  sub:{color:c.muted,fontSize:13*scale,marginTop:6,marginBottom:22},
  avatarWrap:{alignItems:"flex-start",marginBottom:18},avatar:{width:86,height:86,borderRadius:28,backgroundColor:c.accent,alignItems:"center",justifyContent:"center",marginBottom:7,overflow:"hidden"},avatarImage:{width:"100%",height:"100%"},avatarEdit:{color:c.accent,fontSize:12*scale,fontWeight:"900"},
  avatarText:{color:c.onAccent,fontSize:27*scale,fontWeight:"900"},
  card:{backgroundColor:c.surface,borderWidth:0,borderColor:"transparent",borderRadius:13,padding:17,marginBottom:7},
  label:{color:c.text,fontSize:11*scale,fontWeight:"800",marginBottom:6,marginTop:2},
  input:{minHeight:46,paddingVertical:10,borderRadius:10,borderWidth:1,borderColor:c.border,backgroundColor:c.input,paddingHorizontal:13,color:c.text,fontSize:13*scale,marginBottom:12},
  disabled:{opacity:.55},
  primary:{minHeight:48,paddingVertical:12,paddingHorizontal:12,borderRadius:13,backgroundColor:c.accent,alignItems:"center",justifyContent:"center"},
  primaryText:{color:c.onAccent,fontWeight:"900"},
  swatchGrid:{flexDirection:"row",flexWrap:"wrap",gap:10,marginTop:15,marginBottom:12},swatch:{width:30,height:30,borderRadius:11,borderWidth:2,borderColor:"transparent"},swatchSelected:{borderColor:c.text,transform:[{scale:1.1}]},colorInputRow:{flexDirection:"row",alignItems:"center",gap:10,marginBottom:12},colorPreview:{width:32,height:32,borderRadius:11,borderWidth:1,borderColor:c.border},colorInput:{flex:1,minHeight:44,paddingVertical:10,borderRadius:12,borderWidth:1,borderColor:c.border,backgroundColor:c.input,paddingHorizontal:12,color:c.text,fontSize:13*scale,fontWeight:"800"},resetColor:{alignItems:"center",paddingVertical:10,marginTop:4},themeRow:{flexDirection:"row",gap:9,marginTop:13},themeButton:{flex:1,paddingVertical:12,borderRadius:12,borderWidth:1,borderColor:c.border,alignItems:"center",backgroundColor:c.input},themeButtonActive:{backgroundColor:c.accentSoft,borderColor:c.accent},themeButtonText:{color:c.muted,fontWeight:"900",fontSize:12*scale},themeButtonTextActive:{color:c.text},
  
  secondary:{marginTop:13,borderRadius:12,borderWidth:1,borderColor:c.border,paddingVertical:12,alignItems:"center"},secondaryText:{color:c.accent,fontSize:12*scale,fontWeight:"900"},
  cardTitle:{color:c.text,fontSize:14*scale,fontWeight:"900"},
  cardText:{color:c.muted,fontSize:12*scale,lineHeight:18,marginTop:5},
  creditsIntro:{color:c.muted,fontSize:12*scale,lineHeight:18,marginBottom:16},creditSectionTitle:{color:c.muted,fontSize:10*scale,fontWeight:"900",letterSpacing:1.2,marginBottom:7,marginTop:4},creditRow:{flexDirection:"row",alignItems:"center",gap:11,minHeight:59,paddingVertical:8,borderBottomWidth:1,borderBottomColor:c.border},creatorTags:{flexDirection:"row",flexWrap:"wrap",gap:7,marginBottom:15},creatorTag:{paddingHorizontal:10,paddingVertical:7,borderRadius:999,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.border},creatorTagText:{color:c.accent,fontSize:10*scale,fontWeight:"800"},  creatorCard:{padding:18},creatorHeader:{flexDirection:"row",alignItems:"center",gap:12,marginBottom:15},creatorMark:{width:54,height:54,borderRadius:18,backgroundColor:c.accent,alignItems:"center",justifyContent:"center"},creatorMarkText:{color:c.onAccent,fontSize:29*scale,fontWeight:"900",letterSpacing:-1},creatorEyebrow:{color:c.muted,fontSize:8*scale,fontWeight:"900",letterSpacing:1.1},creatorTitle:{color:c.text,fontSize:21*scale,fontWeight:"900",letterSpacing:1.2,marginTop:3},creatorRole:{color:c.muted,fontSize:10*scale,fontWeight:"700",marginTop:3},creatorBody:{color:c.text,fontSize:13*scale,lineHeight:20,marginBottom:15},creatorDivider:{height:1,backgroundColor:c.border,marginBottom:15},creatorLinksTitle:{color:c.muted,fontSize:9*scale,fontWeight:"900",letterSpacing:1.1,marginBottom:8},creatorLinkRow:{flexDirection:"row",alignItems:"center",gap:11,minHeight:58,paddingVertical:8,borderBottomWidth:1,borderBottomColor:c.border},creatorLinkIcon:{width:37,height:37,borderRadius:12,backgroundColor:c.input,alignItems:"center",justifyContent:"center"},creatorLinkText:{color:c.text,fontSize:13*scale,fontWeight:"900"},creatorLinkSub:{color:c.muted,fontSize:10*scale,marginTop:3},
  creditsBox:{marginTop:15,marginBottom:8,padding:13,borderRadius:13,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.border},creditsTitle:{color:c.text,fontSize:13*scale,fontWeight:"900",marginBottom:5},creditsText:{color:c.muted,fontSize:12*scale,lineHeight:18},danger:{minHeight:46,paddingVertical:11,paddingHorizontal:12,borderRadius:13,borderWidth:1,borderColor:c.dangerBorder,alignItems:"center",justifyContent:"center",marginTop:14},
  dangerText:{color:c.danger,fontWeight:"900"},
  muted:{color:c.muted},
});
