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
 return {
  weakTopics:topicNames(input?.weakTopics,true),
  sessionTopics:input?.includeSessionTopics===true?topicNames(input?.sessionTopics):[],
 };
}
