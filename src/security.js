const encoder = new TextEncoder();
const uuid = '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}';
const cookiePattern = new RegExp(`(?:^|;\\s*)nbr_voter=(${uuid})\\.([a-f0-9]{64})(?:;|$)`);
const hex = b => Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
async function key(env) {
  if (!env.VOTER_SECRET || env.VOTER_SECRET.length < 32) throw Error('Missing voter secret');
  return crypto.subtle.importKey('raw',encoder.encode(env.VOTER_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
export async function cookieId(req,env) {
  const match=cookiePattern.exec(req.headers.get('Cookie')||'');
  if(!match)return null;
  const [,id,signature]=match;
  return await crypto.subtle.verify('HMAC',await key(env),Uint8Array.from(signature.match(/../g),s=>parseInt(s,16)),encoder.encode(id))?id:null;
}
export async function voterCookie(res,req,env,id) {
  const signature=hex(await crypto.subtle.sign('HMAC',await key(env),encoder.encode(id)));
  res.headers.append('Set-Cookie',`nbr_voter=${id}.${signature}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000${env.LOCAL_ONLY?'':'; Secure'}`);
  return res;
}
export async function admin(req,env) {
  const secret=env.ADMIN_TOKEN, supplied=req.headers.get('Authorization')||'';
  if(!secret || secret.length<(env.LOCAL_ONLY?12:32) || supplied.length>512)return false;
  // HMAC verification avoids a direct early-exit comparison of the secret.
  const k=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const expected=await crypto.subtle.sign('HMAC',k,encoder.encode(`Bearer ${secret}`));
  return crypto.subtle.verify('HMAC',k,expected,encoder.encode(supplied));
}
export async function limited(req,env,binding) {
  if(!env[binding])throw Error(`Missing ${binding}`);
  const ip=env.LOCAL_ONLY?'local':req.headers.get('CF-Connecting-IP');
  if(!ip)throw Error('Missing edge IP');
  return !(await env[binding].limit({key:ip})).success;
}
export function secure(response,env) {
  const h=new Headers(response.headers);
  h.set('X-Content-Type-Options','nosniff');h.set('X-Frame-Options','DENY');h.set('Referrer-Policy','no-referrer');
  h.set('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  h.set('Cross-Origin-Resource-Policy','same-origin');
  h.set('Content-Security-Policy',"default-src 'self'; img-src 'self' blob:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  if(!env.LOCAL_ONLY)h.set('Strict-Transport-Security','max-age=31536000');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});
}
