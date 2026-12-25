// アセンブリ体験IDEの心臓部: 2つの命令セットの読み取り・実行・説明・変換。画面には触らない
'use strict';
const ASM=(()=>{
const R=['a','b','c','d','x','y'],SCR=256,LIM=192;
let radix=10;
const DO=['ド','ド♯','レ','レ♯','ミ','ファ','ファ♯','ソ','ソ♯','ラ','ラ♯','シ'],tone=n=>DO[n%12];
// 引数の型 r:レジスタ v:数かレジスタ m:番地 l:ラベル
const OPS={__proto__:null,
set:['rv','set a, 5','a に 5 を入れる'],add:['rv','add a, 3','a に 3 を足す'],sub:['rv','sub a, 1','a から 1 を引く'],mul:['rv','mul a, 2','a を 2 倍にする'],and:['rv','and a, 15','2進数で、両方が1の桁だけ残す'],
dot:['vvv','dot 7, 8, 4','横7・縦8の点を、色4で灯す'],
load:['rm','load a, [100]','メモリ100番地の数を a に読む'],save:['mv','save [100], a','a の数をメモリ100番地にしまう'],
jump:['l','jump loop','loop: の行へ飛ぶ'],jeq:['vvl','jeq a, 5, loop','a と 5 が同じなら loop: へ'],jne:['vvl','jne a, 5, loop','a と 5 がちがえば loop: へ'],jlt:['vvl','jlt a, 5, loop','a が 5 より小さければ loop: へ'],jge:['vvl','jge a, 5, loop','a が 5 以上なら loop: へ'],
push:['v','push a','a の数をスタックに積む'],pop:['r','pop a','スタックのいちばん上を a に取り出す'],
call:['l','call hana','帰り道を積んで、hana: の仕事へ行く'],beep:['vv','beep 60, 2','ド(60)の音を、2つぶん鳴らす'],wait:['v','wait 4','4つぶん待つ(8で1秒)'],
ret:['','ret','call したところへ帰る'],stop:['','stop','ここでおしまい']};
const HINT={__proto__:null,mov:'set',move:'set',li:'set',mv:'set',ld:'load',lw:'load',st:'save',sw:'save',store:'save',jmp:'jump',j:'jump',goto:'jump',beq:'jeq',je:'jeq',bne:'jne',blt:'jlt',jl:'jlt',bge:'jge',hlt:'stop',halt:'stop',end:'stop',addi:'add',imul:'mul',return:'ret',plot:'dot'};
const near=(w,list)=>{let b=null,bd=9;for(const t of list){const d=[...Array(w.length+1).keys()];for(let j=1;j<=t.length;j++){let p=d[0];d[0]=j;for(let i=1;i<=w.length;i++){const q=d[i];d[i]=Math.min(d[i]+1,d[i-1]+1,p+(w[i-1]!==t[j-1]));p=q}}
  let n=d[w.length];if([...w].sort().join('')===[...t].sort().join(''))n=Math.min(n,1);if(n<bd){bd=n;b=t}}return bd<=(w.length>3?2:1)?b:null};
const norm=s=>s.replace(/[！-～]/g,c=>String.fromCharCode(c.charCodeAt()-65248)).replace(/　/g,' ').replace(/、/g,',').replace(/−/g,'-');
const num=s=>{s=s.toLowerCase();if(!/^-?(\d+|0x[\da-f]+|0b[01]+)$/.test(s))return null;const g=s[0]==='-',v=Number(g?s.slice(1):s);return v>2147483647?null:g?-v:v};

function assemble(src){
  const rowsOut=[],ins=[],lab=new Map(),err=[],data=[],lines=src.split('\n');
  const bad=(l,t)=>err.push({line:l,t});
  const rows=lines.map((raw,l)=>{
    let s=norm(raw).replace(/(;|#|\/\/).*/,'').trim(),m;
    while(m=s.match(/^([^\s:,\[\]]+)\s*:\s*/)){const n=m[1].toLowerCase();(rowsOut[l]??={lab:[]}).lab.push(n);
      if(R.includes(n)||OPS[n]||n==='data')bad(l,`「${n}」は命令やレジスタの名前なので、ラベルには別の名前をつけてください`);
      else if(lab.has(n))bad(l,`ラベル「${n}」が2回出てきます。片方の名前を変えてみましょう`);
      else lab.set(n,ins.length+0);
      s=s.slice(m[0].length)}
    if(!s)return null;
    const k=s.match(/^\S+/)[0].toLowerCase(),rest=s.slice(k.length).trim(),a=rest?rest.split(',').map(x=>x.trim()):[];
    if(k==='data'){const v=a.map(num);
      if(v.length<2||v.includes(null))bad(l,'data は「data 番地, 数, 数…」の形で書きます');
      else if(v[0]<0||v[0]+v.length-1>512)bad(l,'data が、メモリの終わり(511番地)をはみ出しています');
      else{data.push(v);(rowsOut[l]??={lab:[]}).data=v}return null}
    if(!OPS[k]){const h=HINT[k]||near(k,Object.keys(OPS));bad(l,h?`「${k}」は「${h}」のことかな?`:k==='inc'||k==='dec'?`「${k}」のかわりに「${k==='inc'?'add':'sub'} ${a[0]||'a'}, 1」と書けます`:`「${k}」という命令は見つかりませんでした`);return null}
    const o={op:k,raw:a,line:l,args:[]};ins.push(o);(rowsOut[l]??={lab:[]}).o=o;return o});
  for(const o of rows)if(o){const [sig,ex]=OPS[o.op],l=o.line;
    if(o.raw.length!==sig.length||o.raw.includes('')){bad(l,sig.length?`${o.op} には ${sig.length}つ必要です。例: ${ex}`:`${o.op} は、そのひとことだけで使います`);continue}
    o.raw.forEach((w,i)=>{const t=sig[i],n=w.toLowerCase(),r=R.indexOf(n),v=num(n);
      if(t==='r'){if(r<0)bad(l,`「${w}」の場所にはレジスタ(a b c d x y)を書きます。例: ${ex}`);else o.args[i]={r}}
      else if(t==='v'){if(r>=0)o.args[i]={r};else if(v!==null)o.args[i]={v};else bad(l,n[0]==='['?`メモリの数は、先に load でレジスタへ読みましょう`:`「${w}」は、数にもレジスタ(a b c d x y)にも見えません`)}
      else if(t==='m'){const m=n.match(/^\[\s*([^\s+\-\]]+)\s*(?:([+-])\s*([^\s\]]+)\s*)?\]$/);let ok=false;
        if(m){let p=m[1],q=m[3];if(q&&num(p)!==null&&m[2]==='+')[p,q]=[q,p];const pr=R.indexOf(p),pv=num(p),qv=q===undefined?0:num(q);
          if(pr>=0&&qv!==null){o.args[i]={m:1,r:pr,off:m[2]==='-'?-qv:qv};ok=true}else if(pv!==null&&q===undefined){o.args[i]={m:1,off:pv};ok=true}}
        if(!ok)bad(l,`番地は [100] や [x+100] のように、かっこで囲みます`)}
      else if(lab.has(n))o.args[i]={l:lab.get(n),n};
      else{const h=near(n,[...lab.keys()]);bad(l,h?`ラベル「${w}」は「${h}」のことかな?`:`行き先「${w}:」が見つかりません。飛びたい場所に「${w}:」と書きましょう`)}})}
  err.sort((p,q)=>p.line-q.line);
  return{rv:false,rows:rowsOut,src:lines,labels:lab,ins,data,err,lines:lines.length}}

// CPU。変化はすべて記録するので、そのまま巻き戻せる
function machine(p){const m={p,reg:new Int32Array(p.rv?32:6),mem:new Int32Array(512),sp:256,pc:0,hist:[],drop:0,fail:null,halt:!p.ins.length};
  for(const d of p.data)for(let i=1;i<d.length;i++)m.mem[d[0]+i-1]=d[i];if(p.rv){m.mem.set(p.image);m.reg[2]=1024}return m}
const A=(m,a)=>a.m?(a.r===undefined?0:m.reg[a.r])+a.off:a.l!==undefined?a.l:a.r!==undefined?m.reg[a.r]:a.v;
const nm=a=>a.r!==undefined?R[a.r]:String(a.v);
const JP={jeq:['が','と同じ',(p,q)=>p===q],jne:['が','とちがう',(p,q)=>p!==q],jlt:['が','より小さい',(p,q)=>p<q],jge:['が','以上',(p,q)=>p>=q]};
function step(m,keep=true){
  if(m.p.rv)return stepRV(m,keep);
  if(m.halt||m.fail)return false;
  const o=m.p.ins[m.pc],g=o.args,v=g.map(a=>A(m,a)),h={pc:m.pc,sp:m.sp,w:[],rd:[],o,v,halt:false};let pc=m.pc+1,e=null;
  const wr=(r,x)=>{x|=0;h.w.push(['r',r,m.reg[r],x]);m.reg[r]=x},wm=(i,x)=>{h.w.push(['m',i,m.mem[i],x|0]);m.mem[i]=x};
  g.forEach(a=>a.r!==undefined&&h.rd.push(a.r));
  const push=x=>{if(m.sp<=LIM)e='スタックがいっぱいです。push した分だけ pop しているか、call が自分を呼び続けていないか見てみましょう';else{m.sp--;wm(m.sp,x)}};
  const pop=()=>{if(m.sp>=256){e=o.op==='ret'?'帰り道がありません。call で来ていないのに ret に着いたようです。手前に stop が必要かもしれません':'スタックが空なので、取り出せません。先に push しましょう';return 0}return m.mem[m.sp++]};
  const adr=i=>{if(i<0||i>511){e=`${i}番地はありません。使えるのは0〜511番地です`;return false}return true};
  switch(o.op){
    case'set':h.fr=g[1].r;wr(g[0].r,v[1]);break;case'add':wr(g[0].r,v[0]+v[1]);break;case'sub':wr(g[0].r,v[0]-v[1]);break;
    case'mul':wr(g[0].r,Math.imul(v[0],v[1]));break;case'and':wr(g[0].r,v[0]&v[1]);break;
    case'load':if(adr(v[1])){h.src=v[1];wr(g[0].r,m.mem[v[1]])}break;
    case'save':h.fr=g[1].r;if(adr(v[0]))wm(v[0],v[1]);break;
    case'dot':if(v[0]<0||v[0]>15||v[1]<0||v[1]>15)e=`(${v[0]}, ${v[1]}) は画面の外です。横も縦も0〜15で書きましょう`;else{h.fr=g[2].r;wm(SCR+v[1]*16+v[0],v[2])}break;
    case'jump':pc=v[0];break;case'push':h.fr=g[0].r;push(v[0]);break;case'pop':{h.src=m.sp;const x=pop();if(!e)wr(g[0].r,x);break}
    case'call':{const n=m.p.ins[pc];push(n?n.line+1:m.p.lines+1);pc=v[0];break}
    case'ret':{h.src=m.sp;const x=pop();if(!e){h.to=x;if(x<1||x>m.p.lines+1)e=`${x}行目へは帰れません。push した数が、帰り道の上に残っているようです`;else{pc=m.p.ins.findIndex(i=>i.line+1>=x);if(pc<0)pc=m.p.ins.length}}break}
    case'beep':if(v[0]<0||v[0]>127)e=`音の高さは0〜127です。60がド、62がレ、64がミです`;else if(v[1]<1||v[1]>80)e='音の長さは1〜80です。8で1秒になります';else h.snd={n:v[0],ms:v[1]*125};break;
    case'wait':if(v[0]<0||v[0]>80)e='待つ長さは0〜80です。8で1秒になります';else h.snd={ms:v[0]*125};break;
    case'stop':pc=m.pc;h.halt=true;break;
    default:h.yes=JP[o.op][2](v[0],v[1]);if(h.yes)pc=v[2]}
  return finish(m,h,o,pc,e,keep)}
function finish(m,h,o,pc,e,keep){
  if(e){m.sp=h.sp;for(const[k,x,old]of h.w.reverse())(k==='r'?m.reg:m.mem)[x]=old;m.fail={line:o.line,t:e};return false}
  m.pc=pc;m.halt=h.halt||pc>=m.p.ins.length;
  if(keep){m.hist.push(h);if(m.hist.length>120000){m.hist.splice(0,20000);m.drop+=20000}}
  return true}
function back(m){if(m.fail){m.fail=null;return true}const h=m.hist.pop();if(!h)return false;
  for(let i=h.w.length;i--;){const[k,x,old]=h.w[i];(k==='r'?m.reg:m.mem)[x]=old}m.sp=h.sp;m.pc=h.pc;m.halt=false;return true}

const fmt=(n,r=radix)=>r===10?String(n):(n>>>0).toString(r).toUpperCase().padStart(r===2?8:2,'0');
const val=(a,v)=>a.r!==undefined?`${R[a.r]}(${fmt(v)})`:fmt(v);
function told(h){if(h.o.rv)return toldRV(h);const{o,v}=h,g=o.args,w=h.w[0];switch(o.op){
  case'set':return`${R[g[0].r]} に ${g[1].r!==undefined?val(g[1],v[1])+' と同じ数':fmt(v[1])} を入れました`;
  case'add':return`${fmt(v[0])} + ${fmt(v[1])} = ${fmt(w[3])}。${R[g[0].r]} に入れました`;
  case'sub':return`${fmt(v[0])} − ${fmt(v[1])} = ${fmt(w[3])}。${R[g[0].r]} に入れました`;
  case'mul':return`${fmt(v[0])} × ${fmt(v[1])} = ${fmt(w[3])}。${R[g[0].r]} に入れました`;
  case'and':return`${fmt(v[0])} と ${fmt(v[1])} の、両方が1の桁だけ残すと ${fmt(w[3])} です`;
  case'dot':return v[2]&15?`横${v[0]}・縦${v[1]} の点を、色${v[2]&15}で灯しました`:`横${v[0]}・縦${v[1]} の点を消しました`;
  case'load':return`${v[1]}番地の ${fmt(w[3])} を、${R[g[0].r]} に読みました`;
  case'save':return`${v[0]}番地に ${fmt(w[3])} をしまいました`;
  case'jump':return`「${g[0].n}」へ飛びました`;case'push':return`${fmt(w[3])} をスタックに積みました`;
  case'pop':return`スタックから ${fmt(w[3])} を取り出して、${R[g[0].r]} に入れました`;
  case'call':return`帰り道(${w[3]}行目)を積んで、「${g[0].n}」へ行きました`;case'ret':return`${h.to}行目へ帰りました`;case'beep':return`${tone(v[0])}(${v[0]}) を鳴らしました`;case'wait':return`${v[0]/8}秒待ちます`;case'stop':return'おしまいです。おつかれさま!';
  default:{const j=JP[o.op];return`${val(g[0],v[0])} ${j[0]} ${val(g[1],v[1])} ${j[1]}? ${h.yes?`はい。「${g[2].n}」へ飛びました`:'いいえ。そのまま下へ進みます'}`}}}

const EASY_SAMPLES=[
['smile','にっこり',0,`; 「1行進む」で、点が灯ります
; dot は、横, 縦, 色 の順
  dot 5, 5, 4      ; 左の目
  dot 10, 5, 4     ; 右の目
  dot 4, 9, 2      ; 口のはし
  dot 5, 10, 2

  set x, 6
kuchi:             ; ここから口の線
  dot x, 11, 2
  add x, 1
  jlt x, 10, kuchi ; xが10より小さい間くり返す

  dot 10, 10, 2
  dot 11, 9, 2
  stop`],
['line','ななめの線',0,`; 横と縦を1ずつ増やすと、ななめになります
  set x, 0
loop:
  dot x, x, x      ; 色の番号もxと同じ
  add x, 1
  jlt x, 16, loop
  stop`],
['weave','かけ算もよう',4,`; 横×縦の答えを、そのまま色にします
  set y, 0
tate:
  set x, 0
yoko:
  set c, x
  mul c, y
  and c, 15        ; 色は0〜15なので、はみ出しを切る
  dot x, y, c
  add x, 1
  jlt x, 16, yoko
  add y, 1
  jlt y, 16, tate
  stop`],
['heart','ハート',0,`; 絵をメモリに置いて、画面へうつします
; dataは「番地, 数, 数…」。数字を変えると絵が変わります
data 0,  0,2,2,0,0,2,2,0
data 8,  2,12,12,2,2,2,2,2
data 16, 2,12,2,2,2,2,2,2
data 24, 2,2,2,2,2,2,2,2
data 32, 0,2,2,2,2,2,2,0
data 40, 0,0,2,2,2,2,0,0
data 48, 0,0,0,2,2,0,0,0

  set a, 0         ; 読む番地
  set y, 4
tate:
  set x, 4
yoko:
  load c, [a]
  dot x, y, c
  add a, 1
  add x, 1
  jlt x, 12, yoko
  add y, 1
  jlt y, 11, tate
  stop`],
['flower','花畑',0,`; callで「花をひとつ描く仕事」を3回たのみます
  set x, 4
  set y, 4
  set c, 12
  call hana
  set x, 11
  set y, 6
  set c, 8
  call hana
  set x, 5
  set y, 11
  set c, 3
  call hana
  stop

hana:
  push x           ; もとの場所を積んでおく
  push y
  dot x, y, 4      ; まんなか
  sub x, 1
  dot x, y, c      ; 左
  add x, 2
  dot x, y, c      ; 右
  sub x, 1
  sub y, 1
  dot x, y, c      ; 上
  add y, 2
  dot x, y, c      ; 下
  pop y            ; 積んだ逆の順で取り出す
  pop x
  ret`],
['run','走る点',0,`; 消して、動かして、灯す。これがアニメの基本です
; ずっと続くので、止めるときは「止める」を押します
  set x, 0
loop:
  dot x, 8, 0      ; 今の点を消す
  add x, 1
  and x, 15        ; 16になったら0に戻る
  dot x, 8, 4      ; となりに灯す
  jump loop`],
['song','きらきら星',5,`; beep は、音の高さ, 長さ の順。60がドです
data 0,  60,60,67,67,69,69,67, 65,65,64,64,62,62,60
data 20, 2,2,2,2,2,2,4, 2,2,2,2,2,2,4

  set x, 0
loop:
  load a, [x]      ; 音の高さ
  load b, [x+20]   ; 音の長さ
  set y, 75
  sub y, a         ; 高い音ほど上に
  dot x, y, 4
  beep a, b
  add x, 1
  jlt x, 14, loop
  stop`],
['mine','じぶんの作品',0,`; ここは自由に使えます
  dot 7, 7, 4
`]];

/* ---------- 本物の命令: RISC-V (RV32I の基本 + mul/div/rem) ----------
   メモリの1マスは4バイト。番地0〜1023がデータとスタック、1024(SCREEN)からが画面。
   li や call などの擬似命令も、1歩として数える */
const XREG=['zero','ra','sp','gp','tp','t0','t1','t2','s0','s1','a0','a1','a2','a3','a4','a5','a6','a7','s2','s3','s4','s5','s6','s7','s8','s9','s10','s11','t3','t4','t5','t6'];
const TEXT=4096,SCREEN=1024,xr=n=>{n=n.toLowerCase();if(n==='fp')return 8;const m=n.match(/^x(\d|[12]\d|3[01])$/);return m?+m[1]:XREG.indexOf(n)};
const AR={add:['+',(a,b)=>a+b|0],sub:['−',(a,b)=>a-b|0],mul:['×',(a,b)=>Math.imul(a,b)],div:['÷',(a,b)=>b?a/b|0:-1],divu:['÷',(a,b)=>b?(a>>>0)/(b>>>0)|0:-1],rem:['÷',(a,b)=>b?a%b|0:a],remu:['÷',(a,b)=>b?(a>>>0)%(b>>>0)|0:a],
and:['と',(a,b)=>a&b],or:['と',(a,b)=>a|b],xor:['と',(a,b)=>a^b],sll:['左へ',(a,b)=>a<<(b&31)],srl:['右へ',(a,b)=>a>>>(b&31)|0],sra:['右へ',(a,b)=>a>>(b&31)],slt:['<',(a,b)=>+(a<b)],sltu:['<',(a,b)=>+(a>>>0<b>>>0)]};
const BR={beq:['と同じ',(p,q)=>p===q],bne:['とちがう',(p,q)=>p!==q],blt:['より小さい',(p,q)=>p<q],bge:['以上',(p,q)=>p>=q],bltu:['より小さい',(p,q)=>p>>>0<q>>>0],bgeu:['以上',(p,q)=>p>>>0>=q>>>0]};
// d:レジスタ i:12ビットの数 h:ずらす数 n:大きな数 u:20ビット m:数(レジスタ) t:行き先
const RVS=Object.create(null),RVK=()=>Object.keys(RVS).sort((a,b)=>b.length-a.length);const rvs=(sig,ex,list,mk)=>{for(const k of list.split(' '))RVS[k]=[sig,k+' '+ex,(a,b,c)=>mk(k,a,b,c)]};
rvs('ddd','t0, t1, t2','add sub mul div divu rem remu and or xor sll srl sra slt sltu',(k,d,a,b)=>({op:'ar',f:k,rd:d,rs1:a,rs2:b}));
rvs('ddi','t0, t0, 3','addi andi ori xori slti',(k,d,a,i)=>({op:'ar',f:k.slice(0,-1),rd:d,rs1:a,imm:i}));
rvs('ddi','t0, t0, 3','sltiu',(k,d,a,i)=>({op:'ar',f:'sltu',rd:d,rs1:a,imm:i}));
rvs('ddh','t0, t0, 2','slli srli srai',(k,d,a,i)=>({op:'ar',f:k.slice(0,-1),rd:d,rs1:a,imm:i}));
rvs('dn','t0, 5','li la',(k,d,i)=>({op:'li',rd:d,imm:i}));rvs('du','t0, 16','lui',(k,d,i)=>({op:'li',rd:d,imm:i<<12}));
rvs('dd','t0, t1','mv',(k,d,a)=>({op:'mv',rd:d,rs1:a}));
rvs('dd','t0, t1','not',(k,d,a)=>({op:'ar',f:'xor',rd:d,rs1:a,imm:-1}));rvs('dd','t0, t1','neg',(k,d,a)=>({op:'ar',f:'sub',rd:d,rs1:0,rs2:a}));
rvs('dd','t0, t1','seqz',(k,d,a)=>({op:'ar',f:'sltu',rd:d,rs1:a,imm:1}));rvs('dd','t0, t1','snez',(k,d,a)=>({op:'ar',f:'sltu',rd:d,rs1:0,rs2:a}));
rvs('dm','t0, 0(t1)','lw lh lb lhu lbu',(k,d,m)=>({op:'ld',w:{w:4,h:2,b:1}[k[1]],un:k[2]==='u',rd:d,...m}));
rvs('dm','t0, 0(t1)','sw sh sb',(k,d,m)=>({op:'st',w:{w:4,h:2,b:1}[k[1]],rs2:d,...m}));
rvs('ddt','t0, t1, loop','beq bne blt bge bltu bgeu',(k,a,b,t)=>({op:'br',c:k,rs1:a,rs2:b,to:t}));
rvs('ddt','t0, t1, loop','bgt ble bgtu bleu',(k,a,b,t)=>({op:'br',c:{bgt:'blt',ble:'bge',bgtu:'bltu',bleu:'bgeu'}[k],rs1:b,rs2:a,to:t}));
rvs('dt','t0, loop','beqz bnez bltz bgez',(k,a,t)=>({op:'br',c:k.slice(0,-1),rs1:a,rs2:0,to:t}));
rvs('dt','t0, loop','bgtz blez',(k,a,t)=>({op:'br',c:k==='bgtz'?'blt':'bge',rs1:0,rs2:a,to:t}));
rvs('t','loop','j',(k,t)=>({op:'jal',rd:0,to:t}));rvs('t','hana','call',(k,t)=>({op:'jal',rd:1,to:t}));
rvs('dt','ra, hana','jal',(k,d,t)=>({op:'jal',rd:d,to:t}));rvs('dm','ra, 0(t0)','jalr',(k,d,m)=>({op:'jr',rd:d,...m}));
rvs('d','t0','jr',(k,a)=>({op:'jr',rd:0,rs1:a,imm:0}));rvs('','','ret',()=>({op:'jr',rd:0,rs1:1,imm:0}));
rvs('','','ecall',()=>({op:'ecall'}));rvs('','','nop',()=>({op:'ar',f:'add',rd:0,rs1:0,imm:0}));
const RVH={set:'li',mov:'mv',move:'mv',load:'lw',save:'sw',ld:'lw',sd:'sw',jump:'j',jmp:'j',goto:'j',jeq:'beq',jne:'bne',jlt:'blt',jge:'bge',mul_i:'mul',push:'addi sp, sp, -4 と sw',pop:'lw と addi sp, sp, 4',dot:'sw',beep:'ecall',wait:'ecall',stop:'ecall'};
const RV_REF=[['li t0, 5','t0 に 5 を入れる'],['mv t0, t1','t1 の数を t0 にうつす'],['add t0, t1, t2','t1 + t2 を t0 に入れる'],['addi t0, t0, 3','t0 に 3 を足す(-1なら引く)'],['sub t0, t1, t2','t1 − t2 を t0 に入れる'],['mul t0, t1, t2','t1 × t2 を t0 に入れる'],['div t0, t1, t2','t1 ÷ t2 を t0 に入れる'],['rem t0, t1, t2','t1 ÷ t2 のあまりを t0 に入れる'],['andi t0, t0, 15','2進数で、両方が1の桁だけ残す'],['slli t0, t0, 2','2進数で左へ2桁ずらす(4倍になる)'],['lw t0, 0(t1)','t1 番地から、4バイト読む'],['sw t0, 0(t1)','t0 の数を、t1 番地にしまう'],['li t1, SCREEN','画面の始まりの番地を t1 に入れる'],['beq t0, t1, loop','同じなら loop: へ'],['bne t0, t1, loop','ちがえば loop: へ'],['blt t0, t1, loop','t0 が t1 より小さければ loop: へ'],['bge t0, t1, loop','t0 が t1 以上なら loop: へ'],['bnez t0, loop','t0 が 0 でなければ loop: へ'],['j loop','loop: へ飛ぶ'],['call hana','帰り道を ra に入れて、hana: へ行く'],['ret','ra の場所へ帰る'],['ecall','a7 の番号の仕事をたのむ。10 おしまい、32 a0ミリ秒待つ、33 a0の音をa1ミリ秒鳴らす'],['.data','ここから下は、動き出す前に並べる数'],['.word 1, 2, 3','数を4バイトずつ並べる'],['.text','ここから下は命令']];

function assembleRV(src){
  const lines=src.split('\n'),ins=[],err=[],lab=new Map([['SCREEN',{v:SCREEN}]]),image=new Int32Array(512),by=new Uint8Array(image.buffer),todo=[],used=new Set();
  const bad=(l,t)=>err.push({line:l,t});let data=false,at=0,wait=[];
  const N=s=>{if(!/^-?(\d+|0x[\da-f]+|0b[01]+)$/i.test(s))return null;const g=s[0]==='-',v=Number(g?s.slice(1):s);return v>(g?2147483648:4294967295)?null:(g?-v:v)};
  const V=s=>{const v=N(s);if(v!==null)return v;const m=s.match(/^([^\s+\-()]+)\s*(?:([+-])\s*(\w+))?$/);if(!m||!lab.has(m[1]))return null;const o=m[3]?N(m[3]):0;return o===null?null:lab.get(m[1]).v+(m[2]==='-'?-o:o)};
  const bind=()=>{for(const n of wait)lab.get(n).v=at;wait=[]};
  const reg=(w,l)=>{const r=xr(w);if(r<0)bad(l,`「${w}」の場所には、t0 や a0 のようなレジスタを書きます`);else used.add(r);return r};
  lines.forEach((raw,l)=>{let s=norm(raw).replace(/(;|#|\/\/).*/,'').trim(),m;
    while(m=s.match(/^([^\s:,()]+)\s*:\s*/)){const n=m[1];
      if(xr(n)>=0||RVS[n.toLowerCase()])bad(l,`「${n}」は命令やレジスタの名前なので、ラベルには別の名前をつけてください`);
      else if(lab.has(n))bad(l,`ラベル「${n}」が2回出てきます。片方の名前を変えてみましょう`);
      else if(data){lab.set(n,{v:at});wait.push(n)}else lab.set(n,{v:TEXT+ins.length*4,pc:ins.length});
      s=s.slice(m[0].length)}
    if(!s)return;
    const k=s.match(/^\S+/)[0].toLowerCase(),rest=s.slice(k.length).trim(),a=rest?rest.split(',').map(x=>x.trim()):[];
    if(k[0]==='.'){
      if(k==='.text')data=false;
      else if(k==='.data'){bind();data=true;if(a.length){const v=N(a[0]);if(v===null||v<0||v>2047)bad(l,'.data の番地は0〜2047です');else at=v}}
      else if(k==='.word'||k==='.half'||k==='.byte'){const w={'.word':4,'.half':2,'.byte':1}[k];if(!data)return bad(l,`${k} の前に、.data と書いた行が必要です`);if(!a.length)return bad(l,`${k} のあとに、並べたい数を書きます`);
        at=Math.ceil(at/w)*w;bind();for(const x of a){if(at+w>2048){bad(l,'数が多すぎて、メモリの終わりをはみ出しています');break}todo.push([l,at,w,x]);at+=w}}
      else if(k==='.space'||k==='.zero'){const v=N(a[0]||'');if(v===null||v<0||at+v>2048)bad(l,'.space のあとに、あけたいバイト数を書きます');else{bind();at+=v}}
      else if(k==='.align'){const v=N(a[0]||'');if(v===null||v<0||v>8)bad(l,'.align は「.align 2」のように書きます');else at=Math.ceil(at/2**v)*2**v}
      else if(!['.globl','.global','.section'].includes(k))bad(l,`「${k}」は、ここではまだ使えません。.data .text .word .byte .space が使えます`);
      return}
    if(data)return bad(l,'ここは .data(数を並べる場所)です。命令の前に .text と書きましょう');
    if(k==='subi')return bad(l,`RISC-V に subi はありません。「addi ${a[0]||'t0'}, ${a[1]||'t0'}, -${a[2]||1}」と書きます`);
    if(!RVS[k]){const h=Object.hasOwn(RVH,k)?RVH[k]:near(k,RVK());return bad(l,h?`「${k}」は「${h}」のことかな?`:`「${k}」という命令は見つかりませんでした`)}
    ins.push({rv:true,k,raw:a,line:l})});
  bind();
  for(const[l,p,w,x]of todo){const v=V(x);if(v===null){bad(l,`「${x}」は、数にもラベルにも見えません`);continue}for(let i=0;i<w;i++)by[p+i]=v>>(8*i)}
  ins.forEach((o,pc)=>{const l=o.line,a=o.raw;let[sig,ex,mk]=RVS[o.k];
    if(o.k==='jal'&&a.length===1)a.unshift('ra'),o.short=true;
    if(o.k==='jalr'&&a.length===1&&xr(a[0])>=0)a.splice(0,1,'ra',`0(${a[0]})`);if(o.k==='jalr'&&a.length===3)a.splice(1,2,`${a[2]}(${a[1]})`);
    if(a.length!==sig.length||a.includes(''))return bad(l,sig.length?`${o.k} には ${sig.length}つ必要です。例: ${ex}`:`${o.k} は、そのひとことだけで使います`);
    const n0=err.length,val=a.map((w,i)=>{const t=sig[i];
      if(t==='d')return reg(w,l);
      if(t==='m'){const m=w.match(/^(.*?)\(\s*([^\s()]+)\s*\)$/);if(!m)return bad(l,`番地は 0(t1) のように「数(レジスタ)」で書きます`);const v=m[1].trim()?V(m[1].trim()):0;if(v===null||v<-2048||v>2047)bad(l,`かっこの前の数は、-2048〜2047 です`);return{rs1:reg(m[2],l),imm:v}}
      if(t==='t'){const g=lab.get(w);if(g&&g.pc!==undefined)return g.pc;const h=near(w,[...lab].filter(e=>e[1].pc!==undefined).map(e=>e[0]));return bad(l,h?`ラベル「${w}」は「${h}」のことかな?`:`行き先「${w}:」が見つかりません。飛びたい場所に「${w}:」と書きましょう`)}
      const v=V(w);if(v===null)return bad(l,xr(w)>=0?`ここは数を書く場所です。レジスタどうしなら「${o.k.replace(/i(u?)$/,'$1')}」が使えます`:`「${w}」は、数にもラベルにも見えません`);
      if(t==='i'&&(v<-2048||v>2047))bad(l,`${o.k} に書ける数は -2048〜2047 です。大きな数は、先に li でレジスタへ入れましょう`);
      if(t==='h'&&(v<0||v>31))bad(l,'ずらせるのは 0〜31 桁です');if(t==='u'&&(v<0||v>1048575))bad(l,'lui の数は 0〜1048575 です');
      return v|0});
    if(err.length===n0)Object.assign(o,mk(...val));if(o.k==='ret'||o.k==='call')used.add(1);if(o.k==='ecall')[17,10].forEach(r=>used.add(r))});
  used.delete(0);err.sort((p,q)=>p.line-q.line);
  return{rv:true,ins,data:[],image,err,used:[...used].sort((a,b)=>a-b),lines:lines.length,src:lines,labels:lab}}

function stepRV(m,keep){
  if(m.halt||m.fail)return false;
  const o=m.p.ins[m.pc],x=m.reg,h={pc:m.pc,sp:m.sp,w:[],rd:[],o,v:[],halt:false};let pc=m.pc+1,e=null;
  const a=o.rs1!==undefined?x[o.rs1]:0,b=o.rs2!==undefined?x[o.rs2]:o.imm;h.v=[a,b];
  if(o.rs1)h.rd.push(o.rs1);if(o.rs2)h.rd.push(o.rs2);
  const wr=(r,n)=>{h.res=n|0;if(r){h.w.push(['r',r,x[r],n|0]);x[r]=n|0}};
  const cell=()=>{const t=a+o.imm|0;h.ad=t;if(t<0||t+o.w>2048)e=`${t}番地はありません。使えるのは0〜2047番地です`;else if(t%o.w)e=`${t}番地は、${o.w}で割り切れません。${o.k} の番地は${o.w}つとびにします。ラベルやマスの番号に${o.w}をかけるのを忘れていないかな?`;return t>>2};
  const go=t=>{const i=(t-TEXT)/4;if(!Number.isInteger(i)||i<0||i>m.p.ins.length){e=t===0&&o.rs1===1?'ra に帰り道が入っていません。call で来ていないのに ret に着いたようです。手前で終わりにする必要があるかもしれません':`${t}番地に命令はありません。ra を、とちゅうで別の数に書きかえていないか見てみましょう`;return pc}h.to=i<m.p.ins.length?m.p.ins[i].line+1:m.p.lines+1;return i};
  switch(o.op){
    case'ar':wr(o.rd,AR[o.f][1](a,b));break;case'li':wr(o.rd,o.imm);break;case'mv':h.fr=o.rs1;wr(o.rd,a);break;
    case'ld':{const c=cell();if(!e){h.src=c;const s=(h.ad&3)*8,z=32-o.w*8,v=m.mem[c]>>>s<<z;wr(o.rd,o.un?v>>>z:v>>z)}break}
    case'st':{const c=cell();if(!e){h.fr=o.rs2;const s=(h.ad&3)*8,k=o.w===4?-1:(2**(o.w*8)-1)<<s,n=m.mem[c]&~k|b<<s&k;h.w.push(['m',c,m.mem[c],n]);m.mem[c]=n}break}
    case'br':h.yes=BR[o.c][1](a,b);if(h.yes)pc=o.to;break;
    case'jal':wr(o.rd,TEXT+pc*4);pc=o.to;break;
    case'jr':{const t=go(a+o.imm&~1);if(!e){wr(o.rd,TEXT+pc*4);pc=t}break}
    case'ecall':{const k=x[17],n=x[10],ms=k===32?n:x[11];h.v=[k,n,ms];h.rd=k===10?[17]:k===32?[17,10]:[17,10,11];
      if(k===10){h.halt=true;pc=m.pc}else if(k===32||k===33||k===31){if(ms<0||ms>10000)e='長さはミリ秒で、0〜10000 です(1000で1秒)';else if(k!==32&&(n<0||n>127))e='音の高さ(a0)は0〜127です。60がド、62がレ、64がミです';else h.snd=k===32?{ms}:{n,ms,go:k===31}}
      else e=`a7 が ${k} の仕事は、まだありません。10(おしまい)、32(待つ)、33(音)が使えます`}}
  return finish(m,h,o,pc,e,keep)}

const xv=(r,v)=>r?`${XREG[r]}(${fmt(v)})`:fmt(0);
function toldRV(h){const{o,v}=h,B=o.rs2!==undefined?xv(o.rs2,v[1]):fmt(o.imm),d=XREG[o.rd],put=o.rd===0?'。でも zero はいつも 0 のままです':`。${d} に入れました`,n=fmt(h.res||0);
  switch(o.op){
    case'ar':{const A=fmt(v[0]),C=fmt(v[1]);if(o.k==='nop')return'何もせず、ひと休みしました';
      if('rem remu'.includes(o.f))return`${A} ÷ ${C} のあまりは ${n}${put}`;if(o.f==='and')return`${A} と ${C} の、両方が1の桁だけ残すと ${n}${put}`;if(o.f==='or')return`${A} と ${C} の、どちらかが1の桁を集めると ${n}${put}`;if(o.f==='xor')return`${A} と ${C} の、ちがう桁だけ1にすると ${n}${put}`;
      if(/^s[lr][la]$/.test(o.f))return`${A} を2進数で${AR[o.f][0]}${v[1]&31}桁ずらすと ${n}${put}`;if(/^slt/.test(o.f))return`${A} < ${C} は ${h.res?'正しいので 1':'ちがうので 0'}${put}`;
      return`${A} ${AR[o.f][0]} ${C} = ${n}${put}`}
    case'li':return`${d} に ${n} を入れました`;case'mv':return`${xv(o.rs1,v[0])} の数を、${d} にうつしました`;
    case'ld':return`${h.ad}番地の ${n} を、${d} に読みました`;
    case'st':{const c=h.w[0][1];if(c>=SCR){const i=c-SCR,k=h.w[0][3]&15;return k?`${h.ad}番地は画面の 横${i%16}・縦${i>>4}。色${k}で灯しました`:`${h.ad}番地は画面の 横${i%16}・縦${i>>4}。点を消しました`}return`${h.ad}番地に ${fmt(v[1])} をしまいました`}
    case'br':return`${xv(o.rs1,v[0])} が ${xv(o.rs2,v[1])} ${BR[o.c][0]}? ${h.yes?`はい。「${o.raw.at(-1)}」へ飛びました`:'いいえ。そのまま下へ進みます'}`;
    case'jal':return o.rd?`帰り道を ${d} に入れて、「${o.raw.at(-1)}」へ行きました`:`「${o.raw.at(-1)}」へ飛びました`;case'jr':return o.k==='ret'?`${h.to}行目へ帰りました`:`${h.to}行目へ飛びました`;
    case'ecall':return v[0]===10?'おしまいです。おつかれさま!':v[0]===32?`${v[1]/1000}秒待ちます`:`${tone(v[1])}(${v[1]}) を鳴らしました`}}

/* ---------- 見くらべ ---------- */
const MAP=['t0','t1','t2','t3','t4','t5'],rl=n=>xr(n)>=0||Object.hasOwn(RVS,n)?n+'_':n,fit=v=>v>=-2048&&v<=2047;
function pairEasy(o){const g=o.args,L=[],reg=(a,t)=>a.r!==undefined?MAP[a.r]:a.v===0?'zero':(L.push(`li ${t}, ${a.v}`),t),d=g[0]&&MAP[g[0].r];
  const mem=a=>{if(a.r===undefined){const p=a.off*4;if(fit(p))return`${p}(zero)`;L.push(`li t6, ${p}`);return'0(t6)'}L.push(`slli t6, ${MAP[a.r]}, 2`);if(fit(a.off*4))return`${a.off*4}(t6)`;L.push(`li a0, ${a.off*4}`,'add t6, t6, a0');return'0(t6)'};
  const time=(a,t)=>{if(a.r===undefined)L.push(`li ${t}, ${a.v*125}`);else L.push('li t6, 125',`mul ${t}, ${MAP[a.r]}, t6`)};
  switch(o.op){
    case'set':L.push(g[1].r!==undefined?`mv ${d}, ${MAP[g[1].r]}`:`li ${d}, ${g[1].v}`);break;
    case'add':case'and':if(g[1].r===undefined&&fit(g[1].v))L.push(`${o.op}i ${d}, ${d}, ${g[1].v}`);else L.push(`${o.op} ${d}, ${d}, ${reg(g[1],'t6')}`);break;
    case'sub':if(g[1].r===undefined&&fit(-g[1].v))L.push(`addi ${d}, ${d}, ${-g[1].v}`);else{const r=reg(g[1],'t6');L.push(`sub ${d}, ${d}, ${r}`)}break;
    case'mul':{const r=reg(g[1],'t6');L.push(`mul ${d}, ${d}, ${r}`);break}
    case'load':{const r=mem(g[1]);L.push(`lw ${d}, ${r}`);break}
    case'save':{const r=mem(g[0]),q=reg(g[1],'a1');L.push(`sw ${q}, ${r}`);break}
    case'dot':{const[x,y,c]=g;if(x.r===undefined&&y.r===undefined){const q=reg(c,'t6');L.push(`sw ${q}, ${SCREEN+(y.v*16+x.v)*4}(zero)`)}
      else{if(y.r!==undefined)L.push(`slli t6, ${MAP[y.r]}, 4`);else L.push(`li t6, ${y.v*16}`);if(x.r!==undefined)L.push(`add t6, t6, ${MAP[x.r]}`);else if(x.v)L.push(`addi t6, t6, ${x.v}`);L.push('slli t6, t6, 2');const q=reg(c,'a1');L.push(`sw ${q}, SCREEN(t6)`)}break}
    case'jump':L.push(`j ${rl(g[0].n)}`);break;
    case'jeq':case'jne':case'jlt':case'jge':{const p=reg(g[0],'a1'),q=reg(g[1],'t6');L.push(`${{jeq:'beq',jne:'bne',jlt:'blt',jge:'bge'}[o.op]} ${p}, ${q}, ${rl(g[2].n)}`);break}
    case'push':{const q=reg(g[0],'t6');L.push('addi sp, sp, -4',`sw ${q}, 0(sp)`);break}case'pop':L.push(`lw ${d}, 0(sp)`,'addi sp, sp, 4');break;
    case'call':L.push('addi sp, sp, -4','sw ra, 0(sp)',`call ${rl(g[0].n)}`,'lw ra, 0(sp)','addi sp, sp, 4');break;case'ret':L.push('ret');break;
    case'beep':if(g[0].r!==undefined)L.push(`mv a0, ${MAP[g[0].r]}`);else L.push(`li a0, ${g[0].v}`);time(g[1],'a1');L.push('li a7, 33','ecall');break;
    case'wait':time(g[0],'a0');L.push('li a7, 32','ecall');break;case'stop':L.push('li a7, 10','ecall')}
  return L}
// RISC-Vの1行を、やさしい命令の言い方にする
function pairRV(o,pc,ins){const n=r=>r?XREG[r]:'0',d=n(o.rd),A=n(o.rs1),B=o.rs2!==undefined?n(o.rs2):o.imm,ad=o.op==='ld'||o.op==='st'?!o.rs1?`[${o.imm}]`:o.imm?`[${A}${o.imm<0?'-':'+'}${Math.abs(o.imm)}]`:`[${A}]`:'';
  switch(o.op){
    case'ar':if(o.k==='nop')return['(ひと休み)'];if(o.f==='add'&&o.rd===2&&o.rs1===2&&o.imm)return[o.imm<0?`(スタックに${-o.imm/4}マスあける)`:`(スタックを${o.imm/4}マス片づける)`];
      if(o.f==='sll'&&o.imm!==undefined){const L=o.rd===o.rs1?[]:[`set ${d}, ${A}`];return[...L,`mul ${d}, ${2**o.imm}`]}
      if(['add','sub','mul','and'].includes(o.f)){const neg=o.imm<0&&o.f==='add',f=neg?'sub':o.f,b=neg?-o.imm:B;if(o.rd===o.rs1)return[`${f} ${d}, ${b}`];if(o.rd===o.rs2)return o.f==='sub'?[`(${d} は ${A} − ${d})`]:[`${f} ${d}, ${A}`];return[`set ${d}, ${A}`,`${f} ${d}, ${b}`]}
      return[`(${d} は ${{div:`${A} ÷ ${B}`,divu:`${A} ÷ ${B}`,rem:`${A} ÷ ${B} のあまり`,remu:`${A} ÷ ${B} のあまり`,or:`${A} と ${B} の1を集めた数`,xor:`${A} と ${B} でちがう桁`,sll:`${A} を左へ ${B} 桁`,srl:`${A} を右へ ${B} 桁`,sra:`${A} を右へ ${B} 桁`,slt:`${A} < ${B} なら 1`,sltu:`${A} < ${B} なら 1`}[o.f]})`];
    case'li':return[`set ${d}, ${o.imm===SCREEN&&/SCREEN/.test(o.raw[1])?'画面の始まり':o.imm}`];case'mv':return[`set ${d}, ${A}`];
    case'ld':return[`load ${d}, ${ad}`];case'st':return[`save ${ad}, ${n(o.rs2)}`];
    case'br':{const t=o.raw.at(-1);return[`${{beq:'jeq',bne:'jne',blt:'jlt',bge:'jge',bltu:'jlt',bgeu:'jge'}[o.c]} ${A}, ${n(o.rs2)}, ${t}`]}
    case'jal':return[o.rd?`call ${o.raw.at(-1)}`:`jump ${o.raw.at(-1)}`];case'jr':return[o.k==='ret'?'ret':`(${A} の番地へ飛ぶ)`];
    case'ecall':{for(let i=pc-1;i>=0&&i>pc-8;i--){const q=ins[i];if(q.rd===17&&q.op==='li')return[{10:'stop',31:'beep a0, a1',32:'wait a0',33:'beep a0, a1'}[q.imm]||'(仕事をたのむ)'];if(q.op==='br'||q.op==='jal')break}return['(a7 の仕事をたのむ)']}}}
const pair=p=>p.ins.map((o,i)=>p.rv?pairRV(o,i,p.ins):pairEasy(o));
function toRV(p){const out=[];let inData=false;const sw=d=>{if(d!==inData){if(!d)out.push('.text');inData=d}};
  p.src.forEach((raw,l)=>{const r=p.rows[l],m=raw.match(/(?:;|#|\/\/|；|＃)\s?(.*)$/),c=m?'# '+m[1]:'';
    if(!r||!(r.lab.length||r.o||r.data)){out.push(c);return}
    let note=c;const add=t=>{out.push(note?t.padEnd(22)+note:t);note=''};
    if(r.data){sw(true);add(`.data ${r.data[0]*4}`);out.push(`  .word ${r.data.slice(1).join(', ')}`)}else sw(false);
    for(const n of r.lab)add(rl(n)+':');if(r.o)for(const t of pairEasy(r.o))add('  '+t)});
  return out.join('\n')}

const RV_SAMPLES={
smile:`# 画面は、SCREEN から始まるメモリです
# 番地 = SCREEN + (縦*16 + 横) * 4
  li t1, SCREEN
  li t0, 4          # 黄色
  sw t0, 340(t1)    # 左の目 横5 縦5
  sw t0, 360(t1)    # 右の目 横10 縦5
  li t0, 2          # 赤
  sw t0, 592(t1)    # 口のはし
  sw t0, 660(t1)

  addi t2, t1, 728  # 口の線の始まり
  li t3, 4          # のこり4つ
kuchi:
  sw t0, 0(t2)
  addi t2, t2, 4    # となりの点は4番地先
  addi t3, t3, -1
  bnez t3, kuchi    # のこりが0になるまで

  sw t0, 680(t1)
  sw t0, 620(t1)
  li a7, 10         # 10は「おしまい」
  ecall`,
line:`# ななめの点は、17個先 = 68番地先にあります
  li t0, 0          # 色
  li t1, SCREEN
  li t2, 16
loop:
  sw t0, 0(t1)
  addi t1, t1, 68
  addi t0, t0, 1
  blt t0, t2, loop
  li a7, 10
  ecall`,
weave:`# 横×縦の答えを、そのまま色にします
  li t0, SCREEN     # 書く番地
  li t3, 16
  li t2, 0          # 縦
tate:
  li t1, 0          # 横
yoko:
  mul t4, t1, t2
  andi t4, t4, 15   # 色は0〜15
  sw t4, 0(t0)
  addi t0, t0, 4
  addi t1, t1, 1
  blt t1, t3, yoko
  addi t2, t2, 1
  blt t2, t3, tate
  li a7, 10
  ecall`,
heart:`# 絵をメモリに置いて、画面へうつします
.data
e:
  .word 0,2,2,0,0,2,2,0
  .word 2,12,12,2,2,2,2,2
  .word 2,12,2,2,2,2,2,2
  .word 2,2,2,2,2,2,2,2
  .word 0,2,2,2,2,2,2,0
  .word 0,0,2,2,2,2,0,0
  .word 0,0,0,2,2,0,0,0
.text
  la t0, e              # 読む番地
  li t1, SCREEN+272     # 書く番地 横4 縦4
  li t2, 7              # のこりの段
dan:
  li t3, 8              # のこりの点
ten:
  lw t4, 0(t0)
  sw t4, 0(t1)
  addi t0, t0, 4
  addi t1, t1, 4
  addi t3, t3, -1
  bnez t3, ten
  addi t1, t1, 32       # つぎの段の頭へ
  addi t2, t2, -1
  bnez t2, dan
  li a7, 10
  ecall`,
flower:`# a0 に横、a1 に縦、a2 に色を入れて、hana をよびます
  li a0, 4
  li a1, 4
  li a2, 12
  call hana
  li a0, 11
  li a1, 6
  li a2, 8
  call hana
  li a0, 5
  li a1, 11
  li a2, 3
  call hana
  li a7, 10
  ecall

hana:
  slli t0, a1, 4
  add t0, t0, a0
  slli t0, t0, 2    # (縦*16+横)*4
  li t1, 4
  sw t1, SCREEN(t0) # まんなか
  addi t0, t0, SCREEN
  sw a2, -4(t0)     # 左
  sw a2, 4(t0)      # 右
  sw a2, -64(t0)    # 上
  sw a2, 64(t0)     # 下
  ret`,
run:`# 消して、動かして、灯す。これがアニメの基本です
# ずっと続くので、止めるときは「止める」を押します
  li t0, 0          # 横の場所
  li t3, 4          # 黄色
loop:
  slli t1, t0, 2
  addi t1, t1, 512  # 縦8の段
  sw zero, SCREEN(t1)
  addi t0, t0, 1
  andi t0, t0, 15   # 16になったら0に戻る
  slli t1, t0, 2
  addi t1, t1, 512
  sw t3, SCREEN(t1)
  j loop`,
song:`# ecall 33番は、a0の高さの音を a1ミリ秒 鳴らします
.data
oto:    .word 60,60,67,67,69,69,67, 65,65,64,64,62,62,60
nagasa: .word 250,250,250,250,250,250,500
        .word 250,250,250,250,250,250,500
.text
  la s0, oto
  la s1, nagasa
  li s2, 0          # 何番目の音か
  li s3, 14
loop:
  lw a0, 0(s0)
  lw a1, 0(s1)
  li t0, 75
  sub t0, t0, a0    # 高い音ほど上に
  slli t0, t0, 4
  add t0, t0, s2
  slli t0, t0, 2
  li t1, 4
  sw t1, SCREEN(t0)
  li a7, 33
  ecall
  addi s0, s0, 4
  addi s1, s1, 4
  addi s2, s2, 1
  blt s2, s3, loop
  li a7, 10
  ecall`,
mine:`# ここは自由に使えます
  li t0, 4
  li t1, SCREEN
  sw t0, 476(t1)    # 横7 縦7
`};

return{SCR,OPS,RV_REF,EASY_SAMPLES,RV_SAMPLES,EREG:R,XREG,assemble:(src,rv)=>rv?assembleRV(src):assemble(src),machine,step,back,told,fmt,tone,pair,toRV,setRadix:r=>{radix=r}}})();
if(typeof module!=='undefined')module.exports=ASM;
