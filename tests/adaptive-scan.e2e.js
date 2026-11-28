// Browser regression for adaptive camera fit. Synthetic images only, not real-device validation.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||'http://localhost:8877/';
(async()=>{
 const b=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:390,height:664},locale:'ko-KR',reducedMotion:'reduce'});
 let errors=[];p.on('pageerror',e=>errors.push(e.message));
 let total=0;
 for(const id of ['cube2','cube3','cube5','cube7','pyraminx','skewb','megaminx']){
  await p.goto(url+'?puzzle='+id);await p.waitForFunction(()=>!!window.app);await p.click('#quickScan');await p.waitForFunction(()=>app.scan&&app.scan.canvas);
  let out=await p.evaluate(async()=>{
   const s=app.scan,P=app.P,F=CubeLab.faceTracker;
   s.tracking=true; // Explicit diagnostic only: production UI uses a fixed grid.
   const moves=['R','U','F','L','B','D',"R'","U'"].filter(t=>P.moves[t]);
   const st=P.apply(P.solvedState(),moves);
   window.makeScanFrame=async function(plan,t,colors,opts={}){
    let M=F.template(plan),c=document.createElement('canvas');c.width=c.height=480;let ctx=c.getContext('2d');ctx.fillStyle=opts.dark?'#181818':'#645b50';ctx.fillRect(0,0,480,480);
    if(!opts.blank)M.polys.forEach((poly,i)=>{ctx.beginPath();poly.forEach((v,j)=>{let q=F.map(t,v);j?ctx.lineTo(q[0]*480,q[1]*480):ctx.moveTo(q[0]*480,q[1]*480)});ctx.closePath();ctx.fillStyle=opts.dark?'#282828':P.colors[colors[plan.cells[i]]].hex;ctx.fill();ctx.strokeStyle='#171717';ctx.lineWidth=3.5;ctx.stroke()});
    let img=new Image();img.src=c.toDataURL();await img.decode();s.source=img;s.trackResult=null;s.trackPrior=null;s.trackAt=0;s.draw();return img;
   };
   let results=[];for(let t of [{x:.5,y:.5,sx:.70,sy:.70,angle:0,shear:0},{x:.43,y:.56,sx:.55,sy:.55,angle:10,shear:0},{x:.55,y:.46,sx:.66,sy:.53,angle:-8,shear:.035}]){
    let plan=s.plan[0];s.goto(0);await window.makeScanFrame(plan,t,st);let status=s.quality.dataset.state,track=s.trackResult;s.rawFrame();let a=s.analyze(true),rows=F.sample(s.ctx,a.M,a.t);let correct=rows.filter((r,i)=>{let n=parseInt(P.colors[st[plan.cells[i]]].hex.slice(1),16);return r.rgb.join()===[n>>16&255,n>>8&255,n&255].join()}).length;results.push({status,score:track.score,correct,total:rows.length,t:track.t});}
   return results;
  });
  console.log(id,JSON.stringify(out));
  for(const r of out){assert.equal(r.status,'ready',id);assert.equal(r.correct,r.total,id);total+=r.total;}
  if(id==='cube3'){
   let checks=await p.evaluate(async()=>{
    const s=app.scan,P=app.P,t={x:.43,y:.56,sx:.55,sy:.55,angle:10,shear:0},st=P.apply(P.solvedState(),['R','U','F']),plan=s.plan[0];
    s.goto(0);await makeScanFrame(plan,t,st,{blank:true});let blank=[s.quality.dataset.state,s.capture()===null];
    await makeScanFrame(plan,t,st,{dark:true});let dark=[s.quality.dataset.state,s.capture()===null];
    let wrong=st.slice();wrong[plan.center]=P.solvedState()[s.plan[1].center];await makeScanFrame(plan,t,wrong);let center=[s.quality.dataset.state,s.capture()===null];
    let captured=[];for(let i=0;i<s.plan.length;i++){s.goto(i);await makeScanFrame(s.plan[i],t,st);captured.push([s.quality.dataset.state,!!s.capture()]);}
    return {blank,dark,center,captured,correct:app.getState().filter((v,i)=>v===st[i]).length,step:document.body.dataset.workflow};
   });console.log('checks',checks);assert.deepEqual(checks.blank,['notfound',true]);assert.equal(checks.dark[1],true);assert.deepEqual(checks.center,['center',true]);assert.ok(checks.captured.every(x=>x[0]==='ready'&&x[1]));assert.equal(checks.correct,54);assert.equal(checks.step,'3');
  }
 }
 assert.deepEqual(errors,[]);console.log('ADAPTIVE PASS',total,'samples');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1)});
