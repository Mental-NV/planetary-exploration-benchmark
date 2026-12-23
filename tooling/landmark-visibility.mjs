// Diagnostic replay only. Compare the same camera and geometry with and
// without weather, before advancing the controller or the simulation.
import assert from 'node:assert/strict';
import {landmarks,project} from './landmark-projection.mjs';

export async function observeJourney(page,seed){
 const anchors=landmarks(seed);
 await page.addInitScript(install,anchors);
 async function intercept(file,patch){
  await page.route('**/src/'+file,async route=>{
   const response=await route.fetch(),source=await response.text();
   const body=patch(source);
   assert.notEqual(body,source,file);
   await route.fulfill({response,body});
  });
 }
 // Draw Clear first when a landmark resolves. Leave the normal pass
 // last so the pilot still sees the selected weather on every frame.
 await intercept('main.js',s=>{
  const begin=s.indexOf('  const reflection=landing');
  const end=s.indexOf('  if(diagnostics.checked)gpu.end();',begin);
  assert.ok(begin>0&&end>begin);
  return s.slice(0,begin)+
   '  const observe=window.beginSighting(now,lastView,lastEnvironment,alt,opacity,'+project.toString()+',dot,RADIUS);\n'+
   '  const requested=weatherAmount;\n'+
   '  for(const amount of (observe?[0,requested]:[requested])){\n'+
   '   const weatherAmount=amount,activeCloud=amount>0;\n'+
   s.slice(begin,end)+'  }\n'+s.slice(end);
 });
 await intercept('cloud-compositor.js',s=>s
  .replace(' const baseFbo=', ' const sample=window.makeSightingPass(gl,vertex,combine,program);\n const baseFbo=')
  .replace('  gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,null);',
   '  sample(w,h,weather,exposure,hdr);\n$&'));
}

// Installed in the test page. Keep all measurements on the page until
// the trip ends, so they cannot interrupt input with network traffic.
function install(anchors){
 let last=-Infinity,checked=-Infinity,current=null;
 window.beginSighting=(now,view,env,alt,opacity,project,dot,radius)=>{
  current=null;
  const log=window.journey;
  if(!log||now-last<200)return false;
  last=now;
  log.sightings??=[];
  const samples=[];
  for(const anchor of anchors){
   const pixel=project(anchor,view,[1920,1080]);
   if(!pixel)continue;
   const ray=anchor.point.map((v,i)=>v-view.eye[i]);
   const expected=radius*dot(ray,view.forward);
   samples.push({name:anchor.name,pixel,expected});
  }
  if(!samples.length)return false;
  if(env.weatherAmount!==.38)throw Error('Use Partly cloudy for the visibility comparison');
  current={now,alt,phase:log.phase,view,env,opacity,samples,check:now-checked>2000};
  if(current.check)checked=now;
  log.sightings.push(current);
  return true;
 };

 // Reuse the production compositor's cloud filter and display transform
 // in a private 3 x 2 framebuffer. Row zero stores packed depth and cloud
 // opacity, row one the composited RGB at those same pixel centres.
 window.makeSightingPass=(gl,vertex,combine,program)=>{
  const fragment=combine.replace('in vec2 uv;', 'uniform vec2 targets[3]; vec2 uv;')
   .replace('void main(){',`void main(){
    uv=targets[int(gl_FragCoord.x)];
    if(gl_FragCoord.y<1.){
     float z=round(texture(sceneDepth,uv).r*16777215.);
     outColor=vec4(floor(z/65536.),mod(floor(z/256.),256.),mod(z,256.),255.*(cloudy?filteredCloud().a:0.))/255.;
     return;
    }`);
  const shader=program(vertex,fragment);
  const fields={};
  for(const k of ['sceneDepth','sceneColor','volume','cloudy','hdr','exposure','targets']){
   fields[k]=gl.getUniformLocation(shader,k);
   if(!fields[k])throw Error('Missing sighting uniform '+k);
  }
  // Earlier captures predate full-resolution clipping at the cloud base.
  const eyeInView=gl.getUniformLocation(shader,'eyeInView'),rayScale=gl.getUniformLocation(shader,'rayScale');
  const fbo=gl.createFramebuffer(),pixels=gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.bindRenderbuffer(gl.RENDERBUFFER,pixels);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,3,2);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,pixels);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete sighting buffer');
  gl.bindRenderbuffer(gl.RENDERBUFFER,null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const targets=new Float32Array(6),data=new Uint8Array(24);
  return (w,h,weather,exposure,hdr)=>{
   if(!current)return;
   for(const [j,{pixel:[x,y]}] of current.samples.entries()){
    targets[j*2]=(Math.floor(x)+.5)/w;targets[j*2+1]=1-(Math.floor(y)+.5)/h;
   }
   gl.useProgram(shader);
   if(eyeInView){
    const {eye,right,up,forward,lens}=current.view;
    const projectEye=axis=>axis.reduce((sum,v,i)=>sum+v*eye[i],0);
    gl.uniform3f(eyeInView,projectEye(right),projectEye(up),projectEye(forward));
    gl.uniform2f(rayScale,lens*w/h,lens);
   }
   gl.uniform1i(fields.sceneDepth,2);gl.uniform1i(fields.volume,1);gl.uniform1i(fields.sceneColor,0);
   gl.uniform1i(fields.hdr,hdr);gl.uniform1f(fields.exposure,exposure);
   gl.uniform1i(fields.cloudy,weather>0);gl.uniform2fv(fields.targets,targets);
   gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,3,2);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.readPixels(0,0,3,2,gl.RGBA,gl.UNSIGNED_BYTE,data);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
   for(const [j,s] of current.samples.entries()){
    const k=j*4,z=data[k]*65536+data[k+1]*256+data[k+2];
    s[weather?'partly':'clear']={depth:z===16777215?null:2**(25*z/16777215)-1,
     cloud:data[k+3],rgb:Array.from(data.slice(12+k,15+k))};
    if(current.check){
     const [x,y]=s.pixel,pixel=new Uint8Array(4);
     gl.readPixels(Math.floor(x),h-1-Math.floor(y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
     s[weather?'partly':'clear'].canvas=Array.from(pixel.slice(0,3));
    }
   }
   if(weather)current=null;
  };
 };
}
