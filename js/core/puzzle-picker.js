/* Shared visual selector using the exact same SVGs as the topbar. */
(function(root){
'use strict';
var CL=root.CubeLab;
CL.PuzzlePicker=function(host,select,onPick,opts){
 opts=opts||{};var buttons={},extra=null;
 function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;}
 function group(title,items,parent){
  var h=el('h4','picker-heading',title),grid=el('div','picker-grid');parent.append(h,grid);
  items.forEach(function(o){
   var id=o.value,gear=id==='gear',b=el('button','picker-card');b.type='button';b.dataset.puzzle=id;b.setAttribute('aria-pressed','false');
   var icon=el('span','picker-icon');if(gear)icon.textContent='⚙';else icon.innerHTML=CL.topbar.puzzleIcon(id);
   b.append(icon,el('span','picker-label',o.text));if(gear)b.append(el('small','picker-sub','수동'));
   b.addEventListener('click',function(){select.value=id;sync();if(onPick)onPick(id);});grid.append(b);buttons[id]=b;
  });
 }
 var list=Array.from(select.options),normal=list.filter(o=>/^cube[2-7]$/.test(o.value)),special=list.filter(o=>!/^cube/.test(o.value)),high=list.filter(o=>/^cube(?:[89]|1[0-5])$/.test(o.value));
 host.replaceChildren();host.setAttribute('role','group');host.setAttribute('aria-label','큐브 종류 선택');
 group('정육면체 큐브',normal,host);group('특수 큐브',special,host);
 var specialGrid=host.lastElementChild,link=el('a','picker-card');link.href='windmill.html';link.dataset.puzzle='windmill';var wi=el('span','picker-icon');wi.innerHTML=CL.topbar.puzzleIcon('windmill');link.append(wi,el('span','picker-label','윈드밀 큐브'),el('small','picker-sub','사진·영상 풀이 (베타)'));specialGrid.append(link);
 if(high.length){extra=el('details','picker-extra');extra.append(el('summary','','8×8~15×15 더보기'));group('고차 큐브',high,extra);host.append(extra);}
 function sync(){Object.keys(buttons).forEach(id=>buttons[id].setAttribute('aria-pressed',String(id===select.value)));if(extra&&high.some(o=>o.value===select.value))extra.open=true;}
 select.addEventListener('change',sync);sync();return {sync:sync};
};
})(window);
