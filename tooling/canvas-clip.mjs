import {appendFile,writeFile} from 'node:fs/promises';

// Keep long captures out of the page heap. Stream chunks in recording order
// and wait for the final write before closing the page.
export async function recordCanvas(page,path){
 await writeFile(path,'',{flag:'wx'});
 await page.exposeFunction('writeChunk',chunk=>appendFile(path,Buffer.from(chunk,'base64')));
 const stop=await page.evaluateHandle(()=>{
  const stream=document.querySelector('#sky').captureStream(30);
  const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:4200000});
  let written=Promise.resolve();
  recorder.ondataavailable=e=>{
   if(e.data.size)written=written.then(()=>new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(e.data);
   })).then(chunk=>window.writeChunk(chunk));
  };
  recorder.start(1000);
  return ()=>new Promise(resolve=>{
   recorder.onstop=()=>{
    for(const track of stream.getTracks())track.stop();
    resolve(written);
   };
   recorder.stop();
  });
 });
 return async()=>{
  try{await stop.evaluate(finish=>finish());}finally{await stop.dispose();}
 };
}
