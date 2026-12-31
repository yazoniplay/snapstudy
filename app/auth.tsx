import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../components/LocalizedText";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Platform, Pressable, SafeAreaView, StyleSheet, View } from "react-native";
import * as ExpoLinking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { supabase } from "../lib/supabase";
import { useTheme, type ThemeColors } from "../lib/theme";
import { isUsablePassword, isValidEmail, normalizeEmail } from "../lib/input-validation";

export default function Auth() {
  const { colors:c, setMode: setThemeMode } = useTheme();
  const params = useLocalSearchParams<{ mode?: string }>();
  const s = makeStyles(c);
  const [mode,setMode] = useState<"signup"|"login">(params.mode === "login" ? "login" : "signup");
  const [name,setName] = useState("");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [verificationEmail,setVerificationEmail] = useState("");
  const submitLock = useRef(false);
  useEffect(() => { if (params.mode === "login" || params.mode === "signup") setMode(params.mode); }, [params.mode]);
  const entrance = useState(() => new Animated.Value(0))[0];
  const pressScale = useState(() => new Animated.Value(1))[0];
  useEffect(() => { Animated.spring(entrance,{toValue:1,friction:8,tension:48,useNativeDriver:true}).start(); },[entrance]);

  const emailRedirectTo = Platform.OS === "web"
    ? "https://snapstudy-two.vercel.app/auth/verified"
    : ExpoLinking.createURL("auth/verified");

  async function resendVerification() {
    if (!verificationEmail || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmail,
        options: { emailRedirectTo },
      });
      if (error) throw error;
      setMessage("A new confirmation email is on its way. Check your inbox and spam folder.");
    } catch (e: any) {
      setMessage(e?.message || "Could not resend the confirmation email. Please try again.");
    } finally { setBusy(false); }
  }

  async function submit() {
    if (submitLock.current) return;
    setMessage("");
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setMessage("Enter a valid email address to continue.");
      return;
    }
    if (!isUsablePassword(password)) {
      setMessage(password.trim().length === 0
        ? "Your password cannot be empty or made only of spaces."
        : "Use a password with at least 6 characters.");
      return;
    }
    if (mode === "signup" && !name.trim()) {
      setMessage("What should we call you?");
      return;
    }

    submitLock.current = true;
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: name.trim() }, emailRedirectTo },
        });
        if (error) throw error;
        if (data.session) {
          router.replace("/onboarding");
        } else if (data.user?.identities?.length === 0) {
          setVerificationEmail(cleanEmail);
          setMessage("Check your inbox for a confirmation link. If you already have an account, switch to Log in instead.");
        } else {
          setVerificationEmail(cleanEmail);
          setMessage("We sent a confirmation link. Open it to verify your email and activate your account.");
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) throw error;
        const savedTheme = data.user.user_metadata?.theme;
        if (savedTheme === "light" || savedTheme === "dark") setThemeMode(savedTheme);
        router.replace(data.user.user_metadata?.onboarding_completed ? "/" : "/onboarding");
      }
    } catch (e: any) {
      const errorText = String(e?.message || "");
      if (/already registered|already exists|user exists/i.test(errorText)) {
        setMessage("Check your inbox for a confirmation link. If you already have an account, switch to Log in instead.");
      } else {
        setMessage(errorText || "Couldn't connect. Check your connection and try again.");
      }
    } finally {
      submitLock.current = false;
      setBusy(false);
    }
  }

  return <SafeAreaView style={s.safe}><Animated.View style={[s.wrap,{opacity:entrance,transform:[{translateY:entrance.interpolate({inputRange:[0,1],outputRange:[18,0]})}]}]}>
    <View style={s.logo}><Text style={s.logoText}>✦</Text></View>
    <Text style={s.eyebrow}>SNAPSTUDY</Text>
    <Text style={s.title}>{mode==="signup" ? "Your study era starts here." : "Welcome back."}</Text>
    <Text style={s.sub}>{mode==="signup" ? "Make an account to keep your study progress and preferences." : "Log in to pick up where you left off."}</Text>
    <View style={s.switch}><Pressable onPress={()=>{setMode("signup");setMessage("");setVerificationEmail("");}} style={[s.switchItem,mode==="signup"&&s.switchActive]}><Text style={[s.switchText,mode==="signup"&&s.switchTextActive]}>Create account</Text></Pressable><Pressable onPress={()=>{setMode("login");setMessage("");setVerificationEmail("");}} style={[s.switchItem,mode==="login"&&s.switchActive]}><Text style={[s.switchText,mode==="login"&&s.switchTextActive]}>Log in</Text></Pressable></View>
    {mode==="signup"&&<><Text style={s.label}>YOUR NAME</Text><TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor={c.subtle} autoCapitalize="words" style={s.input}/></>}
    <Text style={s.label}>EMAIL</Text><TextInput value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={c.subtle} autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={s.input}/>
    <Text style={s.label}>PASSWORD</Text><TextInput value={password} onChangeText={setPassword} placeholder="At least 6 characters" placeholderTextColor={c.subtle} secureTextEntry autoComplete={mode==="signup"?"new-password":"current-password"} style={s.input}/>
    {!!message&&<Text style={s.message}>{message}</Text>}
    {!!verificationEmail&&mode==="signup"&&<Pressable onPress={resendVerification} disabled={busy} style={{paddingVertical:8,alignSelf:"flex-start"}}><Text style={{color:c.accent,fontSize:12,fontWeight:"800"}}>{busy?"Sending…":"Resend confirmation email"}</Text></Pressable>}
    <Animated.View style={{transform:[{scale:pressScale}]}}><Pressable style={[s.primary,busy&&{opacity:.7}]} onPressIn={()=>Animated.spring(pressScale,{toValue:.975,useNativeDriver:true,speed:28,bounciness:3}).start()} onPressOut={()=>Animated.spring(pressScale,{toValue:1,useNativeDriver:true,speed:22,bounciness:5}).start()} onPress={submit} disabled={busy}>{busy?<ActivityIndicator color={c.onAccent}/>:<Text style={s.primaryText}>{mode==="signup"?"Create my account":"Log in"}</Text>}</Pressable></Animated.View>
    <Text style={s.foot}>Your account keeps your preferences and progress together.</Text>
  </Animated.View></SafeAreaView>;
}

