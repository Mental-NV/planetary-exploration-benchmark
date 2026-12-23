import {MESH_END,smoothRange} from './flight.js';
import {clamp,lerp,ORBIT_ALTITUDE,RADIUS,unit,add,scale,dot,cross} from './world.js';
import {localDirection,relief,landingFrame,landingPoint} from './landing.js';
import {findDestination,findMountainVista} from './destinations.js';
import {BIOMES} from './biomes.js';
import {basinForSeed,localWaterLevel,waterlineFor} from './inland-water.js';
import {transportHeading} from './navigation.js';

const ease=t=>t*t*(3-2*t);
export const TOUR_DURATION=104;
export function sunAtHour(hour){
 const angle=(hour-12)*Math.PI/12,c=Math.cos(angle),s=Math.sin(angle);
 return unit([.271*c+.617*s,.739,.617*c-.271*s]);
}
// With fixed solar declination, the sine of the polar circle's latitude
// equals the horizontal component of the unit sun direction.
const polarLimit=Math.sqrt(1-sunAtHour(12)[1]**2);
export function polarLight([,y]){
 return y>=polarLimit?'Polar day':y<=-polarLimit?'Polar night':null;
}
// Convert a location and requested sun elevation to the global sun-slider
// times. A polar location can have no crossing at the chosen elevation.
export function solarViewHours([x,y,z],target=.045){
 const a=.271*x+.617*z,b=.617*x-.271*z,c=.739*y;
 const span=Math.hypot(a,b),center=Math.atan2(b,a),sunLength=Math.hypot(.271,.739,.617);
 const hour=angle=>((12+12*angle/Math.PI)%24+24)%24;
 const edge=(target*sunLength-c)/span;
 if(!Number.isFinite(edge)||Math.abs(edge)>1)return {noon:hour(center),dawn:null,dusk:null};
 const reach=Math.acos(edge);
 return {noon:hour(center),dawn:hour(center-reach),dusk:hour(center+reach)};
}
export function localLightHour(direction,preset){
 const hours=solarViewHours(direction);
 if(preset==='noon')return hours.noon;
 if(polarLight(direction))return null;
 // On short days the sun may cross the horizon without reaching 2.6°.
 return hours.dawn===hours.dusk?solarViewHours(direction,0)[preset]:hours[preset];
}
export const TOUR_PHASES=Object.freeze([
 [0,'Planetrise'],[12,'Across the terminator'],[26,'Atmospheric entry'],
 [39,'Below the clouds'],[52,'Coastal survey'],[66,'Low over the sea'],
 [78,'Return to space'],[96,'Planet and moon']
]);

export function surveyTransect(frame,seed){
 const basin=basinForSeed(seed);
 let sea=null,peak=null;
 for(const radius of [400,1000,2200,4000,7600,11400]){
  for(let i=0;i<20;i++){
   const angle=i*Math.PI/10,x=Math.sin(angle)*radius,y=Math.cos(angle)*radius;
   const d=localDirection(frame,x,y),h=relief(d,seed,basin);
   if(!sea&&h<-9&&localWaterLevel(d,basin)===0&&waterlineFor(d,basin,h)<0)sea=[x,y];
   if(!peak||peak.height<h)peak={x,y,height:h};
  }
 }
 const {noon,dusk}=solarViewHours(frame.d,.05);
 const hasSunset=!polarLight(frame.d)&&dusk!==null;
 const sunset=hasSunset?(dusk<noon?dusk+24:dusk):noon+6;
 return {sea:sea??[390,230],ridge:peak?[peak.x*.26,peak.y*.26]:[-230,700],hasSea:!!sea,hasSunset,sunset};
}
export function localSurveyElapsed(t,transect){
 const [sx,sy]=transect.sea,[rx,ry]=transect.ridge;
 const sunset=transect.sunset??17.4;
 const target=[
  [0,0,0,ORBIT_ALTITUDE,Math.PI,23],
  [10,0,0,14_000_000,Math.PI,19.5],
  [21,0,0,850_000,Math.PI,15.2],
  [31,0,0,33_000,Math.PI,12],
  [43,rx*.36,ry*.36,1800,Math.PI-.22,12],
  [53,rx,ry,260,Math.PI-.51,12],
  [61,rx*.48,ry*.48,55,Math.PI-1.10,sunset-1],
  [70,sx,sy,7,Math.PI-1.7,sunset],
  [76,sx*.84,sy*.84,32,Math.PI-1.5,sunset+.8],
  [84,sx*.12,sy*.12,15_500,Math.PI-.12,18],
  [94,0,0,1_450_000,Math.PI,13],
  [104,0,0,ORBIT_ALTITUDE,Math.PI,12]
 ];
 t=clamp(t,0,TOUR_DURATION);
 const i=target.findIndex((k,n)=>n<target.length-1&&t<=target[n+1][0]);
 const lo=target[Math.max(0,i)],hi=target[Math.min(target.length-1,Math.max(1,i+1))];
 const mix=ease(clamp((t-lo[0])/(hi[0]-lo[0]),0,1));
 const alt=lerp(Math.log(lo[3]),Math.log(hi[3]),mix);
 const phase=TOUR_PHASES.reduce((a,k)=>t>=k[0]?k[1]:a,TOUR_PHASES[0][1]);
 return {x:lerp(lo[1],hi[1],mix),y:lerp(lo[2],hi[2],mix),alt:Math.exp(alt),yaw:lerp(lo[4],hi[4],mix),
   sunHours:lerp(lo[5],hi[5],mix),phase,hasSea:transect.hasSea};
}
export function tourDirection(initial,target,t){
 const f=ease(clamp(t/24,0,1))*(1-ease(clamp((t-95)/9,0,1)));
 return unit(add(scale(initial,1-f),scale(target,f)));
}

