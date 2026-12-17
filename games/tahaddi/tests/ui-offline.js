const {chromium}=require('playwright');
const SD=process.env.SD||'.';
(async()=>{
 const b=await chromium.launch(); const out=[]; const errs=[];
 const ctx=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,serviceWorkers:'allow'});
 const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push('pageerror '+e.message));
 p.on('console',m=>{if(m.type()==='error')errs.push('console '+m.text())});
 await p.goto('http://localhost:8123/');
 await p.waitForFunction(()=>navigator.serviceWorker&&navigator.serviceWorker.controller||navigator.serviceWorker.ready.then(()=>true),null,{timeout:15000});
 await p.evaluate(()=>navigator.serviceWorker.ready);
 await p.reload(); await p.waitForTimeout(3000);
 out.push('SW controlled: '+await p.evaluate(()=>!!navigator.serviceWorker.controller));
 await ctx.setOffline(true);
 await p.reload(); await p.waitForTimeout(1500);
 out.push('offline menu rendered: '+(await p.locator('#view').innerText()).slice(0,40).replace(/\n/g,' '));
 // horizontal scroll check at several widths
 for(const [w,h] of [[360,740],[414,896],[740,360]]){
  await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(300);
  const o=await p.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  out.push(`overflowX @${w}x${h}: ${o}`);
 }
 await p.setViewportSize({width:390,height:844});
 // run a career offline via engine API
 const r=await p.evaluate(async()=>{
  const LG=window.LG; const clubs=LG.CLUBS||LG.D&&LG.D.CLUBS;
  return {keys:Object.keys(LG).slice(0,40)};
 });
 out.push('LG keys: '+r.keys.join(','));
 await p.screenshot({path:SD+'/offline-menu.png'});
 console.log(out.join('\n')); console.log('errors:',JSON.stringify(errs));
 await b.close();
})();
