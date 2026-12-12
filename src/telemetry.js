import {clamp,RADIUS} from './world.js';
export function localSolarTime(normal,sun){
 const longitude=Math.atan2(normal[2],normal[0]);
 const solarLongitude=Math.atan2(sun[2],sun[0]);
 return ((12+(longitude-solarLongitude)*12/Math.PI)%24+24)%24;
}
export function localClock(hours){
 const min=Math.round(hours*60)%1440;
 return String(Math.floor(min/60)).padStart(2,'0')+':'+String(min%60).padStart(2,'0');
}
export function densityRatio(camera){
 const seaLevel=Math.max(0,(Math.hypot(...camera)-1)*RADIUS);
 return Math.exp(-seaLevel/8500);
}
export function frameVelocity(previous,current,dt){
 if(!previous||dt<=0||dt>1)return 0;
 return clamp(Math.hypot(...current.map((x,i)=>x-previous[i]))*RADIUS/dt,0,RADIUS*10);
}
