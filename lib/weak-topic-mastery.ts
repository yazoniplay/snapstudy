export type WeakTopicRecord = {
 id:string;
 topic:string;
 question:string;
 correctStreak?:number;
 attempts?:number;
 misses?:number;
 mastered?:boolean;
 lastReviewedAt?:number;
 lastMissedAt?:number;
 [key:string]:unknown;
};

/**
 * Quiz answers are diagnostic signals, not proof of mastery.
 * This legacy question-level tracker intentionally never grants or revokes
 * mastery. Concept mastery is evaluated by lib/knowledge-mastery.ts using
 * independent evidence across multiple cognitive skills and study sessions.
 */
export function recordWeakTopicAttempt(
 records:WeakTopicRecord[],
 item:WeakTopicRecord,
 correct:boolean,
 now=Date.now(),
):WeakTopicRecord[]{
 const index=records.findIndex(record=>record.id===item.id);
 const previous=index>=0?records[index]:{id:item.id,topic:item.topic,question:item.question,correctStreak:0,attempts:0,misses:0,mastered:false};
 const next:WeakTopicRecord={
  ...previous,
  ...item,
  attempts:(previous.attempts||0)+1,
  misses:(previous.misses||0)+(correct?0:1),
  correctStreak:correct?(previous.correctStreak||0)+1:0,
  lastReviewedAt:now,
  lastMissedAt:correct?previous.lastMissedAt:now,
  // Preserve a separate mastery decision; one quiz response cannot change it.
  mastered:previous.mastered===true,
 };
 if(index>=0)return records.map((record,i)=>i===index?next:record);
 return [next,...records];
}
