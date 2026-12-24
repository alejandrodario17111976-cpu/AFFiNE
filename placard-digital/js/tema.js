/* Modo claro / oscuro (estilo SantaWeb).
   Pegalo DENTRO de <head>, en un <script> propio, antes que cualquier otro script:
   así la página nunca aparece con el color equivocado y funciona aunque otra parte falle.
   - La primera vez sigue la preferencia del celu o la compu.
   - Si la persona toca el botón (.lg-tema), recuerda su elección en este equipo.
   - Pone data-tema="claro" | "oscuro" en <html>; liquid-glass.css hace el resto. */
(function(){
  var r=document.documentElement,K='lg-tema',mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null,pick=null;
  try{pick=localStorage.getItem(K)}catch(e){}
  function cur(){return pick||(mq&&mq.matches?'oscuro':'claro')}
  function paint(){
    var d=cur()==='oscuro';r.setAttribute('data-tema',d?'oscuro':'claro');
    var bs=document.querySelectorAll('.lg-tema');
    for(var i=0;i<bs.length;i++){bs[i].setAttribute('aria-label',d?'Cambiar a modo claro':'Cambiar a modo oscuro');bs[i].setAttribute('aria-pressed',d?'true':'false')}
    var m=document.querySelector('meta[name=theme-color]');if(m)m.content=d?'#0F2A30':'#F5F1E8';
  }
  paint();
  if(mq&&mq.addEventListener)mq.addEventListener('change',paint);
  document.addEventListener('click',function(e){
    var b=e.target&&e.target.closest&&e.target.closest('.lg-tema');if(!b)return;e.preventDefault();
    pick=cur()==='oscuro'?'claro':'oscuro';try{localStorage.setItem(K,pick)}catch(x){}paint();
  });
  document.addEventListener('DOMContentLoaded',paint);
})();
