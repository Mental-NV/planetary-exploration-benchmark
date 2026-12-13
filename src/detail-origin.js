import {RADIUS} from './world.js';

// Integer blocks carry global identity; the GPU interpolates only the
// small meter-valued offset before adding the block to each lattice index.
export const DETAIL_BLOCK=8192;

export function detailOrigin(camera){
 const meters=camera.map(x=>x*RADIUS);
 const block=meters.map(x=>Math.floor(x/DETAIL_BLOCK));
 return {block,offset:meters.map((x,i)=>x-block[i]*DETAIL_BLOCK)};
}
