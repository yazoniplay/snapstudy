import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { sanitizeStudyContext } from "./study-context.ts";

Deno.test("coach context excludes mastered and never-missed topics", () => {
 const result=sanitizeStudyContext({weakTopics:[
  {topic:"Mastered topic",mastered:true,misses:2},
  {topic:"Not weak",mastered:false,misses:0},
  {topic:"Needs review",mastered:false,misses:1},
 ]});
 assertEquals(result.weakTopics,["Needs review"]);
 assertEquals(result.sessionTopics,[]);
 assertEquals(result.selectedStudySet,null);
});

Deno.test("selected study set content is shared only after explicit opt-in", () => {
 const input={weakTopics:["Fractions"],sessionTopics:[{topic:"Cell biology"}],selectedStudySet:{topic:"Cell biology",summary:"Private summary",flashcards:[{question:"Q?","answer":"A"}],quiz:[{question:"Quiz Q?"}]},includeSessionTopics:false};
 const denied=sanitizeStudyContext(input);
 assertEquals(denied.sessionTopics,[]);
 assertEquals(denied.selectedStudySet,null);
 const allowed=sanitizeStudyContext({...input,includeSessionTopics:true});
 assertEquals(allowed.sessionTopics,["Cell biology"]);
 assertEquals(allowed.selectedStudySet?.topic,"Cell biology");
 assertEquals(allowed.selectedStudySet?.summary,"Private summary");
 assertEquals(allowed.selectedStudySet?.flashcards.length,1);
 assertEquals(allowed.selectedStudySet?.quiz.length,1);
});
