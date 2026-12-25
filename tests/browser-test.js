// 画面の確認。npm i --no-save playwright のあとに動かす
const{chromium}=require('playwright'),path=require('path'),assert=require('assert');
(async()=>{const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});try{
 const url='file://'+path.resolve(__dirname,'../index.html'),bad=[];
 const page=async(u=url,w=1280)=>{const p=await(await b.newContext({viewport:{width:w,height:860}})).newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>bad.push(e.message));await p.goto(u);await p.waitForSelector('#picks button');return p};
 const p=await page(),px=()=>p.evaluate(()=>[...document.getElementById('cv').getContext('2d').getImageData(0,0,16,16).data].join()),done=()=>p.waitForFunction(()=>document.getElementById('run').textContent.includes('もう一度'));
 const blank=await px();await p.click('#step');assert.notEqual(await px(),blank,'1行進むと点が灯る');await p.click('#back');assert.equal(await px(),blank,'1行戻ると消える');
 const pic={};for(const m of['e','r']){await p.click(`[data-m=${m}]`);for(const id of['smile','line','weave','heart','flower']){await p.click(`[data-id=${id}]`);await p.fill('#spd','5');await p.click('#run');await done();if(m==='e')pic[id]=await px();else assert.equal(await px(),pic[id],id+' の絵がそろう')}}
 await p.click('[data-m=e]');await p.click('[data-id=smile]');await p.click('#t-cmp');assert.ok(await p.locator('.cr').count()>5,'見くらべが並ぶ');await p.click('#conv');await p.click('#run');await done();assert.equal(await px(),pic.smile,'書きかえても同じ絵');
 const code='# とどけ <b>&\n  li t0, 9\n  sw t0, SCREEN(zero)';await p.fill('#ta',code);await p.click('#share');await p.waitForFunction(()=>document.getElementById('lnk').value.startsWith('https'));
 const link=await p.inputValue('#lnk'),q=await page(url+link.slice(link.indexOf('#')));await q.waitForSelector('[data-id=gift][aria-pressed=true]');assert.equal(await q.inputValue('#ta'),code,'共有リンクでコードが届く');
 for(const w of[375,720,1100]){const r=await page(url,w);assert.equal(await r.evaluate(()=>document.documentElement.scrollWidth),w,`幅${w}ではみ出さない`)}
 assert.deepEqual(bad,[],'ページのエラー');console.log('画面の確認はすべて成功')}finally{await b.close()}})().catch(e=>{console.error(e.message);process.exit(1)});
