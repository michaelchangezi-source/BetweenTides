import {readdir,readFile,access} from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const base=path.resolve(import.meta.dirname||path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/,'$1')),'..');
const files=(await readdir(base)).filter(f=>/\.(js|cjs)$/.test(f));let imports=0;
for(const file of files){const result=spawnSync(process.execPath,['--check',path.join(base,file)],{encoding:'utf8'});if(result.status!==0)throw Error(file+': '+result.stderr);const raw=await readFile(path.join(base,file),'utf8');for(const m of raw.matchAll(/(?:from\s*|import\s*\()\s*['"](\.\/[^'"]+)['"]/g)){await access(path.resolve(base,m[1]));imports++;}}
const html=await readFile(path.join(base,'index.html'),'utf8'),game=await readFile(path.join(base,'island-game.js'),'utf8');
for(const m of game.matchAll(/\$\('([^']+)'\)/g))if(!html.includes('id="'+m[1]+'"'))throw Error('Missing UI target: '+m[1]);
for(const f of ['character-body-editor.html','assets/body/activity-body.bin','assets/characters/male-adult-09.glb','assets/characters/female-adult-03.glb','vendor/three.module.js'])await access(path.join(base,f));
const launcher=await readFile(path.join(base,'開始遊戲.cmd'));
if(launcher[0]===0xef||/[^\r]\n/.test(launcher.toString('utf8')))throw Error('Windows launcher must use CRLF without a UTF-8 BOM.');
const natureBase=path.join(base,'assets/nature'),manifest=JSON.parse(await readFile(path.join(natureBase,'manifest.json'),'utf8'));
const upstream=JSON.parse(await readFile(path.join(base,'UPSTREAM-MANIFEST.json'),'utf8'));
for(const [file,original]of Object.entries(upstream.copiedModules)){const expected=upstream.localPatches?.[file]?.sha256||original,hash=createHash('sha256').update(await readFile(path.join(base,file))).digest('hex');if(hash!==expected)throw Error('Source module integrity: '+file);}
for(const [file,sha]of Object.entries(manifest.files)){const data=await readFile(path.join(natureBase,file));if(createHash('sha256').update(data).digest('hex')!==sha)throw Error('Nature asset integrity: '+file);}
for(const name of ['fern_02','grass_bermuda_01','rock_07']){const folder=path.join(natureBase,name),gltf=JSON.parse(await readFile(path.join(folder,name+'.gltf'),'utf8'));for(const item of [...gltf.buffers,...gltf.images])if(item.uri)await access(path.join(folder,item.uri));}
console.log(`${files.length} JS files parse; ${imports} imports resolve; UI, launchers, bodies and ${Object.keys(manifest.files).length} nature assets verified.`);
