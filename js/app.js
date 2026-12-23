'use strict';
const $ = s => document.querySelector(s);
const pages = [...document.querySelectorAll('section')];
const tabs = [...document.querySelectorAll('nav button')];
const dialog = $('dialog');
const models = Gacha.models.map(m=>m.name);
let worker;
function show(i) {
  pages.forEach((page,j)=>{
    page.hidden = j!==i;
    tabs[j].setAttribute('aria-pressed',i===j);
  });
}
tabs.forEach((tab,i)=>tab.onclick=()=>show(i));
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog) dialog.close()};
function read(id,min,max) {
  const field = $('#'+id);
  const raw = field.value.trim(), value = Number(raw);
  const decimal = id==='percent';
  const valid = decimal ? /^(?:\d+\.?\d*|\.\d+)$/.test(raw) && value>0 :
    /^\d+$/.test(raw) && value>=min;
  if (!valid || value>max) {
    const range = decimal ? '0より大きく100以下の数値' : min+'〜'+max+'の整数';
    throw Error((field.closest('label').firstChild.textContent.trim() ||
      (id==='jade'?'所持星玉数':'所持星軌専用チケット数'))+'は'+range+'で入力してください。');
  }
  return value;
}
function pct(p,possible,sure) {
  if(sure) return '100.00%';
  if(!possible) return '0.00%';
  const rounded = (p*100).toFixed(2);
  return rounded==='100.00'?'＞99.99%':rounded==='0.00'?'＜0.01%':rounded+'%';
}
function render(box,x,results) {
  const {n,pity,guaranteed,goal,percent,quick,jade,tickets}=x;
  const certain = k => n>=Gacha.limit(k,pity,guaranteed);
  const chance = (r,k) => pct(k===1?r.one:r.tail[k],n>=k,certain(k));
  const pair = fn => results.map((r,i)=>'<td class="m'+i+'">'+fn(r)+'</td>').join('');
  const row = (name,fn)=>'<tr><th>'+name+'</th>'+pair(fn)+'</tr>';
  const head = title=>'<tr><th>'+title+'</th>'+models.map((m,i)=>'<th class="m'+i+'">'+m+'</th>').join('')+'</tr>';
  box.innerHTML='<button class="detail">ⓘ 計算詳細</button><h2>'+(quick?'計算結果':'分析結果')+'</h2>';
  if(quick) {
    box.innerHTML+='<div class="total"><strong>'+n+'<em>連</em></strong><button class="go">詳細な確率分析へ　→</button></div>'+
      '<div class="split">星玉から <b>'+Gacha.pulls(jade,0)+'連</b>　 ┃　 チケットから <b>'+tickets+'連</b></div>'+
      '<h3>ピックアップを1体以上獲得する確率</h3><div class="cards">'+
      results.map((r,i)=>'<div class="m'+i+'">'+models[i]+'<strong>'+chance(r,1)+'</strong></div>').join('')+
      '</div><small>天井カウント 0 ・ ピックアップ未確定から計算</small>';
    box.querySelector('.go').onclick=()=>{$('#n').value=n; update(false); show(1)};
  } else {
    box.innerHTML+='<h3>'+n+'連の獲得見込み</h3><small>未確定時の★5のPU率は通常50%、激アツモデルでは56.25%と仮定しています。</small><table>'+head('項目')+
      row('★5 1体以上',r=>pct(r.star,n>0,n+pity>=90))+
      row('目標 '+goal+'体以上',r=>chance(r,goal))+
      row('PU 期待値',r=>r.mean.toFixed(3)+'体')+'</table>'+
      '<h3>PU '+goal+'体以上を'+percent+'%以上で獲得する最小回数</h3><div class="cards">'+
      results.map((r,i)=>'<div class="m'+i+'">'+models[i]+'<strong>'+r.required+'連</strong></div>').join('')+
      '</div><button class="go chartLink">確率グラフを見る　→</button><h3>ピックアップ（PU）の獲得数別確率</h3><div class="scroll"><table><thead><tr><th rowspan="2">体数</th>'+
      models.map((m,i)=>'<th colspan="2" class="m'+i+'">'+m+'</th>').join('')+
      '</tr><tr>'+'<th>ちょうど</th><th>以上</th>'.repeat(models.length)+'</tr></thead><tbody></tbody></table></div>';
    box.querySelector('.chartLink').onclick=()=>show(2);
    drawGraph(x,results);
    tabs[2].disabled=false;
    let k=0;
    const more=document.createElement('button');
    more.textContent='さらに表示';
    box.append(more);
    function append() {
      let html='';
      for(const end=Math.min(k+30,n+1);k<end;k++) {
        html+='<tr><th>'+k+'</th>'+results.map((r,i)=>'<td class="m'+i+'">'+
          pct(r.exact[k],!certain(k+1),k===n&&certain(k))+'</td><td class="m'+i+'">'+chance(r,k)+'</td>').join('')+'</tr>';
      }
      box.querySelector('.scroll tbody').insertAdjacentHTML('beforeend',html);
      more.hidden=k>n;
    }
    more.onclick=append;
    append();
  }
  box.querySelector('.detail').onclick=()=>{
    $('dialog p').textContent=[
      quick?'星玉 '+jade+'個、星軌専用チケット '+tickets+'枚\nfloor('+jade+' ÷ 160) + '+tickets+' = '+n+'連':'これから引く回数 '+n+'連、目標 '+goal+'体以上、達成確率 '+percent+'%',
      '天井カウント '+pity+'、ピックアップ'+(guaranteed?'確定':'未確定')+'。開催期間をまたいでも両方を引き継ぎます。',
      '★5排出確率 p\nソフト天井なしモデル　1〜89連目は0.6%。\nコミュニティ統計モデル（推定）　1〜73連目は0.6%、74連目から毎回6ポイント上昇。90連目は100%。未確定時の★5は50%でPUです。'+(quick?'':'\n激アツモデルはコミュニティ統計モデルと同じ★5排出率で、未確定時のPU率を56.25%と仮定します。'),
      '動的計画法（DP）\n天井・確定状態・PU獲得数の初期状態に確率1を置き、1連ごとに遷移先へ確率を加算します。★5以外（1−p）は天井だけを1増やします。★5で天井は0に戻り、未確定なら各モデルのPU率でPUと恒常に分岐。恒常なら次の★5はPU確定。PUなら獲得数を1増やして未確定に戻します。',
      '同じ獲得数の状態を合計してちょうどの確率を求め、指定数から上を合計するとその数以上の確率になります。',
      ...results.map((r,i)=>formulas(x,r,i))
    ].join('\n\n');
    dialog.showModal();
    dialog.scrollTop=0;
  };
}
function update(quick) {
  const box=pages[quick?0:1].querySelector('article');
  if(!quick) { worker?.terminate(); tabs[2].disabled=true; }
  try {
    if(quick) {
      const jade=read('jade',0,320000), tickets=read('tickets',0,2000);
      const n=Gacha.pulls(jade,tickets);
      if(n>2000) throw Error('合計は2000連以内にしてください。');
      const x={quick,jade,tickets,n,pity:0,guaranteed:false};
      render(box,x,Gacha.models.slice(0,2).map(m=>Gacha.calculate(x,m.soft,m.pickup)));
    } else {
      const x={pity:read('pity',0,89),guaranteed:$('#guaranteed').selectedIndex===1,
        n:read('n',0,2000),goal:read('goal',1,10),percent:read('percent',0,100)};
      box.textContent='計算中…';
      worker=new Worker('js/worker.js');
      worker.onmessage=({data})=>render(box,x,data);
      worker.onerror=()=>{box.textContent='計算を開始できません。HTTPサーバーから開いてください。'};
      worker.postMessage(x);
    }
  } catch(e) {
    box.replaceChildren();
    const error=document.createElement('p');
    error.setAttribute('role','alert');
    error.textContent=e.message;
    box.append(error);
  }
}
pages.slice(0,2).forEach((p,i)=>p.oninput=()=>update(i===0));
update(true);
update(false);

