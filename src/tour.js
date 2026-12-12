import {clamp,lerp,ORBIT_ALTITUDE,unit,add,scale,dot} from './world.js';
import {localDirection,relief} from './landing.js';

const ease=t=>t*t*(3-2*t);
export const TOUR_DURATION=104;
export function sunAtHour(hour){
 const angle=(hour-12)*Math.PI/12,c=Math.cos(angle),s=Math.sin(angle);
 return unit([.271*c+.617*s,.739,.617*c-.271*s]);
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
function sunsetHour(direction){
 const t=solarViewHours(direction,.05);
 return t.dusk===null?t.noon+6:t.dusk<t.noon?t.dusk+24:t.dusk;
}
export const TOUR_PHASES=Object.freeze([
 [0,'Planetrise'],[12,'Across the terminator'],[26,'Atmospheric entry'],
 [39,'Below the clouds'],[52,'Coastal survey'],[66,'Low over the sea'],
 [78,'Return to space'],[96,'Planet and moon']
]);

export function surveyTransect(frame,seed){
 let sea=null,peak=null;
 for(const radius of [400,1000,2200,4000,7600,11400]){
  for(let i=0;i<20;i++){
   const angle=i*Math.PI/10,x=Math.sin(angle)*radius,y=Math.cos(angle)*radius;
   const h=relief(localDirection(frame,x,y),seed);
   if(!sea&&h<-9)sea=[x,y];
   if(!peak||peak.height<h)peak={x,y,height:h};
  }
 }
 return {sea:sea??[390,230],ridge:peak?[peak.x*.26,peak.y*.26]:[-230,700],hasSea:!!sea,sunset:sunsetHour(frame.d)};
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
