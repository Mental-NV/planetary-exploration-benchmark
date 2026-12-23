// Playwright addInitScript: track the app's API allocations, not driver memory.
export function observeGL(){
 const proto=WebGL2RenderingContext.prototype;
 const live={},created={},peakLive={},bytes={buffer:0,texture:0},peak={...bytes};
 const storage={buffer:new Map(),texture:new Map()};
 let losses=0,framebufferChecks=0,incomplete=0;
 document.addEventListener('webglcontextlost',()=>losses++,true);
 function tap(method,callback){
  const original=proto[method];
  proto[method]=function(...args){
   const result=Reflect.apply(original,this,args);
   callback(this,args,result);return result;
  };
 }
 function size(kind,handle,n){
  if(!handle)return;
  const map=storage[kind],old=map.get(handle)??0;
  if(n===0)map.delete(handle);else map.set(handle,n);
  bytes[kind]+=n-old;peak[kind]=Math.max(peak[kind],bytes[kind]);
 }
 for(const kind of ['Buffer','VertexArray','Texture','Framebuffer','Renderbuffer','Program','Shader','Query']){
  const set=live[kind]=new Set();created[kind]=peakLive[kind]=0;
  tap('create'+kind,(_g,_a,result)=>{if(result){
   set.add(result);created[kind]++;peakLive[kind]=Math.max(peakLive[kind],set.size);
  }});
  tap('delete'+kind,(_g,[handle])=>{set.delete(handle);
   if(kind==='Buffer'||kind==='Texture')size(kind.toLowerCase(),handle,0);
  });
 }
 tap('bufferData',(g,[target,data])=>{
  const binding=target===g.ARRAY_BUFFER?g.ARRAY_BUFFER_BINDING:target===g.ELEMENT_ARRAY_BUFFER?g.ELEMENT_ARRAY_BUFFER_BINDING:null;
  if(binding)size('buffer',g.getParameter(binding),typeof data==='number'?data:data?.byteLength??0);
 });
 function texSize(g,target,level,format,w,h){
  if(target!==g.TEXTURE_2D||level!==0)return;
  const bpp=format===g.RGBA16F?8:format===g.RGBA8?4:format===g.DEPTH_COMPONENT24?3:0;
  if(bpp)size('texture',g.getParameter(g.TEXTURE_BINDING_2D),bpp*w*h);
 }
 tap('texImage2D',(g,[target,level,format,w,h])=>texSize(g,target,level,format,w,h));
 tap('texStorage2D',(g,[target,levels,format,w,h])=>{if(levels===1)texSize(g,target,0,format,w,h);});
 tap('checkFramebufferStatus',(g,_a,status)=>{framebufferChecks++;if(status!==g.FRAMEBUFFER_COMPLETE)incomplete++;});
 window.resourceSnapshot=()=>({live:Object.fromEntries(Object.entries(live).map(([k,set])=>[k,set.size])),
  created:{...created},bytes:{...bytes},peak:{...peak},peakLive:{...peakLive},losses,framebufferChecks,incomplete});
}
