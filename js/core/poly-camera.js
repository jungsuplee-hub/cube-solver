(function(root){
'use strict';
var CL=root.CubeLab;
var dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,k)=>a.map(v=>v*k), unit=a=>mul(a,1/(Math.hypot(...a)||1)), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
var colorNames={W:'흰색',Y:'노란색',G:'초록색',B:'파란색',R:'빨간색',O:'주황색',P:'보라색',K:'분홍색',A:'연두색',C:'하늘색',E:'크림색',S:'회색'};
var labels={F:'앞',R:'오른쪽',B:'뒤',L:'왼쪽',U:'위',D:'아래',BL:'뒤 왼쪽',BR:'뒤 오른쪽',FL:'아래 앞 왼쪽',FR:'아래 앞 오른쪽',DL:'아래 왼쪽',DR:'아래 오른쪽'};
CL.polyCameraPlan=function(P){
 var faces=P.faces, solved=P.solvedState(), order=P.id==='skewb'?['F','R','B','L','U','D']:P.id==='pyraminx'?['F','L','R','D']:faces.map(f=>f.id);
 var lookup=id=>faces.find(f=>f.id===id);
 var adjacent=f=>faces.filter(g=>g!==f).sort((a,b)=>dot(f.normal,b.normal)-dot(f.normal,a.normal));
 var plan=order.map((id,i)=>{
  var f=lookup(id), center=f.center==null?f.stickers[0]:f.center, n=unit(f.normal), near=adjacent(f), top;
  if(P.id==='skewb')top=lookup(({F:'U',R:'U',B:'U',L:'U',U:'B',D:'F'})[id]);
  else if(P.id==='pyraminx')top=lookup(id==='D'?'R':'D');
  else {var prev=lookup(order[i-1]);top=prev&&near.slice(0,5).includes(prev)?prev:near.slice(0,5).find(g=>order.indexOf(g.id)<i)||near[0];}
  var upright=P.id==='pyraminx'&&id!=='D';
  var up=unit(sub(top.normal,mul(n,dot(top.normal,n))));if(upright)up=mul(up,-1);var right=unit(cross(up,n));
  var raw=f.stickers.map(si=>P.stickers[si].poly.map(v=>[dot(v,right),-dot(v,up)]));
  var all=raw.flat(), xs=all.map(q=>q[0]), ys=all.map(q=>q[1]), minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),scale=Math.max(maxX-minX,maxY-minY);
  var polys=raw.map(poly=>poly.map(q=>[(q[0]-(maxX+minX)/2)/scale,(q[1]-(maxY+minY)/2)/scale]));
  var ref=near.filter(g=>g!==top).sort((a,b)=>dot(a.normal,right)-dot(b.normal,right))[0];
  var title=(labels[id]||id)+' 면 · '+id, col=f=>colorNames[solved[f.stickers[0]]]||solved[f.stickers[0]];
  if(P.id==='megaminx')title=col(f)+' 중심 · '+(labels[id]||id)+' 면';
  var instruction=P.id==='megaminx'?'기준 중심색 '+col(f)+' 면을 정면으로, '+col(top)+' 중심색 면이 격자 위쪽에 오도록 잡으세요. 색 배치가 다른 제품은 전개도와 실제 인접면을 기준으로 맞추세요.':'큐브 전체만 돌려 '+(labels[id]||id)+' 면을 정면으로, '+(labels[top.id]||top.id)+' 면과 맞닿은 변이 위로 오도록 잡으세요. 왼쪽 기준 인접면: '+(labels[ref.id]||ref.id)+'.';
  if(i===0&&P.id==='skewb')instruction='흰색·초록색·빨간색 고정 코너를 위·앞·오른쪽에 놓으세요. 앞면을 정면으로, 위쪽 변을 수평으로 맞추세요.';
  if(P.id==='pyraminx'){
   title=['첫 번째 삼각형','두 번째 삼각형','세 번째 삼각형','바닥 삼각형'][i];
   instruction=['아무 삼각형이나 카메라 쪽으로 향하게 잡으세요. 꼭짓점 하나를 위에 두고 밑변을 수평으로 맞추세요.','윗꼭짓점과 바닥은 그대로 두세요. 왼쪽에 있던 면이 카메라를 향하도록 피라밍크스 전체를 120° 돌리세요.','같은 방향으로 전체를 한 번 더 120° 돌리세요. 처음과 같은 윗꼭짓점을 유지하세요.','방금 촬영한 면이 위쪽으로 가도록 바닥을 카메라 쪽으로 들어 올리세요. 이번에는 뾰족한 끝이 아래로 향합니다.'][i];
  }
  return {face:id,title,instruction,center,cells:f.stickers.slice(),polys,top:top.id,topColor:P.id==='megaminx'?col(top):null,upSign:upright?-1:1,ref:ref.id,poly:true};
 });
 return plan;
};
})(window);
