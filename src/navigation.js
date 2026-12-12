import {clamp,scale,add,unit,cross,RADIUS} from './world.js';
export const SITE_LIMIT=12000;
export const EYE_HEIGHT=2;
export const makeNavigation=()=>({x:0,y:0,yaw:Math.PI,pitch:.07,roll:0,grounded:true,speedScale:1,vx:0,vy:0});
export function move(nav,controls,dt,alt){
 const walking=nav.grounded, speed=(walking?4.7:Math.max(7,Math.min(260,alt*.28)))*nav.speedScale*(controls.has('shift')?2.3:1);
 const forward=(controls.has('w')||controls.has('arrowup')?1:0)-(controls.has('s')||controls.has('arrowdown')?1:0);
 const right=(controls.has('d')||controls.has('arrowright')?1:0)-(controls.has('a')||controls.has('arrowleft')?1:0);
 const norm=Math.max(1,Math.hypot(forward,right));
 const x=(Math.sin(nav.yaw)*forward+Math.cos(nav.yaw)*right)*speed/norm;
 const y=(Math.cos(nav.yaw)*forward-Math.sin(nav.yaw)*right)*speed/norm;
 const blend=1-Math.exp(-dt*12);
 nav.vx+=(x-nav.vx)*blend;nav.vy+=(y-nav.vy)*blend;
 nav.x=clamp(nav.x+nav.vx*dt,-SITE_LIMIT,SITE_LIMIT);
 nav.y=clamp(nav.y+nav.vy*dt,-SITE_LIMIT,SITE_LIMIT);
 let vertical=(controls.has(' ')?1:0)-(controls.has('control')?1:0);
 if(!walking)nav.roll+=((controls.has('e')?1:0)-(controls.has('q')?1:0))*dt;
 if(vertical>0)nav.grounded=false;
 if(nav.grounded)return EYE_HEIGHT;
 const next=clamp(alt+vertical*Math.max(5,alt*.24)*dt,EYE_HEIGHT,4000);
 if(next===EYE_HEIGHT&&vertical<0){nav.grounded=true;nav.roll=0;}
 return next;
}
export function cameraLook(frame,yaw,pitch,roll=0){
 const tangent=add(scale(frame.east,Math.sin(yaw)),scale(frame.north,Math.cos(yaw)));
 const forward=unit(add(scale(tangent,Math.cos(pitch)),scale(frame.d,-Math.sin(pitch))));
 const right=unit(cross(forward,frame.d));
 const up=unit(cross(right,forward));
 return {forward,right:add(scale(right,Math.cos(roll)),scale(up,Math.sin(roll))),up:add(scale(up,Math.cos(roll)),scale(right,-Math.sin(roll)))};
}
export function relativeToWorld(frame,centerHeight,x,y,z){
 return add(scale(frame.d,RADIUS+centerHeight+z),add(scale(frame.east,x),scale(frame.north,y)));
}

export function orbitalPick(observer,forward,right,up,lens,px,py,width,height){
 const u=(px-width*.5)/height,v=(height*.5-py)/height;
 const ray=unit(add(forward,add(scale(right,u*lens),scale(up,v*lens))));
 const b=observer[0]*ray[0]+observer[1]*ray[1]+observer[2]*ray[2];
 const discriminant=b*b-(observer[0]**2+observer[1]**2+observer[2]**2)+1;
 if(discriminant<0)return null;
 const t=-b-Math.sqrt(discriminant);
 return t>0?unit(add(observer,scale(ray,t))):null;
}
