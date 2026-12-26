// OF GOLD 24/7 runner (Node 18+). Env: TWELVE_KEY, TG_TOKEN, TG_CHAT
const fs=require('fs'),E=require('./engine.js');
const {TWELVE_KEY,TG_TOKEN,TG_CHAT}=process.env;
const cfg={minScore:65,rr:1.2,maxDay:4,gap:2,session:true}; // ওয়েবসাইটের সেটিংসের সাথে মিলিয়ে নিন
const FILE=__dirname+'/state.json';
async function send(text){const r=await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chat_id:TG_CHAT,text})});if(!r.ok)throw new Error('Telegram error '+r.status)}
(async()=>{
  if(!TWELVE_KEY||!TG_TOKEN||!TG_CHAT)throw new Error('TWELVE_KEY, TG_TOKEN, TG_CHAT সেট করুন');
  if(process.env.TEST==='true')await send('✅ OF GOLD সার্ভার বট সংযুক্ত হয়েছে');
  let state={history:[]};try{state=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch(e){}
  const candles=E.parse(await(await fetch(E.url(TWELVE_KEY))).json());
  const r=E.step(candles,state,cfg,Date.now());
  if(r.error)throw new Error(r.error);
  for(const e of r.events)await send(E.message(e));
  fs.writeFileSync(FILE,JSON.stringify(state));
  console.log(r.analysis.ok?'SIGNAL':'wait: '+r.analysis.blocks.join(', '));
})().catch(e=>{console.error(e.message);process.exit(1)});