function formulas(x,r,i) {
  const {n,pity,guaranteed,quick,goal=1,percent}=x;
  const p=Gacha.rate(pity+1,Gacha.models[i].soft);
  const q=guaranteed?1:Gacha.models[i].pickup;
  const fmt=v=>Number(v.toPrecision(9));
  const bound=Gacha.limit(goal,pity,guaranteed);
  const lines=[
    '【'+models[i]+'】 X はPU獲得数（式中の数値は表示用に丸めています）',
    `初期状態 DP[${pity}, ${+guaranteed}, 0] = 1（天井、確定フラグ、体数）`,
    `次の1連の★5確率 p(${pity+1}) = ${p}`,
    `★5以外 = 1 − ${p} = ${fmt(1-p)}`,
    `PU = ${p} × ${q} = ${fmt(p*(q))}`,
    `恒常 = ${p} × ${1-q} = ${fmt(p*(1-q))}`,
    `\n${n}連後の獲得確率`
  ];
  if(quick) {
    lines.push(`P(X ≥ 1) = 1 − P(X = 0) ≈ 1 − ${fmt(r.miss)} ≈ ${pct(r.one,n>0,n>=bound)}`);
  } else {
    const k=r.required;
    const at=t=>pct(r.curve[t],t>=goal,t>=bound);
    lines.push(
      `P(X = ${goal}) = Σ 天井・確定状態別のDP値 ≈ ${pct(r.exact[goal]||0,n>=goal&&n<bound+180,n===goal&&n>=bound)}`,
      `P(X ≥ ${goal}) = Σ P(X = j)（${goal} ≤ j ≤ ${n}）≈ ${pct(r.target,n>=goal,n>=bound)}`,
      `E[X] = Σ j × P(X = j)（0 ≤ j ≤ ${n}）`,
      '≈ '+r.exact.slice(0,4).map((v,j)=>j+' × '+fmt(v)).join(' + ')+(n>3?' + …':'')+' ≈ '+fmt(r.mean)+'体',
      `\n確実に獲得できる回数 = 180 × ${goal} − ${pity} − ${guaranteed?90:0} = ${bound}連`,
      `目標確率 ${percent}% 以上となる最小回数 = ${k}連`,
      `${k-1}連では ${at(k-1)}、${k}連では ${at(k)}（判定は丸め前の値を使用し、100%は天井規則で判定）`
    );
  }
  return lines.join('\n');
}

