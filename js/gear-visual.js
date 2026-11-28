/* Gear position diagrams: piece identity colors, not unmeasured sticker orientation. */
(function(){
'use strict';
const G=window.GearGuide,NS='http://www.w3.org/2000/svg';
const C={U:'#f8fafc',D:'#facc15',R:'#ef4444',L:'#fb923c',F:'#22c55e',B:'#3b82f6'},N={U:'위',D:'아래',R:'오른쪽',L:'왼쪽',F:'앞',B:'뒤'},K={U:'흰색',D:'노란색',R:'빨간색',L:'주황색',F:'초록색',B:'파란색'};
const bases={F:[[0,0,1],[1,0,0],[0,-1,0]],B:[[0,0,-1],[-1,0,0],[0,-1,0]],R:[[1,0,0],[0,0,-1],[0,-1,0]],L:[[-1,0,0],[0,0,1],[0,-1,0]],U:[[0,1,0],[1,0,0],[0,0,1]],D:[[0,-1,0],[1,0,0],[0,0,-1]]};
function el(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e}
function svg(tag,attrs){let e=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));return e}
function glyph(name,gear,size=44){
 let e=svg('svg',{viewBox:'0 0 48 48',width:size,height:size,'aria-hidden':'true'}),shape=gear?Array.from({length:48},(_,i)=>{let a=i*Math.PI/24,r=i%4===0||i%4===3?22:18;return [24+r*Math.cos(a),24+r*Math.sin(a)].join(',')}).join(' '):'5,5 43,5 43,43 5,43';
 e.append(svg('polygon',{points:shape,fill:'#27354a',stroke:'#172438','stroke-width':1.5}));
 if(name){let a=[...name];a.forEach((f,i)=>{let a0=-Math.PI/2+i*2*Math.PI/a.length,a1=-Math.PI/2+(i+1)*2*Math.PI/a.length,r=gear?15:16;let d='M24 24 L'+(24+r*Math.cos(a0))+' '+(24+r*Math.sin(a0))+' A'+r+' '+r+' 0 0 1 '+(24+r*Math.cos(a1))+' '+(24+r*Math.sin(a1))+' Z';e.append(svg('path',{d,fill:C[f],stroke:'#27354a','stroke-width':1}));});}
 else {let t=svg('text',{x:24,y:29,'text-anchor':'middle',fill:'#e0e8f1','font-size':17});t.textContent='?';e.append(t)}
 if(gear)e.append(svg('circle',{cx:24,cy:24,r:3,fill:'#27354a'}));return e;
}
function faceCells(f){let [n,r,d]=bases[f],out=[];for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++){let p=n.map((v,i)=>v+x*r[i]+y*d[i]);out.push(G.pts.findIndex(q=>q.every((v,i)=>v===p[i])));}return out}
function identity(state,i){return state[i]==null||state[i]===''?'':G.pos(G.pts[+state[i]]);}
function renderFace(host,f,state,active,onPick){
 host.replaceChildren();let g=el('div','gear-face-grid');faceCells(f).forEach((i,j)=>{
 if(i<0){let center=el('div','gear-face-center','중심');g.append(center);return}
 let name=identity(state,i),gear=G.pts[i].filter(Boolean).length===2,b=el(onPick?'button':'div','gear-face-cell');if(onPick){b.type='button';b.onclick=()=>onPick(i);}b.dataset.piece=i;b.classList.toggle('selected',i===active);b.classList.toggle('filled',!!name);b.append(glyph(name,gear),el('small','',G.pos(G.pts[i])));if(onPick)b.setAttribute('aria-label',G.pos(G.pts[i])+' 위치 · '+(name?[...name].map(x=>K[x]).join(' '):'미입력'));g.append(b);
 });host.append(g);
}
function picker(host,selects){
 let face='F',active=null;
 function values(){return selects.map(s=>s.value)}
 function render(){
 host.replaceChildren();let tabs=el('div','gear-face-tabs');['U','F','R','B','L','D'].forEach(f=>{let b=el('button','btn',N[f]+'면 '+f);b.type='button';b.setAttribute('aria-pressed',String(f===face));b.onclick=()=>{face=f;active=null;render()};tabs.append(b)});host.append(tabs);
 let status=el('p','gear-input-count',values().filter(v=>v!=='').length+'/20개 조각 입력 · 동일 조각은 다른 면에도 자동 반영');host.append(status);
 let board=el('div','gear-face-board');renderFace(board,face,values(),active,i=>{active=i;render()});host.append(board);
 let options=el('div','gear-choice');if(active==null)options.append(el('p','','그림에서 입력할 코너 또는 톱니를 누르세요.'));
 else {let s=selects[active],name=G.pos(G.pts[active]);options.append(el('h3','',name+' · '+[...name].map(f=>N[f]).join(' / ')));if(s.disabled)options.append(el('p','','기준 코너: 흰색 · 초록색 · 빨간색 (고정)'));else{let row=el('div','gear-choices');Array.from(s.options).forEach(o=>{let b=el('button','gear-choice-btn');b.type='button';b.setAttribute('aria-pressed',String(s.value===o.value));if(o.value!=='')b.append(glyph(G.pos(G.pts[+o.value]),name.length===2,38));b.append(el('span','',o.value===''?'미입력 / 지우기':o.text));b.onclick=()=>{s.value=o.value;s.dispatchEvent(new Event('change'));};row.append(b)});options.append(row);}}
 host.append(options);
 } selects.forEach(s=>s.addEventListener('change',render));render();return {render};
}
function rotate(p,a,t){let q=p.slice(),b=(a+1)%3,c=(a+2)%3;q[b]=p[b]*Math.cos(t)-p[c]*Math.sin(t);q[c]=p[b]*Math.sin(t)+p[c]*Math.cos(t);return q}
function pose(host,state,move,progress,back=false){
 const m=move==null?null:G.moves[move],sgn=back?-1:1,project=p=>[150+sgn*(p[0]-p[2]) *48,115-p[1]*57+sgn*(p[0]+p[2])*24],depth=p=>sgn*(p[0]+p[2])+.65*p[1];
 let e=svg('svg',{viewBox:'0 0 300 230',role:'img','aria-label':'기어 큐브 조각 위치 모식도'});
 let corners=G.pts.filter(p=>p.every(Boolean));
 corners.forEach(p=>corners.forEach(q=>{if(p.join()<q.join()&&p.filter((v,i)=>v!==q[i]).length===1){let a=project(p),b=project(q);e.append(svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#c0cfdd','stroke-width':2}));}}));
 let items=G.pts.map((p,i)=>{let angle=m?(p[m.a]===-1?m.d*Math.PI*progress:p[m.a]===0?m.d*Math.PI/2*progress:0):0;return {p:rotate(p,m?m.a:0,angle),i,active:m&&p[m.a]!==1};}).sort((a,b)=>depth(a.p)-depth(b.p));
 items.forEach(o=>{let [x,y]=project(o.p),gear=G.pts[o.i].filter(Boolean).length===2,name=G.pos(G.pts[state.charCodeAt(o.i)-65]);let g=svg('g',{transform:'translate('+(x-17)+' '+(y-17)+')',opacity:depth(o.p)<-.9?.35:1});if(o.active)g.append(svg('circle',{cx:17,cy:17,r:21,fill:'#ffe5b7',stroke:'#d97706','stroke-width':1.5}));g.append(glyph(name,gear,34));e.append(g);});
 host.replaceChildren(e);
}
let raf=0,serial=0;
function renderMove(host,before,move){
 cancelAnimationFrame(raf);let gen=++serial;host.replaceChildren();
 let grid=el('div','gear-motion-grid'),left=el('div','gear-motion-panel'),right=el('div','gear-motion-panel'),a=el('div','gear-motion-canvas'),b=el('div','gear-motion-canvas');left.append(el('b','','현재 · 앞쪽에서 보기'),a);right.append(el('b','','현재 · 반대쪽에서 보기'),b);grid.append(left,right);host.append(grid);
 let replay=el('button','btn','▶ 회전 다시 보기');replay.type='button';host.append(replay);
 let note=el('p','gear-diagram-note','색 조합은 조각의 식별표입니다. 실제 스티커 방향과 톱니 자전은 표시하지 않습니다. 주황색 테두리는 움직이는 조각입니다.');host.append(note);
 function draw(t){pose(a,before,move,t);pose(b,before,move,t,true);}
 function run(){cancelAnimationFrame(raf);let start=performance.now();function frame(now){if(gen!==serial||!host.isConnected)return;let t=Math.min(1,Math.max(0,(now-start)/1800));draw(t*t*(3-2*t));if(t<1)raf=requestAnimationFrame(frame);}raf=requestAnimationFrame(frame);}
 replay.onclick=run;draw(0);if(!matchMedia('(prefers-reduced-motion: reduce)').matches)run();
}
function phase(host,group,i){cancelAnimationFrame(raf);serial++;host.replaceChildren();if(!group)return;let board=el('div','gear-phase-board');renderFace(board,group.face,Array.from(G.solved,c=>String(c.charCodeAt(0)-65)),null,null);let txt=el('p','','위치 정렬 후 '+N[group.face]+'면을 돌려 해당 중간층 톱니를 맞춥니다.');host.append(board,txt);}
window.GearVisual={picker,renderMove,phase,faceCells};
})();