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

export function recordWeakTopicAttempt<T extends WeakTopicRecord>(
 records:T[],
 item:Pick<WeakTopicRecord,"id"|"topic"|"question">&Record<string,unknown>,
 correct:boolean,
 now=Date.now(),
):T[]{
 const index=records.findIndex(record=>record.id===item.id);
 const previous=index>=0?records[index]:({id:item.id,topic:item.topic,question:item.question,correctStreak:0,attempts:0,misses:0,mastered:false} as T);
 const correctStreak=correct?(previous.correctStreak||0)+1:0;
 const next={...previous,...item,attempts:(previous.attempts||0)+1,misses:(previous.misses||0)+(correct?0:1),correctStreak,lastReviewedAt:now,lastMissedAt:correct?previous.lastMissedAt:now,mastered:correct?(previous.mastered||correctStreak>=2):false} as T;
 if(index>=0)return records.map((record,i)=>i===index?next:record);
 return [next,...records];
}
