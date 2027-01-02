import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser} from './headless-browser.mjs';
import assert from 'node:assert/strict';
import {seedFromText,dot} from '../src/world.js';
import {basinForSeed,watershedDirection,riverCenter,riverHalfWidth} from '../src/inland-water.js';
import {landingFrame} from '../src/landing.js';

const dir=process.env.PLANET_EVIDENCE??'evidence/shoal';
await mkdir(dir,{recursive:true});
const browser=await launchBrowser(),errors=[],views=[];
const b=basinForSeed(seedFromText('Voyager')),bank=b.mouth+150;
const x=riverCenter(b,bank)-riverHalfWidth(b,bank)-48;
const frame=landingFrame(watershedDirection(b,x,bank));
const to=watershedDirection(b,riverCenter(b,b.mouth-1000),b.mouth-1000);
const yaw=Math.atan2(dot(to,frame.east),dot(to,frame.north));
function inspect({x,y,h,yaw,pitch,measure}){
 const p=planetProbe,canvas=document.querySelector('#sky'),gl=canvas.getContext('webgl2');
 document.querySelector('#weather').value='0';
 p.watershedScene('Reed',y,h,x);
 p.shiftTo(0,0,h,{pitch,yaw});
 if(measure){
  // Avoid the overhead noon glint in the nadir control.
  const solar=document.querySelector('#solar');
  solar.value=String((p.environment().solarHours+20)%24);
  solar.dispatchEvent(new Event('input'));
 }
 const pose=p.view(),w=576,hp=384;
 const read=(t,waves)=>{
  document.querySelector('#waves').value=waves;
  p.freezeAt(t);
  const bytes=new Uint8Array(4*w*hp);
  gl.readPixels((canvas.width-w)/2,(canvas.height-hp)/2,w,hp,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  return bytes;
 };
 const still=read(35,0),initial=read(35,1),times=[],probes=[];
 for(let i=0;i<7;i++){
  const t=performance.now();p.freezeAt(35);
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));times.push(performance.now()-t);
 }
 if(measure)for(let t=35;t<=44;t++){
  const frame=read(t,1),nw=w/4,nh=hp/4,red=new Float32Array(nw*nh);
  for(let j=0;j<hp;j++)for(let i=0;i<w;i++){
   const k=4*(j*w+i);
   red[(j>>2)*nw+(i>>2)]+=Math.max(0,frame[k]-still[k])/16;
  }
  // Estimate the strongest nonlocal repeat at 4 px resolution.
  let peak=-1,shift=null;
  const metres=h*pose.lens*4/canvas.height;
  for(let y=-48;y<=48;y++)for(let x=0;x<=48;x++){
   const d=Math.hypot(x,y)*metres;
   if(d<26||d>130||(!x&&y<=0))continue;
   let a=0,b=0,aa=0,bb=0,ab=0,n=0;
   for(let j=Math.max(0,-y);j<Math.min(nh,nh-y);j+=2)for(let i=0;i<nw-x;i+=2){
    const l=red[j*nw+i],r=red[(j+y)*nw+i+x];
    a+=l;b+=r;aa+=l*l;bb+=r*r;ab+=l*r;n++;
   }
   const corr=(n*ab-a*b)/Math.sqrt((n*aa-a*a)*(n*bb-b*b));
   if(corr>peak){peak=corr;shift=[x*metres,y*metres];}
  }
  const mean=red.reduce((s,v)=>s+v,0)/red.length;
  const deviation=Math.sqrt(red.reduce((s,v)=>s+(v-mean)**2,0)/red.length);
  probes.push({t,peak,shift,mean,deviation});
 }
 const next=read(35.5,1),repeat=read(35,1);
 let motion=0;
 for(let i=0;i<initial.length;i+=4)motion+=(initial[i]-next[i])**2;
 return {pose,end:p.view(),env:p.environment(),probes,times,motion:Math.sqrt(motion/(w*hp)),repeat:initial.every((v,i)=>repeat[i]===v),
  stats:p.stats(),error:gl.getError(),png:canvas.toDataURL('image/png').split(',')[1]};
}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
 await page.goto((process.env.PLANET_URL??'http://127.0.0.1:4173')+'/?qa&fixed1080=1');
 await page.waitForFunction(()=>document.documentElement.dataset.rendered);
 assert.equal(await page.locator('html').getAttribute('data-rendered'),'true');
 await page.locator('#seed').fill('Voyager');await page.locator('#regenerate').click();
 await page.keyboard.press('h');
 for(const [name,config] of [
  ['shoal',{x:2100,y:-64100,h:960,pitch:Math.PI/2,yaw:0,measure:true}],
  ['crossing',{x,y:bank,h:1000,pitch:.55,yaw}],
  ['surf',{x,y:bank,h:100,pitch:.21,yaw}],
  ['bank',{x:x+41,y:bank,h:2,pitch:.16,yaw}]
 ]){
  const {png,...v}=await page.evaluate(inspect,config);
  await writeFile(dir+'/'+name+'.png',Buffer.from(png,'base64'));
  views.push({name,config,...v});
  assert.deepEqual(v.pose,v.end);assert.equal(v.error,0);assert.ok(v.repeat);
  assert.deepEqual(v.stats.resolution,[1920,1080]);assert.equal(v.stats.quality,'high');
  console.log(name,v.motion.toFixed(2),v.times.toSorted((a,b)=>a-b)[3].toFixed(1),v.probes.map(p=>[p.peak.toFixed(3),p.mean.toFixed(1)]));
 }
 if(process.env.PLANET_BANK==='1')await bankCheck();
 if(process.env.PLANET_CLIPS==='1'){
  const {config,pose}=views.find(v=>v.name==='crossing');
  await mkdir(dir+'/surf',{recursive:true});
  await page.evaluate(inspect,config);
  let first;
  for(let i=0;i<=96;i++){
   const {png,view,error}=await page.evaluate(i=>{
    const c=document.querySelector('#sky');
    planetProbe.freezeAt(35+Math.min(i,96-i)/24);
    return {view:planetProbe.view(),error:c.getContext('webgl2').getError(),png:c.toDataURL('image/png').split(',')[1]};
   },i);
   assert.deepEqual(view,pose);assert.equal(error,0);
   if(i===0)first=png;
   if(i===96)assert.ok(first===png,'surf rewind');
   else await writeFile(dir+'/surf/'+i+'.png',Buffer.from(png,'base64'));
  }
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(dir+'/results.json',JSON.stringify({browser:browser.version(),views,errors},null,2));
 await browser.close();
}
for(const p of views[0].probes){
 assert.ok(p.peak>0&&p.peak<.4,'strong repeating pattern '+p.peak);
 assert.ok(p.mean>12&&p.deviation>12,'missing breaker signal');
}
assert.ok(views[0].motion>12,'motion lost');

