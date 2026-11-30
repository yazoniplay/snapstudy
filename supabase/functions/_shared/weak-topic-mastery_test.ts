import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { recordWeakTopicAttempt } from "../../../lib/weak-topic-mastery.ts";

Deno.test("two correct answers mark a topic mastered", () => {
 const item={id:"topic::question",topic:"Topic",question:"Question"};
 const first=recordWeakTopicAttempt([],item,true,1);
 const second=recordWeakTopicAttempt(first,item,true,2);
 assertEquals(second[0].mastered,true);
 assertEquals(second[0].correctStreak,2);
});

Deno.test("a wrong answer resets the correct streak", () => {
 const item={id:"topic::question",topic:"Topic",question:"Question"};
 const first=recordWeakTopicAttempt([],item,true,1);
 const wrong=recordWeakTopicAttempt(first,item,false,2);
 assertEquals(wrong[0].correctStreak,0);
 assertEquals(wrong[0].mastered,false);
 assertEquals(wrong[0].misses,1);
});
