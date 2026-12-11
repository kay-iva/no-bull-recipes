// Re-encode pixels, never send the original file or its EXIF metadata.
const LIMIT = 250 * 1024;
export async function compress(source) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1200 / Math.max(source.width, source.height));
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  for (let attempt = 0; attempt < 8; attempt++) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    if (blob?.type === 'image/jpeg' && blob.size <= LIMIT) return blob;
    canvas.width = Math.max(1, Math.floor(canvas.width * 0.8));
    canvas.height = Math.max(1, Math.floor(canvas.height * 0.8));
  }
  throw Error('badImage');
}
export async function photoBlob(file) {
  if (!file || file.size > 30 * 1024 * 1024) throw Error('badImage');
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = b[0] === 255 && b[1] === 216 && b[2] === 255;
  const png = [137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
  const webp = String.fromCharCode(...b.slice(0,4)) === 'RIFF' && String.fromCharCode(...b.slice(8,12)) === 'WEBP';
  if (!jpeg && !png && !webp) throw Error('badImage');
  let bitmap;
  try { bitmap = await createImageBitmap(file); return await compress(bitmap); }
  catch { throw Error('badImage'); }
  finally { bitmap?.close(); }
}
export function sketch(canvas) {
  const ctx = canvas.getContext('2d');
  let pointer = null, last, dirty = false;
  const clear = () => { ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height); dirty = false; };
  clear();
  const point = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height]; };
  function draw(p) {
    ctx.strokeStyle='#000'; ctx.lineWidth=4; ctx.lineCap='round'; ctx.lineJoin='round';
    ctx.beginPath(); ctx.moveTo(...last); ctx.lineTo(...p); ctx.stroke();
    ctx.fillStyle='#000'; ctx.beginPath(); ctx.arc(...p,2,0,Math.PI*2); ctx.fill();
    last=p; dirty=true;
  }
  canvas.onpointerdown=e=>{if(pointer!==null || e.button!==0)return;pointer=e.pointerId;canvas.setPointerCapture(pointer);last=point(e);draw(last);};
  canvas.onpointermove=e=>{if(e.pointerId===pointer)draw(point(e));};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===pointer)pointer=null;};
  return {clear, blob:()=>dirty?compress(canvas):null};
}
