'use strict';
const http=require('node:http'), fs=require('node:fs'),path=require('node:path');
const base=__dirname, mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(base,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(base+path.sep)||file.split(path.sep).some(v=>v.startsWith('.'))){res.writeHead(403);return res.end('Forbidden');}
    const type=mime[path.extname(file)];if(!type||!fs.statSync(file).isFile()){res.writeHead(404);return res.end('Not found');}
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT)||8080,'127.0.0.1',()=>console.log('棋语 → http://localhost:'+ (process.env.PORT||8080)));
