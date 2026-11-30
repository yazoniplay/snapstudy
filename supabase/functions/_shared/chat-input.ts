export type Msg={role:"user"|"assistant";content:string;imageBase64?:string;imageMimeType?:string};

export function normalizeChatMessages(input:any[]):Msg[]{
 let budget=24000;
 const selected=input.filter((message:any)=>["user","assistant"].includes(message?.role)&&typeof message?.content==="string").slice(-12);
 const result:Msg[]=[];
 for(let index=selected.length-1;index>=0;index--){
  const message=selected[index];
  if(budget<=0)break;
  const content=String(message.content);
  const limit=Math.min(4000,budget);
  const kept=content.length>limit?content.slice(-limit):content;
  budget-=kept.length;
  result.push({role:message.role,content:kept,...(typeof message.imageBase64==="string"&&message.imageBase64.length<=8_000_000?{imageBase64:message.imageBase64,imageMimeType:typeof message.imageMimeType==="string"&&/^image\/(jpeg|png|webp|gif)$/.test(message.imageMimeType)?message.imageMimeType:"image/jpeg"}:{})});
 }
 return result.reverse();
}
