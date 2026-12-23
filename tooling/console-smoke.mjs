const chromium=process.env.PLANET_CHROMIUM?null:(await import('@sparticuz/chromium')).default;
import {chromium as playwright} from 'playwright-core';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

const dir=process.env.PLANET_EVIDENCE??'/tmp/aster-console';
await mkdir(dir,{recursive:true});
const browser=await playwright.launch({executablePath:process.env.PLANET_CHROMIUM??await chromium.executablePath(),args:chromium?.args,headless:true});
const views=[['desktop',960,650],['phone',375,667],['short-portrait',320,400],['landscape',667,320]];
try {
 const verified=[];
 for(const [name,width,height] of views){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:name!=='desktop'});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', e=>{if(e.type()==='error')errors.push(e.text())});
  await page.goto('http://127.0.0.1:4173/');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
  await page.keyboard.press('p'); // stable frames while exercising controls
  const panel=page.locator('aside'), body=page.locator('#panel-body'), toggle=page.locator('#panel-toggle');
  const activate=el=>name==='desktop'?el.click():el.tap();
  // Normal keyboard navigation reaches the console without starting flight.
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'sky');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'panel-toggle');
  assert.equal(await page.locator('#flight').textContent(),'Descend');
  const compact=await panel.evaluate(e=>e.classList.contains('compact'));
  if(!(await body.isVisible()))await activate(toggle);
  assert.ok(await body.isVisible());
  await activate(toggle);
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await body.isVisible(),false);
  assert.ok((await panel.boundingBox()).height<(compact?90:60));
  assert.equal(await page.locator('#flight').isVisible(),compact);
  assert.equal(await page.locator('#tour').isVisible(),compact);
  await activate(toggle);
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await activate(page.locator('#panel-body details').first().locator('summary'));
  const box=await panel.boundingBox();
  assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width&&box.y+box.height<=height);
  const unfold=await page.locator('#controls-reference summary').boundingBox();
  assert.ok(unfold);
  await page.locator('#controls-reference summary').scrollIntoViewIfNeeded();
  await activate(page.locator('#controls-reference summary'));
  assert.equal(await page.locator('#controls-reference').getAttribute('open'),'');
  assert.equal(await body.evaluate(e=>e.scrollWidth<=e.clientWidth),true);
  await page.locator('#quality').selectOption('low');
  assert.equal(await page.locator('#quality').inputValue(),'low');
  const rendered=await page.locator('canvas').evaluate(e=>e.width);
  assert.equal(rendered,Math.floor(width*.64));
  await toggle.focus();
  await page.keyboard.down('h');
  await page.keyboard.down('h'); // auto-repeat must not toggle the console back on
  await page.keyboard.up('h');
  assert.equal(await panel.isVisible(),false);
  await page.keyboard.press('h');assert.equal(await panel.isVisible(),true);
  if(name==='desktop'){
   await page.mouse.click(width*.75,height*.6);
   await page.keyboard.press('Escape');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'panel-toggle');
  }
  await body.evaluate(e=>e.scrollTop=0);
  await page.screenshot({path:dir+'/'+name+'.png',timeout:30000});
  assert.deepEqual(errors,[]);
  verified.push({name,width,height,panel:box,bufferWidth:rendered,errors});
  await page.close();
 }
 await writeFile(dir+'/results.json',JSON.stringify(verified,null,2));
 console.log(JSON.stringify(verified));
} finally { await browser.close(); }
