// Compare ordinary views first. In a separate diagnostic draw, blacken
// object materials before fog to isolate the light added along the ray.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
const dir=process.env.PLANET_EVIDENCE??'evidence/night';
const port=process.env.PLANET_PORT??4173;
const browser=await launchBrowser(),errors=[],results=[];
const site='Temperate forest';
const views=[
 ['edge',site,18,.14,Math.PI,'night'],['glade',site,2,.08,.85,'night'],
 ['canopy',site,135,.54,.63,'night'],['dusk',site,18,.14,Math.PI,'dusk'],
 ['noon',site,18,.14,Math.PI,'noon'],['mist',site,18,.14,Math.PI,'night','.72'],
 ['mixed',site,2,-.19,.63,'morning'],['tropical','Tropical forest',2,-.15,-1.2,'morning'],
 ['storm','Tropical forest',2,-.15,-1.2,'morning','1']
];
async function start(diagnostic){
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 if(diagnostic){
  const patch=async (file,edit)=>page.route('**/src/'+file,async route=>{
   const response=await route.fetch(),source=await response.text(),body=edit(source);
   assert.notEqual(body,source,file);
   await route.fulfill({response,body});
  });
  for(const file of ['orbit.glsl','ground.glsl'])
   await patch(file,s=>s.replace('sceneOutput(c)','vec3(0.)'));
  await patch('props-renderer.js',s=>s.replace(' if(bark>1.5){',' c=vec3(0.); if(bark>1.5){')
   .replace('outColor=vec4(sceneOutput(c),1.);','outColor=vec4(c.b*24.,distanceToEye/1500.,1.,1.);'));
  await patch('cloud-compositor.js',s=>s.replace('vec4 cloud=cloudy?', 'outColor=texture(sceneColor,uv);return;vec4 cloud=cloudy?'));
 }
 await page.goto('http://127.0.0.1:'+port+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true',await page.locator('#status').textContent());
 await page.keyboard.press('h');
 return page;
}
try{
 await mkdir(dir,{recursive:true});
 for(const diagnostic of [false,true]){
  const page=await start(diagnostic);
  for(const [name,site,altitude,pitch,yaw,light,weather='0'] of views){
   const {png,...row}=await page.evaluate(({pose,weather,diagnostic})=>{
    const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
    document.querySelector('#weather').value=weather;
    const meta=p.galleryPose(pose);
    const pixel=new Uint8Array(4),data=new Uint8Array(1920*1080*4),times=[];
    if(!diagnostic)for(let i=0;i<11;i++){
     const start=performance.now();p.freezeAt(35);
     gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
     if(i>=2)times.push(performance.now()-start);
    }
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,data);
    let far=0,total=0,max=0;
    for(let i=0;i<data.length;i+=4){
     if(data[i+2]!==255||data[i+1]<102)continue;
     far++;total+=data[i];max=Math.max(max,data[i]);
    }
    return {view:p.view(),env:p.environment(),meta,stats:p.stats(),error:gl.getError(),times,
     fog:diagnostic?{far,mean:total/(far||1),max}:null,
     png:diagnostic?null:canvas.toDataURL('image/png').split(',')[1]};
   },{pose:{site,altitude,pitch,yaw,light},weather,diagnostic});
   assert.equal(row.error,0);assert.equal(row.stats.quality,'high');assert.equal(row.env.exposure,1);
   assert.deepEqual(row.stats.resolution,[1920,1080]);
   if(light==='night')assert.ok(row.meta.sunElevation< -15);
   if(!diagnostic){
    await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
    const ms=row.times.toSorted((a,b)=>a-b)[4];
    results.push({...row,name,ms});
    console.log(name,ms.toFixed(2),row.stats.props.instances);
   }else{
    const original=results.find(r=>r.name===name);
    assert.deepEqual(original.view,row.view);assert.deepEqual(original.env,row.env);
    original.fog=row.fog;
    if(['edge','noon','mist','dusk','canopy'].includes(name)){
     assert.ok(row.fog.far>1000,name);
     console.log(name,row.fog);
    }
   }
  }
  if(!diagnostic&&process.env.PLANET_CLIPS==='1'){
   await mkdir(dir+'/walk',{recursive:true});
   await page.evaluate(site=>{
    document.querySelector('#weather').value='0';
    planetProbe.galleryPose({site,altitude:2,yaw:.85,pitch:.08,light:'night'});
   },site);
   const frames=[];
   for(let i=0;i<96;i++){
    const png=await page.evaluate(i=>{
     const p=planetProbe,c=document.querySelector('#sky'),s=i*4.7/24;
     p.walkTo(s*Math.sin(.85),s*Math.cos(.85));p.freezeAt(35+i/24);
     if(Math.abs(p.eyeClearance()-2)>.001||c.getContext('webgl2').getError())throw Error('Night walk failed');
     return c.toDataURL('image/png').split(',')[1];
    },Math.min(i,95-i));
    if(i<48)frames.push(png);
    else assert.ok(png===frames[95-i],'rewind '+i);
    await writeFile(dir+'/walk/'+i+'.png',Buffer.from(png,'base64'));
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
 if(process.env.PLANET_COMPARE){
  const base=JSON.parse(await readFile(process.env.PLANET_COMPARE,'utf8'));
  for(const [i,row] of results.entries()){
   for(const k of ['name','env','view'])assert.deepEqual(row[k],base.results[i][k]);
   assert.deepEqual(row.stats.props,base.results[i].stats.props);
   assert.equal(row.fog.far,base.results[i].fog.far);
   if(['edge','mist','canopy'].includes(row.name)){
    assert.ok(base.results[i].fog.mean>10);
    assert.equal(row.fog.max,0);
   }
   if(row.name==='noon')assert.ok(row.fog.mean>1);
  }
 }
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),errors,results},null,2));
 await browser.close();
}
