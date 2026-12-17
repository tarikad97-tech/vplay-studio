const LG=require("./load")(), run=require("./bot");
const N=+process.argv[2]||300, pos=process.argv[3]||"FW";
if(process.argv[4]) LG.TUNE.goal=+process.argv[4];
LG.seed(12345);
const q=(a,p)=>a[Math.min(a.length-1,Math.floor(a.length*p))];
const res=[];
for(let i=0;i<N;i++){const o={name:"x",pos,cid:LG.pk(LG.ROWS).id,nat:"MA"};if(process.env.POT)o.pot=+process.env.POT+LG.RI(-1,1);if(process.env.CLUB)o.cid=process.env.CLUB;const c=run(LG,o,{deals:1});const t=LG.totals(c);
 res.push({g:t.g,a:t.a,ap:t.ap,pot:c.pot,peak:c.peak,ms:Math.max(...c.log.map(l=>l.g)),seasons:c.log.length,age:c.retiredAge,bo:c.aw.bo,cash:c.fin.cash,tit:t.titles})}
const g=res.map(r=>r.g).sort((a,b)=>a-b);
console.log(pos,"N",N,"goals mean",Math.round(LG.sum(g)/N),"p10",q(g,.1),"p50",q(g,.5),"p90",q(g,.9),"p99",q(g,.99),"max",g[g.length-1],">=900:",res.filter(r=>r.g>=900).length,">=700:",res.filter(r=>r.g>=700).length);
const bands=[[0,75],[75,85],[85,92],[92,95],[95,100]];
for(const [a,b] of bands){const r=res.filter(x=>x.pot>=a&&x.pot<b);if(!r.length)continue;const gs=r.map(x=>x.g).sort((x,y)=>x-y);
 console.log(` pot ${a}-${b} n=${r.length} goals med ${q(gs,.5)} max ${gs[gs.length-1]} peak ${Math.round(LG.sum(r,"peak")/r.length)} maxSeason ${Math.round(LG.sum(r,"ms")/r.length)} seasons ${(LG.sum(r,"seasons")/r.length).toFixed(1)} bo ${(LG.sum(r,"bo")/r.length).toFixed(2)} cash €${Math.round(LG.sum(r,"cash")/r.length)}M`)}
