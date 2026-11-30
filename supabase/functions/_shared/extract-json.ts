export function extractJson(raw:string):string {
 let text=String(raw||"").trim().replace(/^\uFEFF/,"");
 text=text.replace(/^\s*\`\`\`(?:json|javascript|js)?\s*/i,"").replace(/\s*\`\`\`\s*$/,"").trim();
 const first=text.indexOf("{");
 if(first<0)throw new Error("Provider did not return a JSON object");
 let depth=0,inString=false,escaped=false,end=-1;
 for(let i=first;i<text.length;i++){
  const ch=text[i];
  if(inString){if(escaped){escaped=false;continue;}if(ch==="\\"){escaped=true;continue;}if(ch==='"')inString=false;continue;}
  if(ch==='"'){inString=true;continue;}
  if(ch==="{")depth++;
  else if(ch==="}"&&--depth===0){end=i+1;break;}
 }
 if(end<0)throw new Error("Provider returned incomplete JSON");
 const json=text.slice(first,end);let repaired="",quoted=false,escape=false;
 for(let i=0;i<json.length;i++){
  const ch=json[i];
  if(quoted){repaired+=ch;if(escape)escape=false;else if(ch==="\\")escape=true;else if(ch==='"')quoted=false;continue;}
  if(ch==='"'){quoted=true;repaired+=ch;continue;}
  if(ch===","){let n=i+1;while(n<json.length&&/\s/.test(json[n]))n++;if(json[n]==="}"||json[n]==="]")continue;}
  repaired+=ch;
 }
 return repaired;
}