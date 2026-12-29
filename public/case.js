'use strict';
(() => {
const id=document.currentScript?.dataset.id||[...document.querySelectorAll('script[data-id]')][0]?.dataset.id;
const catalog=window.PCB_ART_CATALOG,core=window.PCBArtCore,c=catalog.cases.find(x=>x.id===id);
if(!c)return;
const image=document.getElementById('case-img'),preview=document.getElementById('layer-preview');
preview.innerHTML=c.svg;preview.hidden=false;image.hidden=true;
document.querySelectorAll('[data-layer-toggle]').forEach(b=>{const group=preview.querySelector('[data-layer="'+b.dataset.layerToggle+'"]');if(!group||!group.childElementCount){b.disabled=true;b.setAttribute('aria-pressed','false');}else b.addEventListener('click',()=>{const show=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(show));group.style.display=show?'':'none';});});
document.getElementById('case-brief').addEventListener('click',()=>{const text=core.brief(catalog,{ids:[id]}),blob=URL.createObjectURL(new Blob([text],{type:'text/markdown;charset=utf-8'})),a=document.createElement('a');a.href=blob;a.download=id+'-brief.md';a.click();setTimeout(()=>URL.revokeObjectURL(blob),1000);});
})();
