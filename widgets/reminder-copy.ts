import type { ReminderCopy } from "./StudyReminderWidget";

const MESSAGES: Record<string, ReminderCopy[]> = {
  en: [
    { eyebrow: "A little progress adds up", message: "Five focused minutes count.", detail: "Pick one small thing and get started." },
    { eyebrow: "Your future self says thanks", message: "Review one thing you learned.", detail: "A quick recap helps it stick." },
    { eyebrow: "Keep the momentum", message: "One question. One answer. One step.", detail: "You don't need a perfect study session." },
    { eyebrow: "Tiny study break reminder", message: "Ready for a small win?", detail: "Open your notes and choose a topic." },
    { eyebrow: "Make today count", message: "Learn something new in 5 minutes.", detail: "Small sessions are still progress." },
  ],
  sv: [
    { eyebrow: "Små steg räknas", message: "Fem fokuserade minuter räcker.", detail: "Välj en liten sak och börja." },
    { eyebrow: "Ditt framtida jag tackar dig", message: "Repetera en sak du har lärt dig.", detail: "En snabb repetition hjälper minnet." },
    { eyebrow: "Fortsätt framåt", message: "En fråga. Ett svar. Ett steg.", detail: "Plugget behöver inte vara perfekt." },
    { eyebrow: "En liten studie-påminnelse", message: "Redo för en liten vinst?", detail: "Öppna dina anteckningar och välj ett ämne." },
    { eyebrow: "Gör dagen värdefull", message: "Lär dig något på fem minuter.", detail: "Korta pass är också framsteg." },
  ],
  ar: [
    { eyebrow: "الخطوات الصغيرة تصنع فرقاً", message: "خمس دقائق من التركيز تكفي.", detail: "اختر شيئاً صغيراً وابدأ." },
    { eyebrow: "مستقبلك سيشكرك", message: "راجع شيئاً واحداً تعلمته.", detail: "مراجعة سريعة تساعد على التذكر." },
    { eyebrow: "واصل التقدم", message: "سؤال واحد، إجابة واحدة، خطوة واحدة.", detail: "لا تحتاج إلى جلسة مثالية." },
  ],
  tr: [
    { eyebrow: "Küçük adımlar önemlidir", message: "Beş dakika odaklanmak bile yeter.", detail: "Küçük bir konu seç ve başla." },
    { eyebrow: "Gelecekteki sen teşekkür edecek", message: "Öğrendiğin bir şeyi tekrar et.", detail: "Kısa tekrarlar hatırlamayı kolaylaştırır." },
    { eyebrow: "İlerlemeye devam et", message: "Bir soru, bir cevap, bir adım.", detail: "Mükemmel bir çalışma seansı gerekmiyor." },
  ],
};

export function reminderFor(language: string, index: number): ReminderCopy {
  const list = MESSAGES[language] ?? MESSAGES.en;
  return list[Math.abs(index) % list.length];
}
