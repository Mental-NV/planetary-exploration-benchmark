// The planet must remain a useful pointer target before entering flight.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
const dir=process.env.PLANET_EVIDENCE??'evidence/compact';
const port=process.env.PLANET_PORT??4173;
const baseline=!!process.env.PLANET_BASELINE;
const browser=await launchBrowser(),errors=[],results=[];
try{
 await mkdir(dir,{recursive:true});
 for(const [width,height] of [[320,400],[375,667],[667,320],[1920,1080]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  await page.goto('http://127.0.0.1:'+port+'/?qa');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered);
  assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
  const capture=async name=>{
   const layout=await page.evaluate(()=>{
    const box=id=>document.querySelector(id).getBoundingClientRect().toJSON();
    const view=planetProbe.view();
    const radius=innerHeight/(view.lens*Math.sqrt(view.eye.reduce((s,x)=>s+x*x,0)-1));
    const controls=box('aside'),title=box('header'),status=box('#status');
    const dx=Math.max(0,innerWidth/2-controls.right,controls.left-innerWidth/2);
    const dy=Math.max(0,innerHeight/2-controls.bottom,controls.top-innerHeight/2);
    return {controls,title,status,radius,clearance:Math.hypot(dx,dy)-radius,
     hit:document.elementFromPoint(innerWidth/2,innerHeight/2).id};
   });
   await page.screenshot({path:dir+'/'+width+'-'+name+'.png'});
   console.log(width,name,layout.hit,layout.clearance.toFixed(2));
   results.push({width,height,name,...layout});
   if(!baseline){assert.equal(layout.hit,'sky');assert.ok(layout.clearance>=0);}
  };
  await capture('initial');
  if(!baseline){
   for(const id of ['flight','tour','panel-toggle']){
    await page.locator('#'+id).click({trial:true});
   }
   await page.mouse.dblclick(width/2,height/2);
   await page.waitForFunction(()=>planetProbe.target());
   await capture('selected');
   const {title,status,controls}=results.at(-1);
   assert.ok(status.width>0&&status.bottom<controls.top);
   assert.ok(!title.width||status.left>title.right||status.top>title.bottom);
   await page.keyboard.press('h');
   for(const selector of ['aside','#marker','#status'])assert.ok(!await page.locator(selector).isVisible());
   await page.keyboard.press('Escape');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'panel-toggle');
   if(width!==1920){
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('#seed').isVisible());
    await page.locator('#panel-body details').first().evaluate(details=>details.open=true);
    for(const id of ['tour','weather','seed']){
     await page.setViewportSize({width:1024,height:768});
     await page.waitForSelector('aside:not(.compact)');
     await page.locator('#'+id).focus();
     await page.setViewportSize({width,height});
     await page.waitForSelector('aside.compact');
     assert.equal(await page.evaluate(()=>document.activeElement.id),id);
     assert.ok(await page.locator('#panel-body').isVisible(),'Panel closed while resizing with focus on '+id);
    }
    const focusable=page.locator('aside :is(button,input,select,summary):enabled, aside summary');
    const order=await focusable.evaluateAll(nodes=>nodes.map(el=>el.id||el.textContent));
    for(const expected of order.slice(order.indexOf('seed')+1)){
     await page.keyboard.press('Tab');
     const active=await page.evaluate(()=>{
      const el=document.activeElement,b=el.getBoundingClientRect();
      const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
      return {id:el.id||el.textContent,reachable:el.contains(hit)};
     });
     assert.deepEqual(active,{id:expected,reachable:true});
    }
    console.log(width,'keyboard controls',order.length);
    await page.locator('#panel-toggle').click();
    assert.ok(!await page.locator('#seed').isVisible());
    await page.locator('#flight').click();
    await page.waitForFunction(()=>planetProbe.nav().phase==='descent');
    await page.keyboard.press('r');
    assert.equal(await page.locator('#flight').textContent(),'Descend');
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({results,errors},null,2));
 await browser.close();
}
