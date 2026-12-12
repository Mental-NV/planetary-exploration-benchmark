export const PRESETS=Object.freeze({
 low:{scale:.64,cap:1,cloud:6,air:6,volume:.46},
 medium:{scale:.83,cap:1.15,cloud:9,air:9,volume:.53},
 high:{scale:1,cap:1.5,cloud:12,air:12,volume:.66},
 ultra:{scale:1.2,cap:1.65,cloud:20,air:20,volume:.82}
});
export function resolution(w,h,dpr,preset){
 const density=Math.min(Math.min(dpr,preset.cap)*preset.scale,2560/Math.max(1,w),1440/Math.max(1,h));
 return [Math.max(1,Math.floor(w*density)),Math.max(1,Math.floor(h*density))];
}
export function percentile(values,p){
 if(!values.length)return null;
 const ordered=[...values].sort((a,b)=>a-b);
 return ordered[Math.min(ordered.length-1,Math.max(0,Math.ceil(p*ordered.length)-1))];
}
