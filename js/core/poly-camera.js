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
  else if(P.id==='pyraminx')top=lookup(({F:'D',L:'F',R:'F',D:'F'})[id]);
  else {var prev=lookup(order[i-1]);top=prev&&near.slice(0,5).includes(prev)?prev:near.slice(0,5).find(g=>order.indexOf(g.id)<i)||near[0];}
  var up=unit(sub(top.normal,mul(n,dot(top.normal,n)))), right=unit(cross(up,n));
  var raw=f.stickers.map(si=>P.stickers[si].poly.map(v=>[dot(v,right),-dot(v,up)]));
  var all=raw.flat(), xs=all.map(q=>q[0]), ys=all.map(q=>q[1]), minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),scale=Math.max(maxX-minX,maxY-minY);
  var polys=raw.map(poly=>poly.map(q=>[(q[0]-(maxX+minX)/2)/scale,(q[1]-(maxY+minY)/2)/scale]));
  var ref=near.filter(g=>g!==top).sort((a,b)=>dot(a.normal,right)-dot(b.normal,right))[0];
  var title=(labels[id]||id)+' 면 · '+id, col=f=>colorNames[solved[f.stickers[0]]]||solved[f.stickers[0]];
  var instruction=P.id==='megaminx'?'기준 중심색 '+col(f)+' 면을 정면으로, '+col(top)+' 중심색 면이 격자 위쪽에 오도록 잡으세요. 색 배치가 다른 제품은 전개도와 실제 인접면을 기준으로 맞추세요.':'큐브 전체만 돌려 '+(labels[id]||id)+' 면을 정면으로, '+(labels[top.id]||top.id)+' 면과 맞닿은 변이 위로 오도록 잡으세요. 왼쪽 기준 인접면: '+(labels[ref.id]||ref.id)+'.';
  if(i===0&&P.id==='skewb')instruction='흰색·초록색·빨간색 고정 코너를 위·앞·오른쪽에 놓으세요. 앞면을 정면으로, 위쪽 변을 수평으로 맞추세요.';
  if(i===0&&P.id==='pyraminx')instruction='피라밍크스는 초록색을 앞, 노란색을 아래로 하는 완성 기준 방향을 잡으세요. 노란색 기준 아래 면과 만나는 변이 촬영 격자의 위쪽에 오도록 전체를 돌리세요. 방향이 맞지 않으면 풀이 전 전개도에서 수정하세요.';
  return {face:id,title,instruction,center,cells:f.stickers.slice(),polys,top:top.id,ref:ref.id,poly:true};
 });
 return plan;
};
})(window);
