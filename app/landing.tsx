import { useEffect, useRef } from "react";
import { Animated, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LocalizedText as Text } from "../components/LocalizedText";
import SnapStudyMark from "../components/SnapStudyMark";
import { useTheme, type ThemeColors } from "../lib/theme";

const features = [
  { icon: "camera-outline" as const, color: "#167FA6", title: "Turn notes into study sets", body: "Capture a page, paste your notes, or choose photos. SnapStudy turns your material into something you can actually study." },
  { icon: "sparkles-outline" as const, color: "#20AFAF", title: "Study with AI", body: "Build knowledge maps, generate adaptive practice, get clear explanations, and plan your revision." },
  { icon: "layers-outline" as const, color: "#4777B8", title: "Learn actively", body: "Use flashcards, quizzes, and focused practice to work with what you know—not just reread it." },
  { icon: "trending-up-outline" as const, color: "#167FA6", title: "See your progress", body: "Keep your study sets organized and follow your sessions, streaks, XP, and learning progress." },
];

export default function Landing() {
  const { colors: c } = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const compact = width < 620;
  const s = makeStyles(c, compact);
  const entrance = useRef(new Animated.Value(0)).current;
  const previewFloat = useRef(new Animated.Value(0)).current;
  const livePulse = useRef(new Animated.Value(0)).current;
  const featureEntrances = useRef(features.map(() => new Animated.Value(0))).current;
  const featureHovers = useRef(features.map(() => new Animated.Value(0))).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(entrance, { toValue: 1, useNativeDriver: false, friction: 8, tension: 48 }),
      Animated.stagger(105, featureEntrances.map(value => Animated.spring(value, { toValue: 1, useNativeDriver: false, friction: 8, tension: 58 }))),
    ]).start();
    const floatLoop = Animated.loop(Animated.sequence([
      Animated.timing(previewFloat, { toValue: 1, duration: 2300, useNativeDriver: false }),
      Animated.timing(previewFloat, { toValue: 0, duration: 2300, useNativeDriver: false }),
    ]));
    const pulseLoop = Animated.loop(Animated.sequence([
      Animated.timing(livePulse, { toValue: 1, duration: 850, useNativeDriver: false }),
      Animated.timing(livePulse, { toValue: 0, duration: 850, useNativeDriver: false }),
    ]));
    floatLoop.start();
    pulseLoop.start();
    return () => { floatLoop.stop(); pulseLoop.stop(); };
  }, [entrance, featureEntrances, livePulse, previewFloat]);
  const start = () => router.push("/auth");
  const login = () => router.push("/auth?mode=login");

  return <View style={s.page}>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
      <View style={s.nav}>
        <View style={s.brand}><SnapStudyMark size={36}/><View><Text style={s.brandName}>SnapStudy</Text><Text style={s.brandBy}>by OpenMinde AI</Text></View></View>
        <View style={s.navActions}>
          <Pressable onPress={login} style={({ pressed }) => [s.loginButton, pressed && { opacity: 0.68, transform: [{ scale: 0.97 }] }]}><Text style={s.loginText}>Log in</Text></Pressable>
          <Pressable onPress={start} style={({ pressed }) => [s.navCta, pressed && { transform: [{ scale: 0.96 }], opacity: 0.9 }]}><Text style={s.navCtaText}>Get started</Text><Ionicons name="arrow-forward" size={15} color="#FFFFFF"/></Pressable>
        </View>
      </View>

      <Animated.View style={[s.hero, { opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0,1], outputRange: [22,0] }) }] }]}>
        <View style={s.heroCopy}>
          <View style={s.eyebrow}><View style={s.eyebrowDot}/><Text style={s.eyebrowText}>A smarter way to study</Text></View>
          <Text style={s.heroTitle}>Make every study session <Text style={s.heroAccent}>count.</Text></Text>
          <Text style={s.heroBody}>Your notes are the starting point. Turn them into study sets, practice with AI, and build a learning routine that moves you forward.</Text>
          <View style={s.heroActions}>
            <Pressable onPress={start} style={({ pressed }) => [s.primary, pressed && { transform: [{ scale: 0.975 }], opacity: 0.92 }]}><Text style={s.primaryText}>Start studying for free</Text><Ionicons name="arrow-forward" size={17} color="#FFFFFF"/></Pressable>
            <Pressable onPress={login} style={({ pressed }) => [s.secondary, pressed && { opacity: 0.65, transform: [{ translateY: 1 }] }]}><Text style={s.secondaryText}>I already have an account</Text></Pressable>
          </View>
          <View style={s.trustRow}><Ionicons name="checkmark-circle" size={15} color={c.accent}/><Text style={s.trustText}>Your study material, tools, and progress in one place</Text></View>
        </View>

        <Animated.View style={[s.previewWrap, { opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0,1], outputRange: [34,0] }) }, { scale: entrance.interpolate({ inputRange: [0,1], outputRange: [0.94,1] }) }] }]}>
          <View style={s.previewGlow}/>
          <View style={s.previewCard}>
            <View style={s.previewTop}><View style={s.previewBrand}><SnapStudyMark size={25}/><Text style={s.previewBrandText}>Your study space</Text></View><View style={s.livePill}><Animated.View style={[s.liveDot,{ opacity: livePulse.interpolate({ inputRange:[0,1], outputRange:[0.65,1] }), transform:[{ scale: livePulse.interpolate({ inputRange:[0,1], outputRange:[0.85,1.22] }) }] }]}/><Text style={s.liveText}>READY TO LEARN</Text></View></View>
            <View style={s.previewGreeting}><Text style={s.previewSmall}>TODAY&apos;S FOCUS</Text><Text style={s.previewHeading}>Understand. Practice. Improve.</Text><Text style={s.previewMuted}>A little progress adds up.</Text></View>
            <View style={s.previewActions}>
              <View style={[s.previewAction,{backgroundColor:"rgba(22,127,166,0.12)"}]}><View style={[s.previewIcon,{backgroundColor:"rgba(22,127,166,0.16)"}]}><Ionicons name="camera-outline" size={19} color="#167FA6"/></View><Text style={s.previewActionTitle}>Take a picture</Text><Text style={s.previewActionSub}>Create from notes</Text></View>
              <View style={[s.previewAction,{backgroundColor:"rgba(32,191,192,0.11)"}]}><View style={[s.previewIcon,{backgroundColor:"rgba(32,191,192,0.16)"}]}><Ionicons name="sparkles-outline" size={19} color="#159B98"/></View><Text style={s.previewActionTitle}>AI practice</Text><Text style={s.previewActionSub}>Learn by doing</Text></View>
            </View>
            <View style={s.previewProgress}><View style={s.progressTop}><Text style={s.previewActionTitle}>Your learning streak</Text><Text style={s.progressValue}>Keep it going</Text></View><View style={s.progressTrack}><View style={s.progressFill}/></View><View style={s.progressBottom}><Text style={s.previewMuted}>Study at your own pace</Text><Ionicons name="trending-up" size={17} color="#20BFC0"/></View></View>
            <Animated.View style={[s.previewFloat,{ transform:[{ translateY: previewFloat.interpolate({ inputRange:[0,1], outputRange:[0,-9] }) }, { rotate: previewFloat.interpolate({ inputRange:[0,1], outputRange:["0deg","-1deg"] }) }] }]}><Ionicons name="checkmark-circle" size={18} color="#20BFC0"/><View><Text style={s.floatTitle}>One place to learn</Text><Text style={s.floatSub}>Notes → practice → progress</Text></View></Animated.View>
          </View>
      </Animated.View>
      </Animated.View>

      <View style={s.valueStrip}>
        <View style={s.valueItem}><Ionicons name="document-text-outline" size={18} color={c.accent}/><Text style={s.valueText}>Your own materials</Text></View>
        <View style={s.valueDivider}/>
        <View style={s.valueItem}><Ionicons name="bulb-outline" size={18} color={c.accent}/><Text style={s.valueText}>AI-powered tools</Text></View>
        <View style={s.valueDivider}/>
        <View style={s.valueItem}><Ionicons name="bar-chart-outline" size={18} color={c.accent}/><Text style={s.valueText}>Progress that stays organized</Text></View>
      </View>

      <View style={s.section}>
        <View style={s.sectionIntro}><Text style={s.sectionEyebrow}>FROM NOTES TO KNOWLEDGE</Text><Text style={s.sectionTitle}>Everything you need to study with purpose.</Text><Text style={s.sectionBody}>Spend less time organizing material and more time understanding it.</Text></View>
        <View style={[s.featureGrid, wide && { gap: 16 }]}>
          {features.map((feature, i) => <Pressable key={feature.title} onHoverIn={() => Animated.spring(featureHovers[i], { toValue:1, useNativeDriver:false, friction:7, tension:110 }).start()} onHoverOut={() => Animated.spring(featureHovers[i], { toValue:0, useNativeDriver:false, friction:7, tension:110 }).start()} style={wide ? { width: "23.8%" } : compact ? { width: "100%" } : { width: "48.5%" }}>
          <Animated.View style={[s.featureCard, { opacity: featureEntrances[i], transform: [
              { translateY: Animated.add(featureEntrances[i].interpolate({ inputRange:[0,1], outputRange:[24,0] }), featureHovers[i].interpolate({ inputRange:[0,1], outputRange:[0,-7] })) },
              { scale: featureEntrances[i].interpolate({ inputRange:[0,1], outputRange:[0.96,1] }) },
            ] }]}>
            <View style={[s.featureIcon,{backgroundColor:feature.color+"18"}]}><Ionicons name={feature.icon} size={22} color={feature.color}/></View>
            <Text style={s.featureTitle}>{feature.title}</Text><Text style={s.featureBody}>{feature.body}</Text>
          </Animated.View>
        </Pressable>)}
        </View>
      </View>

      <View style={s.bottomCta}>
        <View style={s.bottomCtaCopy}><Text style={s.bottomEyebrow}>YOUR NEXT STUDY SESSION STARTS HERE</Text><Text style={s.bottomTitle}>Ready to make studying work better?</Text><Text style={s.bottomBody}>Create your account and build your study space with SnapStudy.</Text></View>
        <Pressable onPress={start} style={({ pressed }) => [s.bottomButton, pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 }]}><Text style={s.bottomButtonText}>Get started for free</Text><Ionicons name="arrow-forward" size={17} color="#FFFFFF"/></Pressable>
      </View>

      <View style={s.footer}><View style={s.footerBrand}><SnapStudyMark size={25}/><Text style={s.footerName}>SnapStudy</Text></View><Text style={s.footerText}>An AI-powered learning product by OpenMinde AI.</Text><Text style={s.footerCopy}>© {new Date().getFullYear()} OpenMinde AI</Text></View>
    </ScrollView>
  </View>;
}

