import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import worker from './worker.js';
const root = fileURLToPath(new URL('../',import.meta.url));
export async function makeEnv(dir = resolve(root,'.data'), token = process.env.ADMIN_TOKEN || 'local-admin-change-me') {
  await mkdir(dir,{recursive:true});
  const db = new DatabaseSync(resolve(dir,'recipes.sqlite'));
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
  db.exec(await readFile(resolve(root,'migrations/0001_init.sql'),'utf8'));
  if(!db.prepare('PRAGMA table_info(recipes)').all().some(c=>c.name==='note'))db.exec(await readFile(resolve(root,'migrations/0002_note.sql'),'utf8'));
  if(!db.prepare('PRAGMA table_info(recipes)').all().some(c=>c.name==='review')){
    db.exec('BEGIN');try{db.exec(await readFile(resolve(root,'migrations/0003_review.sql'),'utf8'));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
  }
  if(!db.prepare('PRAGMA table_info(recipes)').all().some(c=>c.name==='cover'))db.exec(await readFile(resolve(root,'migrations/0004_cover.sql'),'utf8'));
  if(!db.prepare('PRAGMA table_info(recipes)').all().some(c=>c.name==='categories')){db.exec('BEGIN');try{db.exec(await readFile(resolve(root,'migrations/0005_community.sql'),'utf8'));db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}
  const DB = { prepare(sql) { const s = db.prepare(sql); return { bind(...args) { return { all:async()=>({results:s.all(...args)}), first:async()=>s.get(...args) || null, run:async()=>s.run(...args) }; } }; } };
  const location = k => { if (!/^[a-f0-9-]{36}\/(?:cover|\d{1,2})$/.test(k)) throw Error('Invalid image key'); return resolve(dir,'images',k); };
  const IMAGES = {
    async put(k,bytes,{httpMetadata}) { const p=location(k); await mkdir(dirname(p),{recursive:true}); await writeFile(p,bytes); await writeFile(p+'.type',httpMetadata.contentType); },
    async get(k) { try { const p=location(k); return {body:await readFile(p),httpMetadata:{contentType:await readFile(p+'.type','utf8')}}; } catch(e) { if(e.code==='ENOENT') return null; throw e; } },
    async delete(k) { const p=location(k); await Promise.all([rm(p,{force:true}),rm(p+'.type',{force:true})]); }
  };
  const files = {'/':'index.html','/index.html':'index.html','/app.js':'app.js','/i18n.js':'i18n.js','/images.js':'images.js','/style.css':'style.css','/export.js':'export.js','/doodles.js':'doodles.js','/config.js':'config.js','/catalog.js':'catalog.js'};
  const ASSETS = { async fetch(req) { const f=files[new URL(req.url).pathname]; if(!f) return new Response('Not found',{status:404}); return new Response(await readFile(resolve(root,'public',f)),{headers:{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'}}); } };
  // The local server is loopback-only. Persist a local signing secret across restarts.
  const secretPath=resolve(dir,'voter-secret');
  let secret;try{secret=await readFile(secretPath,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
  if(!secret || secret.trim().length<32){
    if(secret!==undefined)console.warn('Invalid local voter secret; regenerating. Old voting cookies will be replaced.');
    secret=randomBytes(32).toString('hex');await writeFile(secretPath,secret,{mode:0o600});
  }
  const limiter=limit=>{let start=0,count=0;return {async limit(){const now=Date.now();if(now-start>=60000){start=now;count=0;}return {success:++count<=limit};}};};
  return {DB,IMAGES,ASSETS,LOCAL_ONLY:true,ADMIN_TOKEN:token,VOTER_SECRET:secret,SUBMIT_LIMIT:limiter(3),WRITE_LIMIT:limiter(30),ADMIN_LIMIT:limiter(30),READ_LIMIT:limiter(240),close:()=>db.close()};
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const env=await makeEnv(), port=Number(process.env.PORT || 8787);
  createServer(async (req,res)=>{
    try {
      if(!['localhost','127.0.0.1'].some(h=>req.headers.host===`${h}:${port}`)){res.writeHead(403);res.end();return;}
      const request=new Request(`http://${req.headers.host}${req.url}`,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
      const response=await worker.fetch(request,env); res.writeHead(response.status,Object.fromEntries(response.headers));
      if(response.body && req.method!=='HEAD') Readable.fromWeb(response.body).pipe(res); else res.end();
    } catch(e) { console.error(e); res.writeHead(500); res.end(); }
  }).listen(port,'127.0.0.1',()=>console.log(`no-bull recipes: http://localhost:${port}\nAdmin token: ${process.env.ADMIN_TOKEN?'from environment':'local-admin-change-me (local only)'}`));
}
