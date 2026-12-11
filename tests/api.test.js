import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeEnv } from '../src/local.js';
import worker from '../src/worker.js';
const token = 'test-secret-token-with-32-characters';
const recipe = {categories:['main','vegan'],title:'Knoblauch ごはん',author:'Cook',language:'ja',tags:['Vegan','和食'],ingredients:['にんにく 2片','garlic 2 cloves'],note:'Rest before serving.',steps:[{text:'Mix and cook.'}],servings:2,minutes:20};
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==','base64');
async function fixture(t) {
  const dir=await mkdtemp(join(tmpdir(),'nbr-')), env=await makeEnv(dir,token);
  for(const name of ['SUBMIT_LIMIT','WRITE_LIMIT','ADMIN_LIMIT','READ_LIMIT'])env[name]={limit:async()=>({success:true})};
  t.after(async()=>{env.close();await rm(dir,{recursive:true,force:true});});
  const request=(path,options={})=>worker.fetch(new Request('http://localhost/api/'+path,{...options,headers:{'CF-Connecting-IP':'192.0.2.1',...options.headers}}),env);
  const admin={Authorization:`Bearer ${token}`};
  const send=(path,body={},headers={})=>request(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  function form(data=recipe,photo=true){const f=new FormData();f.append('recipe',JSON.stringify(data));if(photo)f.append('photo0',new Blob([jpeg],{type:'image/jpeg'}),'step.jpg');return f;}
  const submit=(data=recipe)=>request('recipes',{method:'POST',body:form(data)});
  return {request,send,admin,form,submit,env};
}
test('moderation, protected images, multilingual search, voting, reporting and removal',async t=>{
  const {request,send,admin,submit,env}=await fixture(t);
  const submission=await submit();assert.equal(submission.status,201);const {id}=await submission.json();
  const path='recipes/'+id, photo=`images/${id}/0`;
  assert.equal((await request(photo)).status,200);
  assert.equal((await (await request('admin/queue',{headers:admin})).json()).length,0);
  // Simulate a legacy pending submission, which must remain private until approved.
  await env.DB.prepare("UPDATE recipes SET status='pending',published=NULL WHERE id=?").bind(id).run();
  assert.equal((await (await request('recipes')).json()).recipes.length,0);
  assert.equal((await request(path)).status,404);assert.equal((await request(photo)).status,404);
  assert.equal((await request('admin/queue')).status,401);
  const queue=await (await request('admin/queue',{headers:admin})).json();assert.equal(queue[0].id,id);assert.deepEqual(queue[0].ingredients,recipe.ingredients);assert.equal(queue[0].note,recipe.note);
  const protectedPhoto=await request(photo,{headers:admin});assert.equal(protectedPhoto.status,200);assert.equal(protectedPhoto.headers.get('content-type'),'image/jpeg');
  assert.equal((await send(`admin/${id}/approve`,{},admin)).status,200);
  assert.equal((await request(photo)).status,200);
  for(const query of ['q=knoblauch','q=ごはん','q=mix%20cook','q=garlic','q=にんにく','q=rest%20serving','q=%23vegan','ingredient=にんにく','tag=VEGAN','lang=ja']) assert.equal((await (await request('recipes?'+query)).json()).recipes[0].id,id);
  for(const query of ['q=nope','ingredient=knoblauch','lang=en','tag=missing']) assert.equal((await (await request('recipes?'+query)).json()).recipes.length,0);
  const initial=await request('recipes');const cookie=initial.headers.get('set-cookie').split(';')[0];const headers={Cookie:cookie};
  const vote=async(value,h=headers)=>{const r=await send(path+'/vote',{value},h);assert.equal(r.status,200);return (await r.json()).score;};
  assert.equal(await vote(1),1);assert.equal(await vote(1),1);assert.equal(await vote(-1),-1);assert.equal(await vote(0),0);assert.equal(await vote(1),1);assert.equal((await send(path+'/vote',{value:-1})).status,403);const other=(await request('recipes')).headers.get('set-cookie').split(';')[0];assert.equal(await vote(-1,{Cookie:other}),0);
  assert.equal((await (await request(path,{headers})).json()).myVote,1);
  await send(path+'/report',{},headers);await send(path+'/report',{},headers);
  assert.equal((await (await request('admin/queue',{headers:admin})).json())[0].reports,1);
  await send(`admin/${id}/dismiss`,{},admin);assert.equal((await (await request('admin/queue',{headers:admin})).json()).length,0);
  await send(`admin/${id}/reject`,{},admin);assert.equal((await request(path)).status,404);assert.equal((await request(photo)).status,404);
});
test('validation, duplicate photos, cross-origin writes, ranking and pagination',async t=>{
  const {request,send,admin,form,submit}=await fixture(t);
  assert.equal((await submit({...recipe,title:''})).status,400);
  assert.equal((await submit({...recipe,language:'fr'})).status,400);
  assert.equal((await submit({...recipe,steps:[]})).status,400);
  assert.equal((await submit({...recipe,note:'x'.repeat(181)})).status,400);
  assert.equal((await submit({...recipe,ingredients:['']})).status,400);
  for(const bytes of [Buffer.from([255,216,255,217]),Buffer.concat([jpeg,Buffer.from('extra')]),Buffer.alloc(251*1024)]){const f=form(recipe,false);f.append('photo0',new Blob([bytes],{type:'image/jpeg'}),'fake.jpg');assert.equal((await request('recipes',{method:'POST',body:f})).status,400);}
  const bad=form(recipe,false);bad.append('photo0',new Blob(['<svg/>'],{type:'image/svg+xml'}),'fake.png');assert.equal((await request('recipes',{method:'POST',body:bad})).status,400);
  const duplicate=form();duplicate.append('photo0',new Blob([jpeg]),'extra.jpg');assert.equal((await request('recipes',{method:'POST',body:duplicate})).status,400);
  assert.equal((await request('recipes',{method:'POST',headers:{Origin:'https://example.com'},body:form()})).status,403);
  const ids=[];for(let i=0;i<21;i++){const res=await request('recipes',{method:'POST',body:form({...recipe,title:`Recipe ${i}`},false)});assert.equal(res.status,201);const {id}=await res.json();ids.push(id);await send(`admin/${id}/approve`,{},admin);}
  const Cookie=(await request('recipes')).headers.get('set-cookie').split(';')[0];await send(`recipes/${ids[0]}/vote`,{value:1},{Cookie});
  const page=await (await request('recipes')).json();assert.equal(page.recipes[0].id,ids[0]);assert.equal(page.recipes.length,20);assert.equal(page.more,true);
  const next=await (await request('recipes?offset=20')).json();assert.equal(next.recipes.length,1);assert.equal(next.more,false);assert.ok(!page.recipes.some(r=>r.id===next.recipes[0].id));
});

test('production requires a decoder and stores only re-encoded bytes',async t=>{
  const {request,form,env,admin}=await fixture(t);delete env.LOCAL_ONLY;
  const prev=console.error;console.error=()=>{};try{
    assert.equal((await request('recipes',{method:'POST',body:form()})).status,500);
    env.IMAGE_CODEC={input:()=>({transform(){return this;},async output(){throw Error('decode failed');}})};
    assert.equal((await request('recipes',{method:'POST',body:form()})).status,400);
  }finally{console.error=prev;}
  let calls=0;
  env.IMAGE_CODEC={input:()=>({transform(){return this;},async output(){calls++;return {response:()=>new Response(jpeg,{headers:{'Content-Type':'image/jpeg'}})};}})};
  const r=await request('recipes',{method:'POST',body:form()});assert.equal(r.status,201);assert.equal(calls,1);
  const {id}=await r.json();const photo=await request(`images/${id}/0`,{headers:admin});assert.deepEqual(Buffer.from(await photo.arrayBuffer()),jpeg);
});

test('report-only moderation, Bulgarian, cover defaults, custom covers and reports',async t=>{
  const {request,send,admin,form,env}=await fixture(t);
  const bg={...recipe,language:'bg',title:'Баница',ingredients:['сирене 200 г'],tags:['закуска'],steps:[{text:'Разбъркай и печи.'}]};
  const submit=async(data,cover=false)=>{const f=form(data,false);if(cover)f.append('cover',new Blob([jpeg],{type:'image/jpeg'}),'cover.jpg');const res=await request('recipes',{method:'POST',body:f});assert.equal(res.status,201);return res.json();};
  const first=await submit(bg);assert.equal(first.status,'approved');
  const res=await request('recipes?lang=bg&q=сирене'), Cookie=res.headers.get('set-cookie').split(';')[0],r=(await res.json()).recipes[0];
  assert.equal(r.id,first.id);assert.deepEqual(r.cover,{visual:'doodle',image:null});assert.equal(r.steps[0].visual,'none');assert.equal(r.review,undefined);
  for(const data of [bg,{...bg,title:'Реклама: купи с промокод'},{...bg,title:'Visit https://example.com'},{...bg,title:'Hidden\u200btext'}])assert.equal((await submit(data)).status,'approved');
  const cover=await submit({...bg,title:'Тиквеник',cover:{visual:'photo'}},true);assert.equal(cover.status,'approved');
  const image=`images/${cover.id}/cover`;assert.equal((await request(image)).status,200);
  const drawing=await submit({...bg,title:'Рисунка',cover:{visual:'draw'}},true);assert.equal(drawing.status,'approved');
  assert.equal((await (await request('admin/queue',{headers:admin})).json()).length,0);
  await send(`recipes/${cover.id}/report`,{},{Cookie});assert.equal((await request(`recipes/${cover.id}`)).status,200);
  assert.ok((await (await request('admin/queue',{headers:admin})).json()).some(x=>x.id===cover.id&&x.reports===1));
  await send(`admin/${cover.id}/reject`,{},admin);assert.equal((await request(image,{headers:admin})).status,404);assert.equal(await env.IMAGES.get(`${cover.id}/cover`),null);
  const no=await submit({...bg,title:'Супа',cover:{visual:'none'}});assert.equal((await (await request(`recipes/${no.id}`)).json()).cover.visual,'none');
  assert.equal((await request('recipes',{method:'POST',body:form({...bg,cover:{visual:'photo'}},false)})).status,400);
});

test('security boundaries: signed cookies, throttling, authorization, headers, body limits and injection',async t=>{
  const {request,send,admin,form,env}=await fixture(t);
  const attack={...recipe,title:'<img src=x onerror=alert(1)>',author:"'); DROP TABLE recipes;--",tags:['test']};
  const res=await request('recipes',{method:'POST',body:form(attack,false)});assert.equal(res.status,201);const {id}=await res.json();
  const feed=await request('recipes');const Cookie=feed.headers.get('set-cookie').split(';')[0];
  assert.match(feed.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);assert.match(feed.headers.get('content-security-policy'),/script-src 'self'/);assert.equal(feed.headers.get('x-content-type-options'),'nosniff');assert.equal(feed.headers.get('cache-control'),'no-store');
  const vote=`recipes/${id}/vote`;
  assert.equal((await send(vote,{value:1},{Cookie:Cookie.slice(0,-1)+(Cookie.endsWith('0')?'1':'0')})).status,403);
  assert.equal((await send(vote,{value:1},{Cookie,Origin:'https://evil.example'})).status,403);
  assert.equal((await send(vote,{value:1},{Cookie,'Sec-Fetch-Site':'cross-site'})).status,403);
  assert.equal((await send(vote,{value:2},{Cookie})).status,400);
  assert.equal((await send(vote,{value:1,pad:'x'.repeat(1100)},{Cookie})).status,400);
  assert.equal((await send(vote,{value:1},{Cookie})).status,200);
  assert.equal((await request('admin/queue',{headers:{Authorization:'Bearer wrong'}})).status,401);
  assert.equal((await send(`admin/${id}/reject`)).status,401);
  assert.equal((await request(`recipes/${id}`)).status,200);
  assert.equal((await (await request('recipes?q='+encodeURIComponent("' OR 1=1 --"))).json()).recipes.length,0);
  const big=form(recipe,false);big.append('padding',new Blob([new Uint8Array(4*1024*1024)]),'big');assert.equal((await request('recipes',{method:'POST',body:big})).status,400);
  const extra=form(recipe,false);extra.append('unexpected','x');assert.equal((await request('recipes',{method:'POST',body:extra})).status,400);
  env.WRITE_LIMIT={limit:async()=>({success:false})};const limited=await send(vote,{value:1},{Cookie});assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'60');
  env.ADMIN_LIMIT={limit:async()=>({success:false})};assert.equal((await request('admin/queue',{headers:admin})).status,429);
});

