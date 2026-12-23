import {localWaterLevel,orbitalDatum,regionalWaterLevel} from './inland-water.js';
import {landingFrame} from './landing.js';
import {fromGeo,clamp,scale,add,unit,cross,RADIUS,dot,ORBIT_ALTITUDE} from './world.js';
export const EYE_HEIGHT=2;
export const GLOBAL_ENTER=23000,GLOBAL_EXIT=18000;
export const REBASE_MIN_ALTITUDE=30;
// Keep the entire correction at swap altitude, ease it out during approach,
// and never lower the eye into the rendered terrain.
export function terrainClearance(alt,correction,fullAt=REBASE_MIN_ALTITUDE){
 const t=clamp((alt-EYE_HEIGHT)/Math.max(.001,fullAt-EYE_HEIGHT),0,1);
 return Math.max(EYE_HEIGHT,alt+correction*t*t*(3-2*t));
}
// A mesh swap may leave a substantial correction on a steep slope. Do
// not let the exponential relaxation add a large uncommanded climb or fall.
export function settleTerrainBias(bias,dt){
 const step=Math.min(Math.abs(bias)*-Math.expm1(-1.6*dt),2*dt);
 return bias-Math.sign(bias)*step;
}
export function streamRetryClearance(current,projected){
 return current+Math.max(1,EYE_HEIGHT-projected+.1);
}
// Build closer to the eye in low flight, where sparse old triangles
// otherwise disagree with the replacement's fine surface.
export function streamRadius(alt){
 const t=clamp((alt-EYE_HEIGHT)/(REBASE_MIN_ALTITUDE-EYE_HEIGHT),0,1);
 // Keep the canopy on finer rings while individual trees resolve. Ease
 // back to the standard cruise radius above the forest approach.
 const cruise=clamp((alt-1000)/1500,0,1);
 const farRadius=1200+6400*cruise*cruise*(3-2*cruise);
 return 96+(farRadius-96)*t**2.5;
}
export const makeNavigation=()=>({x:0,y:0,yaw:Math.PI,pitch:.07,roll:0,grounded:true,speedScale:1,vx:0,vy:0,climb:0,spin:0,pitchRate:0,rollRate:0,landing:false,level:false});
export function move(nav,controls,dt,alt,wide=false){
 const walking=nav.grounded, speed=(walking?4.7:Math.max(7,Math.min(wide?220000:46000,alt*.28)))*nav.speedScale*(controls.has('shift')?2.3:1);
 const forward=(controls.has('w')||controls.has('arrowup')?1:0)-(controls.has('s')||controls.has('arrowdown')?1:0);
 const right=(controls.has('d')||controls.has('arrowright')?1:0)-(controls.has('a')||controls.has('arrowleft')?1:0);
 const norm=Math.max(1,Math.hypot(forward,right));
 const x=(Math.sin(nav.yaw)*forward+Math.cos(nav.yaw)*right)*speed/norm;
 const y=(Math.cos(nav.yaw)*forward-Math.sin(nav.yaw)*right)*speed/norm;
 // Integrate the exponential over the tick so a long first manual
 // frame carries the same momentum as several smaller frames.
 const blend=-Math.expm1(-dt*12),coast=blend/12;
 nav.x=(wide?0:nav.x)+x*dt+(nav.vx-x)*coast;
 nav.y=(wide?0:nav.y)+y*dt+(nav.vy-y)*coast;
 nav.vx+=(x-nav.vx)*blend;nav.vy+=(y-nav.vy)*blend;
 let vertical=(controls.has(' ')?1:0)-(controls.has('control')?1:0);
 // Takeover momentum decays on the same time scale as pilot thrust.
 nav.yaw+=nav.spin*coast;nav.spin*=1-blend;
 nav.pitch+=nav.pitchRate*coast;nav.pitchRate*=1-blend;
 nav.roll+=nav.rollRate*coast;nav.rollRate*=1-blend;
 alt+=nav.climb*coast;nav.climb*=1-blend;
 const bank=(controls.has('e')?1:0)-(controls.has('q')?1:0);
 if(!walking&&bank)nav.roll+=bank*dt;
 else if(nav.level||walking){
  nav.roll=Math.atan2(Math.sin(nav.roll),Math.cos(nav.roll))*Math.exp(-5*dt);
 }
 if(vertical)nav.landing=false;
 if(nav.landing)vertical=-1;
 if(vertical>0)nav.grounded=false;
 if(nav.grounded)return EYE_HEIGHT;
 const next=clamp(alt+vertical*(nav.landing?Math.max(.25,1.8*(alt-EYE_HEIGHT)):Math.max(5,alt*.28))*dt*(controls.has('shift')?2.3:1),EYE_HEIGHT,ORBIT_ALTITUDE);
 if(next===EYE_HEIGHT&&vertical<0){nav.grounded=true;nav.landing=false;nav.climb=0;}
 return next;
}
export function cameraLook(frame,yaw,pitch,roll=0){
 const tangent=add(scale(frame.east,Math.sin(yaw)),scale(frame.north,Math.cos(yaw)));
 const forward=unit(add(scale(tangent,Math.cos(pitch)),scale(frame.d,-Math.sin(pitch))));
 const right=unit(cross(tangent,frame.d));
 const up=unit(cross(right,forward));
 return {forward,right:add(scale(right,Math.cos(roll)),scale(up,Math.sin(roll))),up:add(scale(up,Math.cos(roll)),scale(right,-Math.sin(roll)))};
}
export function relativeToWorld(frame,centerHeight,x,y,z){
 return add(scale(frame.d,RADIUS+centerHeight+z),add(scale(frame.east,x),scale(frame.north,y)));
}

