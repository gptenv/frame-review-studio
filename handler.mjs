import {paymentFetch} from './payments.mjs';
const tools = [
  {name:'build_vtt', description:'Create WebVTT captions from timed text cues.', inputSchema:{type:'object',properties:{cues:{type:'array',items:{type:'object',properties:{start:{type:'number'},end:{type:'number'},text:{type:'string'}},required:['start','end','text']}}},required:['cues']}},
  {name:'review_manifest', description:'Validate frame review notes and create a portable review manifest.', inputSchema:{type:'object',properties:{notes:{type:'array',items:{type:'object',properties:{time:{type:'number'},text:{type:'string'}},required:['time','text']}}},required:['notes']}}
];
export function timestamp(n) {
  const ms = Math.round(n * 1000);
  return `${String(Math.floor(ms/3600000)).padStart(2,'0')}:${String(Math.floor(ms/60000)%60).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;
}
export function buildVtt(cues) {
  if (!Array.isArray(cues) || cues.length > 1000) throw Error('Expected at most 1000 cues');
  let last = -1;
  return 'WEBVTT\n\n' + cues.map((c,i)=>{
    if (!Number.isFinite(c.start) || !Number.isFinite(c.end) || c.start < 0 || c.end > 604800 || c.end <= c.start || c.start < last || typeof c.text !== 'string' || !c.text.trim() || c.text.length > 4096) throw Error('Invalid or unsorted cue');
    last = c.start;
    const safe = c.text.trim().replace(/\r?\n\s*\r?\n/g,'\n').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    return `${i+1}\n${timestamp(c.start)} --> ${timestamp(c.end)}\n${safe}\n`;
  }).join('\n');
}
export function manifest(notes) {
  if (!Array.isArray(notes) || notes.length > 1000) throw Error('Expected at most 1000 notes');
  return {version:1,notes:notes.map(n=>{
    if (!Number.isFinite(n.time) || n.time < 0 || n.time > 604800 || typeof n.text !== 'string' || !n.text.trim() || n.text.length > 4096) throw Error('Invalid note');
    return {time:n.time,text:n.text.trim()};
  }).sort((a,b)=>a.time-b.time)};
}
export function reviewPack(data) {
  const notes=manifest(data?.notes ?? []);
  const cues=data?.cues ?? [];
  const captions=buildVtt(cues);
  const cell=s=>{const safe=/^[\s]*[=+@-]/.test(s) ? "'"+s : s;return `"${safe.replaceAll('"','""')}"`};
  const csv=['time_seconds,note',...notes.notes.map(n=>`${n.time},${cell(n.text)}`)].join('\n');
  const timeline=[];let cursor=0,active=[];
  for(const note of notes.notes){
    while(cursor<cues.length && cues[cursor].start<=note.time)active.push(cues[cursor++]);
    active=active.filter(c=>c.end>note.time);
    timeline.push({...note,activeCueCount:active.length,captions:active.slice(0,8).map(c=>c.text)});
  }
  const overlaps=[];let latestEnd=-1;
  for(const [index,cue] of cues.entries()){
    if(cue.start<latestEnd)overlaps.push(index+1);
    latestEnd=Math.max(latestEnd,cue.end);
  }
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const html='<!doctype html><meta charset="utf-8"><title>Video review report</title><h1>Video review report</h1>'+timeline.map(n=>`<section><h2>${timestamp(n.time)}</h2><p>${escape(n.text)}</p><p>Active captions (${n.activeCueCount})</p><ul>${n.captions.map(c=>`<li>${escape(c)}</li>`).join('')}</ul></section>`).join('')+`<p>Overlapping caption cues: ${overlaps.join(', ') || 'none'}</p>`;
  return {version:1,notes,captions,csv,timeline,captionOverlaps:overlaps,html};
}
export default {async fetch(request,env={}) {
  const path = new URL(request.url).pathname;
  if (path.startsWith('/v1/') || path === '/payments') return paymentFetch(request,env,reviewPack);
  if (path === '/' && request.method === 'GET') return new Response(PAGE,{headers:{'content-type':'text/html; charset=utf-8','x-content-type-options':'nosniff'}});
  if (path === '/sample.mp4' && request.method === 'GET') return new Response(Uint8Array.from(atob(SAMPLE),c=>c.charCodeAt(0)),{headers:{'content-type':'video/mp4'}});
  if (path !== '/mcp' || request.method !== 'POST') return new Response('Not found',{status:404});
  let msg;
  try { const body = await request.text(); if (body.length > 262144) return new Response('Too large',{status:413}); msg=JSON.parse(body); }
  catch { return Response.json({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}); }
  const reply = result => Response.json({jsonrpc:'2.0',id:msg.id ?? null,result});
  if (!msg || typeof msg !== 'object') return Response.json({jsonrpc:'2.0',id:null,error:{code:-32600,message:'Invalid request'}});
  if (msg.id === undefined) return new Response(null,{status:202});
  if (msg.method === 'initialize') return reply({protocolVersion:'2025-03-26',capabilities:{tools:{}},serverInfo:{name:'frame-review-studio',version:'1.0.0'}});
  if (msg.method === 'ping') return reply({});
  if (msg.method === 'tools/list') return reply({tools});
  if (msg.method === 'tools/call') {
    try {
      const a=msg.params?.arguments ?? {};
      const result=msg.params?.name === 'build_vtt' ? buildVtt(a.cues) : msg.params?.name === 'review_manifest' ? manifest(a.notes) : (()=>{throw Error('Unknown tool')})();
      return reply({content:[{type:'text',text:typeof result === 'string' ? result : JSON.stringify(result)}]});
    } catch(e) { return reply({isError:true,content:[{type:'text',text:e.message}]}); }
  }
  return Response.json({jsonrpc:'2.0',id:msg.id,error:{code:-32601,message:'Method not found'}});
}};
