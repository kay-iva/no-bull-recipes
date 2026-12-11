import { kofi } from './config.js';
import { doodle } from './doodles.js';
import { downloadPNG, printRecipe } from './export.js';
import { languages, categories, ingredientLine, coverIndex } from './catalog.js';
import { strings } from './i18n.js';
import { photoBlob, sketch } from './images.js';
const $ = s => document.querySelector(s);
const modal = $('#modal'), body = $('#modal-body'), filters = $('#filters'), feed = $('#feed');
const stored = key=>{try{return localStorage.getItem(key);}catch{return null;}};
const save = (key,value)=>{try{localStorage.setItem(key,value);}catch{}};
let locale = stored('nbr-locale') || navigator.language.slice(0,2);
if (!strings[locale]) locale = 'en';
const t = k => strings[locale][k] || strings.en[k] || k;
const h = (tag, text, attrs = {}) => { const el = document.createElement(tag); if (text != null) el.textContent = text; for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v); return el; };
const add = (parent,...children) => { parent.append(...children); return parent; };
const btn = (text,fn,cls='') => { const b=h('button',text,{type:'button',class:cls}); b.onclick=fn; return b; };
const say = (el,key) => el.textContent=t(key);
let offset=0, generation=0, token='', previewURLs=[];
const prefersDark=matchMedia('(prefers-color-scheme: dark)');
function theme(){const dark=(stored('nbr-theme')|| (prefersDark.matches?'dark':'light'))==='dark';document.documentElement.dataset.theme=dark?'dark':'light';const b=$('#theme');b.setAttribute('aria-pressed',String(dark));b.setAttribute('aria-label',t('theme'));b.title=t('theme');}
$('#theme').onclick=()=>{save('nbr-theme',document.documentElement.dataset.theme==='dark'?'light':'dark');theme();};
prefersDark.addEventListener('change',theme);
if(/^[a-zA-Z0-9_-]{1,60}$/.test(kofi)){$('#donate').href='https://ko-fi.com/'+kofi;$('#donate').hidden=false;}

