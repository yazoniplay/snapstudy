export function sanitizeStudyContext(input:any){
 const topicNames=(value:any,weakOnly=false)=>{
  if(!Array.isArray(value))return [];
  return value.slice(0,20).map((item:any)=>{
   if(typeof item==="string")return item;
   if(weakOnly&&(item?.mastered===true||Number(item?.misses||0)<=0))return "";
   if(typeof item?.topic==="string")return item.topic;
   if(typeof item?.title==="string")return item.title;
   return "";
  }).map((name:string)=>name.trim().slice(0,100)).filter(Boolean);
 };
 const selected=input?.includeSessionTopics===true&&input?.selectedStudySet&&typeof input.selectedStudySet==="object"?input.selectedStudySet:null;
 const selectedStudySet=selected?{
  topic:typeof selected.topic==="string"?selected.topic.slice(0,100):"",
  summary:typeof selected.summary==="string"?selected.summary.slice(0,1800):"",
  flashcards:Array.isArray(selected.flashcards)?selected.flashcards.slice(0,8).map((item:any)=>({
   question:typeof item?.question==="string"?item.question.slice(0,180):"",
   answer:typeof item?.answer==="string"?item.answer.slice(0,260):"",
  })).filter((item:any)=>item.question&&item.answer):[],
  quiz:Array.isArray(selected.quiz)?selected.quiz.slice(0,5).map((item:any)=>({question:typeof item?.question==="string"?item.question.slice(0,180):""})).filter((item:any)=>item.question):[],
 }:null;
 return {
  weakTopics:topicNames(input?.weakTopics,true),
  sessionTopics:input?.includeSessionTopics===true?topicNames(input?.sessionTopics):[],
  selectedStudySet,
 };
}
