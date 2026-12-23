// Exercise a prepared kit offline with synthetic answers. Never save them
// alongside reviewer submissions or count them as real observations.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launchBrowser} from './headless-browser.mjs';
import {score} from './review-kit.mjs';

const root=resolve(process.argv[2]);
const key=JSON.parse(await readFile(join(root,'key.json'),'utf8'));
const index=join(root,'review','index.html');
const html=await readFile(index,'utf8');
for(const hidden of [...key.builds,'key.json','"answer":','"items":'])assert.ok(!html.includes(hidden));
const browser=await launchBrowser(),errors=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},acceptDownloads:true});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',req=>{
  if(!req.url().startsWith(pathToFileURL(join(root,'review')).href+'/'))errors.push(req.url());
 });
 await page.goto(pathToFileURL(index).href);
 const field=id=>page.locator('#'+id);
 await field('next').click();
 assert.equal(await field('progress').textContent(),'Observation 1 of '+key.items.length);
 assert.ok(await field('back').isDisabled());
 await field('reviewer').fill('Synthetic form test');
 await field('role').selectOption('self');
 const answers=[];
 let videos=0,stills=0;
 for(const [i,{type}] of key.items.entries()){
  assert.equal(await field('progress').textContent(),'Observation '+(i+1)+' of '+key.items.length);
  assert.equal(await field('steps').isVisible(),type==='flight');
  if(type==='water'||type==='flight'){
   const clip=page.locator('video');
   await clip.evaluate(v=>v.play());
   await page.waitForFunction(()=>document.querySelector('video').currentTime>0);
   assert.deepEqual(await clip.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]),[type==='flight'?3840:1920,1080,4]);
   if(type==='flight'){
    await clip.evaluate(v=>{v.pause();v.currentTime=1;});
    for(const [button,frame] of [['next-frame',26],['prev-frame',25]]){
     await field(button).click();
     await page.waitForFunction(()=>!document.querySelector('video').seeking);
     assert.equal(await field('frame').textContent(),'Frame '+frame+' of 96');
     assert.equal(await clip.evaluate(v=>Math.floor(24*v.currentTime)+1),frame);
    }
   }
   videos++;
  }else{
   const images=page.locator('img');
   assert.equal(await images.count(),type==='pair'?2:1);
   for(const image of await images.all()){
    assert.deepEqual(await image.evaluate(async el=>{
     await el.decode();return [el.naturalWidth,el.naturalHeight];
    }),[1920,1080]);
    stills++;
   }
  }
  const choice=type==='pair'||type==='flight'?'Inconclusive':'Unsure',cues='Form test '+i;
  await field('choice').selectOption(choice);
  await field('cues').fill(cues);
  answers.push({choice,cues});
  if(i===1){
   await field('back').click();
   assert.equal(await field('choice').inputValue(),answers[0].choice);
   assert.equal(await field('cues').inputValue(),answers[0].cues);
   await field('next').click();
   assert.equal(await field('cues').inputValue(),cues);
  }
  if(i<key.items.length-1)await field('next').click();
 }
 const [download]=await Promise.all([page.waitForEvent('download'),field('next').click()]);
 const exported=JSON.parse(await readFile(await download.path(),'utf8'));
 assert.deepEqual(exported,{id:key.id,reviewer:'Synthetic form test',role:'self',answers});
 const report=score(key,exported);
 assert.ok(report.results.every(r=>r.type==='pair'||r.type==='flight'?r.result==='inconclusive':r.correct===false));
 assert.deepEqual(errors,[]);
 console.log('Offline form passed',{videos,stills,observations:answers.length});
}finally{await browser.close();}