test('v0.2 migration preserves existing recipes, votes, reports and legacy images',async t=>{
  const {DatabaseSync}=await import('node:sqlite');const {readFile}=await import('node:fs/promises');
  const dir=await mkdtemp(join(tmpdir(),'nbr-migration-'));const db=new DatabaseSync(join(dir,'recipes.sqlite'));db.exec('PRAGMA foreign_keys=ON');
  for(const file of ['0001_init.sql','0002_note.sql'])db.exec(await readFile(new URL('../migrations/'+file,import.meta.url),'utf8'));
  db.exec(`INSERT INTO recipes(id,title,author,language,tags,ingredients,steps,servings,minutes,search,ingredient_search,status,published,note) VALUES('old','Old','Cook','en','["test"]','["salt"]','[{"text":"Mix","image":null}]',2,3,'old salt','salt','approved',1,'tip'); INSERT INTO votes VALUES('old','voter',1); INSERT INTO reports(recipe,voter) VALUES('old','voter');`);db.close();
  const env=await makeEnv(dir,token);t.after(async()=>{env.close();await rm(dir,{recursive:true,force:true});});
  const q=await env.DB.prepare('SELECT * FROM recipes').bind().first();assert.equal(q.note,'tip');assert.deepEqual(JSON.parse(q.cover),{visual:'doodle',image:null});assert.equal((await env.DB.prepare('SELECT count(*) n FROM votes').bind().first()).n,1);assert.equal((await env.DB.prepare('SELECT count(*) n FROM reports').bind().first()).n,1);
  assert.equal((await env.DB.prepare('PRAGMA foreign_key_check').bind().all()).results.length,0);
});

