// لاعب آلي يتخذ قرارات معقولة (يُستعمل في معايرة التوازن والاختبارات)
module.exports = function runCareer(LG, o, policy = {}) {
  const c = LG.createCareer(o);
  if (policy.focus) c.focus = policy.focus;
  let guard = 0;
  while (c.status === "active" && guard++ < 40) {
    LG.playSeason(c);
    LG.openMarket(c);
    const M = c.market;
    if (M.forced || (M.canRetire && c.age >= 33 && LG.ovr(c) < (policy.retireBelow || (c.age >= 37 ? 72 : 62)))) { LG.retire(c); break; }
    const open = M.offers.filter(x => x.status === "open" && x.kind !== "loan");
    const cur = LG.CL[c.cid];
    const W = c.world;
    const score = x => W.s[x.cid] + (x.role === "مهمَّش" ? -30 : x.role === "احتياطي" ? -14 : x.role === "بديل متناوب" ? -5 : 0) + (x.kind === "renew" ? 1 : 0);
    const best = open.sort((a, b) => score(b) - score(a))[0];
    if (best && (M.expired || (best.kind === "move" && score(best) > W.s[cur.id] + 3 && !c.loanFrom))) LG.signOffer(c, best.id);
    if (policy.deals) M.deals.forEach(d => LG.acceptDeal(c, d.id));
    LG.finishMarket(c);
  }
  if (c.status === "active") LG.retire(c);
  return c;
};
