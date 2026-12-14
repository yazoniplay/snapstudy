import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { recordWeakTopicAttempt } from "../../../lib/weak-topic-mastery.ts";

Deno.test("repeated correct quiz answers are not sufficient proof of mastery", () => {
 const item={id:"topic::question",topic:"Topic",question:"Question"};
 const first=recordWeakTopicAttempt([],item,true,1);
 const second=recordWeakTopicAttempt(first,item,true,2);
 assertEquals(second[0].mastered,false);
 assertEquals(second[0].correctStreak,2);
});

Deno.test("a wrong answer is a diagnostic signal and does not erase established mastery", () => {
 const item={id:"topic::question",topic:"Topic",question:"Question"};
 const first=recordWeakTopicAttempt([],item,true,1);
 const wrong=recordWeakTopicAttempt(first,item,false,2);
 assertEquals(wrong[0].correctStreak,0);
 assertEquals(wrong[0].mastered,false);
 assertEquals(wrong[0].misses,1);
 const known=recordWeakTopicAttempt([{...item,mastered:true,misses:1}],item,false,3);
 assertEquals(known[0].mastered,true);
});