test('categories, multi-ingredient matching, community translations and moderation isolation',async t=>{
  const {request,send,admin,form,env}=await fixture(t);
  const submit=async d=>{const res=await request('recipes',{method:'POST',body:form(d)});assert.equal(res.status,201);return (await res.json()).id;};
  const id=await submit({...recipe,language:'de',title:'Knoblauchreis',ingredients:['2 Knoblauchzehen','200 g Reis'],tags:['vegan'],steps:[{text:'Kochen.'}],note:'Gut würzen.'});
  const other=await submit({...recipe,language:'de',title:'Eiersalat',ingredients:['Eier','Salat'],categories:['salad']});
  for(const categories of [undefined,[],['fake'],['main','fake']])assert.equal((await request('recipes',{method:'POST',body:form({...recipe,categories})})).status,400);
  const feed=await request('recipes');const Cookie=feed.headers.get('set-cookie').split(';')[0];const headers={Cookie};
  const ids=async p=>(await (await request('recipes?'+new URLSearchParams(p))).json()).recipes.map(r=>r.id).sort();
  assert.deepEqual(await ids({ingredients:'Knoblauch, Reis',match:'all'}),[id]);
  assert.deepEqual(await ids({ingredients:'Knoblauch, Eier',match:'any'}),[id,other].sort());
  assert.deepEqual(await ids({ingredients:'Knoblauch, Eier',match:'all'}),[]);
  assert.deepEqual(await ids({ingredients:'Knoblauch, Reis',category:'salad'}),[]);
  assert.deepEqual(await ids({ingredients:'Knoblauch, Reis',lang:'en'}),[]);
  assert.deepEqual(await ids({ingredients:'2 Knoblauchzehen',category:'vegan'}),[id]);
  assert.deepEqual(await ids({ingredients:"' OR 1=1 --",match:'any'}),[]);
  const endpoint=`recipes/${id}/translations`,data={language:'en',translator:'Translator',title:'Garlic rice',ingredients:['2 garlic cloves','200 g rice'],tags:['vegan'],steps:['Cook.'],note:'Season well.'};
  const versions=async p=>(await (await request(p)).json()).versions;
  assert.equal((await versions(endpoint)).length,1);
  assert.equal((await send(endpoint,data)).status,403);
  assert.equal((await send(endpoint,{...data,language:'de'},headers)).status,400);
  assert.equal((await send(endpoint,{...data,steps:[]},headers)).status,400);
  assert.equal((await send(endpoint,{...data,note:''},headers)).status,400);
  assert.equal((await send(endpoint,{...data,title:'x'.repeat(101)},headers)).status,400);
  assert.equal((await send(endpoint,{...data,pad:'x'.repeat(100000)},headers)).status,400);
  assert.equal((await send(endpoint,data,{...headers,Origin:'https://evil.example'})).status,403);
  const res=await send(endpoint,{...data,author:'Fake',categories:['dessert'],minutes:999,cover:{image:'evil'}},headers);assert.equal(res.status,201);const translated=(await res.json()).id;
  const tr=(await (await request('recipes/'+translated)).json());assert.equal(tr.parent,id);assert.equal(tr.author,'Cook');assert.equal(tr.translator,'Translator');assert.equal(tr.minutes,20);assert.deepEqual(tr.categories,['main','vegan']);assert.equal(tr.steps[0].image,id+'/0');
  assert.equal((await send(endpoint,data,headers)).status,409);
  assert.deepEqual(await ids({ingredients:'garlic, rice',lang:'en'}),[translated]);
  assert.deepEqual(await ids({q:'Knoblauch',lang:'en'}),[]);
  assert.equal((await versions('recipes/'+translated+'/translations')).length,2);
  await send(`recipes/${translated}/report`,{},headers);let q=await (await request('admin/queue',{headers:admin})).json();assert.ok(q.some(r=>r.id===translated));
  await send(`admin/${translated}/reject`,{},admin);assert.equal((await request('recipes/'+translated)).status,404);assert.equal((await request(`images/${id}/0`)).status,200);
  const again=await send(endpoint,data,headers);assert.equal(again.status,201);const replacement=(await again.json()).id;
  await send(`admin/${id}/reject`,{},admin);assert.equal((await request('recipes/'+replacement)).status,404);assert.equal((await request(`images/${id}/0`)).status,404);assert.equal((await request(endpoint)).status,404);assert.equal(await env.IMAGES.get(`${id}/0`),null);
  assert.equal((await request('recipes/'+replacement+'/translations')).status,404);
});

