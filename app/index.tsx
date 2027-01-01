import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../components/LocalizedText";
import { useEffect, useRef, useState } from "react";
import type { ErrorBoundaryProps } from "expo-router";
import { useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Alert, Animated, Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { imageToBase64, setPendingImages } from "../lib/image";
import SnapStudyHomeDashboard from "../components/SnapStudyHomeDashboard";
import LoadingScreen from "../components/LoadingScreen";
import { loadGamification, type GamificationState } from "../lib/gamification";
import { supabase } from "../lib/supabase";

import { useTheme, type ThemeColors } from "../lib/theme";
import { useLanguage } from "../lib/language";
import { setHomeLoading } from "../lib/home-loading-state";
import { springTo } from "../lib/motion";
import KeyboardLift from "../components/KeyboardLift";
import { ExpoSpeechRecognitionModule } from "expo-speech-recognition";

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { colors: c } = useTheme();
  const { language } = useLanguage();
  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center", padding: 24 }}>
      <View style={{ width: "100%", maxWidth: 520, alignSelf: "center", padding: 22, borderRadius: 22, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, gap: 12 }}>
        <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: c.accentSoft, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="alert-circle-outline" size={25} color={c.accent} />
        </View>
        <Text style={{ color: c.text, fontSize: 19, fontWeight: "800" }}>{language === "sv" ? "Instrumentpanelen kunde inte laddas" : language === "ar" ? "تعذر تحميل لوحة الدراسة" : "The dashboard couldn't load"}</Text>
        <Text style={{ color: c.muted, fontSize: 12, lineHeight: 18 }}>{language === "sv" ? "Ett fel stoppade sidan. Försök igen." : language === "ar" ? "حدث خطأ أثناء تحميل الصفحة. حاول مرة أخرى." : "An error stopped this screen from rendering. Try again."}</Text>
        <Text selectable style={{ color: c.subtle, fontSize: 10, lineHeight: 15 }}>{error.message}</Text>
        {error.stack ? <Text selectable style={{ color: c.subtle, fontSize: 9, lineHeight: 13 }}>{error.stack.split("\n").slice(0, 18).join("\n")}</Text> : null}
        {(error as Error & { componentStack?: string }).componentStack ? <Text selectable style={{ color: c.subtle, fontSize: 9, lineHeight: 13 }}>React component stack:\n{(error as Error & { componentStack?: string }).componentStack}</Text> : null}
        <Pressable onPress={retry} style={{ minHeight: 46, borderRadius: 13, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: c.onAccent, fontSize: 13, fontWeight: "800" }}>{language === "sv" ? "Försök igen" : language === "ar" ? "حاول مرة أخرى" : "Try again"}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export default function Home() {
  const { colors:c } = useTheme();
  const { width: viewportWidth } = useWindowDimensions();
  const desktopLayout = viewportWidth >= 1100;
  const compactLayout = viewportWidth < 600;
  const {t,language}=useLanguage();
  const s = makeStyles(c);
  const [busy, setBusy] = useState(false);
  const [pastedNotes,setPastedNotes]=useState("");
  const [youtubeUrl,setYoutubeUrl]=useState("");
  const [voiceNotes,setVoiceNotes]=useState("");
  const [createMode,setCreateMode]=useState<"text"|"youtube"|"voice">("text");
  const [recording,setRecording]=useState(false);
  const [notesModal,setNotesModal]=useState(false);
  const [booting, setBooting] = useState(true);
  useEffect(() => { setHomeLoading(booting); return () => setHomeLoading(false); }, [booting]);
  const [camera, setCamera] = useState(false);
  const [firstName, setFirstName] = useState("there");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [gameState, setGameState] = useState<GamificationState | null>(null);
  const [welcomeLine,setWelcomeLine] = useState("What would you like to learn today?");
  const cameraRef = useRef<CameraView>(null);
  const entrance = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    springTo(entrance, 1, "smooth").start();
  }, [entrance]);
  const [permission, requestPermission] = useCameraPermissions();
  useEffect(() => {
    const resultListener = ExpoSpeechRecognitionModule.addListener("result", event => {
      const transcript = event.results?.map(item => item.transcript).filter(Boolean).join(" ").trim();
      if (transcript) setVoiceNotes(transcript);
    });
    const startListener = ExpoSpeechRecognitionModule.addListener("start", () => setRecording(true));
    const endListener = ExpoSpeechRecognitionModule.addListener("end", () => setRecording(false));
    const errorListener = ExpoSpeechRecognitionModule.addListener("error", event => {
      setRecording(false);
      if (event.error !== "aborted") Alert.alert("Speech recognition unavailable", event.message || "Try again or type your notes.");
    });
    return () => { resultListener.remove(); startListener.remove(); endListener.remove(); errorListener.remove(); };
  }, []);
  useEffect(() => { let active=true; loadGamification().then(value=>{if(active)setGameState(value);}).catch(()=>{}); return ()=>{active=false}; }, []);
  useFocusEffect(useCallback(()=>{const greetings=language==="sv"?["Hej, "+firstName+"!","Redo att nå nästa nivå, "+firstName+"?","Nu kör vi, "+firstName+"!"]:language==="ar"?["مرحبًا، "+firstName+"!","هل أنت مستعد للتقدم، "+firstName+"؟","هيا نتعلم، "+firstName+"!"]:["Hey, "+firstName+"!","Ready to level up, "+firstName+"?","Let’s get learning, "+firstName+"!"];setWelcomeLine(greetings[Math.floor(Math.random()*greetings.length)]);},[language,firstName]));

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!active) return;
        const user = data.session?.user;
        if (error || !user) {
          router.replace("/landing");
          return;
        }
        if (!user.email_confirmed_at) {
          await supabase.auth.signOut();
          router.replace("/auth");
          return;
        }
        if (!user.user_metadata?.onboarding_completed) {
          router.replace("/onboarding");
          return;
        }

        const metadataName = typeof user.user_metadata?.full_name === "string"
          ? user.user_metadata.full_name.trim().split(/\s+/)[0]
          : "";
        if (metadataName) setFirstName(metadataName);
        setBooting(false);

        // Profile data is non-critical for first paint; load it after the
        // dashboard is visible instead of blocking the entire screen.
        void supabase.from("profiles")
          .select("avatar_url,display_name")
          .eq("id", user.id)
          .maybeSingle()
          .then(({ data: profile }) => {
            if (!active || !profile) return;
            if (profile.avatar_url) setAvatarUrl(profile.avatar_url);
            if (!metadataName && profile.display_name) {
              setFirstName(profile.display_name.trim().split(/\s+/)[0] || "there");
            }
          }, () => {});
      } catch {
        if (active) router.replace("/auth");
      }
    }
    bootstrap();
    return () => { active = false; };
  }, []);

  async function makeStudyFromText(source=pastedNotes){
    const notes=source.trim();
    if(notes.length<20){Alert.alert(language==="sv"?"Lägg till anteckningar":"Add your notes",language==="sv"?"Klistra in några rader först.":"Paste at least a few lines first.");return;}
    try{setBusy(true);const storage=await import("@react-native-async-storage/async-storage");await storage.default.setItem("snapstudy:pending-notes",notes);setNotesModal(false);router.push("/study?notes=1");}
    catch{Alert.alert("Couldn’t save notes","Please try again.");}
    finally{setBusy(false);}
  }

  async function startVoiceNotes(){
    try{
      const permissionResult=await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if(!permissionResult.granted){Alert.alert("Microphone permission needed","Allow microphone access to dictate your notes, or type them instead.");return;}
      setVoiceNotes("");
      ExpoSpeechRecognitionModule.start({lang:language==="sv"?"sv-SE":language==="ar"?"ar-SA":"en-US",interimResults:true,continuous:true,maxAlternatives:1});
    }catch(error:any){setRecording(false);Alert.alert("Microphone unavailable",error?.message||"Speech recognition could not start on this device.");}
  }
  async function makeStudyFromYouTube(){
    const url=youtubeUrl.trim();
    if(!/^https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(url)){Alert.alert("Enter a YouTube link","Paste a valid youtube.com or youtu.be video URL.");return;}
    try{
      setBusy(true);
      const storage=await import("@react-native-async-storage/async-storage");
      await storage.default.setItem("snapstudy:pending-youtube-url",url);
      setNotesModal(false);
      router.push("/study?youtube=1");
    }catch{Alert.alert("Couldn’t save the link","Please try again.");}
    finally{setBusy(false);}
  }
  async function openImages(uris: string[]) {
    if (!uris.length) return;
    try {
      setBusy(true);
      const images: {base64:string;mimeType:string}[] = [];
      for (const uri of uris.slice(0,6)) images.push(await imageToBase64(uri));
      setPendingImages(images);
      router.push("/study");
    } catch { Alert.alert("Couldn’t read the photos", "Try clearer photos of your notes."); }
    finally { setBusy(false); }
  }
  async function openImage(uri: string) { await openImages([uri]); }
  async function library() {
    try {
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert(
          "Photos permission needed",
          permissionResult.canAskAgain
            ? "Allow photo access to choose notes, or continue using SnapStudy without it."
            : "Photo access is disabled for SnapStudy. You can enable it in your device settings.",
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsMultipleSelection: true,
        selectionLimit: 6,
      });
      if (!result.canceled) await openImages(result.assets.map(asset => asset.uri));
    } catch (error: any) {
      Alert.alert("Photos unavailable", error?.message || "SnapStudy could not open your photo library. You can still paste notes.");
    }
  }
  async function capture() {
    try { setBusy(true); const photo = await cameraRef.current?.takePictureAsync({ quality:0.85 }); if (photo?.uri) await openImage(photo.uri); }
    catch { Alert.alert("Couldn't capture the page", "Try again with the page centered and well lit."); }
    finally { setBusy(false); setCamera(false); }
  }
  async function cameraOpen() {
    try {
      if (!permission?.granted) {
        const result = await requestPermission();
        if (!result.granted) {
          Alert.alert(
            "Camera permission needed",
            result.canAskAgain
              ? "Allow camera access to scan notes. You can also choose photos or paste text."
              : "Camera access is disabled for SnapStudy. Enable it in device settings, or choose photos instead.",
          );
          return;
        }
      }
      setCamera(true);
    } catch (error: any) {
      Alert.alert("Camera unavailable", error?.message || "SnapStudy could not open the camera. Choose photos or paste text instead.");
    }
  }

  if (booting) return <LoadingScreen />;

  if (camera) return <View style={s.cameraScreen}><CameraView ref={cameraRef} style={s.cameraView} facing="back" /><View style={s.cameraOverlay}><Pressable style={s.close} onPress={()=>setCamera(false)}><Text style={s.closeText}>×</Text></Pressable><Text style={s.cameraHint}>{t("cameraHint")}</Text><Pressable style={s.capture} onPress={capture} disabled={busy}><View style={s.captureRing}/></Pressable></View></View>;

  return <SafeAreaView edges={["left", "right", "bottom"]} style={s.safe}>
    <Animated.ScrollView contentContainerStyle={{paddingHorizontal:desktopLayout?36:compactLayout?14:24,paddingTop:compactLayout?10:16,paddingBottom:40,gap:compactLayout?14:18,width:"100%",alignSelf:"center"}} showsVerticalScrollIndicator={false} style={{opacity:entrance,transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[10,0]})}]}}>
      <SnapStudyHomeDashboard name={firstName} avatarUrl={avatarUrl} welcomeLine={welcomeLine} gameState={gameState} onScan={cameraOpen} onNotes={()=>setNotesModal(true)} onPhotos={library} busy={busy} />

    </Animated.ScrollView>
    <Modal visible={notesModal} transparent statusBarTranslucent animationType="fade" onRequestClose={()=>{if(recording)ExpoSpeechRecognitionModule.stop();setNotesModal(false);}}>
      <KeyboardLift style={{flex:1,backgroundColor:"rgba(5,8,18,0.72)",justifyContent:"center",padding:22}}>
        <View style={{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:24,padding:20,gap:13}}>
          <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={{color:c.text,fontSize:19,fontWeight:"900"}}>{language==="sv"?"Skapa studiepaket":"Create a study set"}</Text><Pressable onPress={()=>{if(recording)ExpoSpeechRecognitionModule.stop();setNotesModal(false);}}><Ionicons name="close" size={24} color={c.muted}/></Pressable></View>
          <View style={{flexDirection:"row",gap:6}}>
            {(["text","youtube","voice"] as const).map((mode)=><Pressable key={mode} onPress={()=>{if(recording)ExpoSpeechRecognitionModule.stop();setCreateMode(mode);}} style={{flex:1,paddingVertical:10,borderRadius:11,alignItems:"center",backgroundColor:createMode===mode?c.accentSoft:c.input,borderWidth:1,borderColor:createMode===mode?c.accent:c.border}}><Text style={{fontSize:11,fontWeight:"800",color:createMode===mode?c.accent:c.muted}}>{mode==="text"?(language==="sv"?"Text":"Text"):mode==="youtube"?"YouTube":(language==="sv"?"Röst":"Voice")}</Text></Pressable>)}
          </View>
          {createMode==="text"?<>
            <Text style={{color:c.muted,fontSize:12}}>{language==="sv"?"Klistra in anteckningar så skapar SnapStudy ett studiepaket.":"Paste your notes and SnapStudy will turn them into a study set."}</Text>
            <TextInput value={pastedNotes} onChangeText={setPastedNotes} multiline textAlignVertical="top" placeholder={language==="sv"?"Klistra in anteckningar här…":"Paste notes here…"} placeholderTextColor={c.subtle} style={{minHeight:150,maxHeight:260,padding:14,borderRadius:15,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text,fontSize:13,lineHeight:20}}/>
            <Pressable onPress={()=>makeStudyFromText()} disabled={busy||pastedNotes.trim().length<20} style={{minHeight:48,borderRadius:14,backgroundColor:pastedNotes.trim().length>=20?c.accent:c.border,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8}}><Ionicons name="sparkles" size={17} color={pastedNotes.trim().length>=20?c.onAccent:c.muted}/><Text style={{color:pastedNotes.trim().length>=20?c.onAccent:c.muted,fontSize:12,fontWeight:"900"}}>{busy?"Preparing…":"Create study set"}</Text></Pressable>
          </>:null}
          {createMode==="youtube"?<>
            <Text style={{color:c.muted,fontSize:12}}>Paste a YouTube video link. SnapStudy will use available captions to build your study set.</Text>
            <TextInput value={youtubeUrl} onChangeText={setYoutubeUrl} autoCapitalize="none" keyboardType="url" placeholder="https://youtube.com/watch?v=…" placeholderTextColor={c.subtle} style={{minHeight:50,padding:14,borderRadius:15,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text,fontSize:13}}/>
            <Pressable onPress={makeStudyFromYouTube} disabled={busy||!youtubeUrl.trim()} style={{minHeight:48,borderRadius:14,backgroundColor:youtubeUrl.trim()?c.accent:c.border,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8}}><Ionicons name="logo-youtube" size={17} color={youtubeUrl.trim()?c.onAccent:c.muted}/><Text style={{color:youtubeUrl.trim()?c.onAccent:c.muted,fontSize:12,fontWeight:"900"}}>{busy?"Preparing…":"Create from video"}</Text></Pressable>
          </>:null}
          {createMode==="voice"?<>
            <Text style={{color:c.muted,fontSize:12}}>Speak your lesson naturally. You can edit the transcript before creating the study set.</Text>
            <Pressable onPress={recording?()=>ExpoSpeechRecognitionModule.stop():startVoiceNotes} style={{minHeight:48,borderRadius:14,backgroundColor:recording?"#D94848":c.accent,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8}}><Ionicons name={recording?"stop":"mic"} size={18} color="#FFFFFF"/><Text style={{color:"#FFFFFF",fontSize:12,fontWeight:"900"}}>{recording?"Stop recording":"Start speaking"}</Text></Pressable>
            <TextInput value={voiceNotes} onChangeText={setVoiceNotes} multiline textAlignVertical="top" placeholder="Your spoken notes will appear here…" placeholderTextColor={c.subtle} style={{minHeight:130,maxHeight:220,padding:14,borderRadius:15,borderWidth:1,borderColor:c.border,backgroundColor:c.input,color:c.text,fontSize:13,lineHeight:20}}/>
            <Pressable onPress={()=>{if(recording)ExpoSpeechRecognitionModule.stop();void makeStudyFromText(voiceNotes);}} disabled={busy||voiceNotes.trim().length<20} style={{minHeight:48,borderRadius:14,backgroundColor:voiceNotes.trim().length>=20?c.accent:c.border,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8}}><Ionicons name="sparkles" size={17} color={voiceNotes.trim().length>=20?c.onAccent:c.muted}/><Text style={{color:voiceNotes.trim().length>=20?c.onAccent:c.muted,fontSize:12,fontWeight:"900"}}>Create study set</Text></Pressable>
          </>:null}
        </View>
      </KeyboardLift>
    </Modal>

  </SafeAreaView>;
}

