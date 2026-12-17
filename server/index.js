import "dotenv/config";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const app=express(), PORT=Number(process.env.PORT||3000);
app.use(express.json({limit:"1mb"}));
app.use(express.static(path.join(__dirname,"../web")));
const system={role:"system",content:"You are GREEMEOW, a helpful and honest AI assistant. Reply in the user's language. Never claim actions you did not perform."};
async function ollama(messages){
 const base=(process.env.OLLAMA_URL||"http://127.0.0.1:11434").replace(/\/$/,"");
 const r=await fetch(base+"/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OLLAMA_MODEL||"qwen2.5:1.5b",messages:[system,...messages],stream:false})});
 const d=await r.json().catch(()=>({})); if(!r.ok)throw Error(d.error||"Ollama HTTP "+r.status); return d.message?.content||"";
}
async function cloud(messages){
 if(!process.env.CLOUD_API_KEY)throw Error("Cloud belum dikonfigurasi. Tambahkan CLOUD_API_KEY di Replit Secrets. Local AI tidak memerlukan API key.");
 const base=(process.env.CLOUD_BASE_URL||"https://api.openai.com/v1").replace(/\/$/,"");
 const r=await fetch(base+"/chat/completions",{method:"POST",headers:{"Authorization":"Bearer "+process.env.CLOUD_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.CLOUD_MODEL||"gpt-4o-mini",messages:[system,...messages],temperature:.7})});
 const d=await r.json().catch(()=>({})); if(!r.ok)throw Error(d.error?.message||"Cloud HTTP "+r.status); return d.choices?.[0]?.message?.content||"";
}
app.get("/api/health",(_,res)=>res.json({ok:true,name:"GREEMEOW AI",version:"1.0.0",cloudConfigured:!!process.env.CLOUD_API_KEY,model:process.env.OLLAMA_MODEL||"qwen2.5:1.5b"}));
app.post("/api/chat",async(req,res)=>{
 try{
  const messages=Array.isArray(req.body.messages)?req.body.messages.slice(-20).map(m=>({role:m.role==="assistant"?"assistant":"user",content:String(m.content||"").slice(0,10000)})):[];
  if(!messages.length)return res.status(400).json({error:"Pesan kosong."});
  const mode=req.body.mode||"auto";
  if(mode==="local")return res.json({reply:await ollama(messages),provider:"OLMo / Ollama"});
  if(mode==="cloud")return res.json({reply:await cloud(messages),provider:"Cloud"});
  try{return res.json({reply:await ollama(messages),provider:"OLMo / Ollama"});}
  catch(e){if(!process.env.CLOUD_API_KEY)throw Error("Local AI tidak terjangkau ("+e.message+"). Cloud fallback belum diatur.");return res.json({reply:await cloud(messages),provider:"Cloud fallback"});}
 }catch(e){res.status(503).json({error:e.message||"AI tidak tersedia"});}
});
app.get("*",(_,res)=>res.sendFile(path.join(__dirname,"../web/index.html")));
app.listen(PORT,"0.0.0.0",()=>console.log("GREEMEOW AI ready on "+PORT));
