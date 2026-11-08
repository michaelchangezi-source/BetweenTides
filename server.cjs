const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const base=__dirname,port=Number(process.env.PORT)||4192;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.bin':'application/octet-stream','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.md':'text/plain; charset=utf-8'};
const server=http.createServer((req,res)=>{let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 if(pathname==='/__between_tides__'){res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({app:'between-tides',root:base}));return;}
 const file=path.resolve(base,'.'+(pathname==='/'?'/index.html':pathname));
 if(!file.startsWith(base+path.sep)||pathname.split('/').some(p=>p.startsWith('.')||['saves','tools','tests'].includes(p))){res.writeHead(403).end();return;}
 fs.readFile(file,(err,data)=>{if(err){res.writeHead(404).end('Not found');return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(data);});
});
const url=`http://127.0.0.1:${port}`;
function openGame(){if(process.argv.includes('--open'))require('node:child_process').spawn('powershell.exe',['-NoProfile','-Command',`Start-Process '${url}'`],{windowsHide:true,stdio:'ignore'}).on('error',()=>console.error('請在瀏覽器開啟：'+url));}
function failed(message){console.error(message+'\n'+url);process.exitCode=1;}
function reuseExisting(){
 const request=http.get(url+'/__between_tides__',{timeout:2000},response=>{let raw='';response.setEncoding('utf8');response.on('data',chunk=>{if(raw.length<16000)raw+=chunk;});response.on('end',()=>{let identity;try{identity=JSON.parse(raw);}catch{}
  if(response.statusCode===200&&identity?.app==='between-tides'&&typeof identity.root==='string'&&path.resolve(identity.root).toLowerCase()===base.toLowerCase()){console.log('遊戲已經運行，正在開啟原有遊戲。\n'+url);openGame();}
  else failed('連接埠正由其他程式或另一份遊戲使用。請先關閉該程式，或設定 PORT。');
 });});
 request.on('timeout',()=>request.destroy(new Error('timeout')));request.on('error',()=>failed('無法確認連接埠上的程式，未重用或停止它。'));
}
server.on('error',e=>{if(e.code==='EADDRINUSE')reuseExisting();else failed('啟動失敗：'+e.message);});
server.listen(port,'127.0.0.1',()=>{console.log('潮汐之間 / Between Tides\n'+url);openGame();});
