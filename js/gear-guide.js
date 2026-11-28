/* Standard Gear Cube (no stickers on edge bases). Position group: 24 * 4^3 = 1536.
   Opposite faces L,D,B move while the reference UFR corner stays fixed.
   Source for mechanical rules and final gear alignment: https://www.jaapsch.net/puzzles/gearcube.htm
   Original implementation; orientation is corrected by physical confirmation, not inferred from photos. */
(function(root){
'use strict';
const pts=[];for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){let p=[x,y,z],n=p.filter(Boolean).length;if(n===2||n===3)pts.push(p)}
const key=p=>p.join(','),lookup=new Map(pts.map((p,i)=>[key(p),i]));
const fixed=lookup.get('1,1,1'),axes=['L','D','B'],axisNames=['왼쪽','아래쪽','뒤쪽'],faceOrder=['U','D','R','L','F','B'];
function pos(p){return (p[1]>0?'U':p[1]<0?'D':'')+(p[2]>0?'F':p[2]<0?'B':'')+(p[0]>0?'R':p[0]<0?'L':'')}
function rot(p,a,k){p=p.slice();let b=(a+1)%3,c=(a+2)%3;for(let j=0;j<k;j++){let v=p[b];p[b]=-p[c];p[c]=v}return p}
const moves=[0,1,2].flatMap(a=>[1,-1].map(d=>({a,d,perm:pts.map(p=>lookup.get(key(rot(p,a,p[a]===-1?2:p[a]===0?(d===1?1:3):0))))})));
const solved=String.fromCharCode(...pts.map((p,i)=>65+i));
function apply(s,m){let out=[];moves[m].perm.forEach((j,i)=>out[j]=s[i]);return out.join('')}
let db;
function table(){if(db)return db;const map=new Map([[solved,-1]]),q=[solved];for(let i=0;i<q.length;i++)for(let m=0;m<moves.length;m++){let n=apply(q[i],m);if(!map.has(n)){map.set(n,m^1);q.push(n)}}if(map.size!==1536)throw Error('Unexpected gear position count '+map.size);return db=map}
function solve(s){let map=table(),out=[];if(!map.has(s))return null;while(s!==solved){let m=map.get(s);out.push(m);s=apply(s,m)}return out}
const API={pts,pos,solved,apply,solve,table,moves,fixed};if(typeof module!=='undefined')module.exports=API;else root.GearGuide=API;
if(!root.document)return;
const $=id=>document.getElementById(id), colors={U:['흰색','#f8fafc'],D:['노란색','#facc15'],R:['빨간색','#ef4444'],L:['주황색','#fb923c'],F:['초록색','#22c55e'],B:['파란색','#3b82f6']}, faceNames={U:'위',D:'아래',R:'오른쪽',L:'왼쪽',F:'앞',B:'뒤'};
let selects=[],current=[],seq=[],step=0,phase=0,twistCount=0;
function el(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function colorText(name){return [...name].map(f=>colors[f][0]).join(' · ')}
function swatches(name){let e=el('span','swatches');[...name].forEach(f=>{let c=el('i');c.style.background=colors[f][1];c.title=colors[f][0];e.append(c)});return e}
function showPiece(s,i){let c=el('div','gear-piece');let n=pos(pts[i]),a=el('b','',n+' · '+[...n].map(f=>faceNames[f]).join(' / ')),sel=el('select');sel.setAttribute('aria-label',n+' 위치의 실제 조각 색 조합');sel.append(new Option('실제 조각 색을 선택하세요',''));let type=pts[i].filter(Boolean).length;
 pts.forEach((p,j)=>{if(p.filter(Boolean).length!==type)return;if(type===2&&p.findIndex(v=>v===0)!==pts[i].findIndex(v=>v===0))return; // gears remain in the same slice
 if(type===3&&j===fixed&&i!==fixed)return;sel.append(new Option(colorText(pos(p)),String(j)))});
 if(i===fixed){sel.value=String(fixed);sel.disabled=true;}
 c.append(a,sel);let preview=el('div','gear-preview');c.append(preview);sel.addEventListener('change',()=>{preview.replaceChildren();if(sel.value!=='')preview.append(swatches(pos(pts[+sel.value])));$('gear-result').hidden=true;});
 selects[i]=sel;s.append(c);
}
function reset(){selects.forEach((s,i)=>{s.value=i===fixed?String(fixed):'';s.dispatchEvent(new Event('change'))});$('gear-message').textContent='';$('gear-result').hidden=true}
function fill(state){selects.forEach((s,i)=>{s.value=String(state.charCodeAt(i)-65);s.dispatchEvent(new Event('change'))})}
function moveLabel(m){let v=moves[m];return axes[v.a]+' · '+axisNames[v.a]+' 면을 '+(v.d===1?'시계':'반시계')+' 방향으로 180°'}
function render(){
 $('gear-result').hidden=false;let h=$('gear-step'),d=$('gear-action'),nav=$('gear-nav'),ori=$('gear-orientation');
 if(step>=seq.length){h.textContent='조각 위치 정렬 완료';d.textContent='모서리와 톱니의 색 조합이 올바른 위치에 있는지 실제 큐브에서 확인하세요. 이제 톱니 회전 상태를 맞춥니다.';nav.hidden=true;ori.hidden=false;renderPhase();return}
 h.textContent='위치 맞추기 '+(step+1)+' / '+seq.length;d.textContent=moveLabel(seq[step]);$('gear-direction').textContent=moves[seq[step]].d===1?'↻ 180°':'↺ 180°';$('gear-axis').textContent=axisNames[moves[seq[step]].a]+' 면을 정면으로 보는 기준';nav.hidden=false;ori.hidden=true;$('gear-prev').disabled=step===0;let before=seq.slice(0,step).reduce(apply,current);if(root.GearVisual)root.GearVisual.renderMove($('gear-motion'),before,seq[step]);
}
const groups=[{face:'L',name:'왼쪽 면',edge:'위-앞(UF)',detail:'오른쪽과 왼쪽 사이의 세로 중간층'},{face:'D',name:'아랫면',edge:'앞-오른쪽(FR)',detail:'윗면과 아랫면 사이의 가로 중간층'},{face:'B',name:'뒷면',edge:'위-오른쪽(UR)',detail:'앞면과 뒷면 사이의 세로 중간층'}];
function renderPhase(){
 if(root.GearVisual)root.GearVisual.phase($('gear-phase-visual'),groups[phase],phase);
 if(phase>=groups.length){$('gear-phase').textContent='모든 톱니 확인 완료';$('gear-phase-detail').textContent='여섯 면의 색이 맞고 모든 톱니가 평평하게 정렬됐는지 직접 확인하세요. 완성되지 않았다면 입력을 다시 확인하거나 다른 기어 큐브 유형인지 확인하세요.';$('gear-twist').hidden=true;$('gear-ok').hidden=true;return}
 let g=groups[phase];$('gear-phase').textContent='톱니 정렬 '+(phase+1)+' / 3 · '+g.detail;$('gear-phase-detail').textContent=g.edge+' 위치의 톱니가 평평하고 색 방향이 맞는지 확인하세요. 맞지 않으면 '+g.name+'을 180°씩 총 4번 돌립니다. 다시 확인 후 필요하면 한 세트 더 반복하세요. ('+twistCount+'/2 세트)';$('gear-twist').hidden=false;$('gear-twist').disabled=twistCount>=2;$('gear-ok').hidden=false;
}
function init(){
 pts.map((p,i)=>i).sort((i,j)=>pts[j].filter(Boolean).length-pts[i].filter(Boolean).length||pos(pts[i]).localeCompare(pos(pts[j]))).forEach(i=>showPiece(pts[i].filter(Boolean).length===3?$('gear-corners'):$('gear-edges'),i));
 if(root.GearVisual)root.GearVisual.picker($('gear-visual-picker'),selects);
 $('gear-clear').addEventListener('click',reset);$('gear-demo').addEventListener('click',()=>{let s=solved;[0,2,4,1,2,4,0].forEach(m=>s=apply(s,m));fill(s);$('gear-message').textContent='연습용 섞인 상태입니다. 실제 큐브의 상태가 아닙니다.'});
 $('gear-solve').addEventListener('click',()=>{if(selects.some(s=>s.value==='')){$('gear-message').textContent='모든 조각의 색 조합을 입력하세요.';return}let vals=selects.map(s=>+s.value);if(new Set(vals).size!==pts.length){$('gear-message').textContent='같은 조각을 두 번 입력했습니다. 각 색 조합이 한 번씩만 나오는지 확인하세요.';return}current=String.fromCharCode(...vals.map(v=>65+v));let sol=solve(current);if(!sol){$('gear-message').textContent='일반형 기어 큐브의 가능한 위치 상태와 일치하지 않습니다. 고정 코너와 입력 색상을 확인하세요.';return}seq=sol;step=0;phase=0;twistCount=0;$('gear-message').textContent='위치 풀이 계산 완료 · '+seq.length+'회 반회전. 톱니 방향은 이후 실물로 확인합니다.';render();$('gear-result').scrollIntoView({behavior:'smooth'})});
 $('gear-prev').addEventListener('click',()=>{step=Math.max(0,step-1);render()});$('gear-next').addEventListener('click',()=>{step=Math.min(seq.length,step+1);render()});
 $('gear-twist').addEventListener('click',()=>{twistCount++;renderPhase()});$('gear-ok').addEventListener('click',()=>{phase++;twistCount=0;renderPhase()});$('gear-back').addEventListener('click',()=>{phase=0;twistCount=0;step=Math.max(0,seq.length-1);render()});
 $('gear-photo').addEventListener('change',e=>{let list=$('gear-photos');list.replaceChildren();Array.from(e.target.files).slice(0,6).forEach(f=>{let u=URL.createObjectURL(f),im=el('img');im.alt='입력 참고용 큐브 사진';im.onload=()=>URL.revokeObjectURL(u);im.src=u;list.append(im)})});
}
if(document.readyState!=='complete')document.addEventListener('DOMContentLoaded',init);else init();
})(typeof window==='undefined'?globalThis:window);