// Isolate both sources in final RGB, not just the shader's foam mask.
async function bankCheck(){
 const samples=new Map(),side=256;
 for(const mode of ['stock','mask','noRiver','noSurf']){
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
  if(mode!=='stock')await page.route('**/src/ground.glsl',async route=>{
   const response=await route.fetch(),source=await response.text();
   const [hook,patch]={
    mask:['vec3 c=mix(dry,sea,ocean);','outColor=vec4(ocean,1.-ocean,0.,coverage);return;$&'],
    noRiver:['float salt=','foam=0.;float salt='],
    noSurf:['foam=max(foam,salt*','foam=max(foam,0.*salt*']
   }[mode];
   assert.equal(source.split(hook).length,2,mode);
   await route.fulfill({response,body:source.replace(hook,patch)});
  });
  await page.goto((process.env.PLANET_URL??'http://127.0.0.1:4173')+'/?qa&fixed1080=1');
  await page.waitForFunction(()=>document.documentElement.dataset.rendered==='true');
  for(const [seed,offset] of [['Aster',-5],['Voyager',-30]]){
   await page.locator('#seed').fill(seed);await page.locator('#regenerate').click();
   const site=basinForSeed(seedFromText(seed)),y=site.mouth+150;
   const x=riverCenter(site,y)-riverHalfWidth(site,y)+offset;
   const run=await page.evaluate(({x,y,side})=>{
    const p=planetProbe,gl=document.querySelector('#sky').getContext('webgl2');
    document.querySelector('#weather').value='0';document.querySelector('#adapt').checked=false;
    p.watershedScene('Reed',y,20,x);
    const frames=[],poses=[];
    let mismatches=0;
    for(let j=0;j<=48;j++){
     const i=Math.min(j,48-j);
     p.shiftTo(i-12,0,20,{yaw:Math.PI,pitch:.32});
     p.freezeAt(35+i/24);
     const bytes=new Uint8Array(4*side*side);
     gl.readPixels(960-side/2,356-side/2,side,side,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     if(j>24){
      if(!frames[i].every((v,k)=>v===bytes[k]))mismatches++;
     }else{frames.push(bytes);poses.push(p.view());}
    }
    return {poses,mismatches,error:gl.getError(),stats:p.stats(),data:frames.map(bytes=>{
     let s='';
     for(let k=0;k<bytes.length;k+=8192)s+=String.fromCharCode(...bytes.subarray(k,k+8192));
     return btoa(s);
    })};
   },{x,y,side});
   assert.equal(run.mismatches,0);assert.equal(run.error,0);
   assert.deepEqual(run.stats.resolution,[1920,1080]);assert.equal(run.stats.quality,'high');
   if(!samples.has(seed))samples.set(seed,{poses:run.poses});
   const s=samples.get(seed);
   assert.deepEqual(run.poses,s.poses);
   s[mode]=run.data.map(a=>Buffer.from(a,'base64'));
  }
  await page.close();
 }
 for(const [seed,s] of samples){
  const rows=s.stock.map((rgb,i)=>{
   let wet=0,dry=0,river=0,surf=0,leak=0;
   const mask=s.mask[i];
   for(let k=0;k<rgb.length;k+=4){
    const water=mask[k]>160&&mask[k+1]<5&&mask[k+2]<5;
    const land=mask[k+1]>160&&mask[k]<5&&mask[k+2]<5;
    wet+=water;dry+=land;
    for(let c=k;c<k+3;c++){
     const a=rgb[c]-s.noRiver[i][c],b=rgb[c]-s.noSurf[i][c];
     if(water){river+=a*a;surf+=b*b;}
     if(land)leak+=a*a+b*b;
    }
   }
   return {i,wet,dry,river:Math.sqrt(river/(3*wet||1)),surf:Math.sqrt(surf/(3*wet||1)),leak};
  });
  const mixed=rows.filter(r=>Math.min(r.wet,r.dry)>side*side*.05);
  const both=mixed.filter(r=>r.river>.1&&r.surf>.1);
  views.push({name:'bank-'+seed,rows,poses:s.poses});
  console.log(seed,'mixed bank views',mixed.length,'with both foam sources',both.length);
  assert.ok(mixed.length>=5,seed+' lost shoreline coverage');
  assert.equal(both.length,mixed.length,seed+' missing foam signal');
  assert.ok(rows.every(r=>r.leak===0),seed+' foam changed dry pixels');
 }
}

