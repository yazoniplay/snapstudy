import { msg, tr, type AppLanguage } from "../lib/i18n/translate";
import type { ReminderCopy } from "./StudyReminderWidget";

const MESSAGES: ReminderCopy[] = [
  { eyebrow: msg("A little progress adds up"), message: msg("Five focused minutes count."), detail: msg("Pick one small thing and get started.") },
  { eyebrow: msg("Your future self says thanks"), message: msg("Review one thing you learned."), detail: msg("A quick recap helps it stick.") },
  { eyebrow: msg("Keep the momentum"), message: msg("One question. One answer. One step."), detail: msg("You don't need a perfect study session.") },
  { eyebrow: msg("Tiny study break reminder"), message: msg("Ready for a small win?"), detail: msg("Open your notes and choose a topic.") },
  { eyebrow: msg("Make today count"), message: msg("Learn something new in 5 minutes."), detail: msg("Small sessions are still progress.") },
];

export function reminderFor(language: string, index: number): ReminderCopy {
  const item = MESSAGES[Math.abs(index) % MESSAGES.length];
  const to = (text: string) => tr(text, undefined, language as AppLanguage);
  return { eyebrow: to(item.eyebrow), message: to(item.message), detail: to(item.detail) };
}
