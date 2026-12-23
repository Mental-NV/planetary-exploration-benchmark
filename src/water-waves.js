import {RADIUS} from './world.js';
import {smoothRange} from './flight.js';

// Three crossing waves in planet-fixed Cartesian metres. Match the GPU's
// float32 wave vectors before reducing the camera's phase on the CPU.
export const WATER_WAVE_VECTORS=Object.freeze([
 .41,.27,.18,
 -.65,1.31,.37,
 2.77,.84,-.93
].map(Math.fround));
const rates=[2.35,-3.8,5.25];
export const SWELL_VECTORS=Object.freeze([
 .043,.061,-.076,
 .114,-.036,-.104,
 -.054,.153,-.15
].map(Math.fround));
const swellRates=[-.99,-1.25,-1.47];
export const SWELL_CELLS=144;
const tau=2*Math.PI;

function phases(camera,seconds,vectors,frequencies){
 return frequencies.map((rate,i)=>{
  const j=i*3;
  const phase=RADIUS*(camera[0]*vectors[j]+
   camera[1]*vectors[j+1]+camera[2]*vectors[j+2])+seconds*rate;
  return phase%tau;
 });
}
export const waterWavePhases=(camera,seconds)=>phases(camera,seconds,WATER_WAVE_VECTORS,rates);
export const swellPhases=(camera,seconds)=>phases(camera,seconds,SWELL_VECTORS,swellRates);

// Keep the extra mesh out of lakes, rivers and shallow water. The
// deepest generated lake is 118 m. Shorebreak is shaded on the mean mesh.
export function swellHeight(eye,waterline,waves){
 return 1.32*waves*smoothRange(150,310,-waterline)*
  smoothRange(1,1.9,eye)*(1-smoothRange(36,120,eye));
}
