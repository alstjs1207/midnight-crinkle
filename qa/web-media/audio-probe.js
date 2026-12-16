// QA only. Instrument real Web Audio nodes without replacing audio output.
window.__qaErrors=[];window.__qaContexts=[];window.__qaNodes=[];window.__qaSamples={};
addEventListener('error',e=>window.__qaErrors.push(e.message));
addEventListener('unhandledrejection',e=>window.__qaErrors.push(String(e.reason)));
const qaBytes=new WeakMap(),qaBuffers=new WeakMap(),qaFetch=window.fetch;
window.fetch=async(...args)=>{
 const r=await qaFetch(...args);
 if(String(args[0]).includes('audio/')){
  const ab=r.arrayBuffer.bind(r);
  r.arrayBuffer=async()=>{const b=await ab();qaBytes.set(b,String(args[0]));return b;};
 }
 return r;
};
const NativeAudio=window.AudioContext;
window.AudioContext=class extends NativeAudio{
 constructor(...args){super(...args);window.__qaContexts.push(this);}
 async decodeAudioData(bytes){
  const b=await super.decodeAudioData(bytes),name=qaBytes.get(bytes)||'unknown';qaBuffers.set(b,name);
  const ch=b.getChannelData(0);let energy=0,peak=0;
  for(const v of ch){energy+=v*v;peak=Math.max(peak,Math.abs(v));}
  window.__qaSamples[name]={duration:b.duration,peak,rms:Math.sqrt(energy/ch.length)};return b;
 }
 createBufferSource(){
  const n=super.createBufferSource(),item={node:n,stopped:false,ended:false};
  const start=n.start.bind(n),stop=n.stop.bind(n);
  n.start=(...a)=>{item.name=qaBuffers.get(n.buffer);window.__qaNodes.push(item);return start(...a);};
  n.stop=(...a)=>{item.stopped=true;return stop(...a);};
  n.addEventListener('ended',()=>item.ended=true);return n;
 }
};
window.__qaSoundState=()=>({
 contexts:window.__qaContexts.map(c=>c.state),samples:Object.keys(window.__qaSamples).length,
 loops:window.__qaNodes.filter(x=>x.node.loop&&!x.stopped&&!x.ended).map(x=>x.name),
 active:window.__qaNodes.filter(x=>!x.stopped&&!x.ended).length,errors:window.__qaErrors,
});
