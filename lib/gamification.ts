import { loadStudyData, saveStudyData } from "./cloud-study-data";
import { msg } from "./i18n/translate";

export type XPKind = "card" | "quiz" | "focus" | "task" | "achievement" | "speed" | "matching" | "study";
export type XPEvent = { id: string; xp: number; kind: XPKind; title: string; date: string };
export type GamificationState = {
  totalXp: number;
  events: XPEvent[];
  stats: { cardsReviewed: number; quizzesCompleted: number; focusSessions: number; focusMinutes: number; tasksCompleted: number; studySetsCreated: number; perfectQuizzes: number };
  achievements: string[];
  streakFreezes: number;
  streakFreezeDates: string[];
  coins: number;
  /** Mascot looks bought in the shop, and the one shown on Challenges and Home. */
  buddies: string[];
  buddy?: string;
};
export type XPRewardNotice = { xp: number; title: string; level: number; previousLevel: number; leveledUp: boolean };
export type StreakMilestoneNotice = {
  days: number;
  title: string;
  description: string;
  icon: string;
};
export const STREAK_MILESTONES = [
  { days: 1, title: "First Spark", description: "You showed up. Your streak starts now.", icon: "🔥" },
  { days: 2, title: "Warming Up", description: "Two days in a row. Keep the momentum.", icon: "✨" },
  { days: 3, title: "Momentum", description: "Three days of showing up. You're building a habit.", icon: "⚡" },
  { days: 7, title: "Unstoppable", description: "A full week of learning. That's serious consistency.", icon: "🏆" },
  { days: 14, title: "Dedicated", description: "Two weeks strong. Your effort is adding up.", icon: "💎" },
  { days: 30, title: "Elite", description: "Thirty days. A whole month of consistency.", icon: "👑" },
  { days: 50, title: "Master", description: "Fifty days of progress. Incredible commitment.", icon: "🌟" },
  { days: 100, title: "Legendary", description: "One hundred days. An extraordinary milestone.", icon: "🌌" },
  { days: 365, title: "Iconic", description: "A full year of learning. An achievement to remember.", icon: "🏅" },
] as const;
type StreakMilestoneListener = (notice: StreakMilestoneNotice) => void;
const streakMilestoneListeners = new Set<StreakMilestoneListener>();
export function subscribeStreakMilestones(listener: StreakMilestoneListener) {
  streakMilestoneListeners.add(listener);
  return () => { streakMilestoneListeners.delete(listener); };
}
function publishStreakMilestone(notice: StreakMilestoneNotice) {
  for (const listener of streakMilestoneListeners) listener(notice);
}
type XPRewardListener = (notice: XPRewardNotice) => void;
const xpRewardListeners = new Set<XPRewardListener>();
export function subscribeXPRewards(listener: XPRewardListener) {
  xpRewardListeners.add(listener);
  return () => { xpRewardListeners.delete(listener); };
}
function publishXPReward(notice: XPRewardNotice) {
  for (const listener of xpRewardListeners) listener(notice);
}
export const EMPTY_GAMIFICATION: GamificationState = {
  totalXp: 0, events: [],
  stats: { cardsReviewed: 0, quizzesCompleted: 0, focusSessions: 0, focusMinutes: 0, tasksCompleted: 0, studySetsCreated: 0, perfectQuizzes: 0 },
  achievements: [], streakFreezes: 0, streakFreezeDates: [], coins: 0, buddies: [],
};
const KEY = "gamification:v1";
export function localDate(date=new Date()){const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,"0"),d=String(date.getDate()).padStart(2,"0");return y+"-"+m+"-"+d;}
function shiftDate(date:string,days:number){const d=new Date(date+"T12:00:00");d.setDate(d.getDate()+days);return localDate(d);}
export function getRank(level:number){if(level>=100)return{title:"Legendary Scholar",next:"",icon:"👑"};if(level>=50)return{title:"Grand Sage",next:"Legendary Scholar",icon:"🌌"};if(level>=25)return{title:"Master Scholar",next:"Grand Sage",icon:"🏆"};if(level>=15)return{title:"Knowledge Seeker",next:"Master Scholar",icon:"🔮"};if(level>=10)return{title:"Rising Scholar",next:"Knowledge Seeker",icon:"✨"};if(level>=5)return{title:"Apprentice",next:"Rising Scholar",icon:"📖"};return{title:"Novice Scholar",next:"Apprentice",icon:"🌱"};}
export function getActivityDays(state:GamificationState){return Array.from(new Set(state.events.filter(e=>e.xp>0&&e.kind!=="achievement"&&!e.id.startsWith("quest:")).map(e=>e.date))).sort();}
export function getStreak(state:GamificationState){const days=new Set([...getActivityDays(state),...(state.streakFreezeDates||[])]);let current=0,cursor=localDate();if(!days.has(cursor))cursor=shiftDate(cursor,-1);while(days.has(cursor)){current++;cursor=shiftDate(cursor,-1);if(current>4000)break;}let best=0,run=0,previous="";for(const day of [...days].sort()){run=previous&&shiftDate(previous,1)===day?run+1:1;best=Math.max(best,run);previous=day;}return{current,best,activeToday:days.has(localDate()),days:[...days]};}
export const ACHIEVEMENTS = [
  { id: "first-card", title: "First Steps", description: "Review your first flashcard", icon: "🎴", xp: 25, test: (s: GamificationState) => s.stats.cardsReviewed >= 1 },
  { id: "cards-10", title: "Card Collector", description: "Review 10 flashcards", icon: "📚", xp: 50, test: (s: GamificationState) => s.stats.cardsReviewed >= 10 },
  { id: "cards-100", title: "Knowledge Hoarder", description: "Review 100 flashcards", icon: "🧠", xp: 150, test: (s: GamificationState) => s.stats.cardsReviewed >= 100 },
  { id: "first-quiz", title: "Quiz Starter", description: "Complete your first quiz", icon: "🎯", xp: 50, test: (s: GamificationState) => s.stats.quizzesCompleted >= 1 },
  { id: "quiz-10", title: "Quiz Master", description: "Complete 10 quizzes", icon: "🏆", xp: 100, test: (s: GamificationState) => s.stats.quizzesCompleted >= 10 },
  { id: "first-focus", title: "Deep Focus", description: "Finish a 25-minute focus session", icon: "⏱️", xp: 75, test: (s: GamificationState) => s.stats.focusMinutes >= 25 },
  { id: "focus-5", title: "In The Zone", description: "Finish 5 focus sessions", icon: "⚡", xp: 150, test: (s: GamificationState) => s.stats.focusSessions >= 5 },
  { id: "level-5", title: "Rising Scholar", description: "Reach level 5", icon: "✨", xp: 200, test: (s: GamificationState) => getLevel(s.totalXp).level >= 5 },
  { id: "perfect-quiz", title: "Perfect Score", description: "Get a perfect quiz score", icon: "💯", xp: 100, test: (s: GamificationState) => s.stats.perfectQuizzes >= 1 },
  { id: "cards-500", title: "Library Legend", description: "Review 500 flashcards", icon: "📚", xp: 350, test: (s: GamificationState) => s.stats.cardsReviewed >= 500 },
  { id: "focus-25", title: "Focus Champion", description: "Finish 25 focus sessions", icon: "🔥", xp: 350, test: (s: GamificationState) => s.stats.focusSessions >= 25 },
  { id: "sets-5", title: "Study Architect", description: "Create 5 study sets", icon: "🧩", xp: 100, test: (s: GamificationState) => s.stats.studySetsCreated >= 5 },
  { id: "sets-25", title: "Learning Builder", description: "Create 25 study sets", icon: "🏗️", xp: 250, test: (s: GamificationState) => s.stats.studySetsCreated >= 25 },
  { id: "streak-3", title: "Three-Day Spark", description: "Study 3 days in a row", icon: "🔥", xp: 75, test: (s: GamificationState) => getStreak(s).best >= 3 },
  { id: "streak-7", title: "Week Warrior", description: "Study 7 days in a row", icon: "🗓️", xp: 200, test: (s: GamificationState) => getStreak(s).best >= 7 },
  { id: "streak-30", title: "Unstoppable", description: "Study 30 days in a row", icon: "🌠", xp: 750, test: (s: GamificationState) => getStreak(s).best >= 30 },
  { id: "level-10", title: "Elite Learner", description: "Reach level 10", icon: "💎", xp: 400, test: (s: GamificationState) => getLevel(s.totalXp).level >= 10 },
] as const;

