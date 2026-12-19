// Pull only the public edition. Never publish an empty replacement after a failed read.
import {readFile,writeFile,appendFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const url='https://shenzhen-daofa.curvedcroissant2.chatgpt.site/api/daily';
const daily='web/daily.json';
const date=/^\d{4}-\d{2}-\d{2}$/;
const isLink=raw=>{const u = new URL(raw); return ['https:','http:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password};
function check(feed) {
 if(feed.degraded||!Array.isArray(feed.days)||!feed.days.length||!date.test(feed.today)) throw Error('No verified feed');
 for(const day of feed.days){
   if(!date.test(day.day)||!Array.isArray(day.items))throw Error('Bad edition');
   for(const e of day.items){
     if(!/^[a-z0-9-]{2,100}$/.test(e.id)||!['教师','学生','师生'].includes(e.who)||!isLink(e.url)||(e.extra&&!isLink(e.extra)))throw Error('Bad entry');
     if(![e.title,e.host,e.summary,e.scope,e.type].every(x=>typeof x==='string'&&x))throw Error('Missing details');
     if(e.deadline!==null&&!date.test(e.deadline))throw Error('Invalid date')
   }
 }
 return feed;
}
export function merge(base,current){
 check(current);check(base);
 const map=new Map(base.days.map(d=>[d.day,d]));
 for(const d of current.days){
   const previous=map.get(d.day);
   const byId=new Map((previous?.items||[]).map(e=>[e.id,e]));
   for(const e of d.items)byId.set(e.id,e);
   map.set(d.day,{...d,items:[...byId.values()]});
 }
 return {...current, days:[...map.values()].sort((a,b)=>b.day.localeCompare(a.day))};
}
async function readWeb(){
 // Use the preinstalled Chrome browser, without credentials or additional headers.
 const {stdout}=await promisify(execFile)(process.env.BROWSER_PATH||'google-chrome',
   ['--headless','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--dump-dom',url],
   {timeout:45000,maxBuffer:40*1024*1024,windowsHide:true});
 const raw=stdout.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i)?.[1];
 if(!raw)throw Error('Public edition unavailable');
 return check(JSON.parse(raw.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')));
}
if(process.argv[1]?.endsWith('sync.mjs')){
 const base=check(JSON.parse(await readFile(daily,'utf8')));
 let next=base;
 try{
   const publicData=await readWeb();
   next=merge(base,publicData);
   console.log('Verified public edition:', next.days[0].day,'days',next.days.length,'notices',next.days.flatMap(d=>d.items).length);
 }catch(err){
   console.warn('::warning::Could not confirm public edition. Keeping the complete local archive.',err.code||err.name);
   if(process.env.GITHUB_EVENT_NAME==='schedule')process.exitCode=1;
 }
 const changed=JSON.stringify(base.days)!==JSON.stringify(next.days);
 if(changed)await writeFile(daily,JSON.stringify(next)+'\n','utf8');
 if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'changed='+changed+'\n');
}
