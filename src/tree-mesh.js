import {add,cross,hash,scale,unit} from './world.js';

const mature=['conifer','pine','broadleaf','palm'];
export const canopy=[...mature,'windPine'];
export const saplings=['youngFir','youngBroadleaf'];
// Preserve existing mesh seeds when adding new canopy forms.
export const trees=[...mature,...saplings,'windPine'];
const radial=(a,r,z)=>[Math.cos(a)*r,Math.sin(a)*r,z];
const wood=[.31,.203,.127];
const goldenAngle=2.39996323;

// Trunks, primary limbs and crown masses persist at all distances. The
// supplementary mesh supplies roots, twigs and leaf sprays nearby.
export function treeMesh(kind,tri,detail){
 const species=trees.indexOf(kind),rnd=(i,j)=>hash(i,j,species,193);
 if(kind==='youngBroadleaf')kind='broadleaf';
 if(kind==='youngFir')kind='conifer';
 const branch=(start,end,r,s,sides=3)=>{
  const axis=unit(add(end,scale(start,-1)));
  const u=unit(cross(axis,Math.abs(axis[2])>.8?[1,0,0]:[0,0,1])),v=cross(axis,u);
  const ring=(point,radius,i)=>{
   const a=2*Math.PI*i/sides;
   return add(point,add(scale(u,radius*Math.cos(a)),scale(v,radius*Math.sin(a))));
  };
  for(let i=0;i<sides;i++){
   const a=ring(start,r,i),b=ring(start,r,i+1),c=ring(end,s,i),d=ring(end,s,i+1);
   const color=scale(wood,.79+.33*rnd(i,87));
   tri(a,b,c,color);tri(b,d,c,color);
  }
 };
 const swept=kind==='windPine';
 // Positive X points downwind. Retain the upright root collar and
 // progressively bend the leader. Both meshes follow the same bole.
 const axis=z=>[swept?.17*Math.max(0,z-.115)+.36*Math.max(0,z-.52):0,0,z];
 if(!detail){
  const palm=kind==='palm',tip=palm?.79:kind==='broadleaf'?.64:.97;
  branch([0,0,-.045],[0,0,.115],palm?.022:.032,palm?.015:.022,8);
  if(swept){
   branch(axis(.115),axis(.52),.022,.013,8);
   branch(axis(.52),axis(tip),.013,.0035,8);
  }else branch([0,0,.115],[0,0,tip],palm?.015:.022,palm?.011:.0035,8);
 }else{
  for(let i=0;i<6;i++){
   const a=goldenAngle*i;
   branch(radial(a,.013,.043),radial(a,.057+.047*rnd(i,29),-.068),.015,.004,4);
  }
 }
 if(kind==='palm'){
  for(let i=0;i<13;i++){
   const a=i*goldenAngle,z=.72+.12*rnd(i,1),len=.22+.14*rnd(i,2);
   const frond=t=>radial(a,len*t,.78+t*(z-.78)+.13*Math.sin(Math.PI*t));
   const width=t=>radial(a+1.57,.026*Math.sin(Math.PI*t),0);
   for(let j=0;j<5;j++){
    const t=j/5,u=(j+1)/5;
    for(const side of [-1,1]){
     const leaf=scale([.27,.50,.14],.65+.37*rnd(i,j));
     if(!detail)tri(frond(t),add(frond(u),scale(width(u),side)),frond(u),leaf);
     if(!detail)tri(frond(t),add(frond(t),scale(width(t),side)),add(frond(u),scale(width(u),side)),leaf);
     if(detail)for(let k=0;k<3;k++){
      const s=t+k/15;
      const tip=add(frond(s+.07),add(scale(width(s),side*2.7),[0,0,-.048]));
      tri(frond(s),tip,frond(s+.052),leaf);
     }
    }
   }
  }
  return;
 }
 if(kind==='broadleaf'){
  for(let i=0;i<10;i++){
   const a=i*goldenAngle,z=.55+i*.034;
   const tip=radial(a,.22-.012*i+.05*rnd(i,0),z);
   const fork=radial(a-.32,.095,z-.165);
   const green=scale([.26,.46,.15],.69+.38*rnd(i,7));
   if(!detail){
    branch([0,0,z*.51],fork,.016,.009);
    branch(fork,tip,.01,.004);
   }
   for(let j=0;j<6;j++){
    const b=j*Math.PI/3,r=.14+.06*rnd(i,j+1);
    const p=add(tip,radial(b,r,.012)),q=add(tip,radial(b+Math.PI/3,.14+.06*rnd(i,(j+1)%6+1),.012));
    if(!detail){
     tri(p,q,add(tip,[0,0,.115]),green);
     tri(q,p,add(tip,[0,0,-.084]),scale(green,.77));
    }else{
     branch(fork,p,.004,.001);
     for(let k=0;k<9;k++){
      const angle=k*goldenAngle+b;
      const bud=add(p,radial(angle,.04*rnd(i+j,k),.12*(rnd(i+k,j)-.5)));
      const leaf=scale(green,.77+.69*rnd(i+j,k));
      // Anchor every spray at the end of the twig. Only the two
      // outside corners follow the randomized bud offset.
      tri(p,add(bud,radial(angle-.78,.067,.028)),add(bud,radial(angle+.78,.067,.052)),leaf);
     }
    }
   }
  }
  return;
 }
 // Spruce has a low skirt of hanging boughs. Pine leaves a longer
 // exposed bole and carries its needles in rising sprays.
 const pine=kind==='pine'||swept,count=pine?24:33;
 for(let i=0;i<count;i++){
  const t=i/count,a=i*goldenAngle+.37*rnd(i,2);
  const z=(pine?.37:.16)+(pine?.56:.78)*t;
  const start=axis(z);
  if(swept&&Math.cos(a)<-.54){
   // Exposed dead stubs persist beyond the near twig pass.
   if(!detail)branch(start,add(start,radial(a,.045+.066*rnd(i,3),.038)),.008,.003);
   continue;
  }
  const r=(.74+.45*rnd(i,8))*(pine?.23-.13*t:.248-.205*t)*(swept?.96+.51*Math.cos(a):1);
  const rise=swept?.016+.091*rnd(i,5):pine?.074+.084*rnd(i,5):-.065+.108*t;
  const point=(angle,d,h)=>add(start,radial(angle,d,h));
  const end=point(a,r,rise);
  const green=scale(pine?[.23,.37,.18]:[.14,.33,.193],.68+.46*rnd(i,6)+.19*t);
  if(!detail){
   // Each bough has a distinct ridge and two irregular hanging sides.
   const ridge=point(a,.51*r,.046+.64*rise);
   const tip=add(end,[0,0,.023]);
   for(const side of [-1,1]){
    const flap=point(a+side*.49,r*.73,rise*.66-.024);
    tri(start,flap,ridge,scale(green,.8));tri(ridge,flap,tip,green);
    tri(start,tip,flap,scale(green,.64));
   }
  }else{
   branch(start,end,.008,.0018);
   for(let j=0;j<8;j++){
    const f=.24+j*.092,side=j%2?1:-1;
    const root=point(a,f*r,rise*f);
    const angle=a+side*(.56+.61*rnd(i,j+7));
    const shoot=add(root,radial(angle,.042+r*(1.-f)*.42,pine?.054:-.036));
    const leaf=scale(green,.87+.4*rnd(i,j+9));
    const spur=add(root,radial(a+side*.11,.044,.036));
    tri(root,shoot,spur,leaf);
    tri(spur,shoot,add(shoot,radial(angle+.61,.036,.035)),leaf);
    tri(spur,shoot,add(shoot,radial(angle-.72,.036,-.02)),scale(leaf,.74));
   }
  }
 }
}
