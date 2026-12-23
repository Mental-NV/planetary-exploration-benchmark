import {approachPitch,routeDirection,transferLook,descentTime,MESH_START,MESH_END,smoothRange as ease} from './flight.js';
import {WORLD_VERSION,watershedDirection,waterUniforms,basinForSeed,localWaterLevel,orbitalDatum,basinShape,riverCenter,riverHalfWidth,riverSurface} from './inland-water.js';
import {RADIUS,ORBIT_ALTITUDE,clamp,scale,cross,dot,unit,fromGeo,toGeo,add,lerp,flightAltitude,seedFromText} from './world.js';
import {landingFrame,landingPoint,relief,localDirection} from './landing.js';
import {makeGroundRenderer} from './ground.js';
import {makePropsRenderer} from './props-renderer.js';
import {biomeClimate,classifyBiome,BIOMES} from './biomes.js';
import {findDestination,findMountainVista,MOUNTAIN_SITE} from './destinations.js';
import {CINEMATIC_DURATION,cinematicPlan,tourMomentum,cinematicElapsed,sunAtHour,solarViewHours,polarLight,localLightHour} from './tour.js';
import {PRESETS,resolution,percentile,adaptiveResolution} from './quality.js';
import {makeGpuTimer} from './gpu-timer.js';
import {makeCloudCompositor} from './cloud-compositor.js';
import {cloudLayers} from './cloud-shadow.js';
import {localSolarTime,localClock,densityRatio,frameVelocity} from './telemetry.js';
import {needsMotion,toggleContact,transportVelocity,projectMarker,coordinateTarget,makeNavigation,move,cameraLook,relativeToWorld,orbitalPick,advanceGlobe,forecastEntry,rebaseView,GLOBAL_ENTER,GLOBAL_EXIT,worldToSite,EYE_HEIGHT,REBASE_MIN_ALTITUDE,terrainClearance,streamRadius,settleTerrainBias,streamRetryClearance} from './navigation.js';
const canvas=document.querySelector('#sky'),status=document.querySelector('#status');
const seedInput=document.querySelector('#seed'), telemetry=document.querySelector('#telemetry');
const panelToggle=document.querySelector('#panel-toggle'),panelBody=document.querySelector('#panel-body'),panelAction=document.querySelector('#panel-action');
const seedEntry=document.querySelector('#seed-entry');
function expandPanel(expanded){
 seedEntry.hidden=panelBody.hidden=!expanded;
 panelToggle.setAttribute('aria-expanded',String(expanded));
 panelAction.textContent=expanded?'− Collapse':'+ Expand';
}
panelToggle.addEventListener('click',()=>expandPanel(panelBody.hidden));
const compact=window.matchMedia?.('(max-width:560px), (max-width:760px) and (max-height:360px)');
if(compact){
 const panel=panelToggle.closest('aside');
 const fitPanel=()=>{
  panel.classList.toggle('compact',compact.matches);
  // Keep the whole tab sequence available during a resize, including
  // when focus is on one of the always-visible flight buttons.
  expandPanel(!compact.matches||(!panelBody.hidden&&panel.contains(document.activeElement)));
 };
 fitPanel();
 compact.addEventListener('change',fitPanel);
}
try {
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2 is required.');
 let contextLost=false,idleFrame=0;
 let haltUpdates=()=>{};
 canvas.addEventListener('webglcontextlost',()=>{
  // The lost context no longer owns valid resources. Keep the last flight
  // state, stop advancing it, and reload to initialize a fresh context.
  contextLost=true;
  cancelAnimationFrame(idleFrame);haltUpdates();
  document.documentElement.dataset.rendered='lost';
  for(const control of document.querySelectorAll('aside input, aside select, aside button:not(#panel-toggle)'))control.disabled=true;
  const retry=document.createElement('button');retry.type='button';retry.textContent='Reload demo';
  retry.addEventListener('click',()=>location.reload(),{once:true});
  status.replaceChildren('Graphics context lost. ',retry);
 });

 const query=new URLSearchParams(location.search);
 const qa=query.has('qa'),fixed1080=qa&&query.get('fixed1080')==='1';
 const gpu=makeGpuTimer(gl);
 const hdr=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))&&
  !new URLSearchParams(location.search).has('ldr');
 const fetchShader=name=>fetch(new URL('./'+name+'.glsl',import.meta.url)).then(r=>{if(!r.ok)throw Error('Missing shader: '+name);return r.text();});
 const [orbitSource,groundSource,noiseSource,cloudSource,materialSource,airSource,outputSource]=await Promise.all(['orbit','ground','planet-noise','cloud-volume','planet-material','atmosphere','scene-output'].map(fetchShader));
 const expand=source=>source.replace('#include <planet-noise>',noiseSource).replace('#include <cloud-volume>',cloudSource).replace('#include <planet-material>',materialSource).replace('#include <atmosphere>',airSource);
 const fragment=expand(orbitSource);
 const shader=(type,source)=>{
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  return s;
 };
 const program=(vertex,fragment)=>{
  fragment=fragment.replace('#include <scene-output>',outputSource).replace('#include <cloud-layers>',cloudLayers);
  if(qa&&query.has('edges'))fragment=fragment.replace('#version 300 es','#version 300 es\n#define EDGE_MASK');
  if(hdr)fragment=fragment.replace('#version 300 es','#version 300 es\n#define LINEAR_HDR');
  const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vertex),f=shader(gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  return p;
 };
 const p=program('#version 300 es\nvoid main(){vec2 x=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(x,1.,1.);}',fragment);
 const u=Object.fromEntries(['cloudFootprint','viewport','camera','rightDir','upDir','forwardDir','seed','lens','groundMix','seconds','sun','windScale','weather','cloudSteps','airSteps','treeDensity','waveScale','hideSolid'].map(x=>[x,gl.getUniformLocation(p,x)]));
 const bindWater=waterUniforms(gl,p);
 const terrainProjection=(frame,view=lastView)=>{
  if(!view)return null;
  const {forward,lens}=view;
  return {forward:[frame.east,frame.north,frame.d].map(axis=>dot(forward,axis)),
   eye:alt,focal:canvas.height/lens,diagonal:Math.hypot(1,lens*.5,lens*.5*canvas.width/canvas.height)};
 };
 const ground=makeGroundRenderer(gl,program,expand(groundSource),()=>quality.value,terrainProjection);
 const props=makePropsRenderer(gl,(v,f)=>program(expand(v),f),ground);
 const clouds=makeCloudCompositor(gl,program,expand,hdr);
 const vegetation=document.querySelector('#vegetation'),destination=document.querySelector('#destination');
 const mouths=['Reed river mouth','Vale river mouth'];
 const LAKE_SITE='Lake shore',RIVER_SITE='River valley';
 for(const label of [...Object.values(BIOMES),LAKE_SITE,RIVER_SITE,...mouths,MOUNTAIN_SITE]){if(label===BIOMES.sea)continue;const option=document.createElement('option');option.value=label;option.textContent=label;destination.append(option);}
 const flightButton=document.querySelector('#flight'),tourButton=document.querySelector('#tour'),hints=document.querySelector('#hints');
 const marker=document.querySelector('#marker'),coordinateInput=document.querySelector('#coordinates'),locate=document.querySelector('#locate');
 const keys=new Set();
 const motionKeys=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','e','q',' ','control','shift']);
 let nav=makeNavigation(),settled=false,navFrame=0,lastNav=0,tour=null,tourFrame=0,globe=null;
 let seconds=0,solarHours=12,lastRender=performance.now(),paused=false,selection=null,orbitView=null;
 const solar=document.querySelector('#solar'),solarRate=document.querySelector('#solar-rate'),weather=document.querySelector('#weather'),quality=document.querySelector('#quality');
 const lightLabel=document.querySelector('#light-label'),sunrise=document.querySelector('#sunrise'),sunset=document.querySelector('#sunset');
 const tuning=Object.fromEntries(['cloud-density','wind','waves','fov','exposure','terrain-detail','vegetation-density'].map(key=>[key,document.getElementById(key)]));
 const diagnostics=document.querySelector('#diagnostics'),perfOutput=document.querySelector('#perf'),flightData=document.querySelector('#flight-data');
 const horizon=document.querySelector('#horizon');
 let restore=null,lastEnvironment=null;
 const adapt=document.querySelector('#adapt');
 let adaptation=1;
 let previousCamera=null,speed=0,heightBias=0,biasFullAt=REBASE_MIN_ALTITUDE,preserveFirstEye=false;
 let rejectedStream=null;
 const clearance=()=>terrainClearance(alt,heightBias,biasFullAt);
 const adaptive=document.querySelector('#adaptive'),scaling=adaptiveResolution();
 adaptive.disabled=fixed1080;
 let bufferScale=1;
 const markWalk=qa&&query.has('traceWalk');
 const markLaunch=qa&&query.has('traceLaunch');
 let streamTrace=null;
 let lastSwap=null,lastView=null,shadowEnabled=true,shadowCasters=0;
 let frameTime=[],lastMeasure=0;
 const currentSun=()=>sunAtHour(solarHours);
 const lightDirection=()=>selection&&!landing?selection.point:unit(previousCamera);
 const isLocal=()=>landing && settled && !flight && !tour;

 let orbitAttitude=null;
 const surfaceAt=d=>Math.max(relief(d,seed),localWaterLevel(d,basinForSeed(seed)));
 const referenceHeight=(d,h)=>surfaceAt(d)*(1-ease(30000,155000,h));
 let viewIsolation=null,scenicOrbitPitch=null,qaAirSteps=null,qaCloudDiagnostic=0; // Only set by ?qa probes.
 let seed=seedFromText(seedInput.value),lat=.31,lon=.53,alt=ORBIT_ALTITUDE,drag=null,canvasEngaged=false,landing=null,flight=null,lastDirection=null,job=0;
 let pendingLanding=null;
 const lensAt=h=>lerp(.78,.44,ease(1.6,8.8,1+h/RADIUS))*Number(tuning.fov.value);
 const deferLanding=(view)=>{
  const site=landing,siteSeed=seed,work={site,tier:quality.value,scheduled:false};
  pendingLanding=work;
  work.begin=()=>{
   if(pendingLanding!==work||landing!==site||seed!==siteSeed||contextLost)return;
   // The previous terrain is already out of view during this transfer.
   ground.releaseSite();props.releaseSite();
   ground.queue(site,siteSeed,(_height,commit,staged)=>{
    if(pendingLanding!==work||landing!==site||seed!==siteSeed||contextLost)return;
    commit();
    props.setSite(site,siteSeed,ground.finalHeight,undefined,staged);
    pendingLanding=null;
    if(markLaunch&&!tour&&!globe)performance.mark('aster:launch:site-ready');
   },{budgeted:true,waitForProps:true,view});
  };
 };
 const setLanding=(d=landingPoint(fromGeo(lat,lon),seed),deferred=false,pose=lastView)=>{
  pendingLanding=null;
  landing=landingFrame(d);globe=null;nav=makeNavigation();settled=false;heightBias=0;rejectedStream=null;
  if(deferred)return deferLanding();
  ground.prepare(landing,seed,terrainProjection(landing,pose));props.setSite(landing,seed,ground.finalHeight);
 };
 const render=({motionStart,now=performance.now()}={})=>{
  if(contextLost||gl.isContextLost())return;
  const gap=now-lastRender,dt=Math.min(.15,gap/1000);lastRender=now;
  if(nav.grounded)heightBias=0;
  if(!paused){
   seconds+=dt;
   if(!preserveFirstEye){
    heightBias=settleTerrainBias(heightBias,dt);
    ground.advance(dt);
   }
   if(!tour)solarHours=(solarHours+dt*Number(solarRate.value)/3600)%24;
  }
  preserveFirstEye=false;
  if(motionStart){
   // The new morph weight and flight clearance are now final for this draw.
   Object.assign(nav,ground.stride(motionStart,nav.x,nav.y,clearance()));
   if(nav.grounded&&ground.waterlineAt(nav.x,nav.y)<0)nav.grounded=false;
  }
  if(restore&&!paused){
   restore.elapsed+=dt;
   const t=ease(0,3,restore.elapsed);
   const hour=Number(solar.value),angle=(hour-restore.hours)*Math.PI/12;
   solarHours=restore.hours+t*12/Math.PI*Math.atan2(Math.sin(angle),Math.cos(angle));
   if(t>=1)restore=null;
  }
  const sun=currentSun();
  const preset=PRESETS[quality.value]??PRESETS.high;
  if(!fixed1080&&adaptive.checked&&!paused&&gap>0)bufferScale=scaling.sample(gap);
  const size=resolution(canvas.clientWidth,canvas.clientHeight,window.devicePixelRatio,preset);
  const [w,h]=fixed1080?[1920,1080]:size.map(n=>Math.max(1,Math.floor(n*bufferScale)));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const weatherTarget=Number(weather.value);
  const sky=restore?lerp(restore.weather,weatherTarget,ease(0,3,restore.elapsed)):tour?.shot?.weather??weatherTarget;
  const weatherAmount=clamp(sky*Number(tuning['cloud-density'].value),0,1.3);
  if(qa)lastEnvironment={weatherAmount,solarHours,seconds,sun};
  const activeCloud=weatherAmount>0;
  const wind=Number(tuning.wind.value),waveScale=Number(tuning.waves.value);
  const position=fromGeo(lat,lon);
  const pitch=landing?approachPitch(alt):(scenicOrbitPitch??Math.PI/2);
  const automatic={yaw:0,pitch,roll:0};
  const attitude=flight?.launch?transferLook(flight.startLook,automatic,flight.shift):automatic;
  let {right:r,up,forward:f}=cameraLook(landingFrame(position),attitude.yaw,attitude.pitch,attitude.roll);
  const takeoff=flight&&!flight.launch;
  let localCamera=[0,0,alt],coords=[lat,lon];
  // Orbit already measures the eye above mean radius. Blend in the destination
  // datum as the route converges, without following intervening mountain peaks.
  const offset=flight?.launch?flight.shift*referenceHeight(landing.d,alt):landing&&!globe?referenceHeight(position,alt):0;
  let worldCamera=scale(position,1+(alt+offset)/RADIUS);
  if(landing&&!pendingLanding)localCamera[2]+=ground.heightAt(0,0);
  if(tour?.shot&&alt>=30000){
   ({right:r,up,forward:f}=cameraLook(landingFrame(position),tour.shot.yaw,tour.shot.pitch,tour.shot.roll));
  } else if(!landing&&orbitAttitude&&scenicOrbitPitch===null){
   ({right:r,up,forward:f}=cameraLook(landingFrame(position),orbitAttitude.yaw,orbitAttitude.pitch,orbitAttitude.roll));
  } else if(isLocal()&&globe){
   ({right:r,up,forward:f}=cameraLook(globe,nav.yaw,nav.pitch,nav.roll));
   coords=toGeo(globe.d);
   worldCamera=scale(globe.d,1+alt/RADIUS);
  } else if(isLocal()||takeoff||(tour&&alt<30000)){
   const keep=takeoff ? 1-ease(0,.55,flight.t) : tour ? 1-ease(MESH_END,30000,alt) : 1;
   const x=nav.x*keep,y=nav.y*keep;
   const pose=takeoff?transferLook(automatic,nav,keep):nav;
   const look=cameraLook(landing,pose.yaw,pose.pitch,pose.roll);
   ({right:r,up,forward:f}=look);
   localCamera=[x,y,ground.heightAt(x,y)+(isLocal()?clearance():alt)];
   const datum=relief(landing.d,seed);
   if(takeoff&&flight.wide)localCamera[2]=alt-datum;
   const world=relativeToWorld(landing,datum,...localCamera);
   worldCamera=scale(world,1/RADIUS);coords=toGeo(world);
   if(takeoff){
    const fade=ease(30000,155000,alt);
    const radial=scale(landing.d,1+alt/RADIUS);
    worldCamera=add(scale(worldCamera,1-fade),scale(radial,fade));
   }
  }
  // In free flight the landing frame can be on the other side of the
  // terminator. Adapt to the same eye used for the scene and solar clock.
  const daylight=ease(-.18,.38,dot(unit(worldCamera),sun));
  const desired=1+(1-ease(16000,105000,alt))*(1.1*(1-daylight)+.22*weatherAmount);
  if(!paused)adaptation=lerp(adaptation,desired,1-Math.exp(-dt*.85));
  const exposure=Number(tuning.exposure.value)*(adapt.checked?adaptation:1);
  if(qa)lastEnvironment.exposure=exposure;
  const lens=lensAt(alt);
  lastView={eye:worldCamera,forward:f,right:r,up,lens};
  if(streamTrace&&isLocal()&&!globe){
   if(streamTrace.frames.length<streamTrace.frameLimit)
    streamTrace.frames.push({now,dt,site:[lat,lon],alt,bias:heightBias,clearance:clearance(),eye:worldCamera,
     tangentSpeedMps:Math.hypot(nav.vx,nav.vy)});
   else streamTrace.droppedSamples++;
  }
  const opacity=landing ? 1-ease(MESH_END,MESH_START,alt) : 0;
  if(!landing)orbitView={worldCamera,f,r,up,lens};
  destination.disabled=coordinateInput.disabled=locate.disabled=!!landing||!!tour;
  const pin=!landing&&selection&&scale(selection.point,1+orbitalDatum(selection.point,basinForSeed(seed))/RADIUS);
  const pixel=pin&&projectMarker(pin,orbitView,w,h);
  marker.hidden=!pixel;
  if(pixel){marker.style.left=pixel[0]*canvas.clientWidth/w+'px';marker.style.top=pixel[1]*canvas.clientHeight/h+'px';}
  if(diagnostics.checked)gpu.begin();
  const treeDensity=vegetation.checked?Number(tuning['vegetation-density'].value):0;
  const shadow=props.shadow({frame:landing,cameraLocal:localCamera,sun,alt,wind,seconds,
   enabled:shadowEnabled&&vegetation.checked,density:treeDensity,preset:quality.value});
  shadowCasters=shadow?.casters??0;
  const ridge=shadowEnabled?ground.shadow(sun,localCamera,alt):null;
  const reflection=landing&&alt<13000?clouds.reflectSky({frame:landing,shadowEye:worldCamera,
   camera:scale(unit(worldCamera),Math.max(1,Math.hypot(...worldCamera)-alt/RADIUS)),
   sun,seed,weather:weatherAmount,seconds,cloudSteps:preset.cloud,wind}):null;
  const [cw,ch]=clouds.begin(w,h,preset.volume);
  ground.initializePasses();
  props.initializePasses();
  gl.viewport(0,0,w,h);gl.useProgram(p);gl.uniform2f(u.viewport,w,h);gl.uniform1ui(u.seed,seed);
  bindWater(seed);
  // The opaque local mesh already supplies the canopy at low altitude.
  gl.uniform1f(u.treeDensity,opacity===1&&viewIsolation!=='far'?0:treeDensity);
  gl.uniform1f(u.cloudFootprint,alt*lens/h);gl.uniform1f(u.windScale,wind);gl.uniform1f(u.lens,lens);gl.uniform1f(u.groundMix,opacity);gl.uniform1f(u.seconds,seconds);gl.uniform3fv(u.sun,sun);gl.uniform1f(u.weather,weatherAmount);gl.uniform1i(u.cloudSteps,preset.cloud);gl.uniform1i(u.airSteps,qaAirSteps??preset.air);gl.uniform1f(u.waveScale,waveScale);
  for(const [key,value] of Object.entries({camera:worldCamera,forwardDir:f,rightDir:r,upDir:up}))gl.uniform3fv(u[key],value);
  const terrainOpacity=viewIsolation==='near'?1:(viewIsolation==='far'||viewIsolation==='sky')?0:opacity;
  // With opaque terrain the mesh owns the entire silhouette. A second
  // sphere hit at float precision can put strips of dark sea above it.
  gl.uniform1i(u.hideSolid,terrainOpacity===1||viewIsolation==='sky');
  // Blended terrain needs a complete background. With opaque terrain the
  // far-plane triangle can instead fill only untouched depth samples.
  if(terrainOpacity<1)gl.drawArrays(gl.TRIANGLES,0,3);
  // Both materials share the geometric skyline. A global flight no longer
  // has an eye in this landing frame, even if its old buffers still exist.
  const skyline=landing&&!pendingLanding&&!globe&&viewIsolation!=='sky'&&alt>=MESH_END&&alt<GLOBAL_EXIT&&
   (!flight?.launch||flight.shift===1);
  const wakes=props.wakes(landing,localCamera,alt,treeDensity,quality.value);
  ground.draw({ridge,reflection,wakes,skyline,treeDensity,wind,right:r,up,forward:f,lens,w,h,alt,opacity:terrainOpacity,cameraLocal:localCamera,seconds,sun,worldCamera,weather:weatherAmount,cloudSteps:preset.cloud,waveScale,shadow,terrainDetail:Number(tuning['terrain-detail'].value)});
  props.draw({ridge,frame:landing,cameraLocal:localCamera,worldCamera,reflection:activeCloud?reflection:null,right:r,up,forward:f,sun,lens,w,h,alt,seconds,enabled:vegetation.checked,density:treeDensity,wind,preset:quality.value,shadow});
  if(terrainOpacity===1){
   gl.useProgram(p);
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.EQUAL);
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.depthFunc(gl.LESS);gl.disable(gl.DEPTH_TEST);
  }
  clouds.end({alt,w,h,cw,ch,sun,camera:worldCamera,rightDir:r,upDir:up,forwardDir:f,
    seed,weather:weatherAmount,lens,seconds,groundMix:opacity,cloudSteps:preset.cloud,exposure,wind,diagnostic:qaCloudDiagnostic});
  if(diagnostics.checked)gpu.end();
  const instant=frameVelocity(previousCamera,worldCamera,gap/1000);
  previousCamera=worldCamera;
  speed=lerp(speed,instant,1-Math.exp(-dt*5));
  const solarTime=localClock(localSolarTime(worldCamera,sun)),rho=densityRatio(worldCamera)*100;
  const polar=polarLight(lightDirection()),label=polar??'Set local light…';
  if(lightLabel.textContent!==label){
   lightLabel.textContent=label;
   sunrise.disabled=sunset.disabled=!!polar;
  }
  const speedLabel=speed>1000?(speed/1000).toFixed(1)+' km/s':Math.round(speed)+' m/s';
  const aboveSurface=landing&&!globe&&!flight?.wide&&alt<=30000&&(!flight?.launch||flight.shift===1);
  flightData.textContent=(aboveSurface?'Above surface':'Mean radius datum')+' · '+speedLabel+' · '+solarTime+' solar time · '+rho.toFixed(1)+'% air density';
  const region=tour?'TOUR · '+tour.phase:isLocal()?(nav.grounded?'GROUND':globe?'GLOBAL FLIGHT':'FREE FLIGHT'):!landing||alt>=105000?'ORBIT':alt>=MESH_END?'DESCENT':alt>=30?'LOW FLIGHT':'SURFACE';
  let terrainType='';
  if(alt<5000&&landing){
   terrainType=' · '+surfaceLabel(unit(worldCamera));
  }
  const displayedAltitude=aboveSurface?(isLocal()&&!globe?clearance():alt):(Math.hypot(...worldCamera)-1)*RADIUS;
  telemetry.textContent=region+' · '+(displayedAltitude>=1000?Math.round(displayedAltitude/1000).toLocaleString()+' km':displayedAltitude.toFixed(1)+' m')+' · '+(coords[0]*180/Math.PI).toFixed(3)+'° lat, '+(coords[1]*180/Math.PI).toFixed(3)+'° lon'+terrainType;
  hints.textContent=paused&&!flight?'Paused · P to resume':
   tour?'C / Esc stop tour':
   isLocal()?'WASD move · Drag look · Space / Ctrl altitude · Shift boost · Q/E roll':
   flight?'Flight in progress · R to reset':'Drag to orbit · Scroll to zoom · Double-click a destination · R reset';
  if(diagnostics.checked){
   if(dt>0&&now>lastMeasure){
    frameTime.push(gap);if(frameTime.length>100)frameTime.shift();
   }
   if(now-lastMeasure>500){
    lastMeasure=now;
    const median=percentile(frameTime,.5);
    const counts=ground.counts(),furn=props.counts(),casters=props.shadowCounts();
    perfOutput.textContent=w+'×'+h+' · '+(median?(1000/median).toFixed(0)+' render calls/s median · '+median.toFixed(1)+' ms · ':'')+(2+(activeCloud?1:0)+counts.draws+furn.draws+casters.draws)+' draws · '+(2+(activeCloud?1:0)+counts.triangles+furn.triangles+casters.triangles).toLocaleString()+' triangles submitted · '+furn.instances.toLocaleString()+' instances · '+counts.rings+' terrain rings';
    const terrain=ground.stats();
    perfOutput.textContent+=' · '+quality.value+' '+Math.round(bufferScale*100)+'% · '+(hdr?'HDR':'8-bit')+
     ' · '+(terrain.bytes/1048576).toFixed(1)+' MiB terrain arrays'+(terrain.pending?' · preparing site':'');
    const timing=gpu.stats();
    if(timing.samples)perfOutput.textContent+=' · GPU '+timing.p50Ms.toFixed(2)+' ms p50 / '+timing.p95Ms.toFixed(2)+' ms p95';
    else if(!timing.supported)perfOutput.textContent+=' · GPU timer unavailable';
   }
  }
  document.documentElement.dataset.rendered='true';
 };
 const stop=()=>{
  job++;flight=null;
  if(lastDirection!==null)flightButton.textContent='Resume flight';
  else if(settled)flightButton.textContent='Return to orbit';
  else showDestination();
 };
 function startFlight(){
  if(contextLost||gl.isContextLost())return;
  if(tour){endTour();return;}
  if(flight){
   paused=!paused;
   if(!paused)flight.resume();
   flightButton.textContent=paused?'Resume flight':'Pause flight';
   return;
  }
  paused=false;
  const freshLaunch=markLaunch&&lastDirection===null&&!settled;
  if(freshLaunch)performance.mark('aster:launch:setup-start');
  const launch=lastDirection??!settled;
  if(!launch&&lastDirection===null&&isLocal()&&!globe){
   alt=clearance();heightBias=0;rejectedStream=null;ground.cancel();
  }
  const wide=!!globe;
  if(globe){
   pendingLanding=null;
   landing=globe;globe=null;[lat,lon]=toGeo(landing.d);
   ground.releaseSite();props.releaseSite();
  }
  if(!landing)setLanding(selection?.point,launch&&lastDirection===null&&alt>=155000);
  status.textContent='';
  const startDir=fromGeo(lat,lon),target=landing.d,startAlt=alt,endAlt=launch?2:ORBIT_ALTITUDE;
  if(freshLaunch)performance.mark('aster:launch:setup-end');
  let start=performance.now();
  const duration=launch?27000:23000,id=++job,preparing=pendingLanding;
  // Align the eye with the landing frame before the first skyline draw.
  const transferEnd=launch?Math.min(.35,descentTime(startAlt,endAlt,GLOBAL_EXIT)):.35;
  const guard=preparing?descentTime(startAlt,endAlt,GLOBAL_EXIT):1;
  let held=false,released=false;
  keys.clear();
  const startLook=orbitAttitude??{yaw:0,pitch:Math.PI/2,roll:0};
  orbitAttitude=null;
  if(launch)nav.yaw=0;
  flight={launch,wide,t:0,shift:0,startLook,resume(){start=performance.now()-duration*this.t;lastRender=performance.now();}};
  lastDirection=launch;flightButton.textContent='Pause flight';
  let motionSubmitted=false;
  function tick(now){
   if(contextLost||gl.isContextLost()||id!==job)return;
   if(paused){requestAnimationFrame(tick);return;}
   let t=clamp((now-start)/duration,released?guard:0,1);
   if(preparing&&pendingLanding===preparing&&t>=guard){
    if(!held&&markLaunch)performance.mark('aster:launch:guard-hold');
    held=true;t=guard;
   }else if(held){
    // Restart the clock at the exact held pose; a blocking fallback may
    // have prevented callbacks for a substantial part of the hold.
    start=performance.now()-guard*duration;t=guard;held=false;released=true;
   }
   flight.t=t;
   flight.shift=t===0?0:ease(0,transferEnd,t);
   [lat,lon]=toGeo(routeDirection(startDir,target,flight.shift));
   alt=flightAltitude(startAlt,endAlt,t);render();
   if(freshLaunch&&!motionSubmitted&&(alt!==startAlt||flight.shift>0)){
    performance.mark('aster:launch:first-motion-submitted');
    motionSubmitted=true;
   }
   if(preparing&&!preparing.scheduled){
    preparing.scheduled=true;
    // Yield past first motion submission even on a synchronous fallback.
    setTimeout(preparing.begin,qa?Math.min(18000,Math.max(0,Number(query.get('launchDelay'))||0)):0);
   }
   if(t<1)requestAnimationFrame(tick);
   else {
    settled=launch;
    if(launch){
     alt=EYE_HEIGHT;nav.grounded=localWaterLevel(landing.d,basinForSeed(seed))<=relief(landing.d,seed);
   }else{
     // Local assets are invisible in orbit and the next descent builds a new site.
     landing=null;ground.releaseSite();props.releaseSite();lastSwap=null;
    }
    // Both draws belong to one callback. Hand off the same lighting,
    // exposure and wave phase even if submitting the flight draw took time.
    lastDirection=null;stop();render({now:lastRender});
   }
  }
  requestAnimationFrame(tick);
 }
 function endTour(){
  if(!tour)return;
  cancelAnimationFrame(navFrame);navFrame=0;
  cancelAnimationFrame(tourFrame);
  const {shot,plan,elapsed}=tour;
  if(pendingLanding){
   pendingLanding=null;
   ground.cancel();
  }
  tour=null;
  tourButton.textContent='Cinematic tour';
  if(shot){
   restore={weather:shot.weather,hours:solarHours,elapsed:0};
   lastRender=performance.now();
   const local=alt<30000;
   if(local){
    globe=null;
    const keep=1-ease(MESH_END,30000,alt);
    nav.x*=keep;nav.y*=keep;
   }else{
    // Transfer into free flight even between sites. The model under
    // the eye at this moment may be far from either prepared terrain.
    globe=landingFrame(shot.direction);
    alt+=referenceHeight(shot.direction,alt);
    nav.x=nav.y=0;
   }
   settled=true;
   nav.grounded=local&&alt<=EYE_HEIGHT+.00001&&ground.waterlineAt(nav.x,nav.y)>=0;
   Object.assign(nav,tourMomentum(plan,elapsed,globe??landing,local));
   if(elapsed===CINEMATIC_DURATION){
    orbitAttitude={yaw:nav.yaw,pitch:nav.pitch,roll:nav.roll};
    ground.releaseSite();props.releaseSite();landing=globe=null;settled=false;
   }
  }
  lastDirection=null;stop();lastRender=performance.now();render();
  if(!paused&&isLocal())scheduleMotion();
 }
 function makeTour(){
  status.textContent='';
  const initial=fromGeo(lat,lon);
  const plan=cinematicPlan(initial,seed);
  return {plan,phase:'Planetrise',elapsed:0,region:null,shot:null};
 }
 function renderTourAt(t,live=false){
  const shot=cinematicElapsed(t,tour.plan);
  const region=live?shot.prepareRegion:shot.region;
  if(tour.region!==region||(!live&&pendingLanding)){
   setLanding(tour.plan.sites[region],live&&shot.alt>=30000);
   tour.region=region;
   pendingLanding?.begin();
  }
  // A slow worker or fallback must never expose an empty local surface.
  // Keep the last global pose until its replacement is complete.
  if(live&&pendingLanding&&shot.alt<30000){
   if(!tour.waiting)performance.mark('aster:tour:site-wait');
   tour.waiting=true;
   return;
  }
  tour.waiting=false;
  tour.phase=shot.phase;tour.elapsed=t;tour.shot=shot;
  [lat,lon]=toGeo(shot.direction);
  alt=shot.alt;nav.x=shot.x;nav.y=shot.y;nav.yaw=shot.yaw;
  nav.pitch=shot.pitch;nav.roll=shot.roll;nav.grounded=false;solarHours=shot.sunHours;
  render();
  return {phase:tour.phase,alt,hasSea:shot.hasSea,region:shot.region,
   usingMesh:ground.counts().rings>0,worldAlt:(Math.hypot(...previousCamera)-1)*RADIUS,
   sunElevation:Math.asin(clamp(dot(unit(previousCamera),currentSun()),-1,1)),
   view:qa?lastView:undefined,site:qa?[...landing.d]:undefined,
   waterline:qa&&alt<MESH_START?ground.waterlineAt(nav.x,nav.y):null,
   surface:qa&&alt<MESH_START?ground.heightAt(nav.x,nav.y)+relief(landing.d,seed):null};
 }
 function startTour(){
  if(contextLost||gl.isContextLost())return;
  if(tour){endTour();return;}
  if(flight)stop();
  lastDirection=null;
  keys.clear();restore=null;settled=false;
  tour=makeTour();tourButton.textContent='Stop tour';
  flightButton.textContent='Stop flight';
  let previous=performance.now();
  function tick(now){
   if(!tour)return;
   const dt=Math.max(0,now-previous)/1000;previous=now;
   const t=Math.min(CINEMATIC_DURATION,tour.elapsed+(paused?0:dt));
   renderTourAt(t,true);
   if(t<CINEMATIC_DURATION)tourFrame=requestAnimationFrame(tick);
   else endTour();
  }
  paused=false;
  tourFrame=requestAnimationFrame(tick);
 }
 tourButton.addEventListener('click',startTour);
 flightButton.addEventListener('click',startFlight);
 solar.addEventListener('input',()=>{restore=null;solarHours=Number(solar.value);render();});
 solarRate.addEventListener('change',render);
 const localLight=document.querySelector('#local-light');
 localLight.addEventListener('change',()=>{
  if(!localLight.value)return;
  const target=localLightHour(lightDirection(),localLight.value);
  localLight.value='';
  if(target===null)return;
  restore=null;solarHours=target;solar.value=String(target);solarRate.value='0';render();
 });
 adapt.addEventListener('change',render);
 weather.addEventListener('change',render);
 function resetScaling(){scaling.reset();bufferScale=1;render();}
 adaptive.addEventListener('change',resetScaling);
 quality.addEventListener('change',resetScaling);
 vegetation.addEventListener('change',render);
 for(const field of Object.values(tuning))field.addEventListener('input',render);
 function lakeShore(){
  const b=basinForSeed(seed);
  if(!b)return null;
  let lo=0,hi=b.length*1.5;
  for(let i=0;i<18;i++){
   const middle=(lo+hi)/2;
   if(basinShape(localDirection(b,0,middle),b)<1)lo=middle;else hi=middle;
  }
  return localDirection(b,0,hi+150);
 }
 function riverBank(){
  const b=basinForSeed(seed);
  if(!b)return null;
  const y=b.length*1.65;
  return localDirection(b,riverCenter(b,y)+riverHalfWidth(b,y)+220,y);
 }
 function surfaceLabel(d){
  const h=relief(d,seed),water=localWaterLevel(d,basinForSeed(seed));
  if(h<water)return water>0?'Inland water':'Ocean';
  const {temperature,moisture}=biomeClimate(d,h,seed);
  return classifyBiome(h,temperature,moisture);
 }
 function showDestination(message=''){
  status.textContent=selection?.summary??message;
  flightButton.textContent=selection?'Descend to selected site':'Descend';
 }
 function clearPick(message=''){
  selection=null;destination.value='';
  showDestination(message);render();return false;
 }
 function selectPoint(point,label='Landing site selected'){
  const coords=toGeo(point).map(p=>(p*180/Math.PI).toFixed(6)).join(', ');
  selection={point,summary:label+' · '+surfaceLabel(point)+' · '+coords};
  coordinateInput.value=coords;
  showDestination();render();return true;
 }
 function chooseBiome(value){
  if(landing||flight)return false;
  if(!value)return clearPick();
  if(value==='pin'){
   const point=coordinateTarget(coordinateInput.value);
   if(!point)return clearPick('Enter latitude (±90), longitude (±180).');
   destination.value='pin';return selectPoint(point);
  }
  if(mouths.includes(value)){
   const primary=basinForSeed(seed),b=value===mouths[0]?primary:primary?.secondary;
   if(!b)return clearPick('No '+value+' found for this seed.');
   const y=b.mouth+6500,x=riverCenter(b,y)+riverHalfWidth(b,y)+145;
   return selectPoint(watershedDirection(b,x,y),value+' bank');
  }
  const shore=value===LAKE_SITE?lakeShore():value===RIVER_SITE?riverBank():null;
  const here=fromGeo(lat,lon);
  const site=shore?{direction:shore}:value===MOUNTAIN_SITE?findMountainVista(here,currentSun(),seed):findDestination(here,currentSun(),seed,value);
  if(!site)return clearPick('No '+value.toLowerCase()+' landing site found for this seed.');
  return selectPoint(site.direction,value+' landing site');
 }
 locate.addEventListener('click',()=>chooseBiome('pin'));
 coordinateInput.addEventListener('keydown',e=>{if(e.key==='Enter')chooseBiome('pin');});
 destination.addEventListener('change',()=>chooseBiome(destination.value));
 diagnostics.addEventListener('change',()=>{perfOutput.hidden=!diagnostics.checked;frameTime=[];lastMeasure=0;gpu.clear();render();});
 if(qa){
  window.planetProbe={environment:()=>lastEnvironment,target:()=>selection?.point.slice()??null,streamTrace(start=false){const current=streamTrace;if(start==='stop'){streamTrace=null;return current;}if(start)streamTrace={frames:[],refusals:[],swaps:[],frameLimit:markWalk?6000:1000,droppedSamples:0};return streamTrace;},redraw:render,view:()=>lastView,galleryPose({altitude,site='land',pitch=.07,yaw=Math.PI,light='noon',eastOffset=0,northOffset=0,cloudDiagnostic=0}){
   if(tour)endTour();
   stop();restore=null;lastDirection=null;paused=true;seconds=35;globe=null;
   const start=fromGeo(.31,.53),noon=sunAtHour(12);
   const orbital=site==='space';
   const anchor=Array.isArray(site)?unit(site):site==='mountain'?findMountainVista(start,noon,seed)?.direction:
    site==='sea'||site==='land'?landingPoint(start,seed,site):orbital?start:findDestination(start,noon,seed,site)?.direction;
   if(!anchor)throw Error('Missing gallery site '+site);
   const choose=eastOffset||northOffset?localDirection(landingFrame(anchor),eastOffset,northOffset):anchor;
   [lat,lon]=toGeo(choose);alt=altitude;
   const hours=solarViewHours(choose);
   solarHours=light==='night'?(hours.noon+12)%24:light==='morning'?(hours.noon+20)%24:hours[light];
   if(!Number.isFinite(solarHours))throw Error('Unavailable gallery light '+light);
   if(orbital){landing=null;orbitAttitude=null;settled=false;nav=makeNavigation();}
   else{
    const frame=landingFrame(choose);
    if(light==='dawn'||light==='dusk'){
     const sunlight=currentSun();
     yaw=Math.atan2(dot(sunlight,frame.east),dot(sunlight,frame.north));
    }
    // Subdivision must follow this pose even after a different gallery shot.
    setLanding(choose,false,{forward:cameraLook(frame,yaw,pitch).forward,lens:lensAt(alt)});
    settled=true;
   }
   nav.grounded=!orbital&&altitude===2;nav.pitch=pitch;nav.yaw=yaw;
   if(orbital)scenicOrbitPitch=pitch;
   qaCloudDiagnostic=cloudDiagnostic;
   try{stop();render();}finally{scenicOrbitPitch=null;qaCloudDiagnostic=0;}
   return {site,lat,lon,alt,solarHours,sunElevation:Math.asin(clamp(dot(choose,currentSun()),-1,1))*180/Math.PI,
    pitch,yaw:orbital?null:nav.yaw,worldAltitude:(Math.hypot(...previousCamera)-1)*RADIUS,seconds,
    terrain:telemetry.textContent,camera:[...previousCamera]};
  }, sample(a){
   stop();globe=null;
   if(!landing)setLanding();
   [lat,lon]=toGeo(landing.d);alt=clamp(a,2,ORBIT_ALTITUDE);stop();render();
   return {alt,lat,lon,landing:[...landing.d]};
  }, horizonScene(a,mode='normal',phase='descent',airSteps=null){
   if(!['normal','far','near','sky'].includes(mode))throw Error('Unknown horizon isolation mode');
   stop();globe=null;if(!landing)setLanding();
   settled=phase==='ascent'||phase==='survey';
   [lat,lon]=toGeo(landing.d);alt=clamp(a,2,ORBIT_ALTITUDE);
   if(phase==='ascent')flight={launch:false,t:.51};
   viewIsolation=mode==='normal'?null:mode;qaAirSteps=airSteps;
   try{render();}finally{viewIsolation=null;qaAirSteps=null;flight=null;settled=false;}
   return {alt,camera:[...previousCamera],mode,phase,...ground.counts()};
  }, tourSample(t, mode='normal'){
   if(!['normal','near','sky'].includes(mode))throw Error('Unknown tour isolation mode');
   paused=true;
   if(!tour){restore=null;tour=makeTour();}
   viewIsolation=mode==='normal'?null:mode;
   let pose;try{pose=renderTourAt(t);}finally{viewIsolation=null;}
   return {...pose,scenes:tour.plan.scenes,hasMountain:tour.plan.hasMountain,hasForest:tour.plan.hasForest};
  }, biomeScene(a,label){
   stop();status.textContent='';
   if(!landing||window.planetProbe.siteKind!==label){
    const site=findDestination(fromGeo(.31,.53),currentSun(),seed,label);if(!site)throw Error('Missing '+label+' site');
    setLanding(site.direction);window.planetProbe.siteKind=label;
   }
   [lat,lon]=toGeo(landing.d);alt=clamp(a,2,ORBIT_ALTITUDE);stop();render();
   return {lat,lon,alt,props:props.counts(),label};
  }, manualAt(a){
   stop();
   if(!landing)setLanding();
   settled=true;nav.grounded=false;alt=a;render();
  }, walkTo(x,y){
   if(!landing)setLanding();
   settled=true;globe=null;nav.x=x;nav.y=y;nav.grounded=true;alt=2;render();
  }, shiftTo(x,y,a,look=null){
   if(!landing)setLanding();
   settled=true;globe=null;nav.x=x;nav.y=y;nav.grounded=false;alt=a;
   if(look)Object.assign(nav,look);
   render();
   const prior=[...previousCamera];rebaseIfNeeded();return prior;
  }, lakeScene(a,region='shore'){
   const b=basinForSeed(seed);
   stop();status.textContent='';setLanding(region==='water'?b.d:region==='dry'?localDirection(b,0,b.length*2):lakeShore());
   settled=true;nav.grounded=false;alt=a;nav.pitch=a>3000?1.28:.07;[lat,lon]=toGeo(landing.d);render();
   return {geo:[lat,lon],level:b.level,local:localWaterLevel(landing.d,b),wet:basinShape(landing.d,b)<1};
  }, freezeAt(s){
   paused=true;seconds=s;render();
  }, watershedScene(id,y,altitude,east=null){
   const primary=basinForSeed(seed),b=id==='Reed'?primary:primary?.secondary;
   if(!b||id!==b.id)throw Error('Unavailable catchment '+id);
   const x=east??(riverCenter(b,y)+(altitude<2000?riverHalfWidth(b,y)+145:0));
   stop();restore=null;paused=true;seconds=35;
   setLanding(watershedDirection(b,x,y));settled=true;nav.grounded=false;alt=altitude;
   [lat,lon]=toGeo(landing.d);solarHours=solarViewHours(landing.d).noon;
   const aim=altitude<2000?add(b.north,scale(b.east,-.7)):b.north;
   nav.yaw=Math.atan2(dot(aim,landing.east),dot(aim,landing.north));
   nav.pitch=altitude<2000?.26:Math.PI/2;render();
  }, riverScene(a,regional=false){
   const b=basinForSeed(seed),y=b.length*1.65;
   stop();status.textContent='';
   setLanding(regional?localDirection(b,riverCenter(b,y),y):riverBank());
   settled=true;nav.grounded=false;alt=a;nav.yaw=regional?0:Math.PI*1.17;nav.pitch=regional?Math.PI/2:.44;[lat,lon]=toGeo(landing.d);
   solarHours=solarViewHours(landing.d).noon;render();
   return {geo:[lat,lon],wet:localWaterLevel(landing.d,b)>0};
  }, riverSamples(){
   const b=basinForSeed(seed),y=b.length*1.65,x=riverCenter(b,y),w=riverHalfWidth(b,y),level=riverSurface(b,y);
   const datum=relief(landing.d,seed);
   const get=(offset)=>{
    const d=localDirection(b,x+offset,y);
    const [u,v]=worldToSite(landing,datum,scale(d,RADIUS+level));
    const height=ground.heightAt(u,v);
    return {meters:Math.hypot(...relativeToWorld(landing,datum,u,v,height))-RADIUS,
     waterline:ground.waterlineAt(u,v),wet:localWaterLevel(d,b)>0};
   };
   return {level,center:get(0),west:get(-w-950),east:get(w+950)};
  }, mountainScene(a,hour=12){
   const site=findMountainVista(fromGeo(.31,.53),sunAtHour(12),seed);
   if(!site)throw Error('Missing mountain vista');
   stop();status.textContent='';setLanding(site.direction);[lat,lon]=toGeo(landing.d);
   settled=true;nav.grounded=false;alt=a;solarHours=hour;nav.pitch=.04;render();
   return {site,lat,lon,alt,solarHours,hours:solarViewHours(site.direction)};
  }, lakeSamples(){
   const b=basinForSeed(seed);
   if(!b||!landing)return null;
   const datum=relief(landing.d,seed);
   const get=(x,y)=>{
    const d=localDirection(b,x,y);
    const [u,v]=worldToSite(landing,datum,scale(d,RADIUS+b.level));
    const height=ground.heightAt(u,v);
    return {meters:Math.hypot(...relativeToWorld(landing,datum,u,v,height))-RADIUS,
      waterline:ground.waterlineAt(u,v),shape:basinShape(d,b)};
   };
   const edge=predicate=>{
    let lo=b.width*.65,hi=b.width*1.35;
    for(let i=0;i<18;i++){
     const x=(lo+hi)/2;
     if(predicate(get(x,0)))lo=x;else hi=x;
    }
    return (lo+hi)/2;
   };
   return {level:b.level,inside:get(4500,-500),outside:get(0,b.length*1.9),
    meshShore:edge(p=>p.waterline<0),modelShore:edge(p=>p.shape<1)};
  }, eyeClearance(){
   if(!isLocal()||globe)return null;
   const [x,y,z]=worldToSite(landing,relief(landing.d,seed),scale(previousCamera,RADIUS));
   return z-ground.heightAt(x,y);
  }, lastSwap(){return lastSwap;
  }, cloudCenter(){return clouds.centerPixel();
  }, camera(){return [...previousCamera];
  }, propsAnchors(){return props.anchors();
  }, propInstances(radius=100){return props.readInstances(radius);
  }, rootSamples(radius=70){
   // Compare the uploaded placement and morph term with the current
   // triangle beneath each root. Rocks deliberately sit below the bed.
   const weight=ground.previousWeight();
   return props.readInstances(radius,[nav.x,nav.y],true)
    .filter(([kind])=>kind!=='riverRock'&&kind!=='stone')
    .map(([kind,x,y,z,,,,offset])=>({kind,x,y,waterline:ground.waterlineAt(x,y),
     error:z+.03+weight*offset-ground.heightAt(x,y)}));
  }, terrainAt(points){
   const datum=relief(landing.d,seed);
   return points.map(d=>{
    const [x,y]=worldToSite(landing,datum,scale(d,RADIUS+surfaceAt(d)));
    const height=ground.heightAt(x,y);
    return {metres:Math.hypot(...relativeToWorld(landing,datum,x,y,height))-RADIUS,
     waterline:ground.waterlineAt(x,y)};
   });
  }, shadows(on){shadowEnabled=on;render();return shadowCasters;
  }, gpu(){return gpu.stats();
  }, stats(){
   const preset=PRESETS[quality.value]??PRESETS.high;
   return {hdr,bufferScale,worldVersion:WORLD_VERSION,terrain:ground.stats(),ground:ground.counts(),propShadows:props.shadowCounts(),resolution:[canvas.width,canvas.height],quality:quality.value,cloud:preset.cloud,air:preset.air,props:props.counts()};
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
  }, nav(){return {x:nav.x,y:nav.y,alt,global:!!globe,geo:toGeo(globe?.d??landing?.d??fromGeo(lat,lon)),phase:flight?(flight.launch?'descent':'ascent'):'idle',grounded:nav.grounded,terrain:ground.heightAt(nav.x,nav.y),speedScale:nav.speedScale};}};
 }
 canvas.addEventListener('dblclick',e=>{
  if(landing||flight||tour||!orbitView)return;
  const {worldCamera,f,r,up,lens}=orbitView,box=canvas.getBoundingClientRect();
  const pick=orbitalPick(worldCamera,f,r,up,lens,(e.clientX-box.left)*canvas.width/box.width,(e.clientY-box.top)*canvas.height/box.height,canvas.width,canvas.height,basinForSeed(seed));
  if(!pick)return clearPick('Select a spot on the planet.');
  destination.value='pin';selectPoint(pick);
 });
 canvas.addEventListener('pointerdown',e=>{canvas.focus({preventScroll:true});canvasEngaged=true;drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag||flight||tour||(paused&&isLocal()))return;
  const dx=e.clientX-drag[0],dy=e.clientY-drag[1];
  if(isLocal()){nav.yaw-=dx*.004;nav.pitch=clamp(nav.pitch+dy*.004,-1.52,1.52);}
  else if(!landing){orbitAttitude=null;lon-=dx*.005;lat=clamp(lat+dy*.005,-1.55,1.55);}
  drag=[e.clientX,e.clientY];render();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null;});
 function releaseControls(){
  keys.clear();
  drag=null;
  canvasEngaged=false;
 }
 canvas.addEventListener('blur',releaseControls);
 window.addEventListener('blur',releaseControls);
 // Global motion shortcuts can be held when entering the console without a canvas blur.
 window.addEventListener('focusin',e=>{if(e.target!==canvas)releaseControls();});
 canvas.addEventListener('wheel',e=>{e.preventDefault();if(isLocal()){nav.speedScale=clamp(nav.speedScale*Math.exp(-e.deltaY*.0015),.2,6);return;}if(landing||flight)return;alt=clamp(alt*Math.exp(e.deltaY*.0015),400_000,ORBIT_ALTITUDE);render();},{passive:false});
 function reset(){
  if(contextLost||gl.isContextLost())return;
  if(tour){cancelAnimationFrame(tourFrame);tour=null;tourButton.textContent='Cinematic tour';}
  scaling.reset();bufferScale=1;paused=false;restore=null;adaptation=1;nav=makeNavigation();pendingLanding=null;lastDirection=null;landing=null;globe=null;selection=null;orbitAttitude=null;previousCamera=null;speed=0;heightBias=0;rejectedStream=null;lastSwap=null;ground.releaseSite();props.releaseSite();destination.value='';settled=false;lat=.31;lon=.53;alt=ORBIT_ALTITUDE;keys.clear();stop();render();
 }
 document.querySelector('#regenerate').addEventListener('click',()=>{seed=seedFromText(seedInput.value);reset();});
 window.addEventListener('resize',resetScaling);
 function rebaseIfNeeded(){
  const walking=nav.grounded;
  const radius=walking?32:streamRadius(alt);
  const canSwap=()=>!paused&&isLocal()&&!globe&&nav.grounded===walking&&
   (walking||alt>EYE_HEIGHT)&&Math.hypot(nav.x,nav.y)>=(walking?radius:streamRadius(alt));
  if(!canSwap()||ground.previousWeight()>0)return;
  if(rejectedStream&&rejectedStream.site===landing&&rejectedStream.walking===walking&&
    Math.hypot(nav.x-rejectedStream.x,nav.y-rejectedStream.y)<(walking?12:24)&&
    (walking||clearance()<rejectedStream.retryClearance))return;
  const before=landing;
  const eye=()=>relativeToWorld(before,relief(before.d,seed),nav.x,nav.y,ground.heightAt(nav.x,nav.y)+clearance());
  const target=landingFrame(unit(eye()));
  ground.queue(target,seed,(newHeight,commit,preparedProps)=>{
   if(landing!==before||!canSwap())return;
   const priorEye=eye(),priorView=lastView;
   const [x,y,z]=worldToSite(target,relief(target.d,seed),priorEye);
   const floor=newHeight(x,y), projected=z-floor;
   // A walking camera stays exactly two metres above the drawn surface.
   // Defer a swap if the two meshes disagree enough to cause a footstep pop.
   if(walking?Math.abs(projected-EYE_HEIGHT)>.12:projected<EYE_HEIGHT){
    const retryClearance=walking?null:streamRetryClearance(clearance(),projected);
    rejectedStream={site:before,x:nav.x,y:nav.y,retryClearance,walking};
    if(streamTrace&&streamTrace.refusals.length<100)
     streamTrace.refusals.push({alt,projected,retryClearance,walking});
    return;
   }
   const swapStart=streamTrace?performance.now():0;
   const swapMark=markWalk&&walking&&streamTrace?`aster:walk:swap:${streamTrace.swaps.length+1}`:null;
   if(swapMark)performance.mark(swapMark+':start');
   commit();
   rejectedStream=null;
   landing=target;[lat,lon]=toGeo(target.d);
   transportVelocity(nav,before,target);
   nav.x=x;nav.y=y;
   Object.assign(nav,rebaseView(before,target,nav));
   heightBias=walking?0:projected-alt;biasFullAt=Math.min(alt,REBASE_MIN_ALTITUDE);
   preserveFirstEye=true;
   // Prepare visible and approaching bands before the first draw.
   const propSources=props.setSite(landing,seed,ground.finalHeight,[x,y],preparedProps,alt);
   const useStaged=Object.values(propSources).every(source=>source==='worker');
   const propsDone=streamTrace?performance.now():0;
   if(swapMark)performance.mark(swapMark+(useStaged?':staged':':fallback'));
   const correction=heightBias, moving=Math.hypot(nav.vx,nav.vy)>.04;
   const oldX=Math.hypot(...worldToSite(before,relief(before.d,seed),priorEye).slice(0,2));
   render();
   if(qa)lastSwap={correction,moving,oldX,walking,projected,propSources,stagedProps:useStaged,stagePropsAvailable:!!preparedProps,stageAnchorMeters:Math.hypot(x,y),firstProps:props.counts().instances,priorView,nextView:lastView};
   if(streamTrace&&streamTrace.swaps.length<100)streamTrace.swaps.push({start:swapStart,propsDone,done:performance.now(),walking,oldX});
   if(swapMark)performance.mark(swapMark+':draw-submitted');
  },{budgeted:true,waitForProps:walking});
 }
 function scheduleMotion(){
  if(!paused&&!navFrame){lastNav=performance.now();navFrame=requestAnimationFrame(navTick);}
 }
 let forecastTime=0;
 function approachLocalSite(now){
  // Keep most of the streaming radius available after the handoff.
  const near=frame=>RADIUS*Math.hypot(...frame.d.map((v,i)=>v-landing.d[i]))<streamRadius(GLOBAL_EXIT)/4;
  const ready=ground.readyFor(landing,seed);
  if(alt-surfaceAt(globe.d)>=GLOBAL_EXIT){
   if(alt>=105000||!keys.has('control')||keys.has(' ')){
    if(pendingLanding&&Math.hypot(nav.vx,nav.vy)>.04){
     pendingLanding=null;ground.cancel();
    }
    return;
   }
   const usable=ready||pendingLanding?.tier===quality.value;
   if(usable&&now<forecastTime)return;
   forecastTime=now+250;
   const target=forecastEntry(globe,nav,keys,alt,surfaceAt);
   if(!target||usable&&near(target))return;
   landing=target;
   deferLanding({...terrainProjection(landing),eye:GLOBAL_EXIT});
   pendingLanding.begin();
   return;
  }
  const from=globe,keep=nav;
  // A late worker or a course change requires the exact site immediately.
  if(!ready||!near(from))setLanding(from.d);
  else globe=null;
  const [x,y,z]=worldToSite(landing,relief(landing.d,seed),scale(from.d,RADIUS+alt));
  [lat,lon]=toGeo(landing.d);nav=keep;settled=true;
  transportVelocity(nav,from,landing);
  Object.assign(nav,rebaseView(from,landing,nav),{x,y});
  alt=z-ground.heightAt(x,y);
 }
 horizon.addEventListener('change',()=>{nav.level=horizon.checked;if(isLocal())scheduleMotion();});
 function navTick(now){
  navFrame=0;
  if(paused||contextLost||gl.isContextLost()||!isLocal()||(!keys.size&&!needsMotion(nav)))return;
  const dt=clamp((now-lastNav)/1000,0,.05);
  lastNav=now;
  nav.level=horizon.checked;
  const motionStart=globe?null:{x:nav.x,y:nav.y,z:ground.heightAt(nav.x,nav.y)+clearance(),weight:ground.previousWeight()};
  alt=move(nav,keys,dt,alt,!!globe);
  if(globe){
   globe=advanceGlobe(globe,nav,alt);
   approachLocalSite(now);
  } else if(alt>GLOBAL_ENTER){
   const p=relativeToWorld(landing,relief(landing.d,seed),nav.x,nav.y,ground.heightAt(nav.x,nav.y)+clearance());
   ground.cancel();heightBias=0;rejectedStream=null;forecastTime=0;globe=landingFrame(unit(p));
   transportVelocity(nav,landing,globe);
   Object.assign(nav,rebaseView(landing,globe,nav));
   // Keep the eye on one sphere while coasting over different terrain.
   // In global flight and orbit alt is height above the mean radius.
   alt=Math.hypot(...p)-RADIUS;
   nav.x=0;nav.y=0;
  }
  render({motionStart:globe?null:motionStart});rebaseIfNeeded();
  navFrame=requestAnimationFrame(navTick);
 }
 window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return;
  const key=e.key.toLowerCase();
  // Held keys are sampled by navTick. A repeat after blur must not start a new press.
  if(e.repeat){
   if(isLocal()&&motionKeys.has(key))e.preventDefault();
   return;
  }
  if(key==='h'){document.body.classList.toggle('hud-hidden');return;}
  if(contextLost)return;
  if(key==='r'){reset();return;}
  if(key==='c'){startTour();return;}
  if(key==='escape'&&tour){endTour();return;}
  if(key==='escape'&&(e.target===canvas||document.body.classList.contains('hud-hidden'))){
   document.body.classList.remove('hud-hidden');
   panelToggle.focus();return;
  }
  if(key==='f'){(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});return;}
  if(key==='p'){
   if(flight||lastDirection!==null){startFlight();return;}
   paused=!paused;
   drag=null;
   lastNav=lastRender=performance.now();
   render();
   if(!paused&&isLocal()){
    // A replacement that finished during pause was discarded without moving the eye.
    rebaseIfNeeded();
    scheduleMotion();
   }
   return;
  }
  if(key==='o'&&isLocal()&&globe){
   pendingLanding=null;
   [lat,lon]=toGeo(globe.d);
   orbitAttitude={yaw:nav.yaw,pitch:nav.pitch,roll:nav.roll};
   ground.releaseSite();props.releaseSite();landing=globe=null;settled=false;lastDirection=null;stop();render();return;}
  if(key==='tab'&&!e.shiftKey&&canvasEngaged&&e.target===canvas&&(isLocal()||(!landing&&!flight&&!tour))){
   e.preventDefault();
   if(!isLocal())startFlight();
   else if(!globe){toggleContact(nav,alt);render();scheduleMotion();}
   return;
  }
  if(!isLocal()||!motionKeys.has(key))return;
  e.preventDefault();keys.add(key);scheduleMotion();
 });
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
 haltUpdates=()=>{
  pendingLanding=null;job++;lastDirection=null;flight=null;tour=null;
  cancelAnimationFrame(tourFrame);cancelAnimationFrame(navFrame);keys.clear();ground.cancel();
 };

 render();
 function idle(now){
  if(contextLost||gl.isContextLost())return;
  if(!paused&&!flight&&!tour&&!navFrame&&now-lastRender>15)render();
  idleFrame=requestAnimationFrame(idle);
 }
 if(!contextLost)idleFrame=requestAnimationFrame(idle);
} catch(error){if(document.documentElement.dataset.rendered!=='lost'){status.textContent=error.message;document.documentElement.dataset.rendered='error';console.error(error);}}
