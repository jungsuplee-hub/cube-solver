// Human confirmation uses the frozen frame, not a later camera frame.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:390,height:664},locale:'ko-KR',reducedMotion:'reduce'});let errs=[];p.on('pageerror',e=>errs.push(e.message));
for(const test of [{id:'cube3',expected:'R',actual:'O',name:'빨간색',wrong:'주황색'},{id:'megaminx',expected:'S',actual:'W',name:'회색',wrong:'흰색'}]){
 await p.goto((process.argv[2]||'http://localhost:8877/')+'?puzzle='+test.id);await p.waitForFunction(()=>!!window.app);await p.click('#quickScan');await p.waitForFunction(()=>app.scan&&app.scan.canvas);
 await p.evaluate(test=>{
   const s=app.scan,P=app.P;window.testStep=s.plan.findIndex(pl=>P.solvedState()[pl.center]===test.expected);s.tracking=false;s.goto(testStep);
   window.makeColorFrame=async function(key){const plan=s.plan[testStep],F=CubeLab.faceTracker,t={x:.5,y:.5,sx:.72,sy:.72,angle:0,shear:0},c=document.createElement('canvas');c.width=c.height=480;const ctx=c.getContext('2d');ctx.fillStyle='#555';ctx.fillRect(0,0,480,480);F.template(plan).polys.forEach((poly,i)=>{ctx.beginPath();poly.forEach((v,j)=>{let q=F.map(t,v);j?ctx.lineTo(q[0]*480,q[1]*480):ctx.moveTo(q[0]*480,q[1]*480)});ctx.closePath();ctx.fillStyle=P.colors[plan.cells[i]===plan.center?key:test.expected].hex;ctx.fill();ctx.strokeStyle='#222';ctx.lineWidth=4;ctx.stroke()});let im=new Image();im.src=c.toDataURL();await im.decode();s.source=im;s.draw();};
 },test);
 await p.evaluate(k=>makeColorFrame(k),test.actual);
 assert.equal(await p.locator('.btn-shot').isDisabled(),true);
 await p.click('.scan-confirm-color');await p.waitForSelector('.scan-color-dialog[open]');
 await p.locator('.scan-color-choice').filter({hasText:new RegExp('^'+test.wrong+'$')}).click();
 assert.equal(await p.locator('.scan-confirm-save').isDisabled(),true);
 await p.click('.scan-confirm-cancel');assert.equal(await p.evaluate(()=>Object.keys(app.scan.done).length),0);
 await p.click('.scan-confirm-color');await p.locator('.scan-color-choice').filter({hasText:new RegExp('^'+test.name+'$')}).click();
 assert.equal(await p.locator('.scan-confirm-save').isEnabled(),true);
 const sample=await p.evaluate(()=>{let x=app.scan.pendingConfirm;return x.rows[x.plan.cells.indexOf(x.plan.center)].rgb;});
 await p.click('.scan-confirm-save');assert.equal(await p.locator('.scan-color-dialog').isVisible(),false);
 let state=await p.evaluate(test=>({saved:!!app.scan.done[testStep],photo:!!app.scan.photos[testStep],ref:app.scan.confirmedRefs[test.expected],classified:app.scan.result()[app.scan.plan[testStep].center]}),test);
 assert.equal(state.saved,true);assert.equal(state.photo,true);assert.deepEqual(state.ref,sample);assert.equal(state.classified,test.expected);
 console.log(test.id,JSON.stringify(state));
 // A new frame on the same face must be classified again; confirmation does not grant bypass.
 await p.evaluate(async()=>{app.scan.goto(testStep);await makeColorFrame('B');});
 assert.equal(await p.locator('.btn-shot').isDisabled(),true);
 console.log('next wrong frame blocked',test.id);
}
assert.deepEqual(errs,[]);console.log('HUMAN CONFIRM PASS');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});