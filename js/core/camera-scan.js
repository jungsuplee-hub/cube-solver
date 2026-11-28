/*
 * 摄像头 / 照片扫描。只依赖 Puzzle 接口：cameraPlan[{face,title,instruction,grid,cells,center}]、colors、stickers。
 * 颜色分类：CIE Lab 距离；以已扫描面的中心块实测颜色做校准；全部扫描完后做「每色容量」均衡分配。
 */
(function (root) {
  'use strict';
  var CL = root.CubeLab;
  var I = CL.i18n, T = function (k, p) { return I ? I.t(k, p) : k; };
  function bindText(el, k, p) { if (I) I.bind(el, k, p); else el.textContent = T(k, p); }

  // ---- 颜色工具 ----
  function srgb2lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function rgb2lab(rgb) {
    var r = srgb2lin(rgb[0]), g = srgb2lin(rgb[1]), b = srgb2lin(rgb[2]);
    var x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    var f = function (t) { return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; };
    var fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); }
  function hex2rgb(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  // 典型的摄像头下颜色（未校准时使用）
  function typicalFor(P) { var o = {}; Object.keys(TYPICAL).forEach(function (k) { o[k] = TYPICAL[CL.phys ? CL.phys(P, k) : k]; }); return o; }
  var TYPICAL = { W: [225, 228, 230], Y: [225, 215, 40], G: [20, 160, 80], B: [20, 70, 175], R: [190, 25, 40], O: [245, 110, 25] };

  // Megaminx: neutral stickers are particularly sensitive to exposure.
  // Dim-white anchor from the supplied camera screenshot (representative RGB).
  var DIM_WHITE=[185,181,178];
  function referenceLabs(P,k,measured){
    if(measured&&measured[k])return [rgb2lab(measured[k])];
    var ph=CL.phys?CL.phys(P,k):k,refs=[hex2rgb(P.colors[k].hex)];
    if(P.id==='megaminx'&&k==='W')refs.push(DIM_WHITE);
    else if(P.id!=='megaminx'&&TYPICAL[ph])refs.push(TYPICAL[ph]);
    return refs.map(rgb2lab);
  }
  function colorDistance(lab,refs){return Math.min(...refs.map(r=>dist(lab,r)));}

  /** 画布文字：过长时缩小字号以适应宽度（德语/俄语等较长的翻译） */
  function fillFit(ctx, text, x, y, maxW) {
    var m = /(\d+)px/.exec(ctx.font), size = m ? +m[1] : 15;
    while (size > 9 && ctx.measureText(text).width > maxW) { size--; ctx.font = ctx.font.replace(/\d+px/, size + 'px'); }
    ctx.fillText(text, x, y);
  }
  /** 对一个 canvas 区域按 grid×grid 采样，返回每格中位数 RGB */
  function sampleGrid(ctx, x0, y0, size, grid) {
    var out = [], cell = size / grid, img = ctx.getImageData(Math.round(x0), Math.round(y0), Math.round(size), Math.round(size)).data, W = Math.round(size);
    for (var r = 0; r < grid; r++) for (var c = 0; c < grid; c++) {
      var rs = [], gs = [], bs = [], m = cell * 0.28;
      for (var y = Math.round(r * cell + m); y < (r + 1) * cell - m; y += 2) for (var x = Math.round(c * cell + m); x < (c + 1) * cell - m; x += 2) {
        var o = (y * W + x) * 4; rs.push(img[o]); gs.push(img[o + 1]); bs.push(img[o + 2]);
      }
      var med = function (a) { a.sort(function (p, q) { return p - q; }); return a[a.length >> 1] || 0; };
      out.push([med(rs), med(gs), med(bs)]);
    }
    return out;
  }

  /**
   * 分类：samples = {stickerIndex: [r,g,b]}；centers = {stickerIndex: colorKey}（已知中心色，用于校准）
   * balanced=true 时每种颜色最多 cap 个（贪心按距离）。
   */
  function classify(P, samples, opts) {
    opts = opts || {};
    var keys = Object.keys(P.colors), refs = {};
    keys.forEach(function(k){refs[k]=referenceLabs(P,k,opts.refs);});
    var known = {};
    P.stickers.forEach(function (s, i) { if ((s.locked || (opts.fixed && opts.fixed[i])) && samples[i] && opts.centerColor) { known[i] = opts.centerColor(i); refs[known[i]] = [rgb2lab(samples[i])]; } });
    var ids = Object.keys(samples).map(Number), labs = {}, res = {};
    ids.forEach(function (i) { labs[i] = rgb2lab(samples[i]); });
    Object.keys(known).forEach(function (i) { res[i] = known[i]; });
    var free = ids.filter(function (i) { return known[i] === undefined; });
    if (opts.balanced) {
      var cap = {}, per = P.stickers.length / keys.length;
      keys.forEach(function (k) { cap[k] = per; });
      Object.keys(known).forEach(function (i) { cap[known[i]]--; });
      var pairs = [];
      free.forEach(function (i) { keys.forEach(function (k) { pairs.push([colorDistance(labs[i], refs[k]), i, k]); }); });
      pairs.sort(function (a, b) { return a[0] - b[0]; });
      pairs.forEach(function (p) { if (res[p[1]] === undefined && cap[p[2]] > 0) { res[p[1]] = p[2]; cap[p[2]]--; } });
    }
    free.forEach(function (i) {
      if (res[i] !== undefined) return;
      var best = null; keys.forEach(function (k) { var d = colorDistance(labs[i], refs[k]); if (!best || d < best[0]) best = [d, k]; });
      res[i] = best[1];
    });
    return res;
  }

  function CameraScan(rootEl, P, opts) {
    this.P = P; this.opts = opts || {}; this.el = rootEl;
    this.plan = P.cameraPlan; this.step = 0; this.samples = {}; this.done = {}; this.photos = {}; this.confirmedRefs={}; this.pendingConfirm=null;
    this.gridFrac = 0.72; this.tracking=false; this.trackResult=null; this.trackAt=0; this.trackTemplates={}; this.trackPrior=null; this.trackMotion=false; this.source = null; this.stream = null; this.clip=null; this.timer=null; this.clipUrl=null;
    var q = function (s) { return rootEl.querySelector(s); };
    this.canvas = q('.scan-canvas'); this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
    this.video = document.createElement('video'); this.video.playsInline = true; this.video.muted = true; this.video.setAttribute('playsinline', '');
    this.ui = { steps: q('.scan-steps'), title: q('.scan-title'), instr: q('.scan-instr'), msg: q('.scan-msg'), cam: q('.btn-cam'), shot: q('.btn-shot'), file: q('.scan-file'), grid: q('.scan-gridsize'), prev: q('.btn-scan-prev'), next: q('.btn-scan-next'), reset: q('.btn-scan-reset') };
    var self = this;
    this.confirmBtn=q('.scan-confirm-color');this.confirmDialog=q('.scan-color-dialog');
    this.confirmBtn.addEventListener('click',function(){self.beginConfirm();});
    q('.scan-confirm-cancel').addEventListener('click',function(){self.cancelConfirm();self.draw();});
    q('.scan-confirm-save').addEventListener('click',function(){self.saveConfirm();});
    this.confirmDialog.addEventListener('cancel',function(e){e.preventDefault();self.cancelConfirm();self.draw();});
    this.quality=q('.scan-quality');this.ui.grid.value=String(Math.round(this.gridFrac*100));
    this.ui.cam.addEventListener('click', function () { self.stream ? self.stopCamera() : self.startCamera(); });
    this.ui.shot.addEventListener('click', function () { self.capture(); });
    this.ui.file.addEventListener('change', function () { var f = self.ui.file.files[0]; if (f) self.loadPhoto(f); self.ui.file.value = ''; });
    this.ui.grid.addEventListener('input', function () { self.gridFrac = self.ui.grid.value / 100; self.trackAt=0; self.draw(); });
    this.ui.prev.addEventListener('click', function () { self.goto(self.step - 1); });
    this.ui.next.addEventListener('click', function () { self.goto(self.step + 1); });
    this.guide=q('.scan-guide'); this.review=q('.scan-review'); this.timerBtn=q('.btn-timer'); this.clipControls=q('.clip-controls'); this.clipSeek=q('.clip-seek'); this.clipTime=q('.clip-time');
    function editFace(){if(self.opts.onEditFace)self.opts.onEditFace(self.step);}
    this.review.addEventListener('click',function(){if(self.opts.onReview)self.opts.onReview();else editFace();});q('.btn-edit-face').addEventListener('click',editFace);
    this.timerBtn.addEventListener('click',function(){if(!self.stream)return; if(self.timer){self.cancelTimer();return;} var step=self.step, left=3; self.timerBtn.textContent=left+'…'; self.timer=setInterval(function(){if(self.step!==step||!self.stream){self.cancelTimer();return;} if(--left<=0){self.cancelTimer(); self.capture();}else self.timerBtn.textContent=left+'…';},1000);});
    q('.scan-video-file').addEventListener('change',function(){var f=this.files[0];if(f)self.loadClip(f);this.value='';});
    this.clipSeek.addEventListener('input',function(){if(self.clip){self.clip.pause();self.clip.currentTime=Number(this.value);}});
    q('.clip-play').addEventListener('click',function(){if(self.clip){if(self.clip.paused)self.clip.play().catch(function(){});else self.clip.pause();}});
    this.ui.reset.addEventListener('click', function () { self.samples = {}; self.done = {}; self.photos = {}; self.confirmedRefs={}; self.cancelConfirm(); if(self.opts.onReset)self.opts.onReset(); self.review.hidden=true; self.goto(0); self.msg('scan.msg.cleared'); });
    this.renderSteps(); this.goto(0); this.draw();
    if (I) this._offI18n = I.onChange(function () { self.renderSteps(); self.draw(); });
  }
  /** 状态消息：传 i18n 键 + 参数（切换语言时自动重译）；传空则清空 */
  CameraScan.prototype.msg = function (key, bad, params) {
    this.lastMsg = key ? { k: key, p: params } : null;
    if (key) bindText(this.ui.msg, function () { return T(key, typeof params === 'function' ? params() : params); }); else this.ui.msg.textContent = '';
    this.ui.msg.classList.toggle('bad', !!bad);
  };
  CameraScan.prototype.renderSteps = function () {
    var self = this, P = this.P;
    this.ui.steps.innerHTML = '';
    this.plan.forEach(function (s, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'scan-step';
      var cc = P.colors[P.solvedState()[s.center]];
      b.innerHTML = '<span class="dot" style="background:' + cc.hex + '"></span>' + (i + 1);
      b.title = s.title; b.dir = 'ltr';
      b.classList.toggle('done', !!self.done[i]); b.classList.toggle('cur', i === self.step);
      b.addEventListener('click', function () { self.goto(i); });
      self.ui.steps.appendChild(b);
    });
  };
  /** 配色方案改变：刷新步骤圆点、标题与说明 */
  CameraScan.prototype.relabel = function () { this.confirmedRefs={}; if (!this.destroyed) this.goto(this.step || 0); };
  CameraScan.prototype.goto = function (i) {
    this.cancelConfirm(); this.cancelTimer(); this.trackAt=0;this.trackPrior=null;this.trackResult=null;this.trackMotion=false;this.stableSince=0; this.step = Math.max(0, Math.min(this.plan.length - 1, i));
    var s = this.plan[this.step];
    var step = this.step, n = this.plan.length;
    bindText(this.ui.title, function () { return T('scan.stepTitle', { i: step + 1, n: n, title: s.title }); });
    bindText(this.ui.instr, function () { return s.instruction; });
    this.renderSteps(); this.updateGuide(); this.draw();
    var row=this.ui.steps, current=row.querySelector('.cur');if(current&&row.scrollWidth>row.clientWidth){var r=row.getBoundingClientRect(),c=current.getBoundingClientRect();if(c.right>r.right)row.scrollLeft+=c.right-r.right+5;else if(c.left<r.left)row.scrollLeft-=r.left-c.left+5;}
  };
  CameraScan.prototype.cancelTimer=function(){if(this.timer)clearInterval(this.timer); this.timer=null; if(this.timerBtn)bindText(this.timerBtn,'guide.timer');};
  CameraScan.prototype.updateGuide=function(){
    if(!this.guide)return; if(CL.renderScanGuide){CL.renderScanGuide(this);return;} var face=this.plan[this.step].face, top={F:'U',R:'U',B:'U',L:'U',U:'B',D:'F'}[face], sym={F:'◎',R:'↶',B:'↶',L:'↶',U:'↘',D:'↗'}[face], self=this;
    if(this.plan[this.step].poly)top=this.plan[this.step].top;
    var col=function(f){var st=self.plan.find(function(p){return p.face===f;});return st?self.P.colors[self.P.solvedState()[st.center]].hex:'#ddd';};
    this.guide.replaceChildren();
    var icon=document.createElement('span');icon.className='guide-arrow';icon.textContent=sym||'◎';this.guide.append(icon);
    var diagram=document.createElement('div');diagram.className='guide-diagram';
    ['top','front'].forEach(function(k){var el=document.createElement('div');el.className='guide-face guide-'+k;el.style.background=col(k==='top'?top:face);el.textContent=k==='top'?'↑':'▦';diagram.append(el);}); this.guide.append(diagram);
    var label=document.createElement('div');label.textContent=T('guide.orientation',{done:Object.keys(this.done).length,total:this.plan.length});this.guide.append(label);
    this.review.hidden=!this.allDone(); if(this.plan[this.step].poly){var note=document.createElement('div');note.textContent='모양 격자에 맞춰 촬영 (베타) · 위쪽 기준 '+top;this.guide.append(note);}
  };
  CameraScan.prototype.closeClip=function(){if(this.source===this.clip)this.source=null;var v=this.clip;this.clip=null;if(v){v.pause();v.removeAttribute('src');v.load();} if(this.clipUrl)URL.revokeObjectURL(this.clipUrl);this.clipUrl=null; if(this.clipControls)this.clipControls.hidden=true;};
  CameraScan.prototype.loadClip=function(file){
    var self=this;this.stopCamera();this.closeClip();var v=document.createElement('video');v.playsInline=true;v.muted=true;v.preload='auto';this.clip=v;this.clipUrl=URL.createObjectURL(file);
    v.addEventListener('loadeddata',function(){if(self.clip!==v)return;self.source=v;self.trackAt=0;self.trackResult=null;self.trackPrior=null;self.clipControls.hidden=false;self.clipSeek.max=Number.isFinite(v.duration)?v.duration:1;self.clipSeek.value=0;self.ui.shot.disabled=false;bindText(self.ui.shot,'scan.capture');self.draw();self.msg('guide.clipReady');});
    ['seeked','timeupdate','pause'].forEach(function(ev){v.addEventListener(ev,function(){if(self.clip!==v)return;self.trackAt=0;self.clipSeek.value=v.currentTime;self.clipTime.value=v.currentTime.toFixed(1)+'s';self.draw();});});
    v.addEventListener('error',function(){if(self.clip===v){self.closeClip();self.msg('guide.clipError',true);}});v.src=this.clipUrl;
  };
  CameraScan.prototype.startCamera = function () {
    var self = this;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.msg('scan.msg.noCamera', true); return Promise.resolve(false);
    }
    this.closeClip(); this.msg('scan.msg.requesting');
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })
      .then(function (stream) {
        if(self.destroyed){stream.getTracks().forEach(function(t){t.stop();});return false;} self.stream = stream; self.video.srcObject = stream; self.source = self.video;
        bindText(self.ui.cam, 'scan.camOff'); self.ui.shot.disabled = false; self.timerBtn.disabled=false;
        bindText(self.ui.shot,'scan.capture'); self.msg('scan.msg.aim');
        return self.video.play().then(function () { self._loop(); return true; });
      })
      .catch(function (err) {
        self.msg('scan.msg.camError', true, function () { return { reason: err && err.name === 'NotAllowedError' ? T('scan.msg.denied') : String(err && err.message || err) }; });
        return false;
      });
  };
  CameraScan.prototype.stopCamera = function () {
    this.cancelConfirm(); this.cancelTimer(); if(this.timerBtn)this.timerBtn.disabled=true; if (this.stream) this.stream.getTracks().forEach(function (t) { t.stop(); });
    this.trackAt=0;this.trackPrior=null;this.trackResult=null;this.stableSince=0;this.stream = null; this.video.srcObject=null; if (this.source === this.video) this.source = null; this.ui.shot.disabled=!this.source;
    bindText(this.ui.cam, 'scan.camOn'); this.draw();
  };
  CameraScan.prototype._loop = function () {
    var self = this;
    if (!this.stream || this.destroyed) return;
    if(!this.pendingConfirm&&(!this._lastDraw || performance.now()-this._lastDraw>120)){this._lastDraw=performance.now();this.draw(true);}
    requestAnimationFrame(function () { self._loop(); });
  };
  CameraScan.prototype.loadPhoto = function (file) {
    this.closeClip(); var self = this, url = URL.createObjectURL(file), img = new Image();
    return new Promise(function (resolve) {
      img.onload = function () {
        URL.revokeObjectURL(url); if(self.destroyed){resolve(false);return;} self.stopCamera(); self.source = img; self.trackAt=0;self.trackResult=null;self.trackPrior=null; self.ui.shot.disabled = false; self.draw();
        self.msg('scan.msg.photoLoaded');
        bindText(self.ui.shot, 'scan.recognize');
        resolve(true);
      };
      img.onerror = function () { URL.revokeObjectURL(url); self.msg('scan.msg.badImage', true); resolve(false); };
      img.src = url;
    });
  };
  var qualityMessages={empty:'카메라를 켜고 큐브 한 면을 보여 주세요.',notfound:'면을 찾는 중 · 조각 경계가 보이도록 정면에서 비춰 주세요.',dark:'너무 어둡습니다 · 밝은 곳에서 다시 비춰 주세요.',far:'큐브가 작게 보입니다 · 조금 더 가까이 대세요.',near:'큐브가 너무 큽니다 · 조금 멀리 이동하세요.',tilt:'기울기가 큽니다 · 면을 정면으로 맞춰 주세요.',glare:'빛 반사 또는 불균일한 색이 보입니다 · 각도나 조명을 조정하세요.',center:'예상 중심색과 다릅니다 · 촬영할 면을 다시 확인하세요.',motion:'큐브가 움직이고 있습니다 · 잠시 고정해 주세요.',ready:'면 인식 완료 · 촬영해도 좋습니다.',manual:'고정 격자 · 큐브를 칸에 맞춰 촬영하세요.',large:'고정 격자 · 큐브를 칸에 맞춰 촬영하세요.'};
  var centerNames={W:'흰색',Y:'노란색',G:'초록색',B:'파란색',R:'빨간색',O:'주황색',P:'보라색',K:'분홍색',A:'연두색',C:'하늘색',E:'크림색',S:'회색'};
  // Use the exact same independent center reading for the label, preview and capture gate.
  CameraScan.prototype.status=function(reason){if(!this.quality)return;var msg=qualityMessages[reason]||qualityMessages.notfound,c=this.centerReading;if(reason==='center'&&c)msg='촬영 불가 · '+c.expectedName+' 면 / 현재 '+c.actualName;else if(reason==='centerUnclear'&&c)msg=c.neutralAmbiguous?'흰색·회색 구분 어려움 · 실제 중심색 확인 (후보: '+c.actualName+')':'중심색 확인 불가 · '+c.expectedName+' 중심을 선명하게 보여 주세요.';else if(['ready','manual','large'].includes(reason)&&c)msg='중심 '+c.expectedName+' 확인 · 칸에 맞춰 촬영';if(this.quality.dataset.state===reason&&this.quality.textContent===msg)return;this.quality.dataset.state=reason;this.quality.textContent=msg;};
  function fixedCenter(P,plan){return (/^cube\d+$/.test(P.id)&&P.stickers[plan.center]&&P.stickers[plan.center].locked)||P.id==='megaminx';}
  function readCenter(P,plan,rows,calibrated){
    if(!fixedCenter(P,plan))return null;
    var expected=P.solvedState()[plan.center],idx=plan.cells.indexOf(plan.center),row=rows[idx],name=k=>centerNames[CL.phys?CL.phys(P,k):k]||k,reading={expected:expected,expectedName:name(expected),actual:null,actualName:'확인 불가',uncertain:true};
    if(!row||!row.rgb||row.rgb.some(v=>!Number.isFinite(v)))return reading;
    var rgb=row.rgb,lab=rgb2lab(rgb),rank=Object.keys(P.colors).map(function(k){return [k,colorDistance(lab,referenceLabs(P,k,calibrated))];}).sort((a,b)=>a[1]-b[1]);
    var best=rank[0],physical=CL.phys?CL.phys(P,best[0]):best[0],max=Math.max(...rgb),min=Math.min(...rgb);
    reading.actual=best[0];reading.actualName=name(best[0]);
    // Ambiguity is NOT a pass. White and gray can overlap under auto-exposure.
    reading.uncertain=max<65||row.spread>85||best[1]>55||rank[1][1]-best[1]<5||(P.id!=='megaminx'&&physical!=='W'&&max-min<25);
    if(P.id==='megaminx'&&(best[0]==='W'||best[0]==='S')&&Math.hypot(lab[1],lab[2])<18){
      var w=calibrated&&calibrated.W,g=calibrated&&calibrated.S;
      // Until a real white reference is captured, mid-lightness neutral colors need confirmation.
      if(!w&&lab[0]>=64&&lab[0]<=83)reading.uncertain=true;
      // With both measured references, overlapping brightness is still ambiguous.
      if(w&&g&&Math.abs(rgb2lab(w)[0]-rgb2lab(g)[0])<9)reading.uncertain=true;
      reading.neutralAmbiguous=reading.uncertain;
    }
    return reading;
  }
  CameraScan.prototype.rawFrame=function(){var src=this.source,ctx=this.ctx,S=this.canvas.width,w=src&&(src.videoWidth||src.naturalWidth),h=src&&(src.videoHeight||src.naturalHeight),m=Math.min(w||0,h||0);ctx.fillStyle='#1b1b1b';ctx.fillRect(0,0,S,S);if(m){ctx.drawImage(src,(w-m)/2,(h-m)/2,m,m,0,0,S,S);return true;}return false;};
  CameraScan.prototype.analyze=function(force){
    var F=CL.faceTracker,plan=this.plan[this.step],M=this.trackTemplates[this.step]||(this.trackTemplates[this.step]=F.template(plan)),S=this.canvas.width,manual={x:.5,y:.5,sx:this.gridFrac,sy:this.gridFrac,angle:0,shear:0},now=performance.now();
    if(!this.tracking||plan.grid>7){this.trackResult=null;this.status(plan.grid>7?'large':'manual');return {t:manual,M,reason:plan.grid>7?'large':'manual',tracked:false};}
    if(force||!this.trackResult||now-this.trackAt>360){
      var old=this.trackPrior,r=F.detect(F.pixels(this.ctx),M,old,this.gridFrac);this.trackAt=now;this.trackResult=r;this.trackMotion=!!(this.stream&&old&&r.ok&&(Math.hypot(old.x-r.t.x,old.y-r.t.y)>.045||Math.abs(old.sx-r.t.sx)>.055||Math.abs(old.sy-r.t.sy)>.055||Math.abs(old.angle-r.t.angle)>9));this.trackPrior=r.ok?r.t:null;if(!r.ok||r.reason!=='ready'||this.trackMotion)this.stableSince=0;else if(!this.stableSince)this.stableSince=now;
    }
    var r=this.trackResult;if(!r.ok){this.status(r.reason);return {t:manual,M,reason:r.reason,tracked:false};}
    var reason=r.reason==='ready'&&this.stream&&(this.trackMotion||now-(this.stableSince||now)<350)?'motion':r.reason;
    return {t:r.t,M,reason,tracked:true};
  };
  CameraScan.prototype.checkSamples=function(plan,rows,reason){
    this.centerReading=null;
    if(!['ready','manual','large'].includes(reason))return reason;
    var c=this.centerReading=readCenter(this.P,plan,rows,this.calibrationRefs());
    if(c){if(c.uncertain)return 'centerUnclear';if(c.actual!==c.expected)return 'center';}
    if(reason==='ready'){
      var dark=rows.filter(x=>Math.max(...x.rgb)<58).length,uneven=rows.filter(x=>x.spread>90).length;
      if(dark>rows.length*.17)return 'dark';if(uneven>rows.length*.25)return 'glare';
    }
    return reason;
  };
  CameraScan.prototype.canCapture=function(reason){return ['ready','manual','large'].includes(reason);};
  CameraScan.prototype.draw=function(live){
    var ctx=this.ctx,S=this.canvas.width,plan=this.plan[this.step],F=CL.faceTracker,has=this.rawFrame();
    var M=this.trackTemplates[this.step]||(this.trackTemplates[this.step]=F.template(plan));var a=has?this.analyze(false):{t:{x:.5,y:.5,sx:this.gridFrac,sy:this.gridFrac,angle:0,shear:0},M,reason:'empty',tracked:false};
    var rows=has?F.sample(ctx,M,a.t):M.polys.map((p,i)=>{var pt=F.map(a.t,M.centers[i]);return {pts:p.map(v=>F.map(a.t,v).map(z=>z*S)),x:pt[0]*S,y:pt[1]*S};});
    var reason=has?this.checkSamples(plan,rows,a.reason):'empty';if(!has)this.centerReading=null;this.status(reason);this.ui.shot.disabled=!has||!this.canCapture(reason)||!!this.pendingConfirm;this.confirmBtn.hidden=!(has&&this.centerReading&&['center','centerUnclear','ready','manual','large'].includes(reason));this.confirmBtn.textContent=reason==='center'||reason==='centerUnclear'?'실제 중심색 확인':'중심색 다시 확인';if(this.timerBtn)this.timerBtn.disabled=!this.stream||(!this.timer&&!this.canCapture(reason));
    var preview=null;if(has&&(a.tracked||a.reason==='manual'||a.reason==='large')){var smp={};plan.cells.forEach((si,k)=>smp[si]=rows[k].rgb);preview=classify(this.P,smp,{refs:this.calibrationRefs()});if(this.centerReading)preview[plan.center]=this.centerReading.actual;}
    if(!has){ctx.fillStyle='#b4b4ae';ctx.font='18px system-ui';ctx.textAlign='center';fillFit(ctx,T('scan.canvas.empty'),S/2,S/2,S-40);}
    ctx.lineWidth=2.5;ctx.strokeStyle=!this.tracking?'rgba(255,255,255,.95)':(reason==='center'||reason==='centerUnclear')?'#ff6262':reason==='ready'?'#4ee88a':a.tracked?'#ffc44f':'rgba(255,255,255,.95)';ctx.shadowColor='#111';ctx.shadowBlur=3;
    rows.forEach(p=>{ctx.beginPath();p.pts.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.closePath();ctx.stroke();});ctx.shadowBlur=0;
    if(preview){var self=this;rows.forEach((p,i)=>{var key=preview[plan.cells[i]],col=key?self.P.colors[key].hex:'#626262';ctx.beginPath();ctx.arc(p.x,p.y,Math.max(3,Math.min(8,a.t.sx*S/(plan.grid||5)*.10)),0,Math.PI*2);ctx.fillStyle=col;ctx.fill();ctx.strokeStyle=p.spread>90?'#ffb000':'#111';ctx.lineWidth=2;ctx.stroke();if(plan.cells[i]===plan.center&&self.centerReading&&self.centerReading.uncertain){ctx.fillStyle='#111';ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText('?',p.x,p.y+4);}});}
    ctx.fillStyle='rgba(0,0,0,.65)';ctx.fillRect(0,0,S,30);ctx.fillStyle='white';ctx.font='15px system-ui';ctx.textAlign='center';fillFit(ctx,plan.title+(plan.poly&&plan.topColor?' · 위쪽 '+plan.topColor:''),S/2,20,S-20);
  };
  CameraScan.prototype.cancelConfirm=function(){
    this.pendingConfirm=null;if(this.confirmDialog&&this.confirmDialog.open)this.confirmDialog.close();
  };
  CameraScan.prototype.snapshot=function(){
    if(!this.rawFrame())return null;
    var plan=this.plan[this.step],F=CL.faceTracker,a=this.analyze(true),rows=F.sample(this.ctx,a.M,a.t),reason=this.checkSamples(plan,rows,a.reason);
    var image=document.createElement('canvas');image.width=image.height=this.canvas.width;image.getContext('2d').drawImage(this.canvas,0,0);
    return {step:this.step,plan:plan,source:this.source,rows:rows,geometry:a.reason,reason:reason,reading:this.centerReading,t:a.t,image:image};
  };
  CameraScan.prototype.beginConfirm=function(){
    if(this.pendingConfirm)return;
    this.cancelTimer();if(this.clip&&this.source===this.clip)this.clip.pause();
    var snap=this.snapshot();if(!snap||!snap.reading||!['ready','manual','large'].includes(snap.geometry)){this.draw();return;}
    var row=snap.rows[snap.plan.cells.indexOf(snap.plan.center)],c=snap.reading,self=this,P=this.P,d=this.confirmDialog;
    // A dark/obscured center or bad geometry cannot be repaired by naming a color.
    if(!row||Math.max(...row.rgb)<65||row.spread>85){this.status('centerUnclear');return;}
    if(snap.geometry==='ready'){if(snap.rows.filter(x=>Math.max(...x.rgb)<58).length>snap.rows.length*.17){this.status('dark');return;}if(snap.rows.filter(x=>x.spread>90).length>snap.rows.length*.25){this.status('glare');return;}}
    this.pendingConfirm=snap;snap.selected=null;
    var frame=d.querySelector('.scan-confirm-frame'),ctx=frame.getContext('2d'),scale=320/snap.image.width;
    ctx.drawImage(snap.image,0,0,320,320);ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.beginPath();row.pts.forEach((v,i)=>i?ctx.lineTo(v[0]*scale,v[1]*scale):ctx.moveTo(v[0]*scale,v[1]*scale));ctx.closePath();ctx.stroke();
    d.querySelector('.scan-confirm-info').textContent='촬영할 면: '+c.expectedName+' · 카메라 판정: '+(c.uncertain?'불확실 ('+c.actualName+' 후보)':c.actualName);
    var sample=d.querySelector('.scan-confirm-sample');sample.replaceChildren();var dot=document.createElement('span');dot.style.background='rgb('+row.rgb.join(',')+')';dot.className='scan-confirm-swatch';sample.append(dot,document.createTextNode('가운데에서 실제로 읽은 색'));
    var palette=d.querySelector('.scan-confirm-palette'),save=d.querySelector('.scan-confirm-save'),feedback=d.querySelector('.scan-confirm-feedback');
    palette.replaceChildren();save.disabled=true;feedback.textContent='';Object.keys(P.colors).forEach(function(k){
      var b=document.createElement('button'),sw=document.createElement('span');b.type='button';b.className='scan-color-choice';b.setAttribute('aria-pressed','false');sw.className='scan-confirm-swatch';sw.style.background=P.colors[k].hex;b.append(sw,document.createTextNode(centerNames[CL.phys?CL.phys(P,k):k]||k));
      b.onclick=function(){if(self.pendingConfirm!==snap)return;snap.selected=k;palette.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));save.disabled=k!==c.expected;feedback.textContent=k===c.expected?'실제 중심색이 맞으면 저장하세요. 이 색을 이번 촬영의 보정 기준으로 사용합니다.':'선택한 색은 현재 촬영할 면과 다릅니다. 큐브를 돌려 다시 촬영하세요.';};palette.append(b);
    });
    this.ui.shot.disabled=true;d.showModal();
  };
  CameraScan.prototype.saveConfirm=function(){
    var snap=this.pendingConfirm;if(!snap||snap.step!==this.step||snap.source!==this.source||snap.plan!==this.plan[this.step]||snap.selected!==snap.reading.expected){this.cancelConfirm();this.draw();return null;}
    var row=snap.rows[snap.plan.cells.indexOf(snap.plan.center)];this.confirmedRefs[snap.selected]=row.rgb.slice();
    this.cancelConfirm();return this.storeCapture(snap);
  };
  CameraScan.prototype.capture = function () {
    if(this.pendingConfirm)return null;
    this.cancelTimer(); if(this.clip && this.source===this.clip)this.clip.pause(); if (!this.source || !(this.source.videoWidth || this.source.naturalWidth) || (this.clip && this.clip.seeking)) { this.msg('scan.msg.needSource', true); return null; }
    var snap=this.snapshot();if(!snap)return null;this.status(snap.reason);
    if(!this.canCapture(snap.reason)){this.ui.shot.disabled=true;return null;}
    return this.storeCapture(snap);
  };
  CameraScan.prototype.storeCapture=function(snap){
    var s=snap.plan,rows=snap.rows,self=this,rgb=rows.map(x=>x.rgb),thumb=document.createElement('canvas');thumb.width=320;thumb.height=320;
    var S=snap.image.width,tc=thumb.getContext('2d'),t=snap.t,ang=t.angle*Math.PI/180,c=Math.cos(ang),sn=Math.sin(ang),A=t.sx*c,B=t.sx*sn,C=t.shear*c-t.sy*sn,D=t.shear*sn+t.sy*c,det=A*D-B*C,k=320*.72/S;
    tc.fillStyle='#222';tc.fillRect(0,0,320,320);tc.setTransform(k*D/det,-k*B/det,-k*C/det,k*A/det,160-320*.72*(D*t.x-C*t.y)/det,160-320*.72*(-B*t.x+A*t.y)/det);tc.drawImage(snap.image,0,0);tc.setTransform(1,0,0,1,0,0);this.photos[this.step]=thumb.toDataURL('image/jpeg',.82);
    s.cells.forEach(function (si, k) { self.samples[si] = rgb[k]; });
    this.done[this.step] = true;
    if(fixedCenter(this.P,s))this.confirmedRefs[this.P.solvedState()[s.center]]=rgb[s.cells.indexOf(s.center)].slice();
    var result = this.result();
    if (this.opts.onResult) this.opts.onResult(result, this.allDone());
    var nDone = Object.keys(this.done).length;
    var total = this.plan.length;
    if (this.allDone()) this.msg('scan.msg.allDoneN',false,{total:total}); else this.msg('scan.msg.recognized', false, function () { return { title: s.title, done: nDone, total: total }; });
    if (this.source !== this.video && this.source !== this.clip) { this.source = null; this.ui.shot.disabled = true; bindText(this.ui.shot, 'scan.capture'); }
    var nxt = this.plan.findIndex(function (_, i) { return !self.done[i]; });
    this.goto(nxt >= 0 ? nxt : this.step); if(this.allDone() && this.stream)this.stopCamera(); if(this.allDone() && this.opts.onComplete)this.opts.onComplete();
    return result;
  };
  CameraScan.prototype.destroy = function () { this.stopCamera(); this.closeClip(); if(this._guideRAF)cancelAnimationFrame(this._guideRAF); this.destroyed = true; if (this._offI18n) this._offI18n(); };
  CameraScan.prototype.allDone = function () { return Object.keys(this.done).length === this.plan.length; };
  CameraScan.prototype.calibrationRefs=function(){
    var refs={},self=this,P=this.P,solved=P.solvedState();this.plan.forEach(function(p,i){if(self.done[i]&&fixedCenter(P,p)&&self.samples[p.center])refs[solved[p.center]]=self.samples[p.center];});return Object.assign(refs,this.confirmedRefs);
  };
  CameraScan.prototype.result = function () {
    var solved = this.P.solvedState(), P = this.P;
    // 全部面扫完后：等容量聚类 + 块约束解码（偶数阶没有固定中心也适用；奇数阶用固定中心定颜色名）
    var CC = CL.colorCluster, N = P.stickers.length, n = Math.round(Math.sqrt(N / 6));
    if (this.allDone() && CC && n >= 2 && 6 * n * n === N && 'WYGBRO'.split('').every(function (k) { return P.colors[k]; })) {
      try {
        var fixed = {}; P.stickers.forEach(function (s, i) { if (s.locked) fixed[i] = solved[i]; });
        var r = CC.classifyCube(n, this.samples, { fixed: fixed, typical: Object.assign(typicalFor(this.P),this.calibrationRefs()) });
        if (r) return r;
      } catch (e) { if (root.console) console.warn('colorCluster', e); }
    }
    var fixed={};this.plan.forEach(function(p){if(fixedCenter(P,p))fixed[p.center]=solved[p.center];});return classify(P, this.samples, { fixed:fixed,refs:this.calibrationRefs(),balanced: this.allDone(), centerColor: function (i) { return solved[i]; } });
  };
  CL.CameraScan = CameraScan;
  CL.colorUtil = { rgb2lab: rgb2lab, classify: classify, sampleGrid: sampleGrid, readCenter: readCenter };
})(window);
