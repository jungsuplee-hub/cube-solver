// Regression using channel medians measured from the user's white-face screenshot.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const white=[[193,189,184],[194,190,185],[192,188,183],[183,181,177],[179,177,176],[176,175,175],[189,186,180],[182,180,176],[183,178,174],[183,179,174],[185,181,176],[179,175,172]];
(async()=>{const b=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-angle=swiftshader']});try{
const p=await b.newPage({viewport:{width:390,height:664},locale:'ko-KR',reducedMotion:'reduce'});
await p.goto((process.argv[2]||'http://localhost:8877/')+'?puzzle=megaminx');await p.waitForFunction(()=>!!window.app);await p.click('#quickScan');await p.waitForFunction(()=>app.scan&&app.scan.canvas);
const report=await p.evaluate(samples=>{
const P=app.P,s=app.scan,U=CubeLab.colorUtil,plan=k=>s.plan.find(pl=>P.solvedState()[pl.center]===k);
const rows=(pl,rgb)=>pl.cells.map(()=>({rgb,spread:0}));
const check=(k,rgb,refs)=>U.readCenter(P,plan(k),rows(plan(k),rgb),refs);
let before=samples.map(rgb=>check('W',rgb,{}));
let after=samples.map(rgb=>check('W',rgb,{W:[179,177,176]}));
let preview=samples.map(rgb=>U.classify(P,{0:rgb},{})[0]);
return {before:before.map(x=>[x.actual,x.uncertain]),after:after.map(x=>[x.actual,x.uncertain]),preview,gray:check('S',[141,141,141],{W:[179,177,176]}),wrong:check('S',[179,177,176],{W:[179,177,176]}),overlap:check('S',[179,177,176],{W:[179,177,176],S:[181,179,178]})};
},white);
console.log(JSON.stringify(report));assert.ok(report.before.every(x=>x[0]==='W'&&x[1]));assert.ok(report.after.every(x=>x[0]==='W'&&!x[1]));assert.ok(report.preview.every(x=>x==='W'));assert.equal(report.gray.actual,'S');assert.equal(report.gray.uncertain,false);assert.equal(report.wrong.actual,'W');assert.equal(report.overlap.uncertain,true);console.log('PHOTO NEUTRAL PASS');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});