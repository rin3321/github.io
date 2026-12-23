'use strict';
const $ = s => document.querySelector(s);
const pages = [...document.querySelectorAll('section')];
const tabs = [...document.querySelectorAll('nav button')];
const dialog = $('dialog');
const models = ['公式モデル','非公式モデル'];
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
  const head = title=>'<tr><th>'+title+'</th><th class="m0">公式モデル</th><th class="m1">非公式モデル</th></tr>';
  box.innerHTML='<button class="detail">ⓘ 計算詳細</button><h2>'+(quick?'計算結果':'分析結果')+'</h2>';
  if(quick) {
    box.innerHTML+='<div class="total"><strong>'+n+'<em>連</em></strong><button class="go">詳細な確率分析へ　→</button></div>'+
      '<div class="split">星玉から <b>'+Gacha.pulls(jade,0)+'連</b>　 ┃　 チケットから <b>'+tickets+'連</b></div>'+
      '<h3>ピックアップを1体以上獲得する確率</h3><div class="cards">'+
      results.map((r,i)=>'<div class="m'+i+'">'+models[i]+'<strong>'+chance(r,1)+'</strong></div>').join('')+
      '</div><small>天井カウント 0 ・ ピックアップ未確定から計算</small>';
    box.querySelector('.go').onclick=()=>{$('#n').value=n; update(false); show(1)};
  } else {
    box.innerHTML+='<h3>'+n+'連の獲得見込み</h3><table>'+head('項目')+
      row('★5 1体以上',r=>pct(r.star,n>0,n+pity>=90))+
      row('PU 1体以上',r=>chance(r,1))+row('目標 '+goal+'体以上',r=>chance(r,goal))+
      row('PU 期待値',r=>r.mean.toFixed(3)+'体')+'</table>'+
      '<h3>PU '+goal+'体以上を'+percent+'%以上で獲得する最小回数</h3><div class="cards">'+
      results.map((r,i)=>'<div class="m'+i+'">'+models[i]+'<strong>'+r.required+'連</strong></div>').join('')+
      '</div><h3>ピックアップ（PU）の獲得数別確率</h3><div class="scroll"><table><thead><tr><th rowspan="2">体数</th>'+
      models.map((m,i)=>'<th colspan="2" class="m'+i+'">'+m+'</th>').join('')+
      '</tr><tr><th>ちょうど</th><th>以上</th><th>ちょうど</th><th>以上</th></tr></thead><tbody></tbody></table></div>';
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
      '★5排出確率 p\n公式モデル　1〜89連目は0.6%。\n非公式モデル（推定）　1〜73連目は0.6%、74連目から毎回6ポイント上昇。どちらも90連目は100%。',
      '動的計画法（DP）\n天井・確定状態・PU獲得数の初期状態に確率1を置き、1連ごとに遷移先へ確率を加算します。★5以外（1−p）は天井だけを1増やします。★5で天井は0に戻り、未確定ならPUと恒常に半分ずつ分岐。恒常なら次の★5はPU確定。PUなら獲得数を1増やして未確定に戻します。',
      '同じ獲得数の状態を合計してちょうどの確率を求め、指定数から上を合計するとその数以上の確率になります。',
      quick?'PU 1体以上\n'+results.map((r,i)=>models[i]+'　'+chance(r,1)).join('\n'):
      '期待値は各獲得数とその確率の積の総和です。目標に初めて到達する確率を各回で累積し、指定確率に達した最初の回を採用します。100%の場合は180 × 目標数 − 天井カウント −（確定なら90）で求めます。'
    ].join('\n\n');
    dialog.showModal();
    dialog.scrollTop=0;
  };
}
function update(quick) {
  const box=pages[quick?0:1].querySelector('article');
  if(!quick) worker?.terminate();
  try {
    if(quick) {
      const jade=read('jade',0,320000), tickets=read('tickets',0,2000);
      const n=Gacha.pulls(jade,tickets);
      if(n>2000) throw Error('合計は2000連以内にしてください。');
      const x={quick,jade,tickets,n,pity:0,guaranteed:false};
      render(box,x,[false,true].map(s=>Gacha.calculate(x,s)));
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
pages.forEach((p,i)=>p.oninput=()=>update(i===0));
update(true);
update(false);
