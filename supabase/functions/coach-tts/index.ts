import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
const env=(key:string)=>Deno.env.get(key)?.trim()||"";

function bytesToBase64(bytes:Uint8Array){
 let binary="";
 const chunk=0x8000;
 for(let i=0;i<bytes.length;i+=chunk)binary+=String.fromCharCode(...bytes.subarray(i,i+chunk));
 return btoa(binary);
}

serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"POST required"},405);
 try{
  const authorization=req.headers.get("Authorization")||"";
  const token=authorization.startsWith("Bearer ")?authorization.slice(7):"";
  const url=env("SUPABASE_URL"),anon=env("SUPABASE_ANON_KEY")||env("SUPABASE_PUBLISHABLE_KEY");
  const serviceKey=env("SUPABASE_SERVICE_ROLE_KEY"),cartesiaKey=env("CARTESIA_API_KEY");
  if(!token||!url||!anon||!serviceKey) return json({error:"Sign in to use the AI Study Coach."},401);
  const client=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authError}=await client.auth.getUser(token);
  if(authError||!auth.user)return json({error:"Your session is invalid. Sign in again."},401);
  const {data:usage,error:usageError}=await client.rpc("get_ai_usage");
  if(usageError)return json({error:"Could not verify your SnapStudy plan."},503);
  if(usage?.plan!=="plus")return json({error:"AI Study Coach requires SnapStudy Plus.",code:"PLUS_REQUIRED"},403);
  const body=await req.json();
  if(body.action==="list-voices"){
   if(!cartesiaKey)return json({error:"Voice service is not configured."},503);
   const response=await fetch("https://api.cartesia.ai/voices",{headers:{"Authorization":"Bearer "+cartesiaKey,"Cartesia-Version":"2024-06-10"}});
   const data=await response.json();
   if(!response.ok)return json({error:data?.message||"Voice list unavailable."},502);
   const voices=Array.isArray(data)?data:Array.isArray(data?.voices)?data.voices:[];
   return json({voices:voices.slice(0,4).map((voice:any)=>({id:voice.id,name:voice.name,style:voice.description||voice.category||"Natural voice",gender:voice.gender}))});
  }
  if(!cartesiaKey)return json({error:"Voice service is not configured."},503);
  const text=typeof body.text==="string"?body.text.trim():"";
  const voiceId=typeof body.voiceId==="string"?body.voiceId.trim():"";
  const language=typeof body.language==="string"?body.language.slice(0,12):"en";
  if(!text||!voiceId)return json({error:"Text and voice selection are required."},400);
  if(text.length>1800)return json({error:"Voice response is too long."},413);
  const model=env("CARTESIA_MODEL_ID");
  if(!model)return json({error:"Set CARTESIA_MODEL_ID to a verified Cartesia model ID."},503);
  const response=await fetch("https://api.cartesia.ai/tts/bytes",{method:"POST",headers:{"Authorization":"Bearer "+cartesiaKey,"Cartesia-Version":"2024-06-10","Content-Type":"application/json"},body:JSON.stringify({model_id:model,transcript:text,voice:{mode:"id",id:voiceId},output_format:{container:"mp3",sample_rate:44100,bit_rate:128000},language})});
  if(!response.ok){const detail=(await response.text()).slice(0,500);return json({error:"Voice synthesis failed: "+detail},502);}
  const audio=new Uint8Array(await response.arrayBuffer());
  return json({audioBase64:bytesToBase64(audio)});
 }catch(error){console.error("coach-tts failed",error);return json({error:error instanceof Error?error.message:"Voice service failed."},500);}
});