const makeStyles = (c: ThemeColors) => StyleSheet.create({
  safe:{flex:1,backgroundColor:c.bg},container:{paddingHorizontal:20,paddingTop:42,paddingBottom:30},center:{flex:1,alignItems:"center",justifyContent:"center",gap:10},header:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:24},brandRow:{flexDirection:"row",alignItems:"center",gap:8},brandMark:{width:27,height:27,borderRadius:9,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},eyebrow:{color:c.muted,fontSize:11,fontWeight:"900",letterSpacing:2.2},title:{color:c.text,fontSize:35,fontWeight:"900",letterSpacing:-1.6,marginTop:5},sub:{color:c.muted,fontSize:13,marginTop:6},avatar:{width:45,height:45,borderRadius:16,backgroundColor:c.accent,alignItems:"center",justifyContent:"center",overflow:"hidden"},avatarImage:{width:"100%",height:"100%"},
  hero:{borderWidth:1,borderColor:c.border,borderRadius:22,padding:20,marginBottom:24,backgroundColor:c.surface},heroIconBox:{width:48,height:48,borderRadius:15,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center",marginBottom:18},heroTitle:{color:c.text,fontSize:23,fontWeight:"800",lineHeight:29,letterSpacing:-0.5},heroSub:{color:c.muted,fontSize:14,lineHeight:21,marginTop:8,marginBottom:20},primary:{minHeight:49,borderRadius:14,backgroundColor:c.text,flexDirection:"row",gap:9,alignItems:"center",justifyContent:"center"},primaryText:{color:c.bg,fontSize:14,fontWeight:"800"},secondary:{minHeight:45,borderRadius:14,borderWidth:1,borderColor:c.border,backgroundColor:"transparent",flexDirection:"row",gap:9,alignItems:"center",justifyContent:"center",marginTop:9},secondaryText:{color:c.text,fontSize:13,fontWeight:"700"},
  quickActions:{flexDirection:"row",gap:12,marginTop:2,marginBottom:22},quickAction:{flex:1,minHeight:112,padding:15,borderRadius:18,borderWidth:1,borderColor:c.border,backgroundColor:c.surface},quickIconBox:{width:38,height:38,borderRadius:13,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center",marginBottom:10},quickTitle:{color:c.text,fontSize:13,fontWeight:"900"},quickDesc:{color:c.muted,fontSize:11,lineHeight:16,marginTop:5},sectionRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginBottom:11},section:{color:c.text,fontSize:16,fontWeight:"900"},sectionHint:{color:c.subtle,fontSize:11,fontWeight:"800"},grid:{flexDirection:"row",flexWrap:"wrap",gap:9},card:{width:"48.5%",minHeight:122,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:18,padding:14},cardIcon:{width:31,height:31,borderRadius:10,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center",marginBottom:12},icon:{color:c.accent,fontSize:15,fontWeight:"900"},cardTitle:{color:c.text,fontSize:13,fontWeight:"900"},cardDesc:{color:c.muted,fontSize:11,marginTop:4},
plusCard:{marginBottom:20,borderRadius:20,padding:17,backgroundColor:c.accentSoft,borderWidth:1,borderColor:c.accent},plusTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},plusBadge:{color:c.accent,fontSize:10,fontWeight:"900",letterSpacing:1.8},plusArrow:{color:c.accent,fontSize:18,fontWeight:"900"},plusTitle:{color:c.text,fontSize:18,fontWeight:"900",marginTop:9},plusText:{color:c.muted,fontSize:12,lineHeight:18,marginTop:5},plusLink:{color:c.accent,fontSize:12,fontWeight:"900",marginTop:12},creditsCard:{marginTop:2,marginBottom:12,padding:15,borderRadius:18,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,flexDirection:"row",alignItems:"center",gap:12},creditsIcon:{width:43,height:43,borderRadius:14,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center"},creditsTitle:{color:c.text,fontSize:13,fontWeight:"900"},creditsSub:{color:c.muted,fontSize:11,lineHeight:16,marginTop:4},tip:{marginTop:18,flexDirection:"row",gap:11,borderRadius:17,padding:15,backgroundColor:c.input,borderWidth:1,borderColor:c.border},tipDot:{width:8,height:8,borderRadius:4,backgroundColor:c.accent,marginTop:4},tipTitle:{color:c.text,fontWeight:"800",fontSize:12},tipText:{color:c.muted,fontSize:11,lineHeight:17,marginTop:3},accountLink:{alignItems:"center",paddingVertical:20},accountLinkText:{color:c.accent,fontSize:12,fontWeight:"800"},muted:{color:c.muted,fontSize:12},
  cameraScreen:{flex:1,backgroundColor:c.bg},cameraView:{flex:1},cameraOverlay:{...StyleSheet.absoluteFillObject,justifyContent:"space-between",alignItems:"center",paddingTop:60,paddingBottom:45},close:{position:"absolute",top:50,left:20,width:44,height:44,borderRadius:22,backgroundColor:"#0008",alignItems:"center",justifyContent:"center"},closeText:{color:c.onAccent,fontSize:32,lineHeight:36},cameraHint:{color:c.onAccent,backgroundColor:"#0008",paddingHorizontal:16,paddingVertical:9,borderRadius:20,overflow:"hidden",fontWeight:"700"},capture:{width:76,height:76,borderRadius:38,borderWidth:5,borderColor:c.onAccent,alignItems:"center",justifyContent:"center"},captureRing:{width:58,height:58,borderRadius:29,backgroundColor:c.onAccent}
});