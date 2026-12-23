import {add,hash,scale} from './world.js';

export const groundCover=['grass','shrub','reed','flower','deadfall'];
const polar=(a,r,z)=>[r*Math.cos(a),r*Math.sin(a),z];

export function coverMesh(kind,tri){
 const rnd=(i,j)=>hash(i,j,711,108);
 if(kind==='deadfall'){
  const end=(x,i)=>[x,.062*Math.cos(i*Math.PI/4),.049+.062*Math.sin(i*Math.PI/4)];
  for(let i=0;i<8;i++){
   const a=end(-.5,i),b=end(-.5,i+1),c=end(.5,i),d=end(.5,i+1);
   const bark=scale([.32,.22,.14],.65+.65*rnd(i,4));
   tri(a,b,c,bark);tri(b,d,c,bark);
   tri(a,[-.5,0,.05],b,[.52,.38,.22]);
   tri(c,d,[.5,0,.05],[.45,.31,.16]);
  }
  tri([-.19,0,.1],[-.13,.01,.095],[-.07,.08,.23],[.27,.17,.08]);
  return;
 }
 if(kind==='shrub'){
  for(let i=0;i<9;i++){
   const a=i*2.39996,h=.32+.5*rnd(i,0),tip=polar(a,.18+.26*rnd(i,2),h);
   const leaf=scale([.23,.413,.136],.71+.46*rnd(i,5));
   tri([0,0,-.04],polar(a+1.57,.026,-.03),tip,[.27,.18,.09]);
   for(let j=0;j<7;j++){
    const p=scale(tip,.29+.108*j),b=a+(j%2?1:-1)*1.13;
    const q=add(p,polar(b,.25,.12));
    const mid=add(p,polar(b,.14,.098)),wide=polar(b+1.57,.066,0);
    tri(p,add(mid,wide),q,leaf);
    tri(p,q,add(mid,scale(wide,-1)),scale(leaf,.77));
   }
  }
  return;
 }
 const reed=kind==='reed',flower=kind==='flower';
 for(let i=0;i<(reed?12:19);i++){
  const a=i*2.39996,height=.33+.52*rnd(i,1);
  const root=polar(a,rnd(i,2)*(reed?.14:.24),-.065);
  const mid=add(root,polar(a,.07,height*.66));
  const tip=add(root,polar(a,reed?.11:.17+.42*rnd(i,4),height));
  const width=polar(a+1.57,reed?.016:.024,0);
  const green=scale(reed?[.39,.45,.16]:[.34,.476,.16],.68+.54*rnd(i,7));
  const a0=add(root,width),b0=add(root,scale(width,-1)),c=add(mid,width),d=add(mid,scale(width,-1));
  tri(a0,b0,c,scale(green,.74));tri(c,b0,d,green);tri(c,d,tip,scale(green,1.14));
  if(reed&&i%3===0){
   const head=add(tip,[0,0,.12]),brown=[.47,.31,.14];
   for(let j=0;j<4;j++){
    const side=polar(j*Math.PI/2,.016,0),next=polar((j+1)*Math.PI/2,.016,0);
    tri(add(tip,side),add(tip,next),add(head,side),brown);
    tri(add(tip,next),add(head,next),add(head,side),brown);
    tri(add(head,side),add(head,next),add(head,[0,0,.026]),scale(brown,1.3));
    tri(add(tip,side),add(tip,[0,0,-.035]),add(tip,next),brown);
   }
  }
  if(flower&&i%3===0)for(let k=0;k<5;k++){
   const angle=k*2*Math.PI/5;
   tri(tip,add(tip,polar(angle-.51,.067,.037)),add(tip,polar(angle+.51,.067,.037)),
       i%2?[.75,.51,.89]:[.98,.74,.24]);
  }
 }
}
