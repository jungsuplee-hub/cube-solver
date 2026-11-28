/* Lightweight face-template tracker. All coordinates normalized to image square.
   Fits translation, uniform/anisotropic scale, small in-plane rotation and shear.
   No external model, network or image upload. Not a full 3-D pose estimator. */
(function(root){
'use strict';
const N=144, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function hull(a){let p=a.slice().sort((u,v)=>u[0]-v[0]||u[1]-v[1]),lo=[],hi=[],cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);for(let v of p){while(lo.length>1&&cross(lo[lo.length-2],lo[lo.length-1],v)<=1e-7)lo.pop();lo.push(v);}for(let v of p.slice().reverse()){while(hi.length>1&&cross(hi[hi.length-2],hi[hi.length-1],v)<=1e-7)hi.pop();hi.push(v);}lo.pop();hi.pop();return lo.concat(hi);}
function template(plan){
 let polys=plan.polys;
 if(!plan.poly){let n=plan.grid;polys=plan.cells.map((_,i)=>{let x=i%n/n-.5,y=Math.floor(i/n)/n-.5,d=1/n;return [[x,y],[x+d,y],[x+d,y+d],[x,y+d]];});}
 const outer=hull(polys.flat()), centers=polys.map(p=>p.reduce((s,v)=>[s[0]+v[0]/p.length,s[1]+v[1]/p.length],[0,0])), edge=[],border=[];
 function segment(a,b,arr,n){for(let j=0;j<n;j++){let t=(j+.5)/n;arr.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
 outer.forEach((v,i)=>segment(v,outer[(i+1)%outer.length],border,9));
 if(!plan.poly){let g=plan.grid;for(let i=1;i<g;i++){let v=i/g-.5;segment([v,-.5],[v,.5],edge,Math.min(9,g*3));segment([-.5,v],[.5,v],edge,Math.min(9,g*3));}}
 else {let seen=new Set();polys.forEach(p=>p.forEach((a,i)=>{let b=p[(i+1)%p.length],k=[a,b].map(v=>v.map(x=>Math.round(x*1000)).join(',')).sort().join(';');if(seen.has(k))return;seen.add(k);segment(a,b,edge,3);}));}
 // bound complexity on larger puzzles
 if(edge.length>140)edge.splice(0,edge.length,...edge.filter((_,i)=>i%Math.ceil(edge.length/140)===0));
 return {polys,centers,outer,edge,border,grid:plan.grid||0};
}
function map(t,p){let a=t.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=p[0]*t.sx+p[1]*t.shear,y=p[1]*t.sy;return [t.x+x*c-y*s,t.y+x*s+y*c];}
function pixels(ctx){let canvas=ctx.canvas, small=typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(N,N):document.createElement('canvas');small.width=small.height=N;let c=small.getContext('2d',{willReadFrequently:true});c.drawImage(canvas,0,0,N,N);return c.getImageData(0,0,N,N).data;}
function field(data){
 let e=new Float32Array(N*N),f=new Float32Array(N*N),lum=new Float32Array(N*N);
 for(let y=1;y<N-1;y++)for(let x=1;x<N-1;x++){let i=y*N+x,k=i*4,v=0;lum[i]=.2126*data[k]+.7152*data[k+1]+.0722*data[k+2];for(let j=0;j<3;j++){let a=data[k+j];v=Math.max(v,Math.abs(data[k-4+j]-data[k+4+j]),Math.abs(data[k-N*4+j]-data[k+N*4+j]),Math.abs(a-data[k+4+j]),Math.abs(a-data[k+N*4+j]));}e[i]=clamp((v-10)/85,0,1);}
 for(let y=2;y<N-2;y++)for(let x=2;x<N-2;x++){let i=y*N+x;f[i]=Math.max(e[i],.85*e[i-1],.85*e[i+1],.85*e[i-N],.85*e[i+N]);}
 return {data,e:f,lum};
}
function evaluate(t,M,F){
 const a=t.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),ax=t.sx*c,bx=t.shear*c-t.sy*s,ay=t.sx*s,by=t.shear*s+t.sy*c;
 function at(p){let x=Math.round((t.x+p[0]*ax+p[1]*bx)*(N-1)),y=Math.round((t.y+p[0]*ay+p[1]*by)*(N-1));return x<2||x>N-3||y<2||y>N-3?-1:y*N+x;}
 let outer=0,inner=0,oh=0,ih=0;
 for(let p of M.border){let i=at(p);if(i<0)return null;let v=F.e[i];outer+=v;oh+=v>.26;}
 for(let p of M.edge){let i=at(p);if(i<0)return null;let v=F.e[i];inner+=v;ih+=v>.26;}
 outer/=M.border.length;oh/=M.border.length;inner/=M.edge.length||1;ih/=M.edge.length||1;
 // Sample sticker interiors; penalize dark/edge-heavy samples, not uniform same-color faces.
 let clean=0,light=0,dark=0,glare=0,n=0;
 const stride=Math.max(1,Math.ceil(M.centers.length/25));
 for(let k=0;k<M.centers.length;k+=stride){let i=at(M.centers[k]);if(i<0)return null;let j=i*4,r=F.data[j],g=F.data[j+1],b=F.data[j+2],max=Math.max(r,g,b),min=Math.min(r,g,b);n++;light+=max;dark+=max<58;glare+=min>248;clean+=(max>58&&(max-min>22||min>105)?1:0)*(1-.7*F.e[i]);}
 clean/=n;light/=n;dark/=n;glare/=n;
 let score=.40*outer+.40*inner+.13*clean+.04*oh+.03*ih;
 return {t,score,outer,inner,oh,ih,clean,light,dark,glare};
}
function detect(data,M,prior,frac){
 let F=field(data),best=[],seen=new Set(),push=t=>{
  if(t.sx<.25||t.sy<.22||t.sx>.98||t.sy>.98||Math.abs(t.angle)>25||Math.abs(t.shear)>.18)return;
  let k=[t.x,t.y,t.sx,t.sy,t.angle/100,t.shear].map(x=>Math.round(x*1000)).join(',');if(seen.has(k))return;seen.add(k);
  let r=evaluate(t,M,F);if(!r)return;
  // mild preference for the middle and nearly frontal poses, never dominates edge evidence.
  r.rank=r.score-.025*Math.hypot(t.x-.5,t.y-.5)-.012*Math.abs(t.sx-t.sy);
  if(best.length<10||r.rank>best[best.length-1].rank){best.push(r);best.sort((a,b)=>b.rank-a.rank);if(best.length>10)best.pop();}
 };
 // coarse search includes off-center, closer/farther and rotated faces.
 let sizes=[.32,.43,.54,.65,.76,.87];if(frac&&frac>=.3&&frac<=.9)sizes.push(frac);
 for(let x of [.25,.35,.45,.55,.65,.75,.5])for(let y of [.25,.35,.45,.55,.65,.75,.5])for(let s of sizes)for(let angle of [-12,0,12])for(let ratio of [.8,1,1.25])push({x,y,sx:s,sy:s*ratio,angle,shear:0});
 // A denser near-frontal search avoids selecting an internal subgrid on large faces.
 for(let ix=0;ix<=16;ix++)for(let iy=0;iy<=16;iy++)for(let s of sizes)for(let angle of [-12,0,12])push({x:.3+ix*.025,y:.3+iy*.025,sx:s,sy:s,angle,shear:0});
 if(prior)for(let x of [-.045,0,.045])for(let y of [-.045,0,.045])for(let d of [-.055,0,.055])push({...prior,x:prior.x+x,y:prior.y+y,sx:prior.sx+d,sy:prior.sy+d});
 // Refine several distinct candidate basins, including aspect and slight shear.
 for(let step of [.045,.022,.011]){
  let seeds=best.slice(0,6);
  for(let r of seeds){let t=r.t;for(let dx of [-step,0,step])for(let dy of [-step,0,step])for(let ds of [-step,0,step])push({...t,x:t.x+dx,y:t.y+dy,sx:t.sx+ds,sy:t.sy+ds});
   for(let d of [-step*2,step*2]){push({...t,sx:t.sx+d});push({...t,sy:t.sy+d});push({...t,shear:t.shear+d});}
   for(let d of [-step*100,step*100])push({...t,angle:t.angle+d});
  }
 }
 let r=best[0];if(!r)return {ok:false,reason:'notfound'};
 let t=r.t, ratio=Math.min(t.sx,t.sy)/Math.max(t.sx,t.sy);
 r.ok=r.outer>.48&&r.inner>.42&&r.oh>.62&&r.ih>.55&&r.clean>.63&&r.score>.59;
 r.reason=!r.ok?(r.light<65||r.dark>.4?'dark':'notfound'):r.dark>.17?'dark':ratio<.72||Math.abs(t.shear)>.13||Math.abs(t.angle)>20?'tilt':Math.min(t.sx,t.sy)<.36?'far':Math.max(t.sx,t.sy)>.9?'near':'ready';
 return r;
}
function sample(ctx,M,t){
 let S=ctx.canvas.width, d=ctx.getImageData(0,0,S,S).data;
 return M.polys.map((poly,i)=>{
  let p=M.centers[i],pts=poly.map(v=>map(t,v).map(x=>x*S)),center=map(t,p).map(x=>x*S),a=[[],[],[]];
  // sample a central 40% patch in each sticker, warped with the grid itself
  let scale=Math.min(...poly.map(v=>Math.hypot(v[0]-p[0],v[1]-p[1])))*.34;
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){let q=map(t,[p[0]+x*scale/2,p[1]+y*scale/2]),ix=clamp(Math.round(q[0]*S),0,S-1),iy=clamp(Math.round(q[1]*S),0,S-1),k=(iy*S+ix)*4;for(let j=0;j<3;j++)a[j].push(d[k+j]);}
  let rgb=a.map(v=>v.sort((a,b)=>a-b)[12]),spread=Math.max(...a.map(v=>v[21]-v[3]));
  return {pts,x:center[0],y:center[1],rgb,spread};
 });
}
const API={template,detect,pixels,map,sample,N};if(typeof module!=='undefined')module.exports=API;if(root.CubeLab)root.CubeLab.faceTracker=API;
})(typeof window!=='undefined'?window:globalThis);