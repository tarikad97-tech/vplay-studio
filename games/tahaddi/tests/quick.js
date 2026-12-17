const LG=require("./load")();
LG.seed(7);
const c=LG.createCareer({name:"t",pos:"FW",cid:"raja",pot:97});
for(let i=0;i<24&&c.status==="active";i++){
  const r=LG.playSeason(c);
  console.log(r.age,LG.CL[r.cid].id,"ovr",r.ovr,"g",r.g,"a",r.a,"rank",r.rank,"rat",r.pf,r.titles);
  LG.openMarket(c);
  const best=c.market.offers.filter(o=>o.status==="open"&&o.kind!=="loan").sort((a,b)=>LG.CL[b.cid].s0-LG.CL[a.cid].s0)[0];
  if(c.market.expired&&best) LG.signOffer(c,best.id);
  if(c.market.forced){LG.retire(c);break;}
  LG.finishMarket(c);
}
console.log(LG.totals(c).g, LG.fm(c.fin.cash));
