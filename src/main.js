import {RADIUS,ORBIT_ALTITUDE,clamp,scale,cross,unit,fromGeo,toGeo,add,lerp,flightAltitude,seedFromText} from './world.js';
import {landingFrame,landingPoint,relief} from './landing.js';
import {makeGroundRenderer} from './ground.js';
import {PRESETS,resolution,percentile} from './quality.js';
import {makeNavigation,move,cameraLook,relativeToWorld,orbitalPick} from './navigation.js';
const canvas=document.querySelector('#sky'),status=document.querySelector('#status');
const seedInput=document.querySelector('#seed'), telemetry=document.querySelector('#telemetry');
try {
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2 is required.');
 const fetchShader=name=>fetch(new URL('./'+name+'.glsl',import.meta.url)).then(r=>{if(!r.ok)throw Error('Missing shader: '+name);return r.text();});
 const [orbitSource,groundSource,noiseSource,cloudSource,materialSource]=await Promise.all(['orbit','ground','planet-noise','cloud-volume','planet-material'].map(fetchShader));
 const expand=source=>source.replace('#include <planet-noise>',noiseSource).replace('#include <cloud-volume>',cloudSource).replace('#include <planet-material>',materialSource);
 const fragment=expand(orbitSource);
 const shader=(type,source)=>{
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  return s;
 };
 const program=(vertex,fragment)=>{
  const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vertex),f=shader(gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
 };
 const p=program('#version 300 es\nvoid main(){vec2 x=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(x,0.,1.);}',fragment);
 const u=Object.fromEntries(['viewport','camera','rightDir','upDir','forwardDir','seed','lens','groundMix','seconds','sun','weather','cloudSteps','airSteps'].map(x=>[x,gl.getUniformLocation(p,x)]));
 const ground=makeGroundRenderer(gl,program,expand(groundSource));
 const flightButton=document.querySelector('#flight'),hints=document.querySelector('#hints');
 const keys=new Set();
 const motionKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e','q',' ','control','shift']);
 let nav=makeNavigation(),settled=false,navFrame=0,lastNav=0;
 let seconds=0,solarHours=12,lastRender=performance.now(),paused=false,targetPoint=null,orbitView=null;
 const solar=document.querySelector('#solar'),solarRate=document.querySelector('#solar-rate'),weather=document.querySelector('#weather'),quality=document.querySelector('#quality');
 const diagnostics=document.querySelector('#diagnostics'),perfOutput=document.querySelector('#perf');
 let frameTime=[],lastMeasure=0;
 const currentSun=()=>{
  const angle=(solarHours-12)*(2*Math.PI/24),c=Math.cos(angle),s=Math.sin(angle);
  return unit([.271*c+.617*s,.739,.617*c-.271*s]);
 };
 const isLocal=()=>landing && settled && !flight;
 const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
 let seed=seedFromText(seedInput.value),lat=.31,lon=.53,alt=ORBIT_ALTITUDE,drag=null,landing=null,flight=null,lastDirection=null,job=0;
 const setLanding=(d=landingPoint(fromGeo(lat,lon),seed))=>{
  landing=landingFrame(d);nav=makeNavigation();settled=false;ground.prepare(landing,seed);
 };
 const render=()=>{
  const now=performance.now(),gap=now-lastRender,dt=Math.min(.15,gap/1000);lastRender=now;
  if(!paused){seconds+=dt;solarHours=(solarHours+dt*Number(solarRate.value)/3600)%24;}
  const sun=currentSun();
  const preset=PRESETS[quality.value]??PRESETS.high;
  const [w,h]=resolution(canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,preset);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.useProgram(p);gl.uniform2f(u.viewport,w,h);gl.uniform1ui(u.seed,seed);
  const position=fromGeo(lat,lon);
  const logAlt=Math.log10(alt);
  const pitch=landing ? .07+.14*ease(1.1,3.8,logAlt)+1.36*ease(4.3,6.1,logAlt) : Math.PI/2;
  let r=unit(cross(scale(position,-1),[0,1,0]));
  const north=unit(cross(position,r));
  let f=unit(add(scale(north,Math.cos(pitch)),scale(position,-Math.sin(pitch))));
  let up=unit(cross(r,f));
  const takeoff=flight && !flight.launch;
  let localCamera=[0,0,alt],coords=[lat,lon];
  let worldCamera=scale(position,1+(alt+(landing?relief(position,seed):0))/RADIUS);
  if(isLocal()||takeoff){
   const keep=takeoff ? 1-ease(0,alt>300000?.65:.55,flight.t) : 1;
   const x=nav.x*keep,y=nav.y*keep;
   const look=cameraLook(landing,lerp(Math.PI,nav.yaw,keep),lerp(pitch,nav.pitch,keep),nav.roll*keep);
   ({right:r,up,forward:f}=look);
   localCamera=[x,y,ground.heightAt(x,y)+alt];
   const world=relativeToWorld(landing,relief(landing.d,seed),...localCamera);
   worldCamera=scale(world,1/RADIUS);coords=toGeo(world);
  }
  const lens=lerp(.78,.44,ease(1.6,8.8,1+alt/RADIUS));
  const opacity=landing ? 1-ease(4200,16000,alt) : 0;
  if(!landing)orbitView={worldCamera,f,r,up,lens};
  const weatherAmount=Number(weather.value);
  gl.uniform1f(u.lens,lens);gl.uniform1f(u.groundMix,opacity);gl.uniform1f(u.seconds,seconds);gl.uniform3fv(u.sun,sun);gl.uniform1f(u.weather,weatherAmount);gl.uniform1i(u.cloudSteps,preset.cloud);gl.uniform1i(u.airSteps,preset.air);
  for(const [key,value] of Object.entries({camera:worldCamera,forwardDir:f,rightDir:r,upDir:up}))gl.uniform3fv(u[key],value);
  gl.drawArrays(gl.TRIANGLES,0,3);
  ground.draw({right:r,up,forward:f,lens,w,h,alt,opacity,cameraLocal:localCamera,seconds,sun,worldCamera,weather:weatherAmount,cloudSteps:preset.cloud});
  const region=isLocal()?(nav.grounded?'GROUND':'FREE FLIGHT'):alt>=105000?'ORBIT':alt>=4200?'DESCENT':alt>=30?'LOW FLIGHT':'SURFACE';
  telemetry.textContent=region+' · '+(alt>=1000?Math.round(alt/1000).toLocaleString()+' km':alt.toFixed(1)+' m')+' · '+(coords[0]*180/Math.PI).toFixed(3)+'° lat, '+(coords[1]*180/Math.PI).toFixed(3)+'° lon';
  hints.textContent=isLocal()?'WASD move · Drag look · Space / Ctrl altitude · Shift boost · Q/E roll':flight?'Flight in progress · R to reset':'Drag to orbit · Scroll to zoom · Double-click a destination · R reset';
  if(diagnostics.checked){
   if(dt>0&&now>lastMeasure){
    frameTime.push(gap);if(frameTime.length>100)frameTime.shift();
   }
   if(now-lastMeasure>500){
    lastMeasure=now;
    const median=percentile(frameTime,.5);
    const counts=ground.counts();
    perfOutput.textContent=w+'×'+h+' · '+(median?(1000/median).toFixed(0)+' render calls/s median · '+median.toFixed(1)+' ms · ':'')+(1+(opacity>0?counts.rings:0))+' draws · '+(1+(opacity>0?counts.triangles:0)).toLocaleString()+' triangles';
   }
  }
  document.documentElement.dataset.rendered='true';
 };
 const stop=()=>{job++;flight=null;flightButton.textContent=lastDirection!==null?'Resume flight':settled?'Return to orbit':'Descend';};
 function startFlight(){
  if(flight){stop();return;}
  const launch=lastDirection??!settled;
  if(!landing)setLanding(targetPoint??undefined);
  status.textContent='';
  const startDir=fromGeo(lat,lon),target=landing.d,startAlt=alt,endAlt=launch?2:ORBIT_ALTITUDE;
  const start=performance.now(),duration=launch?27000:23000,id=++job;
  keys.clear();
  flight={launch,t:0};lastDirection=launch;flightButton.textContent='Pause flight';
  function tick(now){
   if(id!==job)return;
   const t=clamp((now-start)/duration,0,1);
   flight.t=t;
   const shift=ease(0,.35,t);
   [lat,lon]=toGeo(unit(add(scale(startDir,1-shift),scale(target,shift))));
   alt=flightAltitude(startAlt,endAlt,t);render();
   if(t<1)requestAnimationFrame(tick);
   else {settled=launch;if(!launch)landing=null;lastDirection=null;stop();render();}
  }
  requestAnimationFrame(tick);
 }
 flightButton.addEventListener('click',startFlight);
 solar.addEventListener('input',()=>{solarHours=Number(solar.value);render();});
 solarRate.addEventListener('change',render);
 weather.addEventListener('change',render);
 quality.addEventListener('change',render);
 diagnostics.addEventListener('change',()=>{perfOutput.hidden=!diagnostics.checked;frameTime=[];lastMeasure=0;render();});
 if(new URLSearchParams(location.search).has('qa')){
  window.planetProbe={sample(a){
   stop();
   if(!landing)setLanding();
   [lat,lon]=toGeo(landing.d);alt=clamp(a,2,ORBIT_ALTITUDE);stop();render();
   return {alt,lat,lon,landing:[...landing.d]};
  }, stats(){
   const preset=PRESETS[quality.value]??PRESETS.high;
   return {resolution:[canvas.width,canvas.height],quality:quality.value,cloud:preset.cloud,air:preset.air};
  }, water(s){
   if(!paused)paused=true;
   lastDirection=null;
   if(!landing||!settled||alt!==7){
    stop();
    setLanding(landingPoint(fromGeo(.31,.53),seed,'sea'));
    [lat,lon]=toGeo(landing.d);settled=true;alt=7;nav.grounded=false;stop();
   }
   seconds=s;render();
   return {terrain:ground.heightAt(0,0),height:alt};
  }, nav(){return {x:nav.x,y:nav.y,alt,phase:flight?(flight.launch?'descent':'ascent'):'idle',grounded:nav.grounded,terrain:ground.heightAt(nav.x,nav.y)};}};
 }
 canvas.addEventListener('dblclick',e=>{
  if(landing||flight||!orbitView)return;
  const {worldCamera,f,r,up,lens}=orbitView,box=canvas.getBoundingClientRect();
  const pick=orbitalPick(worldCamera,f,r,up,lens,e.clientX-box.left,e.clientY-box.top,box.width,box.height);
  if(!pick){status.textContent='Select a spot on the planet.';return;}
  targetPoint=landingPoint(pick,seed);
  const [a,b]=toGeo(targetPoint).map(p=>p*180/Math.PI);
  status.textContent='Landing site selected: '+a.toFixed(2)+'° lat, '+b.toFixed(2)+'° lon.';
  flightButton.textContent='Descend to selected site';
 });
 canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag||flight)return;
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
  if(isLocal()){nav.yaw-=dx*.004;nav.pitch=clamp(nav.pitch+dy*.004,-1.52,1.52);}
  else if(!landing){lon-=dx*.005;lat=clamp(lat+dy*.005,-1.55,1.55);}
  drag=[e.clientX,e.clientY];render();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null;});
 canvas.addEventListener('wheel',e=>{e.preventDefault();if(isLocal()){nav.speedScale=clamp(nav.speedScale*Math.exp(-e.deltaY*.0015),.2,6);return;}if(landing||flight)return;alt=clamp(alt*Math.exp(e.deltaY*.0015),400_000,ORBIT_ALTITUDE);render();},{passive:false});
 function reset(){
  lastDirection=null;landing=null;targetPoint=null;status.textContent='';settled=false;lat=.31;lon=.53;alt=ORBIT_ALTITUDE;keys.clear();stop();render();
 }
 document.querySelector('#regenerate').addEventListener('click',()=>{seed=seedFromText(seedInput.value);reset();});
 window.addEventListener('resize',render);
 function navTick(now){
  navFrame=0;
  if(!isLocal()||(!keys.size&&Math.hypot(nav.vx,nav.vy)<.04))return;
  const dt=clamp((now-lastNav)/1000,0,.05);
  lastNav=now;alt=move(nav,keys,dt,alt);render();
  navFrame=requestAnimationFrame(navTick);
 }
 window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement)return;
  const key=e.key.toLowerCase();
  if(key==='r'){reset();return;}
  if(key==='h'){document.body.classList.toggle('hud-hidden');return;}
  if(key==='f'){(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});return;}
  if(key==='p'){if(flight||lastDirection!==null)startFlight();else {paused=!paused;render();}return;}
  if(key==='tab'&&e.target===document.body&&(isLocal()||!landing)){
   e.preventDefault();
   if(!isLocal())startFlight();
   else if(nav.grounded){nav.grounded=false;alt=3;render();}
   else {nav.grounded=true;nav.roll=0;alt=2;render();}
   return;
  }
  if(!isLocal()||!motionKeys.has(key))return;
  e.preventDefault();keys.add(key);
  if(!navFrame){lastNav=performance.now();navFrame=requestAnimationFrame(navTick);}
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 window.addEventListener('blur',()=>keys.clear());
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();status.textContent='Graphics context lost. Reload to restart.';});
 render();
 function idle(now){
  if(!paused&&!flight&&!navFrame&&now-lastRender>15)render();
  requestAnimationFrame(idle);
 }
 requestAnimationFrame(idle);
} catch(error){status.textContent=error.message;document.documentElement.dataset.rendered='error';console.error(error);}
