// 命令の読み取り・実行・巻き戻し・書きかえの確認
const A=require('../core.js');
let n=0,ng=0;const check=(ok,msg)=>{n++;if(!ok&&ng++<5)console.error('NG',msg)};
const run=(src,rv,max=3e4)=>{const p=A.assemble(src,rv);if(p.err.length)return{err:p.err.map(e=>e.line+1+':'+e.t)};const m=A.machine(p),snd=[];let i=0;
 while(i<max&&A.step(m)){i++;const h=m.hist.at(-1);if(h.snd)snd.push([h.snd.n,h.snd.ms]);const t=A.told(h);if(!t||/undefined|NaN|null/.test(t))check(false,'説明がおかしい: '+t)}
 return{m,i,p,snd,scr:m.mem.slice(256).join(),fail:m.fail}};
const same=(a,b)=>!a.err&&!b.err&&a.scr===b.scr&&JSON.stringify(a.snd)===JSON.stringify(b.snd);

// 見本: やさしい命令、手書きのRISC-V、書きかえたRISC-Vが同じ絵と音になり、最初まで巻き戻せる
for(const[id,,,src]of A.EASY_SAMPLES){const lim=id==='run'?600:3e4,e=run(src,false,lim),r=run(A.RV_SAMPLES[id],true,lim),t=run(A.toRV(e.p),true,lim);
 check(!r.err&&!r.fail&&!t.err&&!t.fail,id+' がRISC-Vで動かない');if(id!=='run')check(same(e,r)&&same(e,t),id+' の結果がそろわない');
 for(const q of[e,r,t]){while(A.back(q.m));const f=A.machine(q.p);check(q.m.mem.join()===f.mem.join()&&q.m.reg.join()===f.reg.join()&&q.m.pc===0,id+' が巻き戻らない')}}

// でたらめなコードで、書きかえの前とあとを突き合わせる
let seed=7;const rnd=n=>(seed=seed*1103515245+12345&0x7fffffff,(seed>>8)%n),pick=a=>a[rnd(a.length)];
for(let k=0;k<1500;k++){const L=[],rg=()=>pick('abcdxy'),v=()=>rnd(2)?rg():pick([0,1,-1,7,15,255,2047,2048,-2048,-2049,5000,rnd(16)]);
 for(let j=0;j<14;j++)L.push(pick([()=>`set ${rg()}, ${v()}`,()=>`${pick(['add','sub','mul','and'])} ${rg()}, ${v()}`,()=>`save [${rnd(180)}], ${v()}`,()=>`load ${rg()}, [${pick([rnd(180),256+rnd(256)])}]`,()=>{const r=rg();return`and ${r}, 15\n load ${rg()}, [${r}+${pick([rnd(160),256+rnd(240)])}]`},()=>{const r=rg();return`and ${r}, 15\n save [${r}+${rnd(160)}], ${v()}`},()=>{const r=rg();return`and ${r}, 15\n dot ${r}, ${rnd(16)}, ${v()}`},()=>{const r=rg();return`and ${r}, 15\n dot ${rnd(16)}, ${r}, ${v()}`},()=>`dot ${rnd(16)}, ${rnd(16)}, ${v()}`,()=>`push ${v()}\n pop ${rg()}`,()=>`${pick(['jeq','jne','jlt','jge'])} ${v()}, ${v()}, l${k}_${j}\n add ${rg()}, 1\nl${k}_${j}:`,()=>`call add\n jump z${j}\nadd${j}:\n set a, 1\nz${j}:`.replace('call add','call sub1'),()=>`set b, 2\n beep 60, b\n wait b`])());
 const src=L.join('\n')+'\n stop\nsub1:\n add x, 3\n call t0\n ret\nt0: mul y, 2\n ret';const e=run(src,false),t=e.p?run(A.toRV(e.p),true):null;
 const fine=e.p&&t.m&&!e.fail&&!t.fail&&e.scr===t.scr&&e.m.mem.slice(0,180).join()===t.m.mem.slice(0,180).join()&&[5,6,7,28,29,30].every((r,i)=>e.m.reg[i]===t.m.reg[r])&&JSON.stringify(e.snd)===JSON.stringify(t.snd);
 check(fine,'書きかえの結果がちがう:\n'+src)}

// RISC-Vの計算の決まり
const val=(c,r)=>{const q=run(c,true);return q.err||q.fail?.t||q.m.reg[r]};
const T=[['li t0,-7\nli t1,2\ndiv t2,t0,t1',7,-3],['li t0,-7\nli t1,2\nrem t2,t0,t1',7,-1],['li t0,5\ndiv t2,t0,zero',7,-1],['li t0,5\nrem t2,t0,zero',7,5],['li t0,-1\nli t1,2\ndivu t2,t0,t1',7,2147483647],['li t0,0x80000000\nli t1,-1\ndiv t2,t0,t1',7,-2147483648],['li t0,-8\nsrai t2,t0,1',7,-4],['li t0,-8\nsrli t2,t0,28',7,15],['li t0,0x1234ff80\nsw t0,8(zero)\nlb t2,8(zero)',7,-128],['li t0,0x1234ff80\nsw t0,8(zero)\nlhu t2,8(zero)',7,65408],['li t0,0xAB\nsb t0,5(zero)\nlw t2,4(zero)',7,0xAB00],['li zero,5\nmv t2,zero',7,0],['sltiu t2,zero,-1',7,1],['li t0,3\nsnez t2,t0',7,1],['lui t2,1',7,4096],['li t0,1\nli t1,2\nbgt t1,t0,k\nli t2,9\nk: nop',7,0],['.data\nb: .byte 1,2\nw: .word 7,w\n.text\nla t2,w',7,4],['jal f\nli t2,3\nli a7,10\necall\nf: jr ra',7,3],['sub t2,zero,t0\nnot t2,t2',7,-1]];
for(const[c,r,x]of T){const g=val(c,r);check(g===x,`${JSON.stringify(c)} が ${g} になった(正しくは ${x})`)}

// まちがいのヒント
for(const[c,rv,w]of[['mov a, 5',false,'set'],['constructor a',false,'見つかりません'],['pop a',false,'空'],['subi t0,t0,1',true,'addi'],['lw t0,2(zero)',true,'割り切れません'],['ret',true,'帰り道'],['beq t0,t1,lop\nloop: nop',true,'loop']]){const q=run(c,rv),t=String(q.err||q.fail?.t);check(t.includes(w),`${c} のヒント: ${t}`)}
console.log(ng?`${n}件のうち ${ng}件が失敗`:`${n}件すべて成功`);process.exit(ng?1:0);
