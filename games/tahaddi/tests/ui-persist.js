const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']});
 const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['camera','microphone']});
 const p=await ctx.newPage(); const errs=[];
 p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 await p.goto('http://localhost:8123/'); await p.waitForTimeout(1500);
 const r=await p.evaluate(async()=>{
  const c=LG.createCareer({name:"اختبار",pos:"FW",cid:"real",pot:90});
  for(let i=0;i<3;i++){LG.playSeason(c);LG.openMarket(c);const o=c.market.offers.find(x=>x.status==='open'&&x.kind==='renew');if(c.market.expired&&o)LG.signOffer(c,o.id);LG.finishMarket(c);}
  await LG.Store.save(c); const id=c.id; return {id,age:c.age,seasons:c.log.length,mode:LG.Store.mode};
 });
 console.log('saved',JSON.stringify(r));
 await ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1200);
 const r2=await p.evaluate(async(id)=>{const c=await LG.Store.load(id);return {ok:!!c,age:c&&c.age,seasons:c&&c.log.length,list:(await LG.Store.list()).length}},r.id);
 console.log('after reload (offline)',JSON.stringify(r2));
 const v=await p.evaluate(async()=>{
  const c=(await LG.Store.load((await LG.Store.list())[0].id));
  try{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const s=cv.captureStream(); const rec=new MediaRecorder(s); return {mr:true,type:rec.mimeType,studio:typeof LG.Studio.video}; }catch(e){return {mr:false,e:String(e)}}
 });
 console.log('recorder',JSON.stringify(v));
 const cam=await p.evaluate(async()=>{try{const s=await navigator.mediaDevices.getUserMedia({video:true});s.getTracks().forEach(t=>t.stop());return 'camera ok'}catch(e){return 'camera err '+e.name}});
 console.log(cam);
 console.log('errors',JSON.stringify(errs)); await b.close();
})();
