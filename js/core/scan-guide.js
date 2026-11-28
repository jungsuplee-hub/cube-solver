/* Camera orientation guide: rigid-body rotation, never a layer turn. */
(function(){
'use strict';
var CL=window.CubeLab,T=window.THREE;
var names={F:'앞면',R:'오른쪽 면',B:'뒷면',L:'왼쪽 면',U:'윗면',D:'아랫면',BL:'뒤 왼쪽 면',BR:'뒤 오른쪽 면',FL:'아래 앞 왼쪽 면',FR:'아래 앞 오른쪽 면',DL:'아래 왼쪽 면',DR:'아래 오른쪽 면'};
var colors={W:'흰색',Y:'노란색',G:'초록색',B:'파란색',R:'빨간색',O:'주황색',P:'보라색',K:'분홍색',A:'연두색',C:'하늘색',E:'크림색',S:'회색'};
var standard={F:'U',R:'U',B:'U',L:'U',U:'B',D:'F'};
var vec=a=>new T.Vector3(...a);
function element(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function faceName(id){return names[id]||id;}
function topOf(p){return p.top||standard[p.face];}
function pose(P,p){
 var n=vec(P.faces.find(f=>f.id===p.face).normal).normalize(), u=vec(P.faces.find(f=>f.id===topOf(p)).normal).normalize();
 u.addScaledVector(n,-u.dot(n)).normalize().multiplyScalar(p.upSign||1);
 var r=u.clone().cross(n).normalize();
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r,u,n)).invert();
}
function colorInfo(P,id,m){
 var f=P.faces.find(f=>f.id===id);if(!f)return null;
 var fixed=(!P.twisty && P.n%2===1)||P.id==='megaminx';
 var center=f.center, key=fixed?P.solvedState()[center==null?f.stickers[0]:center]:(center!=null&&P.id==='skewb'?m.sampled[center]:null);
 if(!key||!P.colors[key])return null;
 var physical=CL.phys?CL.phys(P,key):key;
 return {name:colors[physical]||physical,hex:P.colors[key].hex,fixed:fixed};
}
function colorLine(P,id,role,m){
 var line=element('div','guide-color-line'), info=colorInfo(P,id,m);
 var name=element('span','guide-color-role',role+' · '+faceName(id));line.append(name);
 if(info){var value=element('span','guide-color-value'), swatch=element('i','guide-color-swatch');swatch.style.backgroundColor=info.hex;swatch.setAttribute('aria-hidden','true');value.append(swatch,element('b','',info.name+(info.fixed?' 중심':' (촬영값)')));line.append(value);}
 else {line.append(element('span','guide-color-unfixed',P.id==='skewb'?'중심색은 이동 가능':'고정 중심색 없음'));}
 return line;
}
function mesh(P,scan){
 var solved=P.solvedState(), model=[],max=0, sampled={};
 if(scan.samples&&Object.keys(scan.samples).length&&CL.colorUtil){try{sampled=CL.colorUtil.classify(P,scan.samples,{centerColor:i=>solved[i]});}catch(e){}}
 P.faces.forEach(f=>{
 var n=vec(f.normal), faceColor=P.colors[solved[f.stickers[0]]].hex, known=f.stickers.some(i=>sampled[i]);
 var isPoly=!!P.stickers[f.stickers[0]].poly;
 f.stickers.forEach(i=>{
 var s=P.stickers[i], pts;
 if(isPoly)pts=s.poly.map(vec);
 else{
 var p=vec(s.pos).addScaledVector(n,.5), up=vec(Math.abs(n.y)>.5?[0,0,1]:[0,1,0]),r=up.clone().cross(n).normalize(),u=n.clone().cross(r).normalize();
 pts=[[-.47,-.47],[.47,-.47],[.47,.47],[-.47,.47]].map(([a,b])=>p.clone().addScaledVector(r,a).addScaledVector(u,b));
 }
 pts.forEach(p=>max=Math.max(max,p.length()));
 model.push({id:f.id,n:n,pts:pts,col:faceColor,known:known});
 });
 });
 // geometry labels identify faces, not their actual colors when centers are movable.
 return {model,max,sampled};
}
function draw(canvas,P,m,q,active){
 var ctx=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#f5f8fc';ctx.fillRect(0,0,w,h);
 // Slight top/right viewing angle: physical front remains the large face.
 var tilt=new T.Quaternion().setFromEuler(new T.Euler(.28,-.36,0,'XYZ')), v=tilt.multiply(q.clone()),scale=Math.min(w,h)*.46/m.max;
 var visible=m.model.filter(s=>s.n.clone().applyQuaternion(v).z>.005).map(s=>({s,p:s.pts.map(p=>p.clone().applyQuaternion(v))}));
 visible.sort((a,b)=>a.p.reduce((z,p)=>z+p.z,0)/a.p.length-b.p.reduce((z,p)=>z+p.z,0)/b.p.length);
 visible.forEach(o=>{ctx.beginPath();o.p.forEach((p,i)=>{var x=w/2+p.x*scale,y=h/2-p.y*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=o.s.col;ctx.fill();ctx.strokeStyle='#253246';ctx.lineWidth=1.5;ctx.stroke();});
 // No face-name text or badges on the puzzle: every sticker stays visible.

}
CL.renderScanGuide=function(scan){
 var P=scan.P, step=scan.step, plan=scan.plan, s=plan[step], target=pose(P,s), before=step?plan[step-1]:s, prior=pose(P,before), initial=pose(P,plan[0]), m=mesh(P,scan);
 var ref=!P.twisty && P.n%2!==0; var top=topOf(s);
 var wrap=scan.guide;wrap.replaceChildren();wrap.classList.add('guide-rich');
 if(scan._guideRAF)cancelAnimationFrame(scan._guideRAF);
 var headline=element('div','guide-headline'), h=element('strong','','STEP '+(step+1)+' / '+plan.length+' · '+(P.id==='pyraminx'||P.id==='megaminx'?s.title:faceName(s.face))+' 촬영'), counter=element('span','guide-count',Object.keys(scan.done).length+'/'+plan.length+' 완료');headline.append(h,counter);wrap.append(headline);
 var progress=element('div','guide-progress');for(var j=0;j<plan.length;j++){var dot=element('span',scan.done[j]?'done':j===step?'current':'');progress.append(dot);}wrap.append(progress);
 var instruction;
 if(P.id==='pyraminx')instruction=s.instruction;
 else if(step===0){instruction=ref?'흰색 중심을 위쪽에, 초록색 중심을 카메라 쪽에 놓으세요.':'먼저 기준 앞면을 정하고 아래 그림과 같은 방향으로 잡으세요.'; if(P.twisty)instruction=s.instruction;}
 else if(!P.twisty||P.id==='skewb'){
 if(step<4)instruction='윗면은 그대로 두고 오른쪽 면이 카메라를 향할 때까지 큐브 전체를 돌리세요. 방금 찍은 면은 왼쪽으로 이동합니다.';
 else if(s.face==='U')instruction='처음 자세(앞면을 카메라 쪽)로 돌아간 후, 윗면을 카메라 쪽으로 기울이세요.';
 else instruction='처음 자세로 돌아간 후, 아랫면을 카메라 쪽으로 들어 올려 보여 주세요.';
 }else instruction='방금 찍은 면에서 아래 애니메이션처럼 큐브 전체를 움직여 '+faceName(s.face)+'이 카메라를 향하게 하세요. '+faceName(top)+'과 만나는 변을 화면 위쪽에 두세요.';
 if(P.id!=='pyraminx'&&step>0&&scan.done[step])instruction='이미 촬영한 면입니다. 기준 방향을 다시 맞춘 뒤 다시 촬영할 수 있습니다.';
 var short=P.id==='pyraminx'?['꼭짓점을 위로, 아무 면이나 정면에.','윗꼭짓점 유지 · 왼쪽 면을 정면으로 120°','같은 방향으로 전체를 120° 더 회전','바닥을 정면으로 · 꼭짓점 아래'][step]:step===0?'그림처럼 잡고 한 면을 정면에 맞추세요.':(!P.twisty||P.id==='skewb')?(step<4?'윗면 유지 · 오른쪽 면을 정면으로':s.face==='U'?'처음 자세에서 윗면을 정면으로':'처음 자세에서 아랫면을 정면으로'):'그림처럼 전체를 돌려 다음 면을 정면으로';
 var full=element('p','guide-instruction guide-instruction-full',instruction), compact=element('p','guide-instruction guide-instruction-short',short);wrap.append(compact);compact.textContent+=' · 전체만 회전';
 var details=element('div','guide-reference guide-reference-primary');
 if(P.id==='pyraminx'){
  var marker=element('div','pyra-marker',step===3?'▼':'▲');var txt=element('div','pyra-marker-text');txt.append(element('b','',step===3?'꼭짓점이 아래로':'꼭짓점이 위로'),element('small','',step===3?'방금 찍은 면과 만나는 변이 위쪽':'세 번 모두 같은 꼭짓점이 위쪽'));details.append(marker,txt);details.classList.add('pyra-reference');
 }else details.append(colorLine(P,s.face,'카메라를 향할 면',m),colorLine(P,top,'화면 위쪽 기준 면',m));
 wrap.append(details);
 var poses=element('div','guide-poses'),makePanel=(title,q,p)=>{var card=element('div','guide-pose'),can=document.createElement('canvas');can.width=240;can.height=184;can.setAttribute('aria-label',title);card.append(element('span','guide-pose-title',title),can);draw(can,P,m,q,p.face);var legend=element('div','guide-pose-legend');if(P.id==='pyraminx')legend.append(element('b','',p.face==='D'?'▼ 바닥 · 꼭짓점 아래':'▲ 옆면 · 꼭짓점 위'));else legend.append(colorLine(P,p.face,'정면',m),colorLine(P,topOf(p),'위쪽',m));card.append(legend);poses.append(card);return can;};
 makePanel(step?'이전 촬영 자세':'시작 자세',prior,before);
 poses.append(element('div','guide-direction',step?'→':'＝'));
 var canvas=makePanel('촬영할 자세',target,s);wrap.append(poses);
 var explanation=element('details','guide-explanation');explanation.append(element('summary','','자세한 촬영 설명'),full);explanation.open=!matchMedia('(max-width:700px)').matches;
 if(P.id==='pyraminx')explanation.append(element('small','guide-note','그림의 네 색은 면을 구분하기 위한 고정 예시입니다. 실제 피라밍크스 색은 맞출 필요가 없습니다.'));
 else if(P.id==='megaminx')explanation.append(element('small','guide-note','중심색은 앱의 기본 색상 배치 기준입니다. 실제 제품의 색 배치가 다르면 인접면 방향을 확인하세요.'));
 else if(!ref)explanation.append(element('small','guide-note','이 퍼즐은 고정 중심색이 없습니다. 그림의 색은 방향 구분용으로 고정됩니다. 실제 촬영 색상은 별도로 확인합니다.'));
 if(P.id==='pyraminx'){var sequence=element('div','pyra-sequence');['▲ 첫 면','▲ 옆으로','▲ 한 번 더','▼ 바닥'].forEach((label,i)=>{var e=element('span',i===step?'current':scan.done[i]?'done':'',label);sequence.append(e)});explanation.append(sequence);}
 var button=element('button','btn guide-replay',step?'▶ 전체 큐브 회전 다시 보기':'▶ 잡는 자세 다시 보기');button.type='button';wrap.append(button);
 function animate(){
 if(scan._guideRAF)cancelAnimationFrame(scan._guideRAF);
 var frames=step&&(!P.twisty||P.id==='skewb')&&step>=4?[prior,initial,target]:[prior,target], start=performance.now(),duration=step?2400:900;
 function tick(now){if(scan.destroyed||!canvas.isConnected)return;var t=Math.max(0,Math.min(1,(now-start)/duration)),z=t*(frames.length-1),i=Math.min(frames.length-2,Math.floor(z)),f=z-i;f=f*f*(3-2*f);var q=frames[i].clone().slerp(frames[i+1],f);draw(canvas,P,m,q,s.face);if(t<1)scan._guideRAF=requestAnimationFrame(tick);}
 scan._guideRAF=requestAnimationFrame(tick);
 }
 button.addEventListener('click',animate);
 if(step&&!matchMedia('(prefers-reduced-motion: reduce)').matches)animate();
 explanation.append(element('p','guide-tip','⚠ 조각이나 한 줄을 돌리는 것이 아닙니다. 양손으로 큐브 전체를 움직인 다음, 정면을 촬영 격자에 맞추세요.'));
 wrap.append(explanation);
 scan.review.hidden=!scan.allDone();
};
})();