const makeStyles = (c: ThemeColors, compact: boolean) => StyleSheet.create({
  page:{flex:1,backgroundColor:c.bg},scroll:{paddingHorizontal:compact?18: "6%" as any,paddingTop:compact?14:22,paddingBottom:24,alignSelf:"center",width:"100%",maxWidth:1440},
  nav:{minHeight:54,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,marginBottom:compact?32:52},
  brand:{flexDirection:"row",alignItems:"center",gap:10},brandName:{color:c.text,fontSize:17,fontWeight:"900",letterSpacing:-.4},brandBy:{color:c.muted,fontSize:9,fontWeight:"700",marginTop:1},
  navActions:{flexDirection:"row",alignItems:"center",gap:compact?8:15},loginButton:{paddingHorizontal:compact?10:15,paddingVertical:11},loginText:{color:c.text,fontSize:12,fontWeight:"800"},navCta:{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,paddingHorizontal:compact?13:17,paddingVertical:12,borderRadius:13,backgroundColor:"#167FA6"},navCtaText:{color:"#FFFFFF",fontSize:12,fontWeight:"800"},
  hero:{flexDirection:compact?"column":"row",alignItems:"center",gap:compact?30:36,paddingVertical:compact?14:22},heroCopy:{flex:1,minWidth:0},eyebrow:{flexDirection:"row",alignItems:"center",alignSelf:"flex-start",gap:8,paddingHorizontal:11,paddingVertical:8,borderRadius:30,borderWidth:1,borderColor:c.border,backgroundColor:c.surfaceAlt},eyebrowDot:{width:7,height:7,borderRadius:5,backgroundColor:"#20BFC0"},eyebrowText:{color:c.accent,fontSize:10,fontWeight:"900",letterSpacing:.5},
  heroTitle:{color:c.text,fontSize:compact?39:60,lineHeight:compact?45:66,fontWeight:"900",letterSpacing:-2.2,marginTop:19},heroAccent:{color:"#20BFC0"},heroBody:{color:c.muted,fontSize:compact?14:16,lineHeight:compact?22:26,marginTop:17,maxWidth:560},
  heroActions:{flexDirection:compact?"column":"row",alignItems:compact?"stretch":"center",gap:11,marginTop:25},primary:{minHeight:52,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:10,paddingHorizontal:19,borderRadius:14,backgroundColor:"#167FA6"},primaryText:{color:"#FFFFFF",fontSize:13,fontWeight:"900"},secondary:{paddingHorizontal:10,paddingVertical:14,alignItems:"center"},secondaryText:{color:c.text,fontSize:12,fontWeight:"800"},trustRow:{flexDirection:"row",alignItems:"center",gap:7,marginTop:20},trustText:{color:c.muted,fontSize:10,fontWeight:"600"},
  previewWrap:{flex:1,width:compact?"100%":undefined,maxWidth:compact?520:560,minWidth:0,alignSelf:"center",padding:compact?4:12},previewGlow:{position:"absolute",left:"12%",right:"8%",top:"12%",bottom:"4%",backgroundColor:"rgba(32,191,192,0.14)",borderRadius:40},previewCard:{borderRadius:26,padding:compact?17:22,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,shadowColor:"#071827",shadowOpacity:.14,shadowRadius:28,shadowOffset:{width:0,height:16},elevation:9,transform:[{perspective:1000},{rotateY:"-2deg"}]},
  previewTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8},previewBrand:{flexDirection:"row",alignItems:"center",gap:8},previewBrandText:{color:c.text,fontSize:11,fontWeight:"800"},livePill:{flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:8,paddingVertical:6,borderRadius:20,backgroundColor:c.accentSoft},liveDot:{width:6,height:6,borderRadius:5,backgroundColor:"#20BFC0"},liveText:{color:c.accent,fontSize:7,fontWeight:"900",letterSpacing:.5},
  previewGreeting:{marginTop:28},previewSmall:{color:c.muted,fontSize:8,fontWeight:"900",letterSpacing:1.3},previewHeading:{color:c.text,fontSize:compact?20:23,fontWeight:"900",letterSpacing:-.6,marginTop:7},previewMuted:{color:c.muted,fontSize:9,marginTop:4},previewActions:{flexDirection:"row",gap:10,marginTop:21},previewAction:{flex:1,minWidth:0,padding:12,borderRadius:16,borderWidth:1,borderColor:c.border},previewIcon:{width:36,height:36,borderRadius:11,alignItems:"center",justifyContent:"center",marginBottom:12},previewActionTitle:{color:c.text,fontSize:10,fontWeight:"900"},previewActionSub:{color:c.muted,fontSize:8,marginTop:4},
  previewProgress:{marginTop:17,padding:14,borderRadius:15,backgroundColor:c.surfaceAlt,borderWidth:1,borderColor:c.border},progressTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:5},progressValue:{color:c.accent,fontSize:8,fontWeight:"800"},progressTrack:{height:6,borderRadius:5,backgroundColor:c.border,marginTop:12,overflow:"hidden"},progressFill:{width:"68%",height:"100%",borderRadius:5,backgroundColor:"#20BFC0"},progressBottom:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8},previewFloat:{position:"absolute",right:compact?0:-15,bottom:compact?0:24,flexDirection:"row",alignItems:"center",gap:9,padding:12,borderRadius:15,backgroundColor:c.bg,borderWidth:1,borderColor:c.border,shadowColor:"#071827",shadowOpacity:.12,shadowRadius:14,shadowOffset:{width:0,height:6},elevation:6},floatTitle:{color:c.text,fontSize:10,fontWeight:"900"},floatSub:{color:c.muted,fontSize:8,marginTop:3},
  valueStrip:{flexDirection:compact?"column":"row",alignItems:"center",justifyContent:"center",gap:compact?12:28,paddingVertical:compact?18:22,marginTop:compact?30:42,marginBottom:compact?48:68,borderTopWidth:1,borderBottomWidth:1,borderColor:c.border},valueItem:{flexDirection:"row",alignItems:"center",gap:9},valueText:{color:c.muted,fontSize:11,fontWeight:"700"},valueDivider:{width:1,height:18,backgroundColor:c.border},
  section:{paddingBottom:compact?48:70},sectionIntro:{maxWidth:650,marginBottom:25},sectionEyebrow:{color:c.accent,fontSize:9,fontWeight:"900",letterSpacing:1.8},sectionTitle:{color:c.text,fontSize:compact?28:39,lineHeight:compact?34:46,fontWeight:"900",letterSpacing:-1.3,marginTop:10},sectionBody:{color:c.muted,fontSize:13,lineHeight:20,marginTop:10},featureGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",gap:12},featureCard:{minHeight:190,padding:19,borderRadius:19,backgroundColor:c.surface,borderWidth:1,borderColor:c.border,shadowColor:"#071827",shadowOpacity:.035,shadowRadius:5,shadowOffset:{width:0,height:3},elevation:1},featureIcon:{width:45,height:45,borderRadius:14,alignItems:"center",justifyContent:"center",marginBottom:17},featureTitle:{color:c.text,fontSize:14,fontWeight:"900"},featureBody:{color:c.muted,fontSize:11,lineHeight:17,marginTop:8},
  bottomCta:{flexDirection:compact?"column":"row",alignItems:compact?"stretch":"center",justifyContent:"space-between",gap:20,padding:compact?22:32,borderRadius:23,backgroundColor:c.surfaceAlt,borderWidth:1,borderColor:c.border},bottomCtaCopy:{flex:1},bottomEyebrow:{color:c.accent,fontSize:9,fontWeight:"900",letterSpacing:1.5},bottomTitle:{color:c.text,fontSize:compact?23:30,lineHeight:compact?29:37,fontWeight:"900",letterSpacing:-.8,marginTop:9},bottomBody:{color:c.muted,fontSize:12,lineHeight:18,marginTop:7},bottomButton:{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,paddingHorizontal:18,minHeight:50,borderRadius:14,backgroundColor:"#167FA6"},bottomButtonText:{color:"#FFFFFF",fontSize:12,fontWeight:"900"},
  footer:{flexDirection:compact?"column":"row",alignItems:compact?"flex-start":"center",gap:10,paddingTop:25,marginTop:28,borderTopWidth:1,borderTopColor:c.border},footerBrand:{flexDirection:"row",alignItems:"center",gap:8},footerName:{color:c.text,fontSize:12,fontWeight:"900"},footerText:{color:c.muted,fontSize:10,flex:1},footerCopy:{color:c.subtle,fontSize:9}
});
