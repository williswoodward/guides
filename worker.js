import two from './dq2.json';
import one from './dq1.json';
import priorRoute from './seed-ibis.json';
const marker='migration.dq3.ibis.v1';
import lists from './collections.json';
import pages from './dq3.json';
import html from './index.txt';
const dq3Ids=new Set(pages.flatMap(p=>p.lines.map(l=>l.id).filter(Boolean)));
for(const row of Object.values(lists).flat())dq3Ids.add(row.id);
const dq1Ids=new Set([...one.game.prizes.map(([n])=>`dq1.prize.${n}`),...one.pages.flatMap(p=>p.lines.map(l=>l.id).filter(Boolean)),...Object.values(one.lists).flat().map(r=>r.id)]);
const dq2Ids=new Set([...two.game.medalSchedule.map(entry=>'dq2.prize.'+parseInt(entry,10)),...two.pages.flatMap(p=>p.lines.map(l=>l.id).filter(Boolean)),...Object.values(two.lists).flat().map(r=>r.id)]);
// Older guides recorded each of the three chest encounters separately.
const chestIds=['dq3.pyramid.4','dq3.pyramid.5','dq3.pyramid.14'];
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
const bookIcon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#087565"/><path fill="#fff9df" d="M4 8Q10 6 15 10V26Q10 22 4 24ZM28 8Q22 6 17 10V26Q22 22 28 24Z"/><path fill="#ffb426" d="M20 4H26V18L23 15L20 18Z"/></svg>';
const favicon = '<link rel="icon" type="image/svg+xml" sizes="any" href="data:image/svg+xml,' + encodeURIComponent(bookIcon) + '">';
export default {
 async fetch(req,env,ctx){
  const url=new URL(req.url);
  const email=(await ctx.access?.getIdentity())?.email?.toLowerCase();
  if(!email)return new Response('Cloudflare Access login required',{status:403,headers});
  if(url.pathname==='/')return new Response(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Guides · Game library</title>
${favicon}
<script>if(['#pyramid','#aliahan'].includes(location.hash))location.replace('/dq3'+location.hash)</script>
<style>
body{max-width:700px;margin:8vh auto;padding:0 20px;background:#faf9f3;color:#203b36;font:16px/1.5 system-ui}
small{letter-spacing:.12em;font-weight:700}h1{margin:6px 0 24px}a{display:flex;align-items:center;justify-content:space-between;gap:12px;color:inherit;text-decoration:none;padding:20px;border:1px solid #879a91;border-radius:12px}
a:hover,a:focus-visible{background:#15947415}strong{display:block;font-size:1.2em}span{font-size:14px}b{font-size:24px}
@media(prefers-color-scheme:dark){body{background:#162523;color:#e2eee6}}
</style><main><small>GUIDES</small><h1>Game library</h1>
<a href="/dq1" style="margin-bottom:12px"><div><strong>Dragon Quest I HD-2D Remake</strong><span>Tantegel to the Dragonlord · 40 Mini Medals</span></div><b aria-hidden="true">→</b></a>
<a href="/dq2" style="margin-bottom:12px"><div><strong>Dragon Quest II HD-2D Remake</strong><span>${two.pages.length} sections · ${two.lists.medals.length} Mini Medals · Bestiary</span></div><b aria-hidden="true">→</b></a>
<a href="/dq3"><div><strong>Dragon Quest III HD-2D Remake</strong><span>Open walkthrough</span></div><b aria-hidden="true">→</b></a></main></html>`,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
  if(url.pathname==='/dq1/')return Response.redirect(url.origin+'/dq1',302);
  if(url.pathname==='/dq1')
   return new Response(html.replace('</title>', '</title>' + favicon).replace('/*GUIDE*/',()=>JSON.stringify(one).replaceAll('<','\\u003c')),{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
  if(url.pathname==='/dq2/')return Response.redirect(url.origin+'/dq2',302);
  if(url.pathname==='/dq2')
   return new Response(html.replace('</title>', '</title>' + favicon).replace('/*GUIDE*/',()=>JSON.stringify(two).replaceAll('<','\\u003c')),{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
  const isTwo=url.pathname===two.game.progress;
  const isOne=url.pathname===one.game.progress;
  const ids=isTwo?dq2Ids:isOne?dq1Ids:dq3Ids;
  if(url.pathname==='/dq3/')return Response.redirect(url.origin+'/dq3',302);
  const start=email===env.IBIS_PLAYER_EMAIL?.trim().toLowerCase()?'pyramid':'opening';
  if(url.pathname==='/dq3')
   return new Response(html.replace('</title>', '</title>' + favicon).replace('/*GUIDE*/',()=>JSON.stringify({pages,lists,start}).replaceAll('<','\\u003c')),{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
  if(!isTwo && !isOne && url.pathname!=='/progress')return new Response(null,{status:404});
  const db=env.DB;
  await db.prepare('CREATE TABLE IF NOT EXISTS progress (player TEXT, objective TEXT, PRIMARY KEY(player,objective))').run();
  // An immutable snapshot and marker in one statement prevent rechecking later edits.
  if(!isTwo && !isOne && start==='pyramid' && !await db.prepare('SELECT 1 FROM progress WHERE player=? AND objective=?').bind(email,marker).first()){
   await db.prepare(`INSERT OR IGNORE INTO progress(player,objective)
    SELECT ?,value FROM json_each(?) WHERE NOT EXISTS
    (SELECT 1 FROM progress WHERE player=? AND objective=?)`)
    .bind(email,JSON.stringify([...priorRoute,marker]),email,marker).run();
  }
  if(req.method==='PUT'){
   if(req.headers.get('Origin')!==url.origin || req.headers.get('Content-Type')!=='application/json')return new Response(null,{status:403});
   const {id,done}=await req.json().catch(()=>null)||{};
   if(!ids.has(id)||typeof done!=='boolean')return new Response(null,{status:400});
   if(!done && id===chestIds[0]){
    await db.prepare('DELETE FROM progress WHERE player=? AND objective IN (?,?,?)').bind(email,...chestIds).run();
   }else await db.prepare(done?'INSERT OR IGNORE INTO progress VALUES (?,?)':'DELETE FROM progress WHERE player=? AND objective=?').bind(email,id).run();
  }else if(req.method!=='GET')return new Response(null,{status:405});
  // Older open tabs still expect a full array after a save.
  if(req.method==='PUT' && req.headers.get('Prefer')==='return=minimal')
   return new Response(null,{status:204,headers});
  // Bound both columns of the existing primary key. DQ III also has legacy IDs.
  const rows=isTwo||isOne
   ? await db.prepare('SELECT objective FROM progress WHERE player=? AND objective>=? AND objective<?')
      .bind(email,isTwo?'dq2.':'dq1.',isTwo?'dq2/':'dq1/').all()
   : await db.prepare(`SELECT objective FROM progress WHERE player=? AND objective<'dq1.'
      UNION ALL SELECT objective FROM progress WHERE player=? AND objective>='dq1/' AND objective<'dq2.'
      UNION ALL SELECT objective FROM progress WHERE player=? AND objective>='dq2/'`).bind(email,email,email).all();
  return Response.json([...new Set(rows.results.map(r=>chestIds.includes(r.objective)?chestIds[0]:r.objective).filter(id=>ids.has(id)))],{headers});
 }
};