async function api(path, options={}) {
  let r; try { r=await fetch('/api/'+path,options); } catch { throw Error('network'); }
  const data=await r.json(); if (!r.ok) throw Error(data.error || 'serverError'); return data;
}
const post = (path,value,headers={}) => api(path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(value)});
const auth = () => ({Authorization:`Bearer ${token}`});
function translate() {
  const selected=filters.elements.category.value;filters.elements.category.replaceChildren(h('option',t('all'),{value:''}),...categories.map(c=>h('option',t('cat_'+c),{value:c})));filters.elements.category.value=selected;
  document.documentElement.lang=locale; $('#locale').value=locale;
  document.querySelectorAll('[data-t]').forEach(e=>say(e,e.dataset.t));
  document.querySelectorAll('[data-placeholder]').forEach(e=>e.placeholder=t(e.dataset.placeholder));
  $('#close').setAttribute('aria-label',t('close')); $('#close').title=t('close');theme();
}
function show(title) { $('#modal-title').textContent=t(title); body.replaceChildren(); if (!modal.open) modal.showModal(); }
function cleanPreviews() { previewURLs.forEach(u=>URL.revokeObjectURL(u)); previewURLs=[]; }
modal.addEventListener('close',()=>{token='';cleanPreviews();body.replaceChildren();});
$('#close').onclick=()=>modal.close();
function visualImage(s,index,moderator=false,cover=false){
  if(!s?.image){if(s?.visual==='doodle')return doodle(index);return null;}
  const img=h('img',null,{alt:cover?t('cover'): `${t('photoAlt')} ${index+1}`,loading:'lazy',class:s.visual==='draw'?'sketch-image':''});
  const path='/api/images/'+s.image;
  if(!moderator)img.src=path;
  else fetch(path,{headers:auth()}).then(async res=>{if(!res.ok || !img.isConnected)return;const blob=await res.blob();if(!img.isConnected)return;const url=URL.createObjectURL(blob);previewURLs.push(url);img.src=url;}).catch(()=>{});
  return img;
}
function coverImage(r,moderator=false){
  const index=coverIndex(r);
  const img=visualImage(r.cover,index,moderator,true);
  return img?add(h('div',null,{class:'cover-image'}),img):null;
}
function recipeContent(r,moderator=false) {
  const grid=h('div',null,{class:'recipe-content'}), left=h('section'), right=h('section');
  const ul=h('ul',null,{class:'ingredient-list'});
  let group='';
  for(const i of r.ingredients) {
    if(typeof i==='string') {ul.append(h('li',i));continue;}
    if(i.group && i.group!==group) ul.append(h('li',i.group,{class:'group'}));
    group=i.group; ul.append(h('li',[i.amount,i.unit,i.name].filter(Boolean).join(' ')));
  }
  add(left,h('h3',t('ingredients')),ul);
  const ol=h('ol',null,{class:'steps'});
  r.steps.forEach((s,i)=>{
    const li=h('li',s.text); ol.append(li);
    const img=visualImage(s,i,moderator);if(img)li.append(img);
  });
  add(right,h('h3',t('steps')),ol); add(grid,left,right);
  if(r.note) grid.append(add(h('section',null,{class:'recipe-note'}),h('h3',t('noteTitle')),h('p',r.note)));
  return grid;
}
function card(r,expanded=false) {
  const el=h('details',null,{class:'recipe'}); el.open=expanded;
  const meta=h('span',null,{class:'meta'});
  const summaryScore=()=>meta.textContent=`${t('by')} ${r.author} · ${r.minutes} ${t('min')} · ${r.servings} ${t('servings')} · ${r.language.toUpperCase()}${r.translator?' · '+t('translatedBy')+' '+r.translator:''} · ↑ ${r.score}`;
  summaryScore();
  const summary=add(h('summary'),add(h('div',null,{class:'summary-title'}),h('span',r.title,{class:'recipe-title',lang:r.language}),meta));const cover=coverImage(r);if(cover)summary.prepend(cover);
  const tags=h('div',null,{class:'tags'}); r.tags.forEach(tag=>tags.append(btn('#'+tag,()=>{filters.elements.q.value='#'+tag;history.replaceState(null,'',location.pathname);load();},'tag')));
  for(const c of r.categories||[])tags.append(btn(t('cat_'+c),()=>{filters.elements.category.value=c;history.replaceState(null,'',location.pathname);load();},'tag category'));
  const actions=h('div',null,{class:'actions'}), score=h('strong',r.score,{class:'score','aria-live':'polite'}), feedback=h('span',null,{class:'muted',role:'status'});
  let vote=r.myVote || 0;
  const up=btn('↑',()=>cast(1)),down=btn('↓',()=>cast(-1));
  for(const [b,key] of [[up,'up'],[down,'down']]) b.setAttribute('aria-label',t(key));
  function updateVote(){up.setAttribute('aria-pressed',String(vote===1));down.setAttribute('aria-pressed',String(vote===-1));}
  updateVote();
  async function cast(value){up.disabled=down.disabled=true;try{const next=vote===value?0:value; const result=await post(`recipes/${r.id}/vote`,{value:next});vote=next;r.score=result.score;score.textContent=result.score;summaryScore();updateVote();}catch(e){say(feedback,e.message);}finally{up.disabled=down.disabled=false;}}
  const report=btn(t('report'),async()=>{if(!confirm(t('confirmReport')))return;report.disabled=true;try{await post(`recipes/${r.id}/report`,{});say(feedback,'reported');}catch(e){say(feedback,e.message);report.disabled=false;}},'quiet');
  const share=btn(t('share'),async()=>{const url=new URL(location.pathname,location.origin);url.hash=r.id;try{await navigator.clipboard.writeText(url.href);say(feedback,'copied');}catch{history.replaceState(null,'',url);feedback.textContent=url.href;}},'quiet');
  const rt=k=>strings[r.language]?.[k]||t(k);
  const png=btn(t('savePNG'),async()=>{png.disabled=true;try{await downloadPNG(r,rt);say(feedback,'exported');}catch{say(feedback,'exportFailed');}finally{png.disabled=false;}},'quiet');
  const pdf=btn(t('savePDF'),async()=>{pdf.disabled=true;try{await printRecipe(r,rt);}catch{say(feedback,'exportFailed');}finally{pdf.disabled=false;}},'quiet');
  add(actions,up,score,down,share,btn(t('translateRecipe'),()=>translationDialog(r),'quiet'),png,pdf,report,feedback); add(el,summary,tags,recipeContent(r),actions);return el;
}
async function load(append=false){
  const run=++generation; if(!append){offset=0;feed.replaceChildren();} $('#more').hidden=true;say($('#status'),'loading');
  const params=new URLSearchParams(new FormData(filters));params.set('offset',offset);
  try{
    const result=await api('recipes?'+params);if(run!==generation)return;
    const id=location.hash.slice(1); let linked=null;
    if(!append && /^[a-f0-9-]{36}$/.test(id)){
      linked=result.recipes.find(r=>r.id===id);
      if(!linked)try{linked=await api('recipes/'+id);}catch{if(run!==generation)return;feed.append(h('p',t('noRecipe'),{class:'empty'}));}
      if(run!==generation)return;if(linked)feed.append(card(linked,true));
    }
    result.recipes.filter(r=>r.id!==id).forEach(r=>feed.append(card(r)));
    if(!feed.children.length)feed.append(h('p',t('empty'),{class:'empty'}));
    offset+=result.recipes.length;$('#more').hidden=!result.more;$('#status').textContent='';
  }catch(e){if(run===generation){say($('#status'),e.message);$('#more').hidden=!append;}}
}
filters.onsubmit=e=>{e.preventDefault();history.replaceState(null,'',location.pathname);load();$('#explore').scrollIntoView({block:'start'});};
$('#more').onclick=()=>load(true);window.addEventListener('hashchange',()=>{if(/^[a-f0-9-]{36}$/.test(location.hash.slice(1)))load();});
$('#locale').onchange=e=>{locale=e.target.value;save('nbr-locale',locale);if(modal.open)modal.close();translate();load();};
function input(label,attrs={},tag='input') {const el=h(tag,null,attrs);return [add(h('label'),h('span',t(label)),el),el];}
function languageSelect(available=languages){const [label,select]=input('recipeLanguage',{required:''},'select');select.append(h('option',t('chooseLanguage'),{value:'',disabled:''}));for(const [v,name] of available)select.append(h('option',name,{value:v}));select.value='';return [label,select];}
function categorySelect(){const group=h('fieldset',null,{class:'category-select'});group.append(h('legend',t('categoryRequired')));const inputs=categories.map(c=>{const box=h('input',null,{type:'checkbox',value:c});group.append(add(h('label'),box,h('span',t('cat_'+c))));return box;});return [group,inputs];}
function pantryMode(on){const section=$('#pantry-fields');section.hidden=!on;section.querySelectorAll('textarea,select').forEach(el=>el.disabled=!on);}
$('#find').onclick=()=>{$('#search-area').scrollIntoView({block:'start'});filters.elements.q.focus({preventScroll:true});};
$('#pantry').onclick=()=>{pantryMode(true);$('#search-area').scrollIntoView({block:'start'});filters.elements.ingredients.focus({preventScroll:true});};
$('#clear-pantry').onclick=()=>{filters.elements.ingredients.value='';pantryMode(false);history.replaceState(null,'',location.pathname);load();};
async function translationDialog(r){
  show('translateRecipe');const waiting=h('p',t('loading'));body.append(waiting);
  try{const {source,versions}=await api(`recipes/${r.id}/translations`);if(!waiting.isConnected)return;body.replaceChildren();
    const versionsBox=h('div',null,{class:'actions'});for(const v of versions){const name=languages.find(([code])=>code===v.language)[1];versionsBox.append(btn(name+(v.id===source.id?' · '+t('original'):''),()=>{modal.close();history.replaceState(null,'',location.pathname+'#'+v.id);load();}));}
    add(body,h('p',t('availableVersions')),versionsBox);
    const available=languages.filter(([code])=>!versions.some(v=>v.language===code));if(!available.length){body.append(h('p',t('allTranslated')));return;}
    const form=h('form',null,{class:'translation-form'}),[languageLabel,language]=languageSelect(available),[nameLabel,translator]=input('translator',{required:'',maxlength:60});
    add(form,h('p',t('translationRules'),{class:'notice'}),languageLabel,nameLabel);
    function pair(key,original,max,multi=false){const [label,el]=input(key,{required:'',maxlength:max},multi?'textarea':'input');label.insertBefore(h('span',original,{class:'source-text',lang:source.language}),el);form.append(label);return el;}
    const title=pair('title',source.title,100);form.append(h('h3',t('ingredients')));const ingredients=source.ingredients.map(i=>pair('ingredient',ingredientLine(i),180));form.append(h('h3',t('steps')));const steps=source.steps.map(s=>pair('step',s.text,600,true));form.append(h('h3',t('tags')));const tags=source.tags.map(tag=>pair('tag',tag,30));const note=source.note?pair('noteTitle',source.note,180,true):null;
    const submit=h('button',t('publishTranslation'),{class:'primary'}),feedback=h('p',null,{role:'status'});add(form,submit,feedback);body.append(form);
    form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const result=await post(`recipes/${source.id}/translations`,{language:language.value,translator:translator.value,title:title.value,ingredients:ingredients.map(x=>x.value),steps:steps.map(x=>x.value),tags:tags.map(x=>x.value),note:note?.value||''});if(form.isConnected){modal.close();history.replaceState(null,'',location.pathname+'#'+result.id);load();}}catch(e){say(feedback,e.message);}finally{submit.disabled=false;}};
  }catch(e){if(waiting.isConnected)say(waiting,e.message);}
}
$('#publish').onclick=()=>{
  show('publish'); const form=h('form'), grid=h('div',null,{class:'form-grid'}), fields={};
  for(const [key,attrs] of [['title',{required:'',maxlength:100}],['author',{required:'',maxlength:60}],['servings',{type:'number',min:1,max:100,value:2,required:''}],['minutes',{type:'number',min:1,max:1440,required:''}],['tags',{required:'',maxlength:248}]]){const [label,el]=input(key,attrs);fields[key]=el;grid.append(label);}
  const [langLabel,language]=languageSelect();grid.append(langLabel);const [categoryGroup,categoryInputs]=categorySelect();
  const ingredients=h('div'),steps=h('div'), ingredientSection=h('section',null,{class:'form-section'}),stepSection=h('section',null,{class:'form-section'});
  const ingredientRows=[],stepRows=[];
  function addIngredient(focus=false){
    if(ingredientRows.length>=40)return;
    const row=h('div',null,{class:'edit-row'}), el=h('input',null,{required:'',maxlength:180,placeholder:t('ingredientLine'),'aria-label':t('ingredient')});
    const entry={el,row};ingredientRows.push(entry);
    add(row,el,btn(t('remove'),()=>{if(ingredientRows.length>1){ingredientRows.splice(ingredientRows.indexOf(entry),1);row.remove();}else el.value='';}));ingredients.append(row);
    el.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();if(el.value.trim())addIngredient(true);}};
    if(focus)el.focus();
  }
  function renumber(){stepRows.forEach((entry,i)=>entry.heading.textContent=`${t('step')} ${i+1}`);}
  function visualEditor(initial,labelKey,index){
    const [modeLabel,mode]=input(labelKey,{},'select');
    for(const key of ['none','doodle','draw','photo'])mode.append(h('option',t(key),{value:key}));mode.value=initial;
    const [photoLabel,photo]=input('photoFile',{type:'file',accept:'image/jpeg,image/png,image/webp'});
    const canvas=h('canvas',null,{width:640,height:400,'aria-label':t('drawHint')}),pad=sketch(canvas);
    const drawing=add(h('div',null,{class:'drawing'}),h('p',t('drawHint'),{class:'muted'}),canvas,btn(t('clear'),pad.clear));
    const preview=doodle(index),box=add(h('div',null,{class:'visual-editor'}),modeLabel,preview,photoLabel,drawing);
    function switchMode(){photoLabel.hidden=mode.value!=='photo';drawing.hidden=mode.value!=='draw';preview.toggleAttribute('hidden',mode.value!=='doodle');photo.required=mode.value==='photo';}
    mode.onchange=switchMode;switchMode();return {box,mode,photo,pad};
  }
  const cover=visualEditor('doodle','cover',0);
  function addStep(){
    if(stepRows.length>=15)return;
    const row=h('div',null,{class:'step-edit'}),heading=h('strong'),[label,text]=input('step',{required:'',maxlength:600,placeholder:t('stepHint')},'textarea');
    const visual=visualEditor('none','visual',stepRows.length),entry={row,heading,text,...visual};stepRows.push(entry);
    add(row,heading,label,visual.box,btn(t('remove'),()=>{if(stepRows.length>1){stepRows.splice(stepRows.indexOf(entry),1);row.remove();renumber();}}));steps.append(row);renumber();
  }
  addIngredient();addStep();add(ingredientSection,h('h3',t('ingredients')),ingredients,btn(t('addIngredient'),()=>addIngredient(true)));add(stepSection,h('h3',t('steps')),steps,btn(t('addStep'),addStep));
  const [noteLabel,note]=input('note',{maxlength:180,placeholder:t('noteHint')},'textarea');
  const feedback=h('p',null,{role:'status',class:'notice error'}),submit=h('button',t('submit'),{class:'primary',type:'submit'});
  add(form,h('p',t('rules'),{class:'notice'}),grid,categoryGroup,cover.box,ingredientSection,stepSection,noteLabel,h('p',t('limits'),{class:'notice'}),submit,feedback);body.append(form);
  form.onsubmit=async e=>{e.preventDefault();if(!categoryInputs.some(x=>x.checked)){say(feedback,'categoryRequired');categoryInputs[0].focus();return;}submit.disabled=true;form.inert=true;say(feedback,'processing');try{
    const data={title:fields.title.value,author:fields.author.value,servings:Number(fields.servings.value),minutes:Number(fields.minutes.value),language:language.value,categories:categoryInputs.filter(x=>x.checked).map(x=>x.value),tags:fields.tags.value.split(/[,、，]/).map(s=>s.trim()).filter(Boolean),ingredients:ingredientRows.map(({el})=>el.value),note:note.value,cover:{visual:cover.mode.value},steps:stepRows.map(({text,mode})=>({text:text.value,visual:mode.value}))};
    const fd=new FormData();fd.append('recipe',JSON.stringify(data));
    for(const [key,{mode,photo,pad}] of [['cover',cover],...stepRows.map((s,i)=>['photo'+i,s])]){
      const blob=mode.value==='photo'?await photoBlob(photo.files[0]):mode.value==='draw'?await pad.blob():null;
      if(blob)fd.append(key,blob,'image.jpg');
    }
    if(!form.isConnected)return;
    const result=await api('recipes',{method:'POST',body:fd});if(form.isConnected)body.replaceChildren(h('p',t(result.status==='approved'?'published':'pending'),{role:'status'}),btn(t('close'),()=>modal.close(),'primary'));if(result.status==='approved')load();
  }catch(e){say(feedback,e.message);submit.disabled=false;form.inert=false;}};
};
$('#admin').onclick=()=>{
  show('admin');const form=h('form'),[label,key]=input('token',{type:'password',required:'',autocomplete:'current-password'}),feedback=h('p',null,{role:'status'});add(form,label,h('button',t('login'),{class:'primary'}),feedback);body.append(form);
  form.onsubmit=async e=>{e.preventDefault();token=key.value;try{await queue();}catch(e){say(feedback,e.message);token='';}};
};
async function queue(){const list=await api('admin/queue',{headers:auth()});if(!modal.open)return;cleanPreviews();body.replaceChildren();if(!list.length)body.append(h('p',t('queueEmpty')));
  for(const r of list){const item=h('article',null,{class:'admin-item'}),actions=h('div',null,{class:'actions'}),feedback=h('p',null,{role:'status'});add(item,h('h3',r.title),h('p',`${r.author}${r.translator?' · '+t('translatedBy')+' '+r.translator:''} · ${r.language} · ${r.minutes} ${t('min')} · ${r.servings} ${t('servings')} · ${t(r.status==='pending'?'pendingLabel':'approvedLabel')} · ${r.reports} ${t('reports')}`,{class:'meta'}),h('p',r.tags.map(s=>'#'+s).join(' ')),...(r.review?[h('p',`${t('flags')}: ${r.review}`,{class:'meta'})]:[]),...(r.cover?.visual!=='none'?[coverImage(r,true)].filter(Boolean):[]),recipeContent(r,true),actions,feedback);
    const choices=r.status==='pending'?[['approve','approve'],['reject','reject']]:[['dismiss','dismiss'],['reject','reject']];
    for(const [action,key] of choices){const b=btn(t(key),async()=>{for(const x of actions.children)x.disabled=true;try{await post(`admin/${r.id}/${action}`,{},auth());await queue();load();}catch(e){say(feedback,e.message);for(const x of actions.children)x.disabled=false;}},action==='approve'?'primary':'');actions.append(b);}body.append(item);}
}
translate();load();