test('all four locales have category, translation, pantry and export controls',async()=>{
  const {strings}=await import('../public/i18n.js');const {categories,languages}=await import('../public/catalog.js');
  for(const [lang] of languages)for(const key of ['findRecipe','shareRecipe','pantry','chooseLanguage','savePNG','savePDF','translationRules','translationExists',...categories.map(c=>'cat_'+c)])assert.ok(strings[lang][key],`${lang}: ${key}`);
});


test('local voter secret survives restart and recovers from empty or short files',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'nbr-secret-')), path=join(dir,'voter-secret');
  t.after(()=>rm(dir,{recursive:true,force:true}));
  let env=await makeEnv(dir,token);
  const secret=env.VOTER_SECRET;
  assert.match(secret,/^[a-f0-9]{64}$/);
  const request=(cookie)=>worker.fetch(new Request('http://localhost/api/recipes',{headers:cookie?{Cookie:cookie}:{}}),env);
  const first=await request();assert.equal(first.status,200);
  const cookie=first.headers.get('set-cookie').split(';')[0];env.close();
  env=await makeEnv(dir,token);assert.equal(env.VOTER_SECRET,secret);
  const again=await request(cookie);assert.equal(again.status,200);assert.equal(again.headers.get('set-cookie'),null);env.close();
  for(const invalid of ['', 'short', ' '.repeat(40)]){
    await writeFile(path,invalid);env=await makeEnv(dir,token);
    assert.match(env.VOTER_SECRET,/^[a-f0-9]{64}$/);assert.equal(await readFile(path,'utf8'),env.VOTER_SECRET);
    const recovered=await request(cookie);assert.equal(recovered.status,200);assert.ok(recovered.headers.get('set-cookie'));env.close();
  }
});
