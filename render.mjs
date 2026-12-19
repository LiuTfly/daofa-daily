import {cp, readFile, writeFile} from 'node:fs/promises';
await cp('web','_output',{recursive:true});
const feed=JSON.parse(await readFile('web/daily.json','utf8'));
const esc=t=>String(t||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const plain=feed.days.map(d=>'<section><h2>'+esc(d.day)+' · '+(d.partial?'部分来源待核实':d.items.length?d.items.length+' 条收录':'当天没有新增赛事')+'</h2>'+d.items.map(e=>
  '<article class="card panel"><div class="meta">'+esc(e.who)+' · '+esc(e.scope)+' · '+esc(e.type)+'</div><h3>'+esc(e.title)+'</h3><p>'+esc(e.summary)+'</p><p>'+esc(e.host)+'</p><p>'+esc(e.deadline?e.deadline+' 截止':'')+' '+esc(e.note)+' '+esc(e.award)+'</p><a href="'+esc(e.url)+'" target="_blank" rel="noopener noreferrer">查看原文</a></article>'
).join('')+'</section>').join('');
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#087365"><title>道法晨报 · 深圳初中道德与法治赛事速递</title><link rel="icon" href="./favicon.svg"><style>'+await readFile('web/reader.css','utf8')+'</style></head><body><div id="app"><main class="wrap plain"><h1>深圳道法赛事速递</h1><p>按收录日期排列，含往期活动，报名前请核对截止日期。</p>'+plain+'</main></div><script id="edition" type="application/json">'+JSON.stringify(feed).replaceAll('<','\\u003c')+'</script><script defer src="./reader.js"></script></body></html>';
await writeFile('_output/index.html',html);
console.log('Published archive contains',feed.days.length,'day(s),',feed.days.flatMap(d=>d.items).length,'notices');
