import chromium from '@sparticuz/chromium';
import {chromium as pw} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await pw.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
try{
 const page=await browser.newPage({viewport:{width:520,height:340}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  const Native=window.Worker, log=window.workerCheck={posts:0,terminations:0,responses:0};
  window.Worker=class extends Native{
   constructor(...args){super(...args);this.addEventListener('message',()=>log.responses++);}
   postMessage(...args){if(++log.posts!==1)super.postMessage(...args);}
   terminate(){log.terminations++;super.terminate();}
  };
 });
 await page.goto('http://127.0.0.1:4173/?qa');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true',null,{timeout:35000});
 const walk=async()=>{
  await page.evaluate(()=>{
   document.querySelector('#quality').value='low';
   document.querySelector('#weather').value='0';
   window.planetProbe.walkTo(31,0);
  });
  await page.keyboard.press('h');
  await page.mouse.move(260,170);
  await page.mouse.wheel(0,-1200);
  await page.keyboard.down('Shift');await page.keyboard.down('a');
 };
 await walk();
 await page.waitForFunction(()=>window.workerCheck.posts===1);
 const reset=await page.evaluate(()=>{
  document.querySelector('#seed').value='Voyager';
  document.querySelector('#regenerate').click();
  return {worker:{...window.workerCheck},swap:window.planetProbe.lastSwap(),alt:window.planetProbe.nav().alt};
 });
 await page.keyboard.up('a');await page.keyboard.up('Shift');
 assert.deepEqual(reset.worker,{posts:1,terminations:1,responses:0});
 assert.equal(reset.swap,null);assert.ok(reset.alt>=49_999_999);
 await walk();
 await page.waitForFunction(()=>window.planetProbe.lastSwap()?.walking,null,{timeout:60000});
 await page.keyboard.up('a');await page.keyboard.up('Shift');
 const finished=await page.evaluate(()=>({worker:window.workerCheck,clearance:window.planetProbe.eyeClearance()}));
 assert.ok(finished.worker.posts>=2&&finished.worker.responses>=1);
 assert.ok(Math.abs(finished.clearance-2)<.001);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({reset,finished}));
}finally{await browser.close();}
