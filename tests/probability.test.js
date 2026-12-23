const assert = require('node:assert/strict');
const {test} = require('node:test');
const {rate,pulls,calculate,advance} = require('../js/probability');
test('回数とソフト天井',()=>{
  assert.equal(pulls(12800,5),85);
  assert.equal(pulls(159,0),0);
  assert.deepEqual([73,74,75,80,85,89,90].map(i=>rate(i,true)),[.006,.066,.126,.426,.726,.966,1]);
});
test('天井リセット・すり抜け後の確定と解除',()=>{
  const a=new Float64Array(540),b=a.slice(),rates=Array(90).fill(.006);
  rates[89]=1;
  a[89]=1;
  advance(a,b,rates,2,0);
  assert.equal(b[90],.5);
  assert.equal(b[180],.5);
  a.fill(0);
  a[179]=1;
  advance(a,b,rates,2,0);
  assert.equal(b[180],1);
  assert.equal(b.reduce((x,y)=>x+y),1);
});
for(const soft of [false,true]) {
  const calc=(n,opts={})=>calculate({n,...opts},soft);
  test('境界と85連 soft='+soft,()=>{
    assert.equal(calc(0).one,0);
    assert.equal(calc(0).star,0);
    assert.equal(calc(1,{pity:89}).star,1);
    assert.equal(calc(1,{pity:89,guaranteed:true}).one,1);
    assert.equal(calc(180).one,1);
    assert.equal(calc(85,{quick:true}).one.toFixed(4),soft?'0.5721':'0.2466');
    assert.equal(calc(85).one.toFixed(4),soft?'0.5721':'0.2466');
  });
  test('分布と最小回数 soft='+soft,()=>{
    const x={pity:35,guaranteed:true,goal:2};
    const {required,tail}=calc(250,x);
    assert.ok(Math.abs(tail[0]-1)<1e-12);
    assert.ok(calc(required-1,x).target<.9);
    assert.ok(calc(required,x).target>=.9);
    assert.equal(calc(0,{...x,percent:100}).required,235);
    assert.equal(calc(0,{percent:100}).required,180);
  });
}
test('グラフと分布の一致・天井での保証',()=>{
  for(const soft of [false,true]) {
    for(const n of [0,1,85,180,181,200]) {
      const r=calculate({n,pity:89,guaranteed:true,goal:2,percent:100},soft);
      assert.ok(Math.abs(r.curve[n]-r.target)<1e-12);
      assert.equal(r.required,181);
      assert.equal(r.curve[181],1);
      assert.ok(r.curve.every((p,t)=>!t||p>=r.curve[t-1]));
    }
  }
});
test('公式導出モデルの分岐・確定・必要回数と分布',()=>{
  const {soft,pickup}=require('../js/probability').models[2];
  const calc=(n,opts={})=>calculate({n,pity:89,percent:55,...opts},soft,pickup);
  const r=calc(1);
  assert.equal(r.one,.5625);
  assert.equal(r.exact[0],.4375);
  assert.equal(r.required,1);
  assert.equal(r.curve[1],r.mean);
  assert.equal(calc(1,{guaranteed:true}).one,1);
  assert.equal(calc(1,{pity:73}).star,calculate({n:1,pity:73},true).star);
  const x=calc(160,{goal:2});
  assert.ok(Math.abs(x.tail[0]-1)<1e-12);
  assert.ok(Math.abs(x.target-x.curve[160])<1e-12);
  assert.ok(x.curve[x.required-1]<.55 && x.curve[x.required]>=.55);
});
