import { categories } from '../public/catalog.js';
import { cookieId, voterCookie, admin, limited, secure } from './security.js';
const MAX_IMAGE = 250 * 1024;
const MAX_BODY = 4 * 1024 * 1024;
const langs = ['en', 'de', 'ja', 'bg'];
const normalize = s => s.normalize('NFKC').toLowerCase().trim();
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
class Invalid extends Error {}
function check(ok, message = 'invalid') { if (!ok) throw new Invalid(message); }
function field(s, max, required = true) {
  check(typeof s === 'string'); s = s.trim(); check(s.length <= max && (!required || s.length)); return s;
}
function number(n, max) { check(Number.isInteger(n) && n > 0 && n <= max); return n; }
function decode(r, moderator = false) {
  const { search, ingredient_search, ...rest } = r;
  if(!moderator)delete rest.review;
  return { ...rest, tags: JSON.parse(r.tags), ingredients: JSON.parse(r.ingredients), steps: JSON.parse(r.steps), cover: JSON.parse(r.cover), categories: JSON.parse(r.categories) };
}
const stmt = (env, sql, ...args) => env.DB.prepare(sql).bind(...args);
async function rows(env, sql, ...args) { return (await stmt(env, sql, ...args).all()).results; }
// A bounded JPEG structure check; the production image binding performs the actual decode.
function validJPEG(b) {
  if(b.length<16 || b[0]!==255 || b[1]!==216 || b.at(-2)!==255 || b.at(-1)!==217)return false;
  let p=2, frame=false;
  while(p+4<b.length && b[p++]===255){
    while(b[p]===255)p++;
    const marker=b[p++], n=b[p]*256+b[p+1];
    if(n<2 || p+n>b.length-2)return false;
    if(marker===192 || marker===194){
      if(n<8)return false;
      const height=b[p+3]*256+b[p+4],width=b[p+5]*256+b[p+6];
      if(!width || !height || Math.max(width,height)>1200)return false;
      frame=true;
    }
    if(marker===218)return frame && n>=6 && p+n<b.length-2;
    p+=n;
  }
  return false;
}
function stripMetadata(b){
  const parts=[b.slice(0,2)];let p=2;
  while(p+4<b.length){
    const start=p++;while(b[p]===255)p++;
    const marker=b[p++];if(marker===218){parts.push(b.slice(start));break;}
    const end=p+b[p]*256+b[p+1];
    if(![225,235,237,254].includes(marker))parts.push(b.slice(start,end));
    p=end;
  }
  const out=new Uint8Array(parts.reduce((n,x)=>n+x.length,0));let pos=0;
  for(const part of parts){out.set(part,pos);pos+=part.length;}return out;
}
async function cleanImage(f,env){
  check(f && typeof f!=='string' && f.size>0 && f.size<=MAX_IMAGE && f.type==='image/jpeg','badImage');
  const bytes=new Uint8Array(await f.arrayBuffer());check(validJPEG(bytes),'badImage');
  if(env.LOCAL_ONLY)return stripMetadata(bytes);
  if(!env.IMAGE_CODEC)throw Error('Missing IMAGE_CODEC binding');
  // Decode and re-encode on the trusted server, including direct API uploads.
  for(const width of [1200,800]){
    let res;
    try {res=(await env.IMAGE_CODEC.input(new Blob([bytes]).stream()).transform({width,height:width,fit:'scale-down'}).output({format:'image/jpeg',quality:75})).response();}
    catch(e){console.error('Image transform failed');throw new Invalid('badImage');}
    if(!res.ok)throw new Invalid('badImage');
    const clean=new Uint8Array(await res.arrayBuffer());
    if(clean.length<=MAX_IMAGE && validJPEG(clean))return stripMetadata(clean);
  }
  throw new Invalid('badImage');
}
async function submit(req, env) {
  check(/^multipart\/form-data\s*;/i.test(req.headers.get('Content-Type')||''));
  const size = Number(req.headers.get('Content-Length') || 0);
  check(size <= MAX_BODY, 'tooLarge');
  // Read a bounded stream even when Content-Length is missing or incorrect.
  const reader = req.body?.getReader(); check(reader);
  const chunks = []; let total = 0;
  while (true) { const {done,value} = await reader.read(); if (done) break; total += value.length; if (total > MAX_BODY) { await reader.cancel(); throw new Invalid('tooLarge'); } chunks.push(value); }
  let form, data;
  try { form = await new Response(new Blob(chunks), {headers:{'Content-Type':req.headers.get('Content-Type') || ''}}).formData(); data = JSON.parse(form.get('recipe')); } catch { throw new Invalid('invalid'); }
  check(form.getAll('recipe').length===1 && typeof form.get('recipe')==='string' && data && langs.includes(data.language));
  const title = field(data.title,100), author = field(data.author,60);
  check(Array.isArray(data.categories) && data.categories.length>0 && data.categories.length<=categories.length && data.categories.every(c=>categories.includes(c)));
  const selected=[...new Set(data.categories)];
  check(Array.isArray(data.tags) && data.tags.length <= 8);
  const tags = [...new Set(data.tags.map(t => normalize(field(t,30))))];
  check(tags.length > 0);
  check(Array.isArray(data.ingredients) && data.ingredients.length > 0 && data.ingredients.length <= 40);
  const ingredients = data.ingredients.map(i => field(i,180));
  const note = field(data.note ?? '',180,false);
  check(Array.isArray(data.steps) && data.steps.length > 0 && data.steps.length <= 15);
  const servings = number(data.servings,100), minutes = number(data.minutes,1440);
  const id = crypto.randomUUID(), uploads = [];
  async function visual(mode,part,index,fallback){
    check(mode===undefined || ['none','doodle','draw','photo'].includes(mode));
    const files=form.getAll(part);check(files.length<=1);
    if(files.length){
      check(mode===undefined || mode==='draw' || mode==='photo');
      const image=`${id}/${index}`,bytes=await cleanImage(files[0],env);
      uploads.push({image,bytes,type:'image/jpeg'});
      return {image,visual:mode==='draw'?'draw':'photo'};
    }
    check(mode!=='photo','badImage');
    return {image:null,visual:mode==='draw'?'doodle':mode??fallback};
  }
  check(data.cover===undefined || (data.cover && typeof data.cover==='object' && !Array.isArray(data.cover)));
  const cover=await visual(data.cover?.visual,'cover','cover','doodle');
  const steps=[];
  for(const [i,s] of data.steps.entries()){
    check(s && typeof s==='object');
    steps.push({text:field(s.text,600),...await visual(s.visual,`photo${i}`,i,'none')});
  }
  check([...form.keys()].every(k=>k==='recipe' || k==='cover' || /^photo\d+$/.test(k) && Number(k.slice(5))<steps.length && k===`photo${Number(k.slice(5))}`));
  const ingredientSearch = normalize(ingredients.join('\n'));
  const search = normalize([title,...tags,ingredientSearch,...steps.map(s => s.text),note].join(' '));
  const status='approved';
  const written = [];
  try {
    for (const u of uploads) { await env.IMAGES.put(u.image,u.bytes,{httpMetadata:{contentType:u.type}}); written.push(u.image); }
    await stmt(env, `INSERT INTO recipes(id,title,author,language,tags,ingredients,steps,servings,minutes,search,ingredient_search,note,status,published,review,cover,categories) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,id,title,author,data.language,JSON.stringify(tags),JSON.stringify(ingredients),JSON.stringify(steps),servings,minutes,search,ingredientSearch,note,status,Math.floor(Date.now()/1000),'',JSON.stringify(cover),JSON.stringify(selected)).run();
  } catch (e) { await Promise.allSettled(written.map(k => env.IMAGES.delete(k))); throw e; }
  return json({id,status},201);
}
const visible="r.status='approved' AND (r.parent IS NULL OR EXISTS (SELECT 1 FROM recipes source WHERE source.id=r.parent AND source.status='approved'))";
async function feed(url, env, voter) {
  const p = url.searchParams, where = [visible], args = [voter || ''];
  if(p.get('q')?.startsWith('#') && p.get('q').length>1){where.push('EXISTS (SELECT 1 FROM json_each(r.tags) WHERE value=?)');args.push(normalize(p.get('q').slice(1,151)));p.delete('q');}
  for (const [key,col] of [['q','search'],['ingredient','ingredient_search']]) {
    for (const term of normalize((p.get(key) || '').slice(0,150)).split(/\s+/).filter(Boolean).slice(0,8)) { where.push(`instr(r.${col},?)>0`); args.push(term); }
  }
  const terms=[...new Set(p.getAll('ingredients').slice(0,8).flatMap(s=>normalize(s.slice(0,150)).split(/[,、，;\n]+/).map(x=>x.trim()).filter(Boolean)).slice(0,8))];
  if(terms.length){where.push('('+terms.map(()=> 'instr(r.ingredient_search,?)>0').join(p.get('match')==='any'?' OR ':' AND ')+')');args.push(...terms);}
  if(categories.includes(p.get('category'))){where.push('EXISTS (SELECT 1 FROM json_each(r.categories) WHERE value=?)');args.push(p.get('category'));}
  if (langs.includes(p.get('lang'))) { where.push('r.language=?'); args.push(p.get('lang')); }
  if (p.get('tag')) { where.push('EXISTS (SELECT 1 FROM json_each(r.tags) WHERE value=?)'); args.push(normalize(p.get('tag').slice(0,30))); }
  const offset = Math.min(10000, Math.max(0,parseInt(p.get('offset')) || 0));
  const order = p.get('sort') === 'new' ? 'r.published DESC,r.id' : '(score + 2.0/(1+max(0,unixepoch()-r.published)/86400.0)) DESC,r.published DESC,r.id';
  const found = await rows(env, `SELECT r.*,coalesce((SELECT sum(value) FROM votes WHERE recipe=r.id),0) score,coalesce((SELECT value FROM votes WHERE recipe=r.id AND voter=?),0) myVote FROM recipes r WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 21 OFFSET ?`, ...args,offset);
  return json({recipes:found.slice(0,20).map(r=>decode(r)),more:found.length>20});
}
async function readJSON(req,limit){
  check(/^application\/json(?:\s*;|$)/i.test(req.headers.get('Content-Type')||''));
  const reader=req.body?.getReader();check(reader);const chunks=[];let n=0;
  while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>limit){await reader.cancel();throw new Invalid('tooLarge');}chunks.push(value);}
  try{return JSON.parse(await new Blob(chunks).text());}catch{throw new Invalid('invalid');}
}
async function translations(req,env,id){
  const current=await stmt(env,`SELECT * FROM recipes r WHERE id=? AND ${visible}`,id).first();
  if(!current)return json({error:'notFound'},404);
  const source=current.parent?await stmt(env,"SELECT * FROM recipes WHERE id=? AND status='approved'",current.parent).first():current;
  if(!source)return json({error:'notFound'},404);
  if(req.method==='GET')return json({source:decode(source),versions:await rows(env,"SELECT id,language,translator FROM recipes WHERE (id=? OR parent=?) AND status='approved' ORDER BY language",source.id,source.id)});
  if(!env.LOCAL_ONLY && (!env.ADMIN_TOKEN || env.ADMIN_TOKEN.length<32))throw Error('Missing production configuration');
  if(!await cookieId(req,env))return json({error:'refreshRequired'},403);
  const d=await readJSON(req,96*1024);check(d && langs.includes(d.language) && d.language!==source.language);
  const title=field(d.title,100),translator=field(d.translator,60),note=field(d.note??'',180,false);
  const original=decode(source);
  check(Array.isArray(d.ingredients)&&d.ingredients.length===original.ingredients.length);
  check(Array.isArray(d.steps)&&d.steps.length===original.steps.length);
  check(Array.isArray(d.tags)&&d.tags.length===original.tags.length);
  const ingredients=d.ingredients.map(i=>field(i,180)),tags=d.tags.map(t=>normalize(field(t,30)));
  check(!original.note||note);check(original.note||!note);
  const steps=original.steps.map((s,i)=>({...s,text:field(d.steps[i],600)}));
  const ingredientSearch=normalize(ingredients.join('\n')),search=normalize([title,...tags,ingredientSearch,...steps.map(s=>s.text),note].join(' '));
  const newId=crypto.randomUUID();
  // Single atomic statement: no overwrite or publish after a source is removed.
  const result=await stmt(env,`INSERT OR IGNORE INTO recipes(id,title,author,language,tags,ingredients,steps,servings,minutes,search,ingredient_search,note,status,published,review,cover,categories,parent,translator)
    SELECT ?,?,author,?,?,?,?,servings,minutes,?,?,?,'approved',unixepoch(),'',cover,categories,id,? FROM recipes WHERE id=? AND status='approved' AND parent IS NULL`,newId,title,d.language,JSON.stringify(tags),JSON.stringify(ingredients),JSON.stringify(steps),search,ingredientSearch,note,translator,source.id).run();
  if(!(result.meta?.changes??result.changes))return json({error:'translationExists'},409);
  return json({id:newId,status:'approved'},201);
}
async function handle(req, env) {
  const url = new URL(req.url), path = url.pathname, method = req.method;
  if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
  const throttle=path.startsWith('/api/admin/')?'ADMIN_LIMIT':method==='POST'?((path==='/api/recipes'||path.endsWith('/translations'))?'SUBMIT_LIMIT':'WRITE_LIMIT'):'READ_LIMIT';
  if(await limited(req,env,throttle))return new Response(JSON.stringify({error:'rateLimited'}),{status:429,headers:{'Content-Type':'application/json','Retry-After':'60','Cache-Control':'no-store'}});
  // Browser cross-site writes are rejected; same-origin requests need no CORS.
  if (method !== 'GET' && method !== 'HEAD' && ((req.headers.get('Origin') && req.headers.get('Origin') !== url.origin) || req.headers.get('Sec-Fetch-Site')==='cross-site')) return json({error:'forbidden'},403);
  if (path === '/api/recipes' && method === 'GET') {
    const voter = await cookieId(req,env);
    const res = await feed(url, env, voter);
    return voter ? res : voterCookie(res, req, env, crypto.randomUUID());
  }
  if (path === '/api/recipes' && method === 'POST') {if(!env.LOCAL_ONLY && (!env.VOTER_SECRET || env.VOTER_SECRET.length<32 || !env.ADMIN_TOKEN || env.ADMIN_TOKEN.length<32 || !env.IMAGE_CODEC))throw Error('Missing production configuration');return submit(req,env);}
  if (path.startsWith('/api/admin/')) {
    if (!await admin(req,env)) return json({error:'unauthorized'},401);
    if (path === '/api/admin/queue' && method === 'GET') return json((await rows(env, `SELECT * FROM (SELECT r.*,(SELECT count(*) FROM reports WHERE recipe=r.id) reports FROM recipes r WHERE status='pending' ORDER BY created,id LIMIT 25) UNION ALL SELECT * FROM (SELECT r.*,(SELECT count(*) FROM reports WHERE recipe=r.id) reports FROM recipes r WHERE status='approved' AND EXISTS(SELECT 1 FROM reports WHERE recipe=r.id) ORDER BY created,id LIMIT 25)`)).map(r=>decode(r,true)));
    const m = /^\/api\/admin\/([a-f0-9-]{36})\/(approve|reject|dismiss)$/.exec(path);
    if (m && method === 'POST') {
      const [,id,action] = m;
      if (action === 'approve') await stmt(env,"UPDATE recipes SET status='approved',published=unixepoch() WHERE id=? AND status='pending'",id).run();
      if (action === 'reject') {
        await stmt(env,"UPDATE recipes SET status='rejected' WHERE id=? AND status IN ('pending','approved')",id).run();
        const r=await stmt(env,"SELECT steps,cover,parent FROM recipes WHERE id=? AND status='rejected'",id).first();
        await stmt(env,"UPDATE recipes SET status='rejected' WHERE parent=?",id).run();
        if(r && !r.parent)await Promise.all([JSON.parse(r.cover),...JSON.parse(r.steps)].filter(s=>s.image).map(s=>env.IMAGES.delete(s.image)));
      }
      if (action === 'dismiss') await stmt(env,'DELETE FROM reports WHERE recipe=?',id).run();
      return json({ok:true});
    }
  }
  const photo = /^\/api\/images\/([a-f0-9-]{36})\/(cover|\d{1,2})$/.exec(path);
  if (photo && method === 'GET') {
    const [,id,index] = photo, r = await stmt(env,'SELECT status,steps,cover FROM recipes WHERE id=?',id).first();
    const key = `${id}/${index}`;
    if (!r || r.status==='rejected' || r.status !== 'approved' && !await admin(req,env) || ![JSON.parse(r.cover),...JSON.parse(r.steps)].some(s => s.image === key)) return json({error:'notFound'},404);
    const object = await env.IMAGES.get(key); if (!object) return json({error:'notFound'},404);
    return new Response(object.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }
  const recipe = /^\/api\/recipes\/([a-f0-9-]{36})(?:\/(vote|report|translations))?$/.exec(path);
  if (recipe) {
    const [,id,action] = recipe;
    if (!action && method === 'GET') {
      const r = await stmt(env,`SELECT r.*,coalesce((SELECT sum(value) FROM votes WHERE recipe=r.id),0) score,coalesce((SELECT value FROM votes WHERE recipe=r.id AND voter=?),0) myVote FROM recipes r WHERE id=? AND ${visible}`,await cookieId(req,env)||'',id).first();
      return r ? json(decode(r)) : json({error:'notFound'},404);
    }
    if(action==='translations' && ['GET','POST'].includes(method))return translations(req,env,id);
    if (action && method === 'POST') {
      if (!await stmt(env,`SELECT id FROM recipes r WHERE id=? AND ${visible}`,id).first()) return json({error:'notFound'},404);
      const voter = await cookieId(req,env); if(!voter)return json({error:'refreshRequired'},403);
      if (action === 'vote') {
        let data; try { const reader=req.body.getReader(), chunks=[];let n=0;while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>1024){await reader.cancel();throw Error();}chunks.push(value);}data=JSON.parse(await new Blob(chunks).text()); } catch { throw new Invalid('invalid'); }
        check([-1,0,1].includes(data?.value));
        if (data.value === 0) await stmt(env,'DELETE FROM votes WHERE recipe=? AND voter=?',id,voter).run();
        else await stmt(env,'INSERT INTO votes(recipe,voter,value) VALUES(?,?,?) ON CONFLICT(recipe,voter) DO UPDATE SET value=excluded.value',id,voter,data.value).run();
      } else await stmt(env,'INSERT OR IGNORE INTO reports(recipe,voter) VALUES(?,?)',id,voter).run();
      const score = await stmt(env,'SELECT coalesce(sum(value),0) score FROM votes WHERE recipe=?',id).first();
      const res = json({ok:true,...score});
      return voterCookie(res, req, env, voter);
    }
  }
  return json({error:'notFound'},404);
}
export default { async fetch(req,env) { let res;try { res=await handle(req,env); } catch(e) { if (e instanceof Invalid) res=json({error:e.message},400); else {console.error(e);res=json({error:'serverError'},500);} } return secure(res,env); } };
