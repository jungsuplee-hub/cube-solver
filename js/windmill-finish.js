/* Center-only final correction, independent of any prior photo or scramble. */
(function(){
'use strict';
if(new URLSearchParams(location.search).get('finish')!=='1')return;
const W=Windmill,$=id=>document.getElementById('wm-finish-'+id),faces=['R','L','F','B'],names={R:'빨간색',L:'주황색',F:'초록색',B:'파란색'},angles=['정상 (0°)','시계 방향 90°','180°','반시계 방향 90°'],choices={};
let current='R',side=1,calculating=false;
document.body.classList.add('wm-finish-mode');$('panel').hidden=false;
function button(text,fn){let b=document.createElement('button');b.type='button';b.className='btn';b.textContent=text;b.onclick=fn;return b;}
function status(){let all=faces.every(f=>choices[f]!==undefined);$('solve').disabled=!all||!$('confirm').checked||calculating;$('summary').textContent=faces.map(f=>names[f]+' '+(choices[f]===undefined?'미확인':angles[choices[f]])).join(' · ');}
function render(){let tabs=$('tabs');tabs.replaceChildren();for(let f of faces){let b=button(names[f]+(choices[f]!==undefined?' ✓':''),()=>{current=f;render()});b.setAttribute('aria-pressed',String(f===current));tabs.append(b);}
$('title').textContent=names[current]+' 면 · 중심 방향 선택';$('instruction').textContent='흰색 면을 위로 두고 '+names[current]+' 면을 정면에 놓은 다음, 그림처럼 약간 '+(side===1?'오른쪽':'왼쪽')+'에서 보세요. 가운데 조각의 돌출 모양을 비교하세요.';
let host=$('options');host.replaceChildren();host.append(button('반대쪽 각도에서 비교하기',()=>{side=-side;render()}));let grid=document.createElement('div');grid.className='wm-finish-grid';for(let k=0;k<4;k++){let b=button('',()=>{choices[current]=k;let next=faces.find(f=>choices[f]===undefined);if(next)current=next;render()});b.dataset.turn=k;b.setAttribute('aria-pressed',String(choices[current]===k));let c=document.createElement('canvas'),label=document.createElement('span');label.textContent=angles[k];b.append(c,label);grid.append(b);W.finishPreview(current,k,c,side);}host.append(grid);status();}
$('confirm').onchange=status;
$('solve').onclick=()=>{if($('solve').disabled)return;calculating=true;status();try{let state=W.finishState(choices),moves=W.centerCorrection(state);if(!W.isExact(moves.reduce(W.apply,state)))throw Error('중심 방향 풀이 검증 실패');W.setScanState(state);W.finishView(faces.find(f=>choices[f]!==0)||'F');document.getElementById('wm-solve').click();$('message').textContent='중심 보정 공식 '+moves.length+'회 회전으로 검증 완료.';}catch(e){$('message').textContent=e.message;}finally{calculating=false;status();}};
window.WindmillFinish={get choices(){return {...choices}},get current(){return current}};
render();
})();