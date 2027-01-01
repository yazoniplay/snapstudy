import type { AppLanguage } from "./language";

/** Stored in the account, so these values stay English whatever language is shown. */
export const SUBJECTS = [
  { value: "Maths", icon: "calculator", tone: "#3B82F6" },
  { value: "Science", icon: "flask", tone: "#12A594" },
  { value: "English", icon: "book", tone: "#E5735A" },
  { value: "Languages", icon: "chatbubbles", tone: "#8B6FE8" },
  { value: "History", icon: "hourglass", tone: "#D69524" },
  { value: "Geography", icon: "earth", tone: "#3DA35D" },
  { value: "Other", icon: "shapes", tone: "#6B8AA8" },
] as const;
export type Subject = (typeof SUBJECTS)[number]["value"];

export const GOALS = [
  { value: "10", minutes: 10, flame: 84 },
  { value: "20", minutes: 20, flame: 112 },
  { value: "30", minutes: 30, flame: 144 },
] as const;
export type Goal = (typeof GOALS)[number]["value"];

export const STEP_COUNT = 5;

type Card = { question: string; answer: string };

const en = {
  subjectNames: { Maths: "Maths", Science: "Science", English: "English", Languages: "Languages", History: "History", Geography: "Geography", Other: "Something else" },
  subjectsTitle: "What are you studying?",
  subjectsSub: "Pick as many as you like.",
  pickOne: "Pick a subject to continue",
  continue: "Continue",
  tryTitle: "Try your first card",
  trySub: "Answer in your head, then tap the card.",
  tapToFlip: "Tap to see the answer",
  answer: "Answer",
  gotIt: "I knew it",
  notYet: "Not yet",
  gotItNote: "Nice. That's the whole idea: recall first, then check.",
  notYetNote: "That's fine. Cards you miss are the ones worth seeing again.",
  yourNotes: "SnapStudy makes cards like this from photos of your own notes.",
  skip: "Skip this",
  goalTitle: "How long each day?",
  goalSub: "Pick what you can keep up on a bad day.",
  minutes: "min",
  goalNames: { "10": "Quick", "20": "Steady", "30": "Serious" },
  weekly: (minutes: number) => `${minutes} minutes a week`,
  rankTitle: "Join the weekly leaderboard?",
  rankSub: "You can change this any time in your account.",
  rankNo: "Keep me private",
  rankNoSub: "Study on your own.",
  rankYes: "Compete",
  rankYesSub: "Earn XP and climb the weekly ranking.",
  birthYear: "Birth year",
  birthChoose: "Choose",
  birthWhy: "Without it you stay hidden. Younger students need a guardian's consent to appear.",
  birthSheet: "Choose your birth year",
  clear: "Clear",
  readyTitle: "Light your first flame",
  readySub: "Finish one study session today and your streak begins.",
  yourPlan: "Your setup",
  perDay: (minutes: number) => `${minutes} minutes a day`,
  ranked: "On the leaderboard",
  private: "Private",
  free: "Free includes 5 AI credits a day.",
  upgradeTitle: "Want more?",
  upgrade: "Plus: 60 credits a day, 79 kr/month. Pro: 150, 130 kr/month.",
  seePlans: "See plans",
  start: "Start studying",
  back: "Back",
  exit: "Save and sign out",
  theme: "Switch light or dark",
  saveFailed: "Couldn't save your setup. Try again.",
  progress: (step: number) => `Step ${step} of ${STEP_COUNT}`,
};
export type OnboardingCopy = typeof en;

const sv: OnboardingCopy = {
  subjectNames: { Maths: "Matte", Science: "Naturvetenskap", English: "Engelska", Languages: "Språk", History: "Historia", Geography: "Geografi", Other: "Något annat" },
  subjectsTitle: "Vad pluggar du?", subjectsSub: "Välj så många du vill.", pickOne: "Välj ett ämne för att fortsätta", continue: "Fortsätt",
  tryTitle: "Testa ditt första kort", trySub: "Svara i huvudet och tryck sedan på kortet.", tapToFlip: "Tryck för att se svaret", answer: "Svar",
  gotIt: "Jag kunde det", notYet: "Inte än", gotItNote: "Snyggt. Det är hela idén: minns först, kolla sedan.", notYetNote: "Helt okej. Korten du missar är de du ska se igen.",
  yourNotes: "SnapStudy gör sådana här kort från foton av dina egna anteckningar.", skip: "Hoppa över",
  goalTitle: "Hur länge varje dag?", goalSub: "Välj något du klarar även en dålig dag.", minutes: "min", goalNames: { "10": "Snabb", "20": "Stadig", "30": "Seriös" },
  weekly: minutes => `${minutes} minuter i veckan`,
  rankTitle: "Vill du vara med på veckans topplista?", rankSub: "Du kan ändra det när du vill under ditt konto.", rankNo: "Håll mig privat", rankNoSub: "Plugga för dig själv.", rankYes: "Tävla", rankYesSub: "Samla XP och klättra på veckans lista.",
  birthYear: "Födelseår", birthChoose: "Välj", birthWhy: "Utan det syns du inte. Yngre elever behöver vårdnadshavarens samtycke för att synas.", birthSheet: "Välj ditt födelseår", clear: "Rensa",
  readyTitle: "Tänd din första låga", readySub: "Gör klart ett studiepass idag så börjar din streak.", yourPlan: "Ditt upplägg",
  perDay: minutes => `${minutes} minuter om dagen`, ranked: "På topplistan", private: "Privat",
  free: "Gratis ger 5 AI-krediter om dagen.", upgradeTitle: "Vill du ha mer?", upgrade: "Plus: 60 krediter om dagen, 79 kr/mån. Pro: 150, 130 kr/mån.", seePlans: "Se planerna",
  start: "Börja plugga", back: "Tillbaka", exit: "Spara och logga ut", theme: "Byt ljust eller mörkt", saveFailed: "Det gick inte att spara. Försök igen.", progress: step => `Steg ${step} av ${STEP_COUNT}`,
};

const ar: OnboardingCopy = {
  subjectNames: { Maths: "الرياضيات", Science: "العلوم", English: "الإنجليزية", Languages: "اللغات", History: "التاريخ", Geography: "الجغرافيا", Other: "شيء آخر" },
  subjectsTitle: "ماذا تدرس؟", subjectsSub: "اختر ما تشاء من المواد.", pickOne: "اختر مادة للمتابعة", continue: "متابعة",
  tryTitle: "جرّب بطاقتك الأولى", trySub: "أجب في ذهنك ثم اضغط على البطاقة.", tapToFlip: "اضغط لرؤية الإجابة", answer: "الإجابة",
  gotIt: "كنت أعرفها", notYet: "ليس بعد", gotItNote: "أحسنت. هذه هي الفكرة: تذكّر أولاً ثم تحقق.", notYetNote: "لا بأس. البطاقات التي تخطئ فيها هي الأولى بالمراجعة.",
  yourNotes: "يصنع SnapStudy بطاقات كهذه من صور ملاحظاتك.", skip: "تخطَّ",
  goalTitle: "كم دقيقة كل يوم؟", goalSub: "اختر ما تستطيع الالتزام به حتى في يوم صعب.", minutes: "د", goalNames: { "10": "سريع", "20": "ثابت", "30": "جاد" },
  weekly: minutes => `${minutes} دقيقة في الأسبوع`,
  rankTitle: "هل تنضم إلى لوحة الصدارة الأسبوعية؟", rankSub: "يمكنك تغيير ذلك في أي وقت من حسابك.", rankNo: "أبقني مخفياً", rankNoSub: "ادرس بمفردك.", rankYes: "أنافس", rankYesSub: "اجمع النقاط وتقدّم في الترتيب الأسبوعي.",
  birthYear: "سنة الميلاد", birthChoose: "اختر", birthWhy: "بدونها تبقى مخفياً. الطلاب الأصغر يحتاجون إلى موافقة ولي الأمر للظهور.", birthSheet: "اختر سنة ميلادك", clear: "مسح",
  readyTitle: "أشعل شعلتك الأولى", readySub: "أنهِ جلسة دراسة واحدة اليوم لتبدأ سلسلتك.", yourPlan: "إعدادك",
  perDay: minutes => `${minutes} دقيقة يومياً`, ranked: "في لوحة الصدارة", private: "مخفي",
  free: "الخطة المجانية تشمل 5 أرصدة ذكاء اصطناعي يومياً.", upgradeTitle: "تريد المزيد؟", upgrade: "Plus: ‏60 رصيداً يومياً بـ79 كرونة شهرياً. Pro: ‏150 بـ130 كرونة.", seePlans: "عرض الخطط",
  start: "ابدأ الدراسة", back: "رجوع", exit: "حفظ وتسجيل الخروج", theme: "تبديل الوضع الفاتح أو الداكن", saveFailed: "تعذر حفظ إعدادك. حاول مرة أخرى.", progress: step => `الخطوة ${step} من ${STEP_COUNT}`,
};