/**
 * Spend freezes on missed days without being asked. Only when the freezes cover the whole gap since the last
 * studied day, so none are wasted on a streak that is already lost. Pure: the result is saved with the next write.
 */
export function autoFreeze(state: GamificationState, today = localDate()): GamificationState {
  const covered = [...getActivityDays(state), ...(state.streakFreezeDates || [])].filter(date => date < today).sort();
  const last = covered[covered.length - 1];
  if (!last || state.streakFreezes < 1) return state;
  const missed: string[] = [];
  for (let date = shiftDate(last, 1); date < today && missed.length <= state.streakFreezes; date = shiftDate(date, 1)) missed.push(date);
  if (!missed.length || missed.length > state.streakFreezes) return state;
  return {
    ...state,
    streakFreezes: state.streakFreezes - missed.length,
    streakFreezeDates: [...new Set([...(state.streakFreezeDates || []), ...missed])],
    events: [...missed.map(date => ({ id: "streak-freeze:" + date, xp: 0, kind: "achievement" as XPKind, title: "Streak freeze used", date: today })), ...state.events],
  };
}
export async function loadGamification(): Promise<GamificationState> {
  const value = await loadStudyData<GamificationState>(KEY, EMPTY_GAMIFICATION);
  return autoFreeze({ ...EMPTY_GAMIFICATION, ...value, stats: { ...EMPTY_GAMIFICATION.stats, ...(value?.stats || {}) }, events: Array.isArray(value?.events) ? value.events : [], achievements: Array.isArray(value?.achievements) ? value.achievements : [], streakFreezes: value?.streakFreezes===undefined?(Array.isArray(value?.achievements)&&value.achievements.includes("streak-7")?1:0):Math.max(0,Number(value.streakFreezes)||0), streakFreezeDates: Array.isArray(value?.streakFreezeDates) ? value.streakFreezeDates : [], coins: Math.max(0, Math.floor(Number(value?.coins) || 0)), buddies: Array.isArray(value?.buddies) ? value.buddies : [] });
}
export function getLevel(totalXp: number) {
  const xp = Math.max(0, Math.floor(totalXp || 0));
  let level = 1, floorXp = 0, nextXp = 100;
  while (xp >= nextXp && level < 1000) { level++; floorXp = nextXp; nextXp = level * level * 100; }
  return { level, floorXp, nextXp, progressXp: xp - floorXp, neededXp: nextXp - floorXp, progress: Math.max(0, Math.min(1, (xp - floorXp) / Math.max(1, nextXp - floorXp))) };
}
let writes: Promise<unknown> = Promise.resolve();
/** Runs state changes one at a time, so a double tap can't pay a reward or take a price twice. */
function serialized<T>(work: () => Promise<T>): Promise<T> {
  const next = writes.then(work, work);
  writes = next.catch(() => {});
  return next;
}
export function awardXP(id: string, amount: number, kind: XPKind, title: string, extra?: Partial<GamificationState["stats"]>): Promise<GamificationState> {
  return serialized(() => applyXP(id, amount, kind, title, extra));
}
async function applyXP(id: string, amount: number, kind: XPKind, title: string, extra?: Partial<GamificationState["stats"]>): Promise<GamificationState> {
  const state = await loadGamification();
  if (state.events.some(event => event.id === id)) return state;
  const previousTotalXp = state.totalXp;
  const previousLevel = getLevel(previousTotalXp).level;
  const streakBefore = getStreak(state);
  const readyBefore = new Set(getChallenges(state).filter(item => item.completed).map(item => item.claimId));
  const achievementsBefore = new Set(state.achievements);
  const date = localDate();
  const event: XPEvent = { id, xp: Math.max(0, Math.floor(amount)), kind, title, date };
  state.events = [event, ...state.events].slice(0, 1500);
  state.totalXp += event.xp;
  if (extra) for (const key of Object.keys(extra) as (keyof GamificationState["stats"])[]) state.stats[key] += extra[key] || 0;
  for (const achievement of ACHIEVEMENTS) {
    if (!state.achievements.includes(achievement.id) && achievement.test(state)) {
      state.achievements.push(achievement.id);
      state.totalXp += achievement.xp;
      if (achievement.id === "streak-7") state.streakFreezes += 1;
      state.events.unshift({ id: "achievement:" + achievement.id, xp: achievement.xp, kind: "achievement", title: achievement.title, date });
    }
  }
  const dailyEvents = state.events.filter(item => item.date === date);
  const questRules = [
    { id: "cards", goal: 10, kind: "card" as XPKind, bonus: 30, title: "Daily quest: 10 flashcards" },
    { id: "quiz", goal: 1, kind: "quiz" as XPKind, bonus: 40, title: "Daily quest: finish a quiz" },
    { id: "focus", goal: 1, kind: "focus" as XPKind, bonus: 50, title: "Daily quest: focus session" },
    { id: "study", goal: 1, kind: "study" as XPKind, bonus: 35, title: "Daily quest: create a study set" },
  ];
  for (const quest of questRules) {
    const completed = dailyEvents.filter(item => item.kind === quest.kind && !item.id.startsWith("quest:")).length;
    const questId = "quest:" + date + ":" + quest.id;
    if (completed >= quest.goal && !state.events.some(item => item.id === questId)) {
      state.totalXp += quest.bonus;
      state.events.unshift({ id: questId, xp: quest.bonus, kind: "achievement", title: quest.title, date });
    }
  }
  const monday = new Date(date+"T12:00:00"); monday.setDate(monday.getDate()-((monday.getDay()+6)%7)); const weekStart=localDate(monday);
  const weekEvents=state.events.filter(e=>e.date>=weekStart&&e.date<=date&&e.xp>0&&!e.id.startsWith("quest:"));
  const weekly=[{id:"weekly-cards",title:"Review 50 flashcards",progress:weekEvents.filter(e=>e.kind==="card").length,goal:50,xp:120},{id:"weekly-quiz",title:"Complete 5 quizzes",progress:weekEvents.filter(e=>e.kind==="quiz").length,goal:5,xp:150},{id:"weekly-focus",title:"Complete 120 focus minutes",progress:weekEvents.filter(e=>e.kind==="focus").reduce((n,e)=>n+(Number(e.title.match(/(\d+)-minute/)?.[1])||25),0),goal:120,xp:180},{id:"weekly-days",title:"Study on 5 different days",progress:new Set(weekEvents.map(e=>e.date)).size,goal:5,xp:200}];
  for(const q of weekly){const qid="quest:"+weekStart+":"+q.id;if(q.progress>=q.goal&&!state.events.some(e=>e.id===qid)){state.totalXp+=q.xp;state.events.unshift({id:qid,xp:q.xp,kind:"achievement",title:"Weekly quest: "+q.title,date});}}
  const levelNow = getLevel(state.totalXp).level;
  const unlocked = ACHIEVEMENTS.filter(item => state.achievements.includes(item.id) && !achievementsBefore.has(item.id));
  state.coins += unlocked.length * COINS.achievement + (levelNow - previousLevel) * COINS.levelUp;
  await saveStudyData(KEY, state);
  for (const item of unlocked) publishCelebration({ kind: "achievement", title: item.title, coins: COINS.achievement });
  for (const item of getChallenges(state)) {
    if (item.completed && !readyBefore.has(item.claimId)) publishCelebration({ kind: "challenge", title: item.title, coins: item.coins, claimId: item.claimId });
  }
  if (event.xp > 0 && !streakBefore.activeToday) {
    const streakAfter = getStreak(state);
    const milestone = STREAK_MILESTONES.find(item => item.days === streakAfter.current);
    if (milestone && streakAfter.activeToday) publishStreakMilestone(milestone);
  }
  const xpEarned = state.totalXp - previousTotalXp;
  if (xpEarned > 0) {
    const level = getLevel(state.totalXp).level;
    publishXPReward({ xp: xpEarned, title, level, previousLevel, leveledUp: level > previousLevel });
  }
  return state;
}
export function getDailyQuestProgress(state: GamificationState) {
 const today=localDate(),events=state.events.filter(event=>event.date===today&&!event.id.startsWith("quest:"));
 const definitions=[{id:"cards",title:"Review 10 flashcards",goal:10,xp:30,kind:"card" as XPKind,icon:"🎴"},{id:"quiz",title:"Finish a quiz",goal:1,xp:40,kind:"quiz" as XPKind,icon:"🎯"},{id:"focus",title:"Complete a focus session",goal:1,xp:50,kind:"focus" as XPKind,icon:"⏱️"},{id:"study",title:"Create a study set",goal:1,xp:35,kind:"study" as XPKind,icon:"📚"}];
 return definitions.map(q=>{const progress=Math.min(q.goal,events.filter(e=>e.kind===q.kind).length);return{...q,progress,completed:progress>=q.goal};});
}
export function getWeeklyQuestProgress(state:GamificationState){
 const today=localDate(),monday=new Date(today+"T12:00:00");monday.setDate(monday.getDate()-((monday.getDay()+6)%7));const start=localDate(monday);
 const events=state.events.filter(e=>e.date>=start&&e.date<=today&&e.xp>0&&!e.id.startsWith("quest:"));
 return [
  {id:"weekly-cards",title:"Review 50 flashcards",progress:events.filter(e=>e.kind==="card").length,goal:50,xp:120},
  {id:"weekly-quiz",title:"Complete 5 quizzes",progress:events.filter(e=>e.kind==="quiz").length,goal:5,xp:150},
  {id:"weekly-focus",title:"Complete 120 focus minutes",progress:events.filter(e=>e.kind==="focus").reduce((n,e)=>n+(Number(e.title.match(/(\d+)-minute/)?.[1])||25),0),goal:120,xp:180},
  {id:"weekly-days",title:"Study on 5 different days",progress:new Set(events.map(e=>e.date)).size,goal:5,xp:200},
 ].map(q=>({...q,progress:Math.min(q.goal,q.progress),completed:q.progress>=q.goal}));
}

