/* Single-face editor. Uses the camera's exact sticker order and orientation. */
(function(root){
'use strict';
var CL=root.CubeLab, NS='http://www.w3.org/2000/svg';
var names={W:'흰색',Y:'노란색',G:'초록색',B:'파란색',R:'빨간색',O:'주황색',P:'보라색',K:'분홍색',A:'연두색',C:'하늘색',E:'크림색',S:'회색'};
var faces={F:'앞면',R:'오른쪽 면',B:'뒷면',L:'왼쪽 면',U:'윗면',D:'아랫면'};
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function colorName(P,k){return k?(names[CL.phys?CL.phys(P,k):k]||k):'미입력';}
function FaceEditor(host,P,opts){
 this.host=host;this.P=P;this.opts=opts;this.plan=P.cameraPlan||[];this.index=0;this.selected=null;this.cells={};this.host.replaceChildren();
 this.host.hidden=!this.plan.length;if(!this.plan.length)return;
 var self=this;
 var head=el('div','face-edit-head');head.append(el('h3','','면별 색상 수정'),el('p','','면을 선택하고, 수정할 칸을 누른 뒤 실제 색상을 선택하세요.'));
 this.tabs=el('div','face-edit-tabs');this.tabs.setAttribute('aria-label','수정할 면');
 this.title=el('h4','face-edit-title');this.board=el('div','face-edit-board');this.photo=el('div','face-edit-photo');this.photo.hidden=true;this.status=el('p','face-edit-status');this.status.setAttribute('aria-live','polite');
 this.palette=el('div','face-edit-colors');this.palette.setAttribute('aria-label','선택한 칸의 새 색상');
 this.navigation=el('div','face-edit-nav');
 var prev=el('button','btn ghost','← 이전 면'),next=el('button','btn ghost','다음 면 →');prev.type=next.type='button';
 prev.addEventListener('click',()=>self.selectFace(self.index-1));next.addEventListener('click',()=>self.selectFace(self.index+1));
 this.navigation.append(prev,next);this.prev=prev;this.next=next;
 var back=el('button','btn face-edit-back','카메라 촬영으로 돌아가기');back.type='button';back.addEventListener('click',()=>{if(self.opts.onBack)self.opts.onBack(self.index);});
 this.host.append(head,this.tabs,this.title,this.photo,this.board,this.status,this.palette,this.navigation,back,el('small','face-edit-note','수정한 색상은 즉시 적용되며, 촬영을 이어가도 유지됩니다.'));
 this.selectFace(0);
}
FaceEditor.prototype.faceLabel=function(p){return p.title||faces[p.face]||p.face;};
FaceEditor.prototype.selectFace=function(index){
 if(!this.plan.length)return;this.index=Math.max(0,Math.min(this.plan.length-1,index));this.selected=null;this.render();
};
FaceEditor.prototype.render=function(){
 if(!this.plan.length)return;
 var P=this.P,self=this,p=this.plan[this.index],state=this.opts.getState();
 this.tabs.replaceChildren();
 this.plan.forEach(function(f,i){var b=el('button','face-edit-tab');b.type='button';b.dataset.face=f.face;b.setAttribute('aria-pressed',String(i===self.index));var sw=el('i','face-edit-dot');sw.style.background=P.colors[P.solvedState()[f.center]].hex;b.append(sw,el('span','',self.faceLabel(f)));b.addEventListener('click',()=>self.selectFace(i));self.tabs.append(b);});
 this.title.textContent=(this.index+1)+'/'+this.plan.length+' · '+this.faceLabel(p);
 this.prev.disabled=this.index===0;this.next.disabled=this.index===this.plan.length-1;
 this.board.replaceChildren();this.cells={};this.photo.replaceChildren();var source=this.opts.getPhoto&&this.opts.getPhoto(this.index);this.photo.hidden=!source;if(source){var pic=el('img');pic.src=source;pic.alt='선택한 면의 촬영 사진';this.photo.append(el('b','','촬영 사진 · 아래 인식 결과와 비교'),pic);}
 function decorate(e,i){var locked=P.stickers[i].locked;e.dataset.sticker=String(i);e.setAttribute('aria-label','조각 '+P.stickers[i].id+' · '+colorName(P,state[i])+(locked?' · 고정 중심':''));
 e.setAttribute('aria-pressed',String(self.selected===i));if(locked){e.classList.add('fixed');e.setAttribute('aria-disabled','true');}
 function choose(){if(locked){self.status.textContent='고정 중심색은 변경하지 않습니다.';return;}self.selected=i;self.updateSelection();}
 e.addEventListener('click',choose);e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();choose();}});self.cells[i]=e;
 }
 if(p.poly){
  var svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','-0.55 -0.55 1.1 1.1');svg.setAttribute('class','face-edit-svg');svg.setAttribute('role','group');
  p.polys.forEach(function(poly,k){var i=p.cells[k],e=document.createElementNS(NS,'polygon');e.setAttribute('points',poly.map(q=>q.join(',')).join(' '));e.setAttribute('fill',P.colors[state[i]]?P.colors[state[i]].hex:P.blankColor);e.setAttribute('class','face-edit-piece');e.setAttribute('role','button');e.setAttribute('tabindex','0');decorate(e,i);svg.append(e);});this.board.append(svg);
 }else{
  var grid=el('div','face-edit-grid');grid.style.gridTemplateColumns='repeat('+p.grid+', minmax(0, 1fr))';p.cells.forEach(function(i){var e=el('button','face-edit-piece');e.type='button';e.style.backgroundColor=P.colors[state[i]]?P.colors[state[i]].hex:P.blankColor;decorate(e,i);grid.append(e);});this.board.append(grid);
 }
 this.palette.replaceChildren();
 Object.keys(P.colors).concat(['']).forEach(function(k){var b=el('button','face-edit-color');b.type='button';b.dataset.color=k;var dot=el('i','face-edit-dot');dot.style.background=k?P.colors[k].hex:'transparent';b.append(dot,el('span','',k?colorName(P,k):'지우기'));b.addEventListener('click',function(){if(self.selected==null)return;self.opts.setColor(self.selected,k);self.refresh();});self.palette.append(b);});
 this.updateSelection();this.mark(this.marks||[],this.candidates||[]);
};
FaceEditor.prototype.mark=function(marks,candidates){this.marks=marks;this.candidates=candidates;var a=new Set(marks),b=new Set(candidates);Object.entries(this.cells).forEach(([i,e])=>{e.classList.toggle('suspect',a.has(+i));e.classList.toggle('candidate',!a.has(+i)&&b.has(+i));});this.tabs.querySelectorAll('button').forEach((e,i)=>{var f=this.plan[i];e.classList.toggle('suspect-face',f.cells.some(j=>a.has(j)));e.classList.toggle('candidate-face',f.cells.some(j=>b.has(j)));});};
FaceEditor.prototype.updateSelection=function(){
 var self=this,state=this.opts.getState();Object.entries(this.cells).forEach(([i,e])=>{e.classList.toggle('selected',Number(i)===self.selected);e.setAttribute('aria-pressed',String(Number(i)===self.selected));});
 this.palette.querySelectorAll('button').forEach(b=>{b.disabled=self.selected==null;b.classList.toggle('active',self.selected!=null&&b.dataset.color===state[self.selected]);});
 this.status.textContent=this.selected==null?'수정할 칸을 선택하세요.':('선택한 칸: '+colorName(this.P,state[this.selected])+' · 아래에서 새 색상을 선택하세요.');
};
FaceEditor.prototype.refresh=function(){
 if(!this.plan.length)return;var self=this,state=this.opts.getState();Object.entries(this.cells).forEach(([i,e])=>{var k=state[i],color=self.P.colors[k]?self.P.colors[k].hex:self.P.blankColor;if(e.tagName.toLowerCase()==='polygon')e.setAttribute('fill',color);else e.style.backgroundColor=color;e.setAttribute('aria-label','조각 '+self.P.stickers[i].id+' · '+colorName(self.P,k)+(e.classList.contains('fixed')?' · 고정 중심':''));});
 this.updateSelection();
};
CL.FaceEditor=FaceEditor;
})(window);