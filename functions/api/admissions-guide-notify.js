// Purpose-specific, write-only intake. No public subscriber lookup, mailing, or cross-list write.
const PURPOSE = 'fall_2028_guide_release';
const SOURCE = 'reports_collection_preview';
const CONSENT = '2026-12-30-v1';
const MAX_BYTES = 2048;
const WINDOW_SECONDS = 60;
const WINDOW_LIMIT = 10;
const RETENTION_SECONDS = 600;
const CLEANUP_BATCH = 128;
const BASE_HEADERS = {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff'};
function reply(request, ok, code, status, retryAfter) {
  const headers={...BASE_HEADERS,...(retryAfter?{'Retry-After':String(retryAfter)}:{})};
  if ((request.headers.get('accept') || '').includes('application/json')) {
    return new Response(JSON.stringify({ok,code}), {status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
  }
  // Native no-JS form gets an accessible result and return link; never echo submitted email.
  const message=ok?'Your release-notification request is recorded, pending email verification. It does not subscribe you to The Vellum Brief or other marketing.'
    :code==='rate_limited'?'Too many requests from this network. Please wait up to one minute before trying again.'
    :code==='unavailable'?'The notification form is temporarily unavailable. Please return and try again later.':'The request could not be recorded. Please return and check the email and consent fields.';
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vellum Institute | Release notification</title><main style="max-width:36rem;margin:4rem auto;padding:1.5rem;font:1.1rem/1.6 system-ui;color:#12202e"><h1>Release notification</h1><p>'+message+'</p><a href="/reports/#release-notification">Return to admissions guides</a></main></html>',{status,headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});
}
// Cloudflare's direct client-IP header is supplied by the edge. Do not trust
// X-Forwarded-For, x-real-ip, form values or a caller-supplied client identifier.
// Reject malformed/missing addresses rather than falling back to a shared key.
function trustedAddress(request) {
  const value=(request.headers.get('cf-connecting-ip')||'').trim().toLowerCase();
  if(!value||value.length>45||! /^[0-9a-f:.]+$/.test(value))return null;
  const v4=x=>{const a=x.split('.');return a.length===4&&a.every(n=>/^\d{1,3}$/.test(n)&&Number(n)<=255)?a.map(Number).join('.'):null;};
  if(!value.includes(':'))return v4(value);
  // URL performs IPv6 validation and canonicalization, including IPv4-mapped forms.
  try {return new URL('http://['+value+']/').hostname.slice(1,-1);} catch{return null;}
}
async function rateLimit(request,env) {
  const db=env?.RELEASE_NOTIFICATIONS_DB;
  const secret=env?.RELEASE_NOTIFICATIONS_RATE_SECRET;
  const ip=trustedAddress(request);
  if(!db||typeof secret!=='string'||! /^[0-9a-f]{64}$/i.test(secret)||!ip)return {unavailable:true};
  const second=Math.floor(Date.now()/1000),start=Math.floor(second/WINDOW_SECONDS)*WINDOW_SECONDS;
  try{
    const keyBytes=Uint8Array.from(secret.match(/../g),n=>parseInt(n,16));
    const hmac=await crypto.subtle.importKey('raw',keyBytes,{name:'HMAC',hash:'SHA-256'},false,['sign']);
    const encoded=new TextEncoder().encode('vellum-guide-release-rate-v1|'+start+'|'+ip);
    const digest=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',hmac,encoded)),b=>b.toString(16).padStart(2,'0')).join('');
    // A single SQLite conditional UPSERT makes the admission decision atomic.
    // At the cap, RETURNING has no matching row; never enumerate subscriber status.
    const row=await db.prepare('INSERT INTO release_notification_rate (bucket,window_start,hits) VALUES (?,?,1) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits').bind(digest,start,WINDOW_LIMIT).first();
    if(row===null)return {limited:true,retryAfter:Math.max(1,WINDOW_SECONDS-(second-start))};
    if(!row||!Number.isInteger(row.hits)||row.hits<1||row.hits>WINDOW_LIMIT)return {unavailable:true};
    // Bound cleanup per newly opened bucket. Old digests are unlinkable across
    // windows; delete at the next active bucket after ten minutes, 128 per pass.
    if(row.hits===1){
      const result=await db.prepare('DELETE FROM release_notification_rate WHERE bucket IN (SELECT bucket FROM release_notification_rate WHERE window_start<=? ORDER BY window_start LIMIT ?)').bind(start-RETENTION_SECONDS,CLEANUP_BATCH).run();
      if(result?.success!==true)return {unavailable:true};
    }
    return {allowed:true};
  }catch{return {unavailable:true};}
}
export async function onRequest(context) {
  const {request,env}=context;
  if(request.method!=='POST') return new Response('Method not allowed',{status:405,headers:{...BASE_HEADERS,Allow:'POST'}});
  const url=new URL(request.url);
  const production=url.origin==='https://velluminstitute.org';
  const isolatedTest=env?.RELEASE_NOTIFICATIONS_TEST_MODE==='1' && ['127.0.0.1','localhost'].includes(url.hostname);
  if(!production && !isolatedTest)return reply(request,false,'invalid_origin',403);
  // Forms and fetch both supply Origin. Accept only the exact requesting origin; no CORS.
  if(request.headers.get('origin')!==url.origin) return reply(request,false,'invalid_origin',403);
  const rate=await rateLimit(request,env);
  if(rate.unavailable)return reply(request,false,'unavailable',503);
  if(rate.limited)return reply(request,false,'rate_limited',429,rate.retryAfter);
  if(Number(request.headers.get('content-length')||0)>MAX_BYTES) return reply(request,false,'invalid_body',413);
  const type=(request.headers.get('content-type')||'').split(';')[0].trim();
  if(type!=='application/json' && type!=='application/x-www-form-urlencoded') return reply(request,false,'invalid_body',415);
  let raw;
  try {
    const reader=request.body?.getReader(); if(!reader) return reply(request,false,'invalid_body',400);
    let chunks=[],size=0;
    while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();return reply(request,false,'invalid_body',413);}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    raw=type==='application/json'?JSON.parse(text):Object.fromEntries(new URLSearchParams(text));
  }catch{return reply(request,false,'invalid_body',400);}
  if(!raw || typeof raw!=='object' || Array.isArray(raw))return reply(request,false,'invalid_body',400);
  const allowed=new Set(['email','consent','website']);
  if(Object.keys(raw).some(k=>!allowed.has(k)))return reply(request,false,'invalid_body',400);
  if(typeof raw.email!=='string'||!['yes',true].includes(raw.consent)|| (raw.website!==undefined && raw.website!==''))return reply(request,false,'invalid_fields',400);
  const email=raw.email.trim().toLowerCase();
  if(email.length>254 || email.length<6 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i.test(email)||email.split('@')[0].length>64||email.startsWith('.')||email.split('@')[0].endsWith('.')||email.includes('..'))return reply(request,false,'invalid_fields',400);
  if(!env?.RELEASE_NOTIFICATIONS_DB)return reply(request,false,'unavailable',503);
  try {
    const result=await env.RELEASE_NOTIFICATIONS_DB.prepare('INSERT INTO release_notification_requests (email,purpose,source,consent_version,requested_at,status) VALUES (?,?,?,?,?,?) ON CONFLICT(email,purpose) DO NOTHING').bind(email,PURPOSE,SOURCE,CONSENT,new Date().toISOString(),'pending_verification').run();
    if(result?.success!==true)return reply(request,false,'unavailable',503);
    // Duplicate and suppressed records receive identical responses; never clear suppression or expose status.
    return reply(request,true,'recorded',200);
  }catch{return reply(request,false,'unavailable',503);}
}