export const COINS = { achievement: 25, levelUp: 50, dailyChest: 50, freeze: 200, maxFreezes: 2 } as const;
const DAILY_COINS: Record<string, number> = { cards: 15, quiz: 20, focus: 25, study: 20 };
const WEEKLY_COINS: Record<string, number> = { "weekly-cards": 60, "weekly-quiz": 75, "weekly-focus": 90, "weekly-days": 100 };

export type Celebration = { kind: "challenge" | "achievement" | "claimed" | "purchase"; title: string; coins?: number; claimId?: string };
const celebrationListeners = new Set<(notice: Celebration) => void>();
export function subscribeCelebrations(listener: (notice: Celebration) => void) {
  celebrationListeners.add(listener);
  return () => { celebrationListeners.delete(listener); };
}
function publishCelebration(notice: Celebration) {
  for (const listener of celebrationListeners) listener(notice);
}

export type Challenge = {
  claimId: string; period: "daily" | "weekly" | "chest"; id: string; title: string;
  progress: number; goal: number; coins: number; completed: boolean; claimed: boolean;
};
function weekStartOf(today: string) {
  return shiftDate(today, -((new Date(today + "T12:00:00").getDay() + 6) % 7));
}
/** Today's and this week's challenges, plus the chest for finishing every daily one. */
export function getChallenges(state: GamificationState): Challenge[] {
  const today = localDate();
  const claimed = new Set(state.events.map(event => event.id));
  const make = (period: Challenge["period"], id: string, title: string, progress: number, goal: number, coins: number): Challenge => {
    const claimId = "claim:" + (period === "weekly" ? weekStartOf(today) : today) + ":" + id;
    return { claimId, period, id, title, progress, goal, coins, completed: progress >= goal, claimed: claimed.has(claimId) };
  };
  const daily = getDailyQuestProgress(state).map(quest => make("daily", quest.id, quest.title, quest.progress, quest.goal, DAILY_COINS[quest.id]));
  const chest = make("chest", "chest", msg("Daily chest"), daily.filter(item => item.completed).length, daily.length, COINS.dailyChest);
  const weekly = getWeeklyQuestProgress(state).map(quest => make("weekly", quest.id, quest.title, quest.progress, quest.goal, WEEKLY_COINS[quest.id]));
  return [...daily, chest, ...weekly];
}

export function claimChallenge(claimId: string): Promise<GamificationState> {
  return serialized(async () => {
    const state = await loadGamification();
    const challenge = getChallenges(state).find(item => item.claimId === claimId);
    if (!challenge || !challenge.completed || challenge.claimed) return state;
    state.coins += challenge.coins;
    state.events = [{ id: claimId, xp: 0, kind: "achievement" as XPKind, title: challenge.title, date: localDate() }, ...state.events].slice(0, 1500);
    await saveStudyData(KEY, state);
    publishCelebration({ kind: "claimed", title: challenge.title, coins: challenge.coins });
    return state;
  });
}

export function buyStreakFreeze(): Promise<GamificationState> {
  return serialized(async () => {
    const state = await loadGamification();
    if (state.coins < COINS.freeze || state.streakFreezes >= COINS.maxFreezes) return state;
    state.coins -= COINS.freeze;
    state.streakFreezes += 1;
    await saveStudyData(KEY, state);
    publishCelebration({ kind: "purchase", title: msg("Streak freeze") });
    return state;
  });
}

export const BUDDIES = [
  { pose: "reading", name: msg("Bookworm"), price: 0 },
  { pose: "wink", name: msg("Cheeky"), price: 100 },
  { pose: "glasses", name: msg("Professor"), price: 150 },
  { pose: "love", name: msg("Sweetheart"), price: 150 },
  { pose: "focused", name: msg("Locked in"), price: 200 },
  { pose: "sleep", name: msg("Nap time"), price: 200 },
  { pose: "phone", name: msg("Scroller"), price: 250 },
  { pose: "excited", name: msg("Hyped"), price: 300 },
] as const;
export type BuddyPose = (typeof BUDDIES)[number]["pose"];
export function currentBuddy(state: GamificationState | null | undefined): BuddyPose {
  return BUDDIES.find(item => item.pose === state?.buddy)?.pose ?? "reading";
}
/** Buys the look if needed (when affordable) and puts it on. */
export function chooseBuddy(pose: BuddyPose): Promise<GamificationState> {
  return serialized(async () => {
    const state = await loadGamification();
    const buddy = BUDDIES.find(item => item.pose === pose);
    if (!buddy) return state;
    const owned = buddy.price === 0 || state.buddies.includes(pose);
    if (!owned) {
      if (state.coins < buddy.price) return state;
      state.coins -= buddy.price;
      state.buddies = [...state.buddies, pose];
    }
    state.buddy = pose;
    await saveStudyData(KEY, state);
    if (!owned) publishCelebration({ kind: "purchase", title: buddy.name });
    return state;
  });
}
