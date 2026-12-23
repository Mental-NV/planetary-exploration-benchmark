// Capture the same camera path and simulation clock on both builds.
// Retain the individual frames until the blind kit chooses the sides.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {demoURL,launchBrowser} from './headless-browser.mjs';
import {reference} from './ridge-sites.mjs';

const dir=process.env.PLANET_EVIDENCE??'evidence/motion';
const fps=24,count=96,revision=process.env.PLANET_REVISION;
assert.ok(revision,'Set PLANET_REVISION to the served build');
const paths=[
 {name:'forest',site:'Temperate forest',altitude:18,pitch:.14,span:34},
 {name:'shore',site:'Coastal',altitude:120,pitch:.29,span:180},
 {name:'cloud',site:'sea',altitude:8500,pitch:.41,span:760,descent:7400,weather:'.38'},
 {name:'ridge',site:reference[1][1],seed:reference[1][0],altitude:1000,pitch:0,span:460,light:'morning'}
];
const browser=await launchBrowser(),errors=[],routes=[];
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
 await page.goto(demoURL+'?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
 await page.keyboard.press('h');
 for(const path of paths){
  const folder=join(dir,'paths',path.name);
  await mkdir(folder,{recursive:true});
  const header=await page.evaluate(path=>{
   const seed=document.querySelector('#seed');
   if(path.seed){seed.value=path.seed;document.querySelector('#regenerate').click();}
   document.querySelector('#weather').value=path.weather??'0';
   const p=planetProbe,pose=p.galleryPose(path);
   const {quality,worldVersion,resolution,hdr}=p.stats();
   return {pose,seed:seed.value,quality,worldVersion,resolution,hdr};
  },path);
  assert.equal(header.quality,'high');assert.deepEqual(header.resolution,[1920,1080]);
  const frames=[];
  for(let i=0;i<count;i++){
   const t=i/(count-1),seconds=35+i/fps;
   const {data,view,env,error}=await page.evaluate(({x,a,seconds})=>{
    const canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
    planetProbe.shiftTo(x,0,a);
    planetProbe.freezeAt(seconds);
    return {view:planetProbe.view(),env:planetProbe.environment(),error:gl.getError(),
     data:canvas.toDataURL('image/png').split(',')[1]};
   },{x:(t-.5)*path.span,a:path.altitude-t*(path.descent??0),seconds});
   assert.equal(env.seconds,seconds);assert.equal(env.exposure,1);assert.equal(error,0);
   await writeFile(join(folder,i+'.png'),Buffer.from(data,'base64'));
   frames.push({view,env});
  }
  assert.notDeepEqual(frames[0].view.eye,frames.at(-1).view.eye);
  routes.push({name:path.name,...header,frames});
  console.log(path.name,header.seed,frames.length);
 }
 assert.deepEqual(errors,[]);
 await writeFile(join(dir,'paths.json'),JSON.stringify({revision,browser:browser.version(),fps,routes,errors}));
}finally{await browser.close();}
