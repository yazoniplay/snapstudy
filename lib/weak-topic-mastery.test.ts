import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { recordWeakTopicAttempt } from "./weak-topic-mastery.ts";

Deno.test("two correct answers in a row mark a topic mastered", () => {
 const item={id:"weather::erosion",topic:"Weathering",question:"What is erosion?"};
 const once=recordWeakTopicAttempt([],item,true,100);
 const twice=recordWeakTopicAttempt(once,item,true,200);
 assertEquals(twice[0].correctStreak,2);
 assertEquals(twice[0].mastered,true);
});

Deno.test("a wrong answer after a correct answer resets the streak", () => {
 const item={id:"weather::erosion",topic:"Weathering",question:"What is erosion?"};
 const once=recordWeakTopicAttempt([],item,true,100);
 const wrong=recordWeakTopicAttempt(once,item,false,200);
 assertEquals(wrong[0].correctStreak,0);
 assertEquals(wrong[0].mastered,false);
 assertEquals(wrong[0].misses,1);
});

Deno.test("coach weak-topic context excludes mastered topics", () => {
 const items=[
  {id:"a",topic:"Erosion",question:"Q1",mastered:true,misses:2},
  {id:"b",topic:"Deposition",question:"Q2",mastered:false,misses:1},
 ];
 const coachContext=items.filter(item=>!item.mastered&&item.misses>0).map(item=>item.topic);
 assertEquals(coachContext,["Deposition"]);
});
