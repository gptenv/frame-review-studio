import {createServer} from 'node:http';
import worker from './worker.mjs';
createServer(async(req,res)=>{
  const chunks=[]; for await (const c of req) chunks.push(c);
  const response=await worker.fetch(new Request(`http://localhost:8787${req.url}`,{method:req.method,headers:req.headers,...(chunks.length ? {body:Buffer.concat(chunks)} : {})}));
  res.writeHead(response.status,Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer()));
}).listen(Number(process.env.PORT || 8787),'127.0.0.1',()=>console.log(`Studio at http://127.0.0.1:${process.env.PORT || 8787}`));