const tr: OnboardingCopy = {
  subjectNames: { Maths: "Matematik", Science: "Fen", English: "İngilizce", Languages: "Diller", History: "Tarih", Geography: "Coğrafya", Other: "Başka bir şey" },
  subjectsTitle: "Ne çalışıyorsun?", subjectsSub: "İstediğin kadar seç.", pickOne: "Devam etmek için bir ders seç", continue: "Devam",
  tryTitle: "İlk kartını dene", trySub: "Aklından cevapla, sonra karta dokun.", tapToFlip: "Cevabı görmek için dokun", answer: "Cevap",
  gotIt: "Biliyordum", notYet: "Henüz değil", gotItNote: "Güzel. Bütün fikir bu: önce hatırla, sonra kontrol et.", notYetNote: "Sorun değil. Bilemediğin kartlar tekrar görmeye değenlerdir.",
  yourNotes: "SnapStudy kendi notlarının fotoğraflarından böyle kartlar hazırlar.", skip: "Bunu geç",
  goalTitle: "Her gün ne kadar?", goalSub: "Kötü bir günde bile sürdürebileceğini seç.", minutes: "dk", goalNames: { "10": "Hızlı", "20": "Düzenli", "30": "Ciddi" },
  weekly: minutes => `Haftada ${minutes} dakika`,
  rankTitle: "Haftalık sıralamaya katılmak ister misin?", rankSub: "Bunu hesabından istediğin zaman değiştirebilirsin.", rankNo: "Gizli kalayım", rankNoSub: "Kendi başına çalış.", rankYes: "Yarış", rankYesSub: "XP kazan ve haftalık sıralamada yüksel.",
  birthYear: "Doğum yılı", birthChoose: "Seç", birthWhy: "Girmezsen gizli kalırsın. Küçük öğrencilerin görünmesi için veli onayı gerekir.", birthSheet: "Doğum yılını seç", clear: "Temizle",
  readyTitle: "İlk alevini yak", readySub: "Bugün bir çalışma oturumu bitir, serin başlasın.", yourPlan: "Ayarların",
  perDay: minutes => `Günde ${minutes} dakika`, ranked: "Sıralamada", private: "Gizli",
  free: "Ücretsiz planda günde 5 yapay zekâ kredisi var.", upgradeTitle: "Daha fazlası mı?", upgrade: "Plus: günde 60 kredi, ayda 79 kr. Pro: 150 kredi, ayda 130 kr.", seePlans: "Planları gör",
  start: "Çalışmaya başla", back: "Geri", exit: "Kaydet ve çıkış yap", theme: "Açık veya koyu tema", saveFailed: "Ayarların kaydedilemedi. Tekrar dene.", progress: step => `Adım ${step} / ${STEP_COUNT}`,
};

const CARDS: Record<"en" | "sv" | "ar" | "tr", Record<Subject, Card>> = {
  en: {
    Maths: { question: "What is 15% of 80?", answer: "12" },
    Science: { question: "Which gas do plants take in during photosynthesis?", answer: "Carbon dioxide" },
    English: { question: "What is a metaphor?", answer: "Describing one thing as another to compare them, like “time is a thief”." },
    Languages: { question: "How do you say “thank you” in Spanish?", answer: "Gracias" },
    History: { question: "In which year did the Berlin Wall fall?", answer: "1989" },
    Geography: { question: "What is the capital of Australia?", answer: "Canberra" },
    Other: { question: "Why does spacing out revision help you remember?", answer: "Recalling something after a break makes the memory stronger." },
  },
  sv: {
    Maths: { question: "Vad är 15 % av 80?", answer: "12" },
    Science: { question: "Vilken gas tar växter upp vid fotosyntesen?", answer: "Koldioxid" },
    English: { question: "Vad är en metafor?", answer: "Man beskriver en sak som en annan för att jämföra, till exempel ”tiden är en tjuv”." },
    Languages: { question: "Hur säger man ”tack” på spanska?", answer: "Gracias" },
    History: { question: "Vilket år föll Berlinmuren?", answer: "1989" },
    Geography: { question: "Vad heter Australiens huvudstad?", answer: "Canberra" },
    Other: { question: "Varför hjälper det att sprida ut repetitionen?", answer: "Att minnas något efter en paus gör minnet starkare." },
  },
  ar: {
    Maths: { question: "كم يساوي 15٪ من 80؟", answer: "12" },
    Science: { question: "ما الغاز الذي تمتصه النباتات أثناء البناء الضوئي؟", answer: "ثاني أكسيد الكربون" },
    English: { question: "ما هي الاستعارة؟", answer: "وصف شيء بأنه شيء آخر للمقارنة بينهما، مثل «الوقت لص»." },
    Languages: { question: "كيف تقول «شكراً» بالإسبانية؟", answer: "Gracias" },
    History: { question: "في أي عام سقط جدار برلين؟", answer: "1989" },
    Geography: { question: "ما هي عاصمة أستراليا؟", answer: "كانبرا" },
    Other: { question: "لماذا يساعد توزيع المراجعة على التذكر؟", answer: "استرجاع المعلومة بعد فترة يجعل الذاكرة أقوى." },
  },
  tr: {
    Maths: { question: "80'in %15'i kaçtır?", answer: "12" },
    Science: { question: "Bitkiler fotosentezde hangi gazı alır?", answer: "Karbondioksit" },
    English: { question: "Metafor nedir?", answer: "Karşılaştırmak için bir şeyi başka bir şey olarak anlatmak: “zaman bir hırsızdır”." },
    Languages: { question: "İspanyolcada “teşekkürler” nasıl denir?", answer: "Gracias" },
    History: { question: "Berlin Duvarı hangi yıl yıkıldı?", answer: "1989" },
    Geography: { question: "Avustralya'nın başkenti neresidir?", answer: "Canberra" },
    Other: { question: "Tekrarları aralıklı yapmak neden hatırlamaya yardım eder?", answer: "Bir şeyi aradan zaman geçtikten sonra hatırlamak hafızayı güçlendirir." },
  },
};

const COPY = { en, sv, ar, tr };

function supported(language: AppLanguage): keyof typeof COPY {
  return language in COPY ? (language as keyof typeof COPY) : "en";
}
export const onboardingCopy = (language: AppLanguage) => COPY[supported(language)];
/** A real question from the first subject the student picked. */
export const sampleCard = (language: AppLanguage, subjects: readonly string[]) =>
  CARDS[supported(language)][SUBJECTS.find(item => item.value === subjects[0])?.value ?? "Other"];