const makeStyles=(c:ThemeColors)=>StyleSheet.create({
 safe:{flex:1,backgroundColor:c.bg},wrap:{flex:1,justifyContent:"center",padding:24,maxWidth:520,width:"100%",alignSelf:"center"},
 logo:{width:58,height:58,borderRadius:19,backgroundColor:c.accentSoft,alignItems:"center",justifyContent:"center",marginBottom:22,borderWidth:1,borderColor:c.border},
 logoText:{color:c.accent,fontSize:30},eyebrow:{color:c.muted,fontSize:11,fontWeight:"900",letterSpacing:2.3},
 title:{color:c.text,fontSize:31,fontWeight:"900",letterSpacing:-1,marginTop:9},sub:{color:c.muted,fontSize:14,lineHeight:21,marginTop:8,marginBottom:22},
 switch:{flexDirection:"row",padding:4,borderRadius:14,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,marginBottom:20},
 switchItem:{flex:1,paddingVertical:12,alignItems:"center",borderRadius:10},switchActive:{backgroundColor:c.accentSoft},
 switchText:{color:c.muted,fontSize:12,fontWeight:"800"},switchTextActive:{color:c.accent},
 label:{color:c.muted,fontSize:10,fontWeight:"900",letterSpacing:1.2,marginBottom:7,marginTop:4},
 input:{height:50,borderRadius:13,borderWidth:1,borderColor:c.border,backgroundColor:c.input,paddingHorizontal:14,color:c.text,fontSize:14,marginBottom:12},
 message:{color:c.danger,fontSize:12,lineHeight:18,marginBottom:12},
 primary:{height:52,borderRadius:14,backgroundColor:c.accent,alignItems:"center",justifyContent:"center",marginTop:4},
 primaryText:{color:c.onAccent,fontWeight:"900",fontSize:14},foot:{color:c.subtle,fontSize:11,lineHeight:17,textAlign:"center",marginTop:20}
});
