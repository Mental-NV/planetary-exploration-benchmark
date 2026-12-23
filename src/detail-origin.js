import {RADIUS} from './world.js';

// Integer blocks carry global identity; the GPU interpolates only the
// small meter-valued offset before adding the block to each lattice index.
export const DETAIL_BLOCK=8192;

export function detailOrigin(camera){
 const meters=camera.map(x=>x*RADIUS);
 const block=meters.map(x=>Math.floor(x/DETAIL_BLOCK));
 return {block,offset:meters.map((x,i)=>x-block[i]*DETAIL_BLOCK)};
}

// Project loose surface material onto the mean sphere. Carry the nearest
// 64 m multiple as integer metres, keeping sub-centimetre derivatives
// independent of both eye altitude and the height of replacement triangles.
export function soilOrigin(camera){
 const radius=Math.hypot(...camera);
 const meters=camera.map(x=>x*RADIUS/radius);
 const anchor=meters.map(x=>Math.round(x/64)*64);
 return {anchor,offset:meters.map((x,i)=>x-anchor[i])};
}
