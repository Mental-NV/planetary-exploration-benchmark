import http from 'node:http';
import fs from 'node:fs/promises';
import {resolve, sep, extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('.',import.meta.url));
const port=Number(process.env.PORT ?? 4173);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.glsl':'text/plain; charset=utf-8'};
http.createServer(async(req,res)=>{
  try {
    const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=resolve(root,'.'+(name==='/'?'/index.html':name));
    if (!file.startsWith(resolve(root)+sep)||!types[extname(file)]) {res.writeHead(404).end();return;}
    const bytes=await fs.readFile(file); res.writeHead(200,{'content-type':types[extname(file)]}).end(bytes);
  } catch { if(!res.headersSent)res.writeHead(404);res.end(); }
}).listen(port,'127.0.0.1',()=>console.log('Planet demo at http://127.0.0.1:'+port));
