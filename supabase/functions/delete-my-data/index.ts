import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});

serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"POST required"},405);
 try{
  const authorization=req.headers.get("Authorization")||"";
  const token=authorization.startsWith("Bearer ")?authorization.slice(7):"";
  const url=Deno.env.get("SUPABASE_URL")||"";
  const anon=Deno.env.get("SUPABASE_ANON_KEY")||Deno.env.get("SUPABASE_PUBLISHABLE_KEY")||"";
  const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(!token||!url||!anon||!service)return json({error:"Sign in again before deleting your data."},401);
  const authClient=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:auth,error:authError}=await authClient.auth.getUser(token);
  if(authError||!auth.user)return json({error:"Your session is invalid."},401);
  const userId=auth.user.id;
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});

  // Remove account-owned study payloads explicitly before deleting the auth user.
  // This protects privacy even if one of these tables is missing an ON DELETE CASCADE.
  const {error:studyDataError}=await admin.from("user_study_data").delete().eq("user_id",userId);
  if(studyDataError)throw studyDataError;
  const {error:studySessionsError}=await admin.from("study_sessions").delete().eq("user_id",userId);
  if(studySessionsError&&studySessionsError.code!=="42P01")throw studySessionsError;

  const {data:friendships,error:friendError}=await admin.from("friendships").select("id").or("user_a.eq."+userId+",user_b.eq."+userId);
  if(friendError)throw friendError;
  for(const friendship of friendships||[]){
   const prefix=friendship.id+"/"+userId;
   const {data:files,error:listError}=await admin.storage.from("chat-images").list(prefix,{limit:1000});
   if(listError)throw listError;
   if(files?.length){const {error:removeError}=await admin.storage.from("chat-images").remove(files.map((file:any)=>prefix+"/"+file.name));if(removeError)throw removeError;}
  }
  const {data:avatars,error:avatarListError}=await admin.storage.from("avatars").list(userId,{limit:1000});
  if(avatarListError)throw avatarListError;
  if(avatars?.length){const {error:avatarRemoveError}=await admin.storage.from("avatars").remove(avatars.map((file:any)=>userId+"/"+file.name));if(avatarRemoveError)throw avatarRemoveError;}

  // Auth-user deletion is one Postgres-backed operation; configured ON DELETE CASCADE
  // foreign keys remove the profile, friendships, messages, and message reactions together.
  const {error:deleteError}=await admin.auth.admin.deleteUser(userId);
  if(deleteError)throw deleteError;
  return json({success:true});
 }catch(error){console.error("delete-my-data failed",error);return json({error:error instanceof Error?error.message:"Could not completely delete account data. Contact support before trying again."},500);}
});
