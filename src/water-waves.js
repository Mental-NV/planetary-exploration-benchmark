import {RADIUS} from './world.js';

// Three crossing waves in planet-fixed Cartesian metres. Match the GPU's
// float32 wave vectors before reducing the camera's phase on the CPU.
export const WATER_WAVE_VECTORS=Object.freeze([
 .41,.27,.18,
 -.65,1.31,.37,
 2.77,.84,-.93
].map(Math.fround));
const rates=[2.35,-3.8,5.25];
const tau=2*Math.PI;

export function waterWavePhases(camera,seconds){
 return rates.map((rate,i)=>{
  const j=i*3;
  const phase=RADIUS*(camera[0]*WATER_WAVE_VECTORS[j]+
   camera[1]*WATER_WAVE_VECTORS[j+1]+camera[2]*WATER_WAVE_VECTORS[j+2])+seconds*rate;
  return phase%tau;
 });
}
