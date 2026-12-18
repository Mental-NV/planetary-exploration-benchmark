// Deterministic integration fixture for the unmodified application controller.
// Invoke in an isolated process. No pixels or hardware timings are inferred.
import {readFile} from 'node:fs/promises';

let fixture=0;
export async function controller(observe=()=>{},search='?qa'){
 const queue=[],idle=[],elements=new Map();
 const gl=new Proxy({
  FRAMEBUFFER_COMPLETE:1,checkFramebufferStatus:()=>1,getExtension:()=>null,isContextLost:()=>false,getProgramParameter:()=>true,getShaderParameter:()=>true,
  drawArrays(){observe(globalThis.planetProbe);}
 },{get:(o,k)=>o[k]??(()=>{})});
 const values={seed:'Aster',quality:'high',weather:'0','solar-rate':'0'};
 function el(id){
  if(!elements.has(id))elements.set(id,{
   textContent:'',style:{},dataset:{},value:values[id]??'1',clientWidth:1280,clientHeight:720,
   addEventListener(event,fn){this[event]=fn;},getContext:()=>gl,append(){},
   getBoundingClientRect(){return {left:0,top:0,width:1280,height:720};}
  });
  return elements.get(id);
 }
 let time=0;
 Object.assign(globalThis,{
  document:{querySelector:id=>el(id.slice(1)),getElementById:el,createElement:el,documentElement:el('html')},
  location:{search},window:globalThis,devicePixelRatio:1,addEventListener:(t,f)=>el('window')[t]=f,
  fetch:async url=>({ok:true,text:()=>readFile(url,'utf8')}),
  HTMLInputElement:class{},HTMLTextAreaElement:class{},HTMLSelectElement:class{},
  requestAnimationFrame:f=>queue.push(f),cancelAnimationFrame:()=>{},
  requestIdleCallback:f=>idle.push(f),setTimeout:f=>idle.push(f),
  performance:{now:()=>time,mark(){}}
 });
 await import('../src/main.js?fixture='+ ++fixture);
 if(!globalThis.planetProbe)throw Error(el('status').textContent);
 function step(ms){
  time+=ms;
  for(const fn of queue.splice(0))fn(time);
  while(idle.length)idle.shift()({timeRemaining:()=>50});
  return planetProbe.view();
 }
 return {step,el,probe:planetProbe};
}
