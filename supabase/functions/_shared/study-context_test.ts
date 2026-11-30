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
});

Deno.test("session topics are opt-in and summaries are never included", () => {
 const input={weakTopics:["Fractions"],sessionTopics:[{topic:"Cell biology",summary:"Private session summary"}],includeSessionTopics:false};
 assertEquals(sanitizeStudyContext(input).sessionTopics,[]);
 assertEquals(sanitizeStudyContext({...input,includeSessionTopics:true}).sessionTopics,["Cell biology"]);
});
