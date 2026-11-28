// Verify all expected/actual 3x3 center pairs against the actual capture gate.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:390,height:664},locale:'ko-KR',reducedMotion:'reduce'});let errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto((process.argv[2]||'http://localhost:8877/')+'?puzzle=cube3');
await p.waitForFunction(()=>!!window.app);await p.click('#quickScan');await p.waitForFunction(()=>app.scan&&app.scan.canvas);
const report=await p.evaluate(async()=>{
 const scan=app.scan,P=app.P,F=CubeLab.faceTracker,st=P.solvedState(),t={x:.5,y:.5,sx:.72,sy:.72,angle:0,shear:0};
 let ok=0,rejected=0,unclear=0,errors=[];
 async function frame(plan,color){let c=document.createElement('canvas');c.width=c.height=480;let ctx=c.getContext('2d');ctx.fillStyle='#555';ctx.fillRect(0,0,480,480);F.template(plan).polys.forEach((poly,i)=>{ctx.beginPath();poly.forEach((v,j)=>{let q=F.map(t,v);j?ctx.lineTo(q[0]*480,q[1]*480):ctx.moveTo(q[0]*480,q[1]*480)});ctx.closePath();ctx.fillStyle=plan.cells[i]===plan.center?color:P.colors[st[plan.cells[i]]].hex;ctx.fill();ctx.strokeStyle='#222';ctx.lineWidth=4;ctx.stroke()});let im=new Image();im.src=c.toDataURL();await im.decode();scan.source=im;scan.trackResult=null;scan.trackPrior=null;scan.trackAt=0;scan.draw();}
 for(const tracking of [false,true]){
  scan.tracking=tracking;
  for(let i=0;i<scan.plan.length;i++)for(const actual of Object.keys(P.colors)){
   scan.samples={};scan.done={};scan.photos={};scan.source=null;scan.goto(i);
   const plan=scan.plan[i],expected=st[plan.center];await frame(plan,P.colors[actual].hex);
   const reason=scan.quality.dataset.state,disabled=scan.ui.shot.disabled;
   const result=scan.capture(),saved=Object.hasOwn(scan.done,i), photo=Object.hasOwn(scan.photos,i);
   if(actual===expected){if(result&&saved&&photo&&!disabled)ok++;else errors.push({tracking,expected,actual,reason,disabled,saved});}
   else {if(result===null&&!saved&&!photo&&disabled&&scan.step===i)rejected++;else errors.push({tracking,expected,actual,reason,disabled,saved});}
  }
  scan.samples={};scan.done={};scan.photos={};scan.source=null;scan.goto(0);await frame(scan.plan[0],'#252525');
  if(scan.capture()===null&&scan.ui.shot.disabled&&!Object.keys(scan.done).length)unclear++;else errors.push({tracking,kind:'dark'});
 }
 return {ok,rejected,unclear,errors};
});
console.log(JSON.stringify(report));assert.equal(report.ok,12);assert.equal(report.rejected,60);assert.equal(report.unclear,2);assert.deepEqual(report.errors,[]);assert.deepEqual(errs,[]);console.log('STRICT CENTER PASS');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});