import chromium from '@sparticuz/chromium';
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await playwright.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try {
 const page=await browser.newPage({viewport:{width:640,height:400}});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.addInitScript(()=>{
  const live={},created={};
  const proto=WebGL2RenderingContext.prototype;
  for(const name of ['Buffer','VertexArray','Texture','Framebuffer','Renderbuffer','Program','Shader']){
   const set=live[name]=new Set();created[name]=0;
   const make=proto['create'+name],remove=proto['delete'+name];
   proto['create'+name]=function(...args){
    const value=Reflect.apply(make,this,args);if(value){set.add(value);created[name]++;}
    return value;
   };
   proto['delete'+name]=function(value){set.delete(value);return Reflect.apply(remove,this,[value]);};
  }
  window.resources=()=>({live:Object.fromEntries(Object.entries(live).map(([k,set])=>[k,set.size])),created:{...created}});
 });
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>window.planetProbe||document.documentElement.dataset.rendered==='error',null,{timeout:15000});
 await page.keyboard.press('p');
 const states=[];
 for(const seed of ['Aster','Voyager','Night','Aster','Atlas','Aster']){
  await page.getByLabel('Planet seed').fill(seed);
  await page.getByRole('button',{name:'Regenerate'}).click();
  const state=await page.evaluate(()=>{
   window.planetProbe.sample(2);
   const gl=document.querySelector('canvas').getContext('webgl2');
   return {...window.resources(),error:gl.getError()};
  });
  assert.equal(state.error,0);states.push(state);
 }
 assert.deepEqual(errors,[]);
 let prev=null;
 for(const state of states){
  assert.deepEqual(state.live,states[0].live);
  if(prev)assert.ok(state.created.Buffer>prev.created.Buffer);
  prev=state;
 }
 console.log(JSON.stringify({reseeds:states.length,stableLive:states.at(-1).live,createdTotal:states.at(-1).created,errors}));
} finally { await browser.close(); }
