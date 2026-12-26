/* OF GOLD analysis engine - uses closed candles only, so signals never repaint */
var OFEngine=(function(){
const M15=900000,H1=3600000,H4=14400000,D1=86400000;
function ema(a,n){const k=2/(n+1),r=[];let p=a[0];for(let i=0;i<a.length;i++){p=i?a[i]*k+p*(1-k):a[0];r.push(p)}return r}
function rma(a,n){const r=[];let p=a[0];for(let i=0;i<a.length;i++){p=i?(p*(n-1)+a[i])/n:a[0];r.push(p)}return r}
function rsi(c,n){const g=[0],l=[0];for(let i=1;i<c.length;i++){const d=c[i]-c[i-1];g.push(Math.max(d,0));l.push(Math.max(-d,0))}const ag=rma(g,n),al=rma(l,n);return ag.map((v,i)=>al[i]===0?(v===0?50:100):100-100/(1+v/al[i]))}
function atr(x,n){return rma(x.map((k,i)=>i?Math.max(k.h-k.l,Math.abs(k.h-x[i-1].c),Math.abs(k.l-x[i-1].c)):k.h-k.l),n)}
function adx(x,n){const p=[0],m=[0];for(let i=1;i<x.length;i++){const u=x[i].h-x[i-1].h,d=x[i-1].l-x[i].l;p.push(u>d&&u>0?u:0);m.push(d>u&&d>0?d:0)}
const a=atr(x,n),sp=rma(p,n),sm=rma(m,n),pdi=sp.map((v,i)=>a[i]?100*v/a[i]:0),mdi=sm.map((v,i)=>a[i]?100*v/a[i]:0);
const dx=pdi.map((v,i)=>v+mdi[i]?100*Math.abs(v-mdi[i])/(v+mdi[i]):0);return{adx:rma(dx,n),pdi,mdi}}
function agg(x,ms){const r=[];for(const k of x){const t=Math.floor(k.t/ms)*ms,L=r[r.length-1];if(L&&L.t===t){L.h=Math.max(L.h,k.h);L.l=Math.min(L.l,k.l);L.c=k.c}else r.push({t,o:k.o,h:k.h,l:k.l,c:k.c})}return r}
function pack(x){const c=x.map(k=>k.c);return{x,c,e20:ema(c,20),e50:ema(c,50),e200:ema(c,200),rsi:rsi(c,14)}}
/* for every 15m bar, index of the last FULLY CLOSED higher-timeframe bar */
function mapIdx(x,h,ms){let j=-1;return x.map(k=>{while(j+1<h.length&&h[j+1].t+ms<=k.t+M15)j++;return j})}
function prepare(x){
const p=pack(x),h1=pack(agg(x,H1)),h4=pack(agg(x,H4));
p.atr=atr(x,14);Object.assign(p,adx(x,14));
const f=ema(p.c,12),s=ema(p.c,26);p.macd=f.map((v,i)=>v-s[i]);p.sig=ema(p.macd,9);
p.h1=h1;p.h4=h4;p.i1=mapIdx(x,h1.x,H1);p.i4=mapIdx(x,h4.x,H4);
p.bb=p.c.map((_,i)=>{if(i<19)return null;const w=p.c.slice(i-19,i+1),m=w.reduce((a,b)=>a+b)/20,sd=Math.sqrt(w.reduce((a,b)=>a+(b-m)**2,0)/20);return{m,u:m+2*sd,l:m-2*sd}});
p.stoch=x.map((k,i)=>{const w=x.slice(Math.max(0,i-13),i+1),hi=Math.max(...w.map(v=>v.h)),lo=Math.min(...w.map(v=>v.l));return hi===lo?50:100*(k.c-lo)/(hi-lo)});
const days=agg(x,D1).filter(d=>new Date(d.t).getUTCDay()%6!==0);let j=-1;
p.pivot=x.map(k=>{while(j+1<days.length&&days[j+1].t+D1<=k.t)j++;if(j<0)return null;const d=days[j],P=(d.h+d.l+d.c)/3;return{P,R1:2*P-d.l,S1:2*P-d.h,PDH:d.h,PDL:d.l}});
return p}
function swings(x,i){const hi=[],lo=[];for(let k=i-3;k>Math.max(3,i-120);k--){let H=true,L=true;for(let j=1;j<=3;j++){if(x[k].h<x[k-j].h||x[k].h<x[k+j].h)H=false;if(x[k].l>x[k-j].l||x[k].l>x[k+j].l)L=false}if(H)hi.push({i:k,v:x[k].h});if(L)lo.push({i:k,v:x[k].l})}return{hi,lo}}
/* analyse bar i for one direction d (+1 buy, -1 sell) */
function side(p,i,d){
const x=p.x,k=x[i],q=x[i-1],c=k.c,A=p.atr[i],j1=p.i1[i],j4=p.i4[i],a=p.h1,b=p.h4,list=[];
const add=(name,ok,w)=>list.push({name,ok:!!ok,w});
const sw=swings(x,i),near=(v)=>v!=null&&Math.abs(c-v)<=A*0.8;
add('4H ট্রেন্ড (EMA 20/50)',d*(b.e20[j4]-b.e50[j4])>0,12);
add('1H ট্রেন্ড (EMA 50)',d*(a.c[j1]-a.e50[j1])>0,10);
add('1H বড় ট্রেন্ড (EMA 200)',d*(a.c[j1]-a.e200[j1])>0,6);
add('15M EMA বিন্যাস',d*(p.e20[i]-p.e50[i])>0,7);
add('15M EMA 200 দিক',d*(c-p.e200[i])>0,4);
add('MACD মোমেন্টাম',d*(p.macd[i]-p.sig[i])>0&&d*((p.macd[i]-p.sig[i])-(p.macd[i-1]-p.sig[i-1]))>0,7);
add('RSI সঠিক জোন',d>0?p.rsi[i]>45&&p.rsi[i]<68:p.rsi[i]<55&&p.rsi[i]>32,6);
add('1H RSI সমর্থন',d*(a.rsi[j1]-50)>0,4);
add('ADX শক্তিশালী ট্রেন্ড',p.adx[i]>20&&d*(p.pdi[i]-p.mdi[i])>0,8);
add('Stochastic ঘুরছে',d*(p.stoch[i]-p.stoch[i-1])>0&&(d>0?p.stoch[i]<85:p.stoch[i]>15),3);
add('Bollinger অবস্থান',p.bb[i]&&d*(c-p.bb[i].m)>0&&(d>0?c<p.bb[i].u:c>p.bb[i].l),3);
const engulf=d*(k.c-k.o)>0&&d*(q.c-q.o)<0&&d*(k.c-q.o)>0;
const body=Math.abs(k.c-k.o),wick=d>0?Math.min(k.o,k.c)-k.l:k.h-Math.max(k.o,k.c);
add('ক্যান্ডেল কনফার্মেশন (Engulfing/Pin)',engulf||(wick>body*1.8&&wick>A*0.4),8);
const pull=x.slice(i-4,i+1).some(v=>d>0?v.l<=p.e20[i]+A*0.2:v.h>=p.e20[i]-A*0.2)&&d*(c-p.e20[i])>0;
add('EMA পুলব্যাক এন্ট্রি',pull,8);
const lv=d>0?sw.hi[0]:sw.lo[0];add('স্ট্রাকচার ব্রেক (BOS)',lv&&d*(c-lv.v)>0&&d*(x[i-3].c-lv.v)<=0,7);
const lq=d>0?sw.lo[0]:sw.hi[0];add('লিকুইডিটি সুইপ',lq&&x.slice(i-3,i+1).some(v=>d>0?v.l<lq.v:v.h>lq.v)&&d*(c-lq.v)>0,7);
let fvg=false;for(let n=i-12;n<i;n++){const lo=d>0?x[n-2].h:x[n].h,hi=d>0?x[n].l:x[n-2].l;if(hi-lo>A*0.3&&k.l<=hi&&k.h>=lo&&d*(k.c-k.o)>0)fvg=true}
add('Fair Value Gap রিটেস্ট',fvg,5);
const P=p.pivot[i];add('ডেইলি পিভট দিক',P&&d*(c-P.P)>0,4);
add('সাপোর্ট/রেজিস্ট্যান্স বাউন্স',(d>0?sw.lo:sw.hi).slice(0,5).some(v=>near(v.v))||(P&&(near(d>0?P.S1:P.R1)||near(d>0?P.PDL:P.PDH))),5);
const s2=d>0?sw.lo:sw.hi;add('RSI ডাইভারজেন্স',s2.length>1&&d*(s2[0].v-s2[1].v)<0&&d*(p.rsi[s2[0].i]-p.rsi[s2[1].i])>0&&i-s2[0].i<12,5);
const total=list.reduce((s,v)=>s+v.w,0),got=list.reduce((s,v)=>s+(v.ok?v.w:0),0);
/* obstacle: nearest opposite level */
const lv2=(d>0?sw.hi:sw.lo).map(v=>v.v).concat(P?[d>0?P.R1:P.S1,d>0?P.PDH:P.PDL]:[]).filter(v=>d*(v-c)>0.2);
const obstacle=lv2.length?Math.min(...lv2.map(v=>Math.abs(v-c))):Infinity;
return{d,list,score:Math.round(got/total*100),obstacle,sw}}
function evaluate(p,i,cfg){
const k=p.x[i],A=p.atr[i],close=k.t+M15,hr=new Date(close).getUTCHours();
const B=side(p,i,1),S=side(p,i,-1),best=B.score>=S.score?B:S,d=best.d,other=d>0?S:B;
const blocks=[];
if(cfg.session&&(hr<7||hr>=20))blocks.push('লন্ডন/নিউইয়র্ক সেশনের বাইরে');
if(best.score<cfg.minScore)blocks.push('স্কোর '+best.score+'% (দরকার '+cfg.minScore+'%)');
if(best.score-other.score<20)blocks.push('বাজারের দিক পরিষ্কার নয়');
if(!best.list[0].ok||!best.list[1].ok)blocks.push('বড় টাইমফ্রেম ট্রেন্ডের বিপরীতে');
if(p.adx[i]<18)blocks.push('সাইডওয়ে মার্কেট (ADX কম)');
if(k.h-k.l>A*2.8)blocks.push('হঠাৎ বড় স্পাইক, সম্ভবত নিউজ');
/* levels, whole dollars */
const entry=Math.round(k.c),sw=d>0?best.sw.lo[0]:best.sw.hi[0];
let risk=sw&&d*(entry-sw.v)>0?Math.abs(entry-sw.v)+A*0.25:A*1.5;
risk=Math.ceil(Math.min(Math.max(risk,A*1.2,4),Math.max(A*2.5,5)));
const reward=Math.max(1,Math.round(risk*cfg.rr));
if(best.obstacle<reward*0.6)blocks.push('সামনে কাছেই শক্ত লেভেল');
return{t:close,dir:d,score:best.score,buy:B.score,sell:S.score,list:best.list,blocks,price:k.c,atr:A,adx:p.adx[i],rsi:p.rsi[i],
entry,sl:entry-d*risk,tp:entry+d*reward,ok:!blocks.length}}
/* if TP and SL are both inside one candle we count it as a LOSS */
function outcome(s,candles){for(const k of candles){if(k.t<s.t)continue;
const hitSL=s.dir>0?k.l<=s.sl:k.h>=s.sl,hitTP=s.dir>0?k.h>=s.tp:k.l<=s.tp;
if(hitSL)return{r:'SL',t:k.t};if(hitTP)return{r:'TP',t:k.t};if(k.t-s.t>D1)return{r:'EXP',t:k.t,c:k.c}}return null}
const dayKey=t=>new Date(t+6*H1).toISOString().slice(0,10);
function backtest(x,cfg){
const p=prepare(x),trades=[];let busy=0,last=0;const per={};
for(let i=900;i<x.length-1;i++){const t=x[i].t+M15;if(t<busy||t-last<cfg.gap*H1)continue;
const day=dayKey(t);if((per[day]||0)>=cfg.maxDay)continue;
const s=evaluate(p,i,cfg);if(!s.ok)continue;
const o=outcome(s,x.slice(i+1,i+110));if(!o)continue;
const risk=Math.abs(s.entry-s.sl),cost=0.35;
const pnl=o.r==='TP'?Math.abs(s.tp-s.entry)-cost:o.r==='SL'?-risk-cost:s.dir*(o.c-s.entry)-cost;
trades.push(Object.assign({},s,{result:o.r,R:pnl/risk}));per[day]=(per[day]||0)+1;last=t;busy=o.t+M15}
const w=trades.filter(v=>v.result==='TP').length,l=trades.filter(v=>v.result==='SL').length;
let eq=0,pk=0,dd=0;for(const v of trades){eq+=v.R;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq)}
return{trades,w,l,n:trades.length,rate:w+l?Math.round(w/(w+l)*100):0,netR:eq,dd,days:new Set(x.slice(900).map(k=>dayKey(k.t))).size}}
/* shared live step: returns messages to send and mutates state */
function step(candles,state,cfg,now){
const x=candles.filter(k=>k.t+M15<=now),events=[];if(x.length<1000)return{events,x,error:'যথেষ্ট ডেটা নেই'};
const p=prepare(x),i=x.length-1,a=evaluate(p,i,cfg);
state.history=state.history||[];
const open=state.history.find(s=>!s.result);
if(open){const o=outcome(open,candles);if(o){open.result=o.r;events.push({type:'result',s:open})}}
const stale=now-candles[candles.length-1].t>45*60000;
const today=state.history.filter(s=>dayKey(s.t)===dayKey(a.t)).length,last=state.history.length?state.history[state.history.length-1].t:0;
if(stale)a.blocks.unshift('মার্কেট বন্ধ অথবা ডেটা পুরনো');
if(state.history.some(s=>!s.result))a.blocks.push('আগের সিগন্যাল এখনো চলছে');
if(today>=cfg.maxDay)a.blocks.push('আজকের সিগন্যাল সীমা পূর্ণ');
if(a.t-last<cfg.gap*H1)a.blocks.push('দুই সিগন্যালের মাঝে বিরতি চলছে');
const price=candles[candles.length-1].c;
if(!a.blocks.length&&Math.abs(price-a.entry)>a.atr*0.5)a.blocks.push('দাম এন্ট্রি থেকে সরে গেছে');
a.ok=!a.blocks.length;a.stale=stale;
if(a.ok){const s={t:a.t,dir:a.dir,entry:a.entry,sl:a.sl,tp:a.tp,score:a.score};state.history.push(s);state.history=state.history.slice(-200);events.push({type:'signal',s})}
return{events,x,analysis:a,price}}
function message(e){const s=e.s,side=s.dir>0?'🟢 BUY':'🔴 SELL',time=new Date(s.t).toLocaleString('en-GB',{timeZone:'Asia/Dhaka',hour12:true});
if(e.type==='result')return(s.result==='TP'?'✅ TARGET PROFIT হিট':s.result==='SL'?'❌ STOP LOSS হিট':'⌛ সিগন্যালের মেয়াদ শেষ')+'\nXAU/USD '+side+' @ '+s.entry;
return'🏆 OF GOLD সিগন্যাল\nXAU/USD  '+side+'\n\n▶️ Entry: '+s.entry+'\n🛑 Stop Loss: '+s.sl+'\n🎯 Take Profit: '+s.tp+'\n\n📊 কনফ্লুয়েন্স স্কোর: '+s.score+'%\n🕒 '+time+' (ঢাকা)\n⚠️ লাভের নিশ্চয়তা নেই। ঝুঁকি ১-২% রাখুন।'}
function parse(j){if(!j||!j.values)throw new Error((j&&j.message)||'ডেটা পাওয়া যায়নি');return j.values.map(v=>({t:Date.parse(v.datetime.replace(' ','T')+'Z'),o:+v.open,h:+v.high,l:+v.low,c:+v.close})).filter(k=>isOpen(k.t)).sort((a,b)=>a.t-b.t)}
/* gold is closed on weekends, 25 Dec and 1 Jan: the feed still sends junk bars then */
function isOpen(t){const d=new Date(t),w=d.getUTCDay(),h=d.getUTCHours(),md=(d.getUTCMonth()+1)*100+d.getUTCDate();return!(w===6||(w===5&&h>=22)||(w===0&&h<23)||md===1225||md===101)}
const url=key=>'https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=15min&outputsize=5000&timezone=UTC&apikey='+encodeURIComponent(key);
return{prepare,evaluate,backtest,step,message,parse,url,outcome}
})();
if(typeof module!=='undefined')module.exports=OFEngine;