function drawGraph({goal,pity,guaranteed,n,percent},results) {
  const box=$('#graph article');
  const bound=Gacha.limit(goal,pity,guaranteed);
  const max=Math.max(n,bound);
  const X=t=>68+680*t/max, Y=p=>320-291*p;
  const ticks=Array.from({length:5},(_,i)=>i/4);
  const colors=['#88dafa','#ccaaff','#ff997d'];
  box.innerHTML=`
    <button class="detail">← 分析条件に戻る</button>
    <h2>目標達成確率</h2>
    <h3>PU ${goal}体以上 ・ 天井 ${pity} ・ ${guaranteed?'確定':'未確定'}</h3>
    <p>目標 ${percent}% に必要な回数　${results.map((r,i)=>
      `<span class="m${i}">${['━','┄','···'][i]} ${models[i]} ${r.required}連</span>`).join('　')}</p>
    <svg viewBox="0 0 800 375" role="img" aria-label="横軸はガチャ回数、縦軸は目標達成確率。金色の横線は目標確率">
      ${ticks.map(v=>`<path d="M68 ${Y(v)}H748" stroke="#45516c"/>
        <text x="60" y="${Y(v)+6}" text-anchor="end">${v*100}%</text>`).join('')}
      ${[...new Set(ticks.map(v=>Math.round(max*v)))].map(t=>
        `<text x="${X(t)}" y="355" text-anchor="middle">${t}連</text>`).join('')}
      <path d="M68 ${Y(percent/100)}H748" stroke="#ffda99" stroke-width="2" stroke-dasharray="7 5"/>
      ${results.map((r,i)=>`<polyline fill="none" stroke="${colors[i]}" stroke-width="4"
        stroke-dasharray="${['none','9 5','3 5'][i]}" points="${Array.from(r.curve,(p,t)=>X(t)+','+Y(p)).join(' ')}"/>`).join('')}
      <g id="marker"></g>
    </svg>
    <label>確認する回数　<output></output><input type="range" min="0" max="${max}" value="${n}"></label>
    <div class="cards"></div>
    <button class="reset">入力した ${n}連に戻す</button>`;
  const slider=box.querySelector('input');
  function inspect() {
    const t=+slider.value;
    box.querySelector('output').textContent=t+'連';
    $('#marker').innerHTML=`<path d="M${X(t)} 29V320" stroke="white" stroke-width="2"/>`+
      results.map((r,i)=>`<circle cx="${X(t)}" cy="${Y(r.curve[t])}" r="${[10,7,4][i]}" fill="${colors[i]}"/>`).join('');
    box.querySelector('.cards').innerHTML=results.map((r,i)=>
      `<div class="m${i}">${models[i]}<strong>${pct(r.curve[t],t>=goal,t>=bound)}</strong></div>`).join('');
  }
  slider.oninput=inspect;
  box.querySelector('.reset').onclick=()=>{slider.value=n;inspect()};
  box.querySelector('.detail').onclick=()=>show(1);
  inspect();
}