export function orbitalPick(observer,forward,right,up,lens,px,py,width,height,basin=null){
 const u=(px-width*.5)/height,v=(height*.5-py)/height;
 const ray=unit(add(forward,add(scale(right,u*lens),scale(up,v*lens))));
 const b=observer[0]*ray[0]+observer[1]*ray[1]+observer[2]*ray[2];
 const discriminant=b*b-(observer[0]**2+observer[1]**2+observer[2]**2)+1;
 if(discriminant<0)return null;
 const t=-b-Math.sqrt(discriminant);
 if(t<=0)return null;
 let candidate=unit(add(observer,scale(ray,t))),level=0;
 // A shallow ray can cross raised water before its sea-level hit on dry
 // terrain. Try the full regional level first, accepting only a wet hit.
 const atLevel=h=>{
  const radius=1+h/RADIUS;
  const hit=-b-Math.sqrt(discriminant+(radius-1)*(radius+1));
  return hit>0?unit(add(observer,scale(ray,hit))):null;
 };
 let trial=regionalWaterLevel(candidate,basin);
 if(trial>0&&localWaterLevel(candidate,basin)===0){
  for(let i=0;i<8;i++){
   const point=atLevel(trial);
   if(!point)break;
   const next=regionalWaterLevel(point,basin);
   // A first trial can overshoot the far bank on the next step. Hand
   // off to the normal pin solver only after the estimate settles.
   if(Math.abs(next-trial)<2&&localWaterLevel(point,basin)>0){
    candidate=point;level=trial;break;
   }
   if(next<=0||Math.abs(next-trial)<.1)break;
   trial=next;
  }
 }
 for(let i=0;i<12;i++){
  const next=orbitalDatum(candidate,basin);
  if(Math.abs(next-level)<.001)break;
  level=next;
  candidate=atLevel(level);
  if(!candidate)return null;
 }
 return candidate;
}

// Great-circle rotation in the instantaneous tangential plane. No lat/lon
// accumulation, so crossing a pole or the date line stays continuous.
export function sphericalStep(frame,x,y,alt){
 const extent=Math.hypot(x,y);if(extent===0)return frame.d;
 const direction=scale(add(scale(frame.east,x),scale(frame.north,y)),1/extent);
 const angle=extent/(RADIUS+Math.max(0,alt));
 return unit(add(scale(frame.d,Math.cos(angle)),scale(direction,Math.sin(angle))));
}
export function rebaseHeading(from,to,yaw){
 const direction=add(scale(from.east,Math.sin(yaw)),scale(from.north,Math.cos(yaw)));
 return Math.atan2(dot(direction,to.east),dot(direction,to.north));
}

