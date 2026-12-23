'use strict';
const Gacha = (() => {
  const models = [
    {name:'ソフト天井なしモデル', soft:false, pickup:0.5},
    {name:'コミュニティ統計モデル', soft:true, pickup:0.5},
    {name:'激アツモデル', soft:true, pickup:0.5625}
  ];
  const rate = (draw, soft) => draw >= 90 ? 1 :
    (6 + (soft ? Math.max(0, draw - 73) * 60 : 0)) / 1000;
  const pulls = (jade, tickets) => Math.floor(jade / 160) + tickets;
  const limit = (k, pity, guaranteed) => k * 180 - pity - 90 * guaranteed;

  // Each block stores 90 normal states followed by 90 guaranteed states.
  // The last block absorbs all counts >= cap when only a threshold is needed.
  function advance(src, dst, rates, cap, top, pickup=0.5) {
    let highest = 0;
    dst.fill(0, 0, (Math.min(cap, top + 1) + 1) * 180);
    for (let k = 0; k <= top; k++) {
      const base = k * 180, next = Math.min(k + 1, cap) * 180;
      for (let c = 0; c < 90; c++) {
        const a = src[base+c], b = src[base+90+c];
        if (!a && !b) continue;
        const p = rates[c];
        if (c < 89) {
          dst[base+c+1] += a * (1-p);
          dst[base+91+c] += b * (1-p);
        }
        dst[base+90] += a * p * (1-pickup);
        dst[next] += (a * pickup + b) * p;
        if (dst[next]) highest = next/180;
      }
    }
    return highest;
  }

  function calculate({n, pity=0, guaranteed=false, goal=1, percent=90, quick=false}, soft, pickup=0.5) {
    const rates = Array.from({length:90}, (_,c)=>rate(c+1, soft));
    function initial(cap) {
      const dp = new Float64Array((cap+1)*180);
      dp[pity + 90*guaranteed] = 1;
      return dp;
    }
    const cap = quick ? 1 : n;
    let dp = initial(cap), buffer = new Float64Array(dp.length);
    let noStar = 1, top = 0;
    for (let i=0; i<(quick ? Math.min(n,180) : n); i++) {
      if (i+pity < 90) noStar *= 1-rates[i+pity];
      top = Math.max(top, advance(dp, buffer, rates, cap, top, pickup));
      [dp,buffer] = [buffer,dp];
    }
    const exact = Array(cap+1).fill(0);
    for (let j=0; j<dp.length; j++) exact[Math.floor(j/180)] += dp[j];
    const tail = Array(cap+2).fill(0);
    for (let k=cap; k>=0; k--) tail[k] = tail[k+1]+exact[k];
    const chance = k => n >= limit(k,pity,guaranteed) ? 1 : (tail[k] || 0);
    if (quick) return {one:chance(1),miss:exact[0]};

    // A capped DP gives every successive CDF value in one forward pass.
    const bound = limit(goal,pity,guaranteed);
    const curve = new Float64Array(Math.max(n,bound)+1);
    curve.fill(1,bound);
    dp = initial(goal);
    buffer = new Float64Array(dp.length);
    let reached = 0;
    const base = (goal-1)*180;
    for (let i=1; i<bound; i++) {
      for (let c=0; c<90; c++)
        reached += (dp[base+c]*pickup + dp[base+90+c])*rates[c];
      curve[i] = Math.min(1,reached);
      advance(dp,buffer,rates,goal,Math.min(i-1,goal-1),pickup);
      [dp,buffer] = [buffer,dp];
    }
    const required = percent===100 ? bound : curve.findIndex(v=>v>=percent/100);
    return {star:1-noStar, one:chance(1), target:chance(goal), exact, tail, curve,
      mean:exact.reduce((sum,p,k)=>sum+k*p,0), required};
  }
  return {models,rate,pulls,limit,calculate,advance};
})();
if (typeof module !== 'undefined') module.exports = Gacha;
