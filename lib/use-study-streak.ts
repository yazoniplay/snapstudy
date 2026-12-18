import { useEffect, useState } from "react";
import { getStreak, loadGamification } from "./gamification";

/** Current streak counted from study history, so a missed day resets it. */
export function useStudyStreak() {
  const [streak, setStreak] = useState(0);
  useEffect(() => {
    let active = true;
    loadGamification().then(state => { if (active) setStreak(getStreak(state).current); }).catch(() => {});
    return () => { active = false; };
  }, []);
  return streak;
}