// Recover all three angles relative to the replacement tangent frame.
// Heading projection alone preserves neither the old world pitch nor roll.
export function rebaseView(from,to,{yaw,pitch,roll}){
 const old=cameraLook(from,yaw,pitch,roll);
 const east=dot(old.forward,to.east),north=dot(old.forward,to.north);
 const horizontal=Math.hypot(east,north);
 const nextYaw=horizontal>1e-12?Math.atan2(east,north):rebaseHeading(from,to,yaw);
 const nextPitch=Math.atan2(-dot(old.forward,to.d),horizontal);
 const base=cameraLook(to,nextYaw,nextPitch);
 return {yaw:nextYaw,pitch:nextPitch,roll:Math.atan2(dot(old.right,base.up),dot(old.right,base.right))};
}

export function worldToSite(frame,centerHeight,world){
 const delta=add(world,scale(frame.d,-(RADIUS+centerHeight)));
 return [dot(delta,frame.east),dot(delta,frame.north),dot(delta,frame.d)];
}

// Inverse of orbitalPick in CSS pixels. Hide points occluded by the globe.
export function projectMarker(point,{worldCamera,f,r,up,lens},width,height){
 const delta=add(point,scale(worldCamera,-1)), z=dot(delta,f);
 if(z<=0||dot(delta,point)>1e-10)return null;
 const x=width*.5+dot(delta,r)*height/(lens*z);
 const y=height*.5-dot(delta,up)*height/(lens*z);
 return x>=0&&x<=width&&y>=0&&y<=height?[x,y]:null;
}
export function coordinateTarget(text){
 const parts=text.split(',').map(t=>t.trim());
 if(parts.length!==2||parts.some(p=>!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(p)))return null;
 const [lat,lon]=parts.map(Number);
 if(Math.abs(lat)>90||Math.abs(lon)>180)return null;
 return fromGeo(lat*Math.PI/180,lon*Math.PI/180);
}

// Apply the same shortest rotation to motion and steering on adjacent
// frames. Projecting the heading alone bends a diagonal great-circle path.
function transportTangent(v,from,to){
 return add(v,scale(add(from.d,to.d),-dot(v,to.d)/(1+dot(from.d,to.d))));
}
export function transportHeading(from,to,yaw){
 const v=add(scale(from.east,Math.sin(yaw)),scale(from.north,Math.cos(yaw)));
 const rotated=transportTangent(v,from,to);
 return Math.atan2(dot(rotated,to.east),dot(rotated,to.north));
}
export function transportVelocity(nav,from,to){
 const v=add(scale(from.east,nav.vx),scale(from.north,nav.vy));
 const rotated=transportTangent(v,from,to);
 nav.vx=dot(rotated,to.east);nav.vy=dot(rotated,to.north);
}

export function advanceGlobe(frame,nav,alt){
 const next=landingFrame(sphericalStep(frame,nav.x,nav.y,alt));
 transportVelocity(nav,frame,next);
 nav.yaw=transportHeading(frame,next,nav.yaw);
 nav.x=nav.y=0;
 return next;
}

// Forecast only the terrain origin. The real camera never follows this
// simulation. Include coasting, boost and the relief under the moving eye.
export function forecastEntry(frame,nav,controls,alt,surfaceAt){
 const trial={...nav};
 // At normal descent speed 105 km to 18 km takes about 6.3 s.
 for(let i=0;i<150;i++){
  alt=move(trial,controls,.05,alt,true);
  if(Math.hypot(trial.vx,trial.vy)<.04&&Math.hypot(trial.x,trial.y)<.01)return frame;
  frame=advanceGlobe(frame,trial,alt);
  if(alt<GLOBAL_EXIT+12000&&alt-surfaceAt(frame.d)<GLOBAL_EXIT)return frame;
 }
 return null;
}

export function toggleContact(nav,alt){
 if(nav.grounded){nav.grounded=false;return;}
 if(alt<200)nav.landing=!nav.landing;
}

export function needsMotion(nav){
 return nav.landing||Math.hypot(nav.vx,nav.vy)>.04||Math.abs(nav.climb)>.001||
  Math.hypot(nav.spin,nav.pitchRate,nav.rollRate)>.0001||((nav.grounded||nav.level)&&Math.abs(nav.roll)>.00001);
}
