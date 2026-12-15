import pages from './dq3.json';
import html from './index.txt';
const ids=new Set(pages.flatMap(p=>p.lines.map(l=>l.id).filter(Boolean)));
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
export default {
 async fetch(req,env,ctx){
  const url=new URL(req.url);
  const email=(await ctx.access?.getIdentity())?.email?.toLowerCase();
  if(!email)return new Response('Cloudflare Access login required',{status:403,headers});
  if(url.pathname==='/'||url.pathname==='/dq3')
   return new Response(html.replace('/*GUIDE*/',()=>JSON.stringify(pages).replaceAll('<','\\u003c')),{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
  if(url.pathname!=='/progress')return new Response(null,{status:404});
  const db=env.DB;
  await db.prepare('CREATE TABLE IF NOT EXISTS progress (player TEXT, objective TEXT, PRIMARY KEY(player,objective))').run();
  if(req.method==='PUT'){
   if(req.headers.get('Origin')!==url.origin || req.headers.get('Content-Type')!=='application/json')return new Response(null,{status:403});
   const {id,done}=await req.json().catch(()=>null)||{};
   if(!ids.has(id)||typeof done!=='boolean')return new Response(null,{status:400});
   await db.prepare(done?'INSERT OR IGNORE INTO progress VALUES (?,?)':'DELETE FROM progress WHERE player=? AND objective=?').bind(email,id).run();
  }else if(req.method!=='GET')return new Response(null,{status:405});
  const rows=await db.prepare('SELECT objective FROM progress WHERE player=?').bind(email).all();
  return Response.json(rows.results.map(r=>r.objective),{headers});
 }
};