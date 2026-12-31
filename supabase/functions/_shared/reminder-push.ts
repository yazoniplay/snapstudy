export type DueToken = { token: string; language: string };
export type PushMessage = { to: string; title: string; body: string; channelId: string; sound: "default" };
export type PushTicket = { status: "ok" | "error"; details?: { error?: string } };

const COPY: Record<string, [string, string]> = {
  en: ["Your notes miss you", "One flashcard or quiz starts a new streak."],
  sv: ["Dags att plugga igen", "Ett kort eller quiz startar en ny streak."],
  ar: ["حان وقت العودة للدراسة", "بطاقة أو اختبار واحد يبدأ سلسلة جديدة."],
  tr: ["Derse dönme zamanı", "Bir kart ya da quiz yeni bir seri başlatır."],
};

/** Expo accepts at most 100 messages per request. */
export const BATCH_SIZE = 100;

export function buildMessages(due: DueToken[]): PushMessage[] {
  return due.map(({ token, language }) => {
    const [title, body] = COPY[language] ?? COPY.en;
    return { to: token, title, body, channelId: "streak", sound: "default" };
  });
}

export function batches<T>(items: T[], size = BATCH_SIZE): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

/** Tokens Expo says no longer reach a phone. Tickets come back in the order sent. */
export function deadTokens(messages: PushMessage[], tickets: PushTicket[]): string[] {
  return messages.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered").map(message => message.to);
}