// A second route adds deliberately framed views while keeping the legacy
// coastal transect as a reference. Region changes happen in analytic-only
// space: the camera follows the same path on either side of a frame change.
export const CINEMATIC_DURATION=116;
const MOON=[-45,-8,-39]; // Same world-space position as orbit.glsl.
const smooth=t=>t*t*t*(t*(6*t-15)+10);
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const hourNear=(a,b)=>a+angleDelta(a*Math.PI/12,b*Math.PI/12)*12/Math.PI;
function rotate(a,b,t){
 const similarity=clamp(dot(a,b),-1,1);
 if(similarity>.999999)return unit(add(scale(a,1-t),scale(b,t)));
 const angle=Math.acos(similarity);
 const tangent=similarity<-.999999999
   ?unit(cross(a,Math.abs(a[1])<.9?[0,1,0]:[1,0,0]))
   :unit(add(b,scale(a,-similarity)));
 if(t===1)return b;
 return unit(add(scale(a,Math.cos(angle*t)),scale(tangent,Math.sin(angle*t))));
}
const heading=(frame,d)=>Math.atan2(dot(d,frame.east),dot(d,frame.north));
export function cinematicMoonDirection(){
 const far=scale(unit(MOON),-1);
 return unit(add(far,scale(unit(cross([0,1,0],far)),.31)));
}
function lunarLook(direction,alt){
 const observer=scale(direction,1+alt/RADIUS);
 const toPlanet=scale(direction,-1),toMoon=unit(add(MOON,scale(observer,-1)));
 const aim=rotate(toPlanet,toMoon,.46),frame=landingFrame(direction);
 return {yaw:Math.atan2(dot(aim,frame.east),dot(aim,frame.north)),pitch:Math.asin(clamp(-dot(aim,direction),-1,1))};
}
// A coastal biome only guarantees low land. Both shots must fit in the
// same local frame, so check the nearby water and light before committing.
function tourCoast(from,daylight,seed){
 const suitable=d=>{
  const tr=surveyTransect(landingFrame(d),seed);
  return tr.hasSea&&tr.hasSunset;
 };
 return findDestination(from,daylight,seed,BIOMES.coast,1536,suitable)
   ??findDestination(from,daylight,seed,BIOMES.coast,3072,suitable)
   ??findDestination(from,daylight,seed,BIOMES.coast);
}
// A coastal search can find open water kilometres from the starting
// point. Centre the final site on the beach itself so the seven-second
// approach at eye level crosses one shore at a manageable speed.
function beachPass(origin,seed){
 const frame=landingFrame(origin),tr=surveyTransect(frame,seed);
 if(!tr.hasSea||!tr.hasSunset)return {coast:origin,tr};
 const basin=basinForSeed(seed),inland=32,distance=192;
 const height=d=>relief(d,seed,basin);
 const ocean=d=>{
  const h=height(d);
  return h<0&&waterlineFor(d,basin,h)<0&&localWaterLevel(d,basin)===0;
 };
 // Look inland from the open water, favouring a sunset across the bay.
 const waterFrame=landingFrame(localDirection(frame,...tr.sea));
 const sunward=heading(waterFrame,sunAtHour(tr.sunset));
 let fallback;
 // Search either side of the light in roughly nine degree steps.
 for(let i=0;i<41;i++){
  const offset=(i%2?1:-1)*Math.ceil(i/2)*.15;
  const yaw=sunward+offset,dx=Math.sin(yaw),dy=Math.cos(yaw);
  const point=r=>localDirection(waterFrame,-r*dx,-r*dy);
  let sea=0;
  let land;
  for(const r of [200,550,1200,2400,4800,9000,16000,32000]){
   if(height(point(r))>0){land=r;break;}
   sea=r;
  }
  if(!land)continue;
  while(land-sea>.1){
   const mid=(land+sea)/2;
   if(height(point(mid))>0)land=mid;
   else sea=mid;
  }
  const coast=point(land+inland),near=landingFrame(coast);
  const {noon,dusk}=solarViewHours(coast,.05);
  if(dusk===null||polarLight(coast)||height(coast)<.5)continue;
  const along=r=>localDirection(near,r*dx,r*dy);
  if(height(along(distance))>-2)continue;
  let clear=true;
  for(let r=0;r<=distance;r+=4){
   if(r===inland)continue;
   const d=along(r);
   if(r<inland?height(d)<=localWaterLevel(d,basin):!ocean(d)){clear=false;break;}
  }
  if(!clear)continue;
  const sunset=dusk<noon?dusk+24:dusk;
  const route={coast,tr:{...tr,sunset,sea:[distance*dx,distance*dy]}};
  const sun=heading(near,sunAtHour(sunset));
  if([120,240,480].every(r=>ocean(localDirection(near,r*Math.sin(sun),r*Math.cos(sun)))))return route;
  fallback??=route;
 }
 return fallback??{coast:origin,tr};
}
export function cinematicPlan(initial,seed){
 const daylight=sunAtHour(12);
 const mountain=findMountainVista(initial,daylight,seed)?.direction;
 const forest=(findDestination(mountain??initial,daylight,seed,BIOMES.temperate)
   ??findDestination(mountain??initial,daylight,seed,BIOMES.tropical))?.direction;
 const origin=tourCoast(forest??initial,daylight,seed)?.direction??landingPoint(initial,seed);
 const {coast,tr}=beachPass(origin,seed);
 const sites={mountain:mountain??coast,forest:forest??coast,coast};
 const [sx,sy]=tr.hasSea?tr.sea:tr.ridge;
 const dawn=solarViewHours(sites.mountain,.035),woodLight=solarViewHours(sites.forest);
 const sunset=tr.sunset,coastFrame=landingFrame(coast);
 const sun=sunAtHour(sunset);
 const coastYaw=heading(coastFrame,sun);
 const dawnYaw=heading(landingFrame(sites.mountain),sunAtHour(dawn.dawn??dawn.noon-6));
 const seaYaw=tr.hasSea?Math.atan2(sx,sy):coastYaw;
 const wide=cinematicMoonDirection(),moonLook=lunarLook(wide,ORBIT_ALTITUDE);
 // [seconds, radial direction, AGL metres, tangent metres e/n, yaw,
 // pitch down, sun hour]. Local offsets are zero throughout region transfers.
 const m=sites.mountain,f=sites.forest,c=sites.coast;
 // Cloud layers follow mean radius. Convert the desired height to clearance
 // at this knot, keeping room for the subsequent glide over a tall ridge.
 const cloudX=-340,cloudY=1350;
 const below=relief(localDirection(landingFrame(m),cloudX,cloudY),seed);
 const cloudClearance=clamp(4500-Math.max(0,below),650,4000);
 const knots=[
  [0,initial,ORBIT_ALTITUDE,0,0,Math.PI,Math.PI/2,(dawn.dawn??dawn.noon-6)-4.5],
  [9,rotate(initial,m,.16),8_000_000,0,0,Math.PI,1.42,(dawn.dawn??dawn.noon-6)-3.4],
  [17,rotate(initial,m,.49),650_000,0,0,Math.PI,.51,(dawn.dawn??dawn.noon-6)-1.9],
  [24,m,460_000,0,0,dawnYaw,.31,(dawn.dawn??dawn.noon-6)-.2],
  [31,m,155_000,0,0,Math.PI,.48,dawn.noon-1.6],
  [39,m,20_000,0,0,Math.PI,.23,dawn.noon-1],
  [45,m,cloudClearance,cloudX,cloudY,Math.PI,.13,dawn.noon-.8],
  [53,m,230,-18,105,Math.PI+.18,.08,dawn.noon-.6],
  [59,m,190_000,0,0,Math.PI,.62,dawn.noon],
  [65,f,190_000,0,0,Math.PI,.81,woodLight.noon],
  [72,f,18,-18,230,Math.PI+.18,.14,woodLight.noon],
  [77,f,145,38,-190,Math.PI+.32,.23,woodLight.noon+.4],
  [82,f,180_000,0,0,Math.PI,.62,woodLight.noon+.8],
  [87,c,180_000,0,0,seaYaw,.68,sunset-2.8],
  [94,c,tr.hasSea?7:18,sx,sy,seaYaw,.11,sunset-1.4],
  [101,c,2,0,0,coastYaw,.02,sunset],
  [107,c,155_000,0,0,coastYaw,.45,sunset+.5],
  [113,rotate(c,wide,.87),12_000_000,0,0,moonLook.yaw,moonLook.pitch,sunset+1],
  [116,wide,ORBIT_ALTITUDE,0,0,moonLook.yaw,moonLook.pitch,solarViewHours(wide).noon],
 ];
 const scenes=[
  [0,'Planetrise',4],[9,'Orbital horizon',18],[21,'Orbital sunrise',24],[27,'Continental approach',32],
  [35,'Upper atmosphere',39],[41,'Cloud passage',45],[48,mountain?'Mountain glide':'Mountain unavailable · final site',53],
  [66,forest?'Forested valley':'Forest unavailable · final site',72],[88,tr.hasSea?'Low over the sea':'Sea pass unavailable · land survey',94],
  [96,tr.hasSunset?'Ground sunset':'Sunset unavailable · ground view',101],[102,'Ascent',106],[114,'Planet and moon',116],
 ];
 return {knots,scenes,sites,hasSea:tr.hasSea,hasMountain:!!mountain,hasForest:!!forest};
}
// Shape-preserving cubic Hermite interpolation. A common tangent at
// each intermediate knot carries motion through it, while a reversal or
// a flat transfer segment has zero slope to avoid crossing the ground.
function track(knots,n,t,channel){
 const value=i=>channel===2?Math.log(knots[i][2]):knots[i][channel];
 const slope=i=>(value(i+1)-value(i))/(knots[i+1][0]-knots[i][0]);
 const tangent=i=>{
  if(i===0||i===knots.length-1)return 0;
  const a=slope(i-1),b=slope(i);
  return a*b<=0?0:2*a*b/(a+b);
 };
 const start=knots[n-1][0],span=knots[n][0]-start,u=(t-start)/span;
 return lerp(value(n-1),value(n),ease(u))+
  span*u*(1-u)*((1-u)*tangent(n-1)-u*tangent(n));
}
export function cinematicElapsed(t,plan){
 t=clamp(t,0,CINEMATIC_DURATION);
 const n=plan.knots.findIndex((k,i)=>i>0&&t<=k[0]),a=plan.knots[n-1],b=plan.knots[n];
 const s=smooth((t-a[0])/(b[0]-a[0]));
 const direction=rotate(a[1],b[1],s),alt=Math.exp(track(plan.knots,n,t,2));
 const weatherKnots=[[0,0],[24,0],[35,.12],[40,.38],[46,.51],[49,.06],[52,0],[116,0]];
 const j=weatherKnots.findIndex((k,i)=>i>0&&t<=k[0]),w0=weatherKnots[j-1],w1=weatherKnots[j];
 const weather=lerp(w0[1],w1[1],smooth((t-w0[0])/(w1[0]-w0[0])));
 const phase=plan.scenes.reduce((p,k)=>t>=k[0]?k[1]:p,plan.scenes[0][1]);
 return {direction,alt,x:track(plan.knots,n,t,3),y:track(plan.knots,n,t,4),yaw:a[5]+angleDelta(a[5],b[5])*s,
   pitch:lerp(a[6],b[6],s),roll:Math.PI*.5*smooth(clamp((t-110)/6,0,1)),weather,sunHours:lerp(a[7],hourNear(a[7],b[7]),s),phase,
   region:t<62?'mountain':t<84.5?'forest':'coast',
   // Start the next site as soon as the preceding climb reaches the
   // high transfer knot. The local meshes are invisible at this height.
   prepareRegion:t<59?'mountain':t<82?'forest':'coast',hasSea:plan.hasSea};
}

// Differentiate the actual directed route, including its attenuated local
// offsets. A fixed interval makes takeover independent of display cadence.
export function tourMomentum(plan,t,frame,local){
 const dt=.001;
 const a=cinematicElapsed(Math.max(0,t-dt),plan),b=cinematicElapsed(t,plan);
 const shift=p=>1-smoothRange(MESH_END,30000,p.alt);
 const velocity=(axis,key)=>local?(b[key]*shift(b)-a[key]*shift(a))/dt:
  dot(add(b.direction,scale(a.direction,-1)),axis)*(RADIUS+b.alt)/dt;
 // Manual flight already transports heading as the tangent frame turns.
 // Measure the extra yaw in the destination frame to avoid turning twice.
 const priorYaw=local?a.yaw:transportHeading(landingFrame(a.direction),frame,a.yaw);
 return {vx:velocity(frame.east,'x'),vy:velocity(frame.north,'y'),
  climb:(b.alt-a.alt)/dt,spin:angleDelta(priorYaw,b.yaw)/dt,
  pitchRate:(b.pitch-a.pitch)/dt,rollRate:angleDelta(a.roll,b.roll)/dt};
}
