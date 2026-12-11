import { doodle } from './doodles.js';
import { ingredientLine, coverIndex } from './catalog.js';
const filename=r=>(r.title.replace(/[^\p{L}\p{N}\s-]/gu,'').trim().slice(0,80)||'recipe')+'.png';
const meta=(r,t)=>`${r.minutes} ${t('min')} · ${r.servings} ${t('servings')} · ${t('by')} ${r.author}${r.translator?' · '+t('translatedBy')+' '+r.translator:''}`;
const labels=(r,t)=>[...(r.categories||[]).map(c=>t('cat_'+c)),...r.tags.map(tag=>'#'+tag)].join(' · ');
function* ingredientLines(r){let group='';for(const i of r.ingredients){if(typeof i!=='string'&&i.group&&i.group!==group){group=i.group;yield {text:group,heading:true};}yield {text:ingredientLine(i),heading:false};}}
async function picture(s,index){
  if(s?.image){const img=new Image();img.src='/api/images/'+s.image;await img.decode();return img;}
  if(s?.visual==='doodle')return doodle(index);
  return null;
}
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;};
export async function printRecipe(r,t){
  const target=document.querySelector('#print-recipe');target.lang=r.language;
  const article=el('div'), head=el('div',null,'export-head');head.append(el('small','NO-BULL RECIPES.'),el('h1',r.title),el('p',meta(r,t)),el('p',labels(r,t)));
  const cover=await picture(r.cover,coverIndex(r));if(cover)head.prepend(cover);article.append(head);
  const grid=el('div',null,'export-grid'),left=el('section'),right=el('section'),ul=el('ul'),ol=el('ol');
  for(const i of ingredientLines(r))ul.append(el('li',i.text,i.heading?'export-group':''));
  left.append(el('h2',t('ingredients')),ul);right.append(el('h2',t('steps')),ol);
  for(const [i,s] of r.steps.entries()){const li=el('li',s.text),img=await picture(s,i);if(img)li.append(img);ol.append(li);}
  grid.append(left,right);article.append(grid);
  if(r.note)article.append(el('h2',t('noteTitle')),el('p',r.note));article.append(el('p','no-bull recipes.','export-foot'));
  target.replaceChildren(article);target.hidden=false;await document.fonts.ready;
  const cleanup=()=>{target.hidden=true;target.replaceChildren();};
  window.addEventListener('afterprint',cleanup,{once:true});try{window.print();}catch(e){window.removeEventListener('afterprint',cleanup);cleanup();throw e;}
}
// Canvas layout records drawing operations before allocating the final bitmap.
// This keeps the PNG bounded even for long recipes with many photographs.
export async function downloadPNG(r,t){
  await document.fonts.ready;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),ops=[];
  const W=1080,margin=64,inner=W-margin*2,gap=36,left=318,right=inner-left-gap;
  const sans='system-ui, sans-serif',serif='Georgia, serif';
  function text(value,x,y,w,size=26,bold=false,family=sans){
    const font=`${bold?'bold ':''}${size}px ${family}`,lineHeight=Math.ceil(size*1.45);ctx.font=font;
    function draw(line){const top=y;ops.push(c=>{c.font=font;c.fillStyle='#171717';c.fillText(line,x,top);});y+=lineHeight;}
    for(const paragraph of String(value).split('\n')){
      let line='';const parts=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(r.language,{granularity:'word'}).segment(paragraph)].map(s=>s.segment):paragraph.split(/(\s+)/);
      for(const part of parts){if(ctx.measureText(line+part).width>w && line.trim()){draw(line.trimEnd());line='';}for(const ch of part){if(ctx.measureText(line+ch).width>w && line){draw(line.trimEnd());line='';}line+=ch;}}
      draw(line.trimEnd());
    }return y;
  }
  function rule(x,y,w){ops.push(c=>{c.strokeStyle='#bbb';c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);c.stroke();});return y+22;}
  function image(img,x,y,w,maxHeight){if(!img)return y;const svg=img instanceof SVGElement,iw=svg?120:img.naturalWidth,ih=svg?108:img.naturalHeight,scale=Math.min(w/iw,maxHeight/ih),dw=iw*scale,dh=ih*scale;
    ops.push(c=>{if(svg){c.save();c.translate(x+(w-dw)/2,y);c.scale(scale,scale);c.strokeStyle='#171717';c.lineWidth=2;c.lineCap='round';c.lineJoin='round';c.stroke(new Path2D(img.querySelector('path').getAttribute('d')));c.restore();}else c.drawImage(img,x+(w-dw)/2,y,dw,dh);});return y+dh+20;}
  let y=text('NO-BULL RECIPES.',margin,margin,inner,18,true);y=rule(margin,y+10,inner);
  y=image(await picture(r.cover,coverIndex(r)),margin,y,inner,260);
  y=text(r.title,margin,y,inner,48,true,serif);y=text(meta(r,t),margin,y+8,inner,23);if(labels(r,t))y=text(labels(r,t),margin,y,inner,20);y=rule(margin,y+14,inner);
  let a=text(t('ingredients'),margin,y,left,30,true,serif),b=text(t('steps'),margin+left+gap,y,right,30,true,serif);
  for(const i of ingredientLines(r)){a=text(i.text,margin,a+7,left,24,i.heading);a=rule(margin,a+6,left);}
  for(const [i,s] of r.steps.entries()){b=text(`${i+1}. ${s.text}`,margin+left+gap,b+7,right,24);b=image(await picture(s,i),margin+left+gap,b+6,right,260);b+=15;}
  y=rule(margin,Math.max(a,b)+12,inner);if(r.note){y=text(t('noteTitle'),margin,y,inner,28,true,serif);y=text(r.note,margin,y+6,inner,24);y=rule(margin,y+12,inner);}
  y=text('no-bull recipes.',margin,y,inner,20,true)+margin;
  const scale=Math.min(1,Math.sqrt(12e6/(W*y)),16000/y);canvas.width=Math.ceil(W*scale);canvas.height=Math.ceil(y*scale);ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,y);ctx.textBaseline='top';for(const op of ops)op(ctx);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('exportFailed');const url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download=filename(r);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
