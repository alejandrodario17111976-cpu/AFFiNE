/* Efectos del estilo SantaWeb. Pegalo al final de <body> (o con <script src="vidrio.js" defer>).
   1. El reflejo de los botones de vidrio sigue al dedo o al mouse.
   2. Cortina en TODO lo escrito: cada texto se descubre de arriba hacia abajo al aparecer (~0,8 s).
      En los botones la cortina va en las letras, no en el botón.
      Los títulos con class="cortina-letras" suben letra por letra.
   3. Sonido suave de vidrio al tocar botones, con un botón para apagarlo (.lg-sonido).
   Todo respeta "reducir movimiento" del equipo. */
(function(){
  var calma=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. reflejo que sigue al puntero */
  addEventListener('pointermove',function(e){
    var b=e.target.closest&&e.target.closest('button,.btn');if(!b)return;
    var r=b.getBoundingClientRect();b.style.setProperty('--mx',(e.clientX-r.left)+'px');b.style.setProperty('--my',(e.clientY-r.top)+'px');
  },{passive:true});

  /* selector .lg-seg: el botón tocado queda marcado (aria-pressed) y avisa con un evento "cambio" */
  document.addEventListener('click',function(e){
    var b=e.target.closest&&e.target.closest('.lg-seg button');if(!b)return;var seg=b.closest('.lg-seg');
    seg.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});
    seg.dispatchEvent(new CustomEvent('cambio',{detail:{valor:b.value||b.textContent.trim()}}));
  });

  /* 2a. títulos letra por letra */
  function letras(el){
    var n=0,label=el.textContent.replace(/\s+/g,' ').trim();
    (function walk(node){Array.prototype.slice.call(node.childNodes).forEach(function(c){
      if(c.nodeType===3){var f=document.createDocumentFragment();c.textContent.split(/(\s+)/).forEach(function(w){
        if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(' '));return}
        var wd=document.createElement('span');wd.className='wd';wd.setAttribute('aria-hidden','true');
        for(var i=0;i<w.length;i++){var s=document.createElement('span');s.className='ch';s.style.setProperty('--n',n++);s.textContent=w[i];wd.appendChild(s)}
        f.appendChild(wd)});c.replaceWith(f)}
      else if(c.nodeType===1)walk(c)})})(el);
    el.setAttribute('aria-label',label);
  }
  if(!calma)document.querySelectorAll('.cortina-letras').forEach(letras);

  /* 2b. cortina en todo lo demás */
  if(!calma&&'IntersectionObserver' in window){
    var SKIP='script,style,noscript,option,select,textarea,input,[aria-live],[role=alert],.cortina-letras,svg,template,.sin-cortina';
    var GL='button,.btn';
    var cb=function(es,obs){es.forEach(function(e){if(!e.isIntersecting)return;var el=e.target;obs.unobserve(el);el.classList.add('ctin');
      var done=function(){el.classList.remove('ct','ctin');el.style.removeProperty('--cd');if(el.dataset.ctib){el.style.removeProperty('display');delete el.dataset.ctib}};
      el.addEventListener('transitionend',function(ev){if(ev.target===el&&ev.propertyName==='transform')done()});setTimeout(done,1700)})};
    var io=new IntersectionObserver(cb,{rootMargin:'0px 0px -4% 0px'});
    var propio=function(el){return Array.prototype.some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()})};
    var marcar=function(el){
      if(!el.parentElement)return; /* ya la reemplazaron */
      if(el.closest('.ct')||el.closest(SKIP))return;
      if(el.matches(GL)){ /* en los botones: la cortina en un span con las letras */
        Array.prototype.slice.call(el.childNodes).forEach(function(n){if(n.nodeType===3&&n.textContent.trim()){
          var s=document.createElement('span');s.className='ctw';n.replaceWith(s);s.appendChild(n);
          s.style.display='inline-block';s.dataset.ctib=1;s.style.setProperty('--cd','80ms');s.classList.add('ct');io.observe(s)}});return}
      if(getComputedStyle(el).display==='inline'){if(el.textContent.length>60)return;el.style.display='inline-block';el.dataset.ctib=1}
      var i=Array.prototype.indexOf.call(el.parentElement.children,el);el.style.setProperty('--cd',Math.min(i,6)*60+'ms');el.classList.add('ct');io.observe(el);
    };
    var escanear=function(root){var w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT),el=w.currentNode;while(el){if(el.nodeType===1&&propio(el))marcar(el);el=w.nextNode()}};
    escanear(document.body);
    /* al llegar al final de la página se descubre lo que quedó abajo de todo (el pie nunca llega a la línea de aparición) */
    var alFondo=function(){if(innerHeight+scrollY<document.documentElement.scrollHeight-4)return;
      document.querySelectorAll('.ct:not(.ctin)').forEach(function(el){if(el.getBoundingClientRect().top<innerHeight){io.unobserve(el);cb([{isIntersecting:true,target:el}],io)}})};
    addEventListener('scroll',alFondo,{passive:true});addEventListener('load',alFondo);
    /* lo que se agrega después (listas, resultados) también entra con cortina */
    new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1&&!n.closest('.ct'))escanear(n)})})}).observe(document.body,{childList:true,subtree:true});
  }

  /* 3. sonido de vidrio (como la web de San Benito) */
  var K='lg-sonido',on=true;try{on=localStorage.getItem(K)!=='off'}catch(e){}
  var ac=null;
  var pintar=function(){document.querySelectorAll('.lg-sonido').forEach(function(b){b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label','Sonido de los botones: '+(on?'activado':'apagado'))})};pintar();
  var ctx=function(){if(!ac){var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;ac=new C()}if(ac.state==='suspended')ac.resume();return ac};
  function tono(f,t0,d,g,tipo){var a=ctx();if(!a)return;var o=a.createOscillator(),v=a.createGain();o.type=tipo||'sine';o.frequency.setValueAtTime(f,a.currentTime+t0);
    v.gain.setValueAtTime(0,a.currentTime+t0);v.gain.linearRampToValueAtTime(g,a.currentTime+t0+.006);v.gain.exponentialRampToValueAtTime(.0001,a.currentTime+t0+d);
    o.connect(v).connect(a.destination);o.start(a.currentTime+t0);o.stop(a.currentTime+t0+d+.02)}
  var vidrio=function(k){var base=[1568,1760,1976,2093][k%4];tono(base,0,.22,.06);tono(base*2.01,0,.12,.025);tono(base*1.5,.035,.18,.03)};
  var suave=function(){tono(1200,0,.05,.018,'triangle')};
  var k=0,ultimo=0;
  /* el botón de sonido se prende y apaga con click (sirve con dedo, mouse y teclado) */
  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('.lg-sonido');if(!t)return;
    on=!on;try{localStorage.setItem(K,on?'on':'off')}catch(x){}pintar();if(on){vidrio(0);setTimeout(function(){vidrio(2)},90)}else tono(520,0,.18,.05)});
  /* sin botón para apagarlo, no hay sonido (regla del dueño) */
  var hayBoton=function(){return!!document.querySelector('.lg-sonido')};
  document.addEventListener('pointerdown',function(e){if(!on||!hayBoton()||e.target.closest('.lg-sonido'))return;if(e.target.closest('button,.btn,a[href]'))vidrio(k++)},{passive:true});
  document.addEventListener('keydown',function(e){if(!on||!hayBoton()||(e.key!=='Enter'&&e.key!==' '))return;var t=e.target.closest&&e.target.closest('button,.btn');if(t&&!t.classList.contains('lg-sonido'))vidrio(k++)});
  document.addEventListener('pointerover',function(e){if(!on||!hayBoton()||e.pointerType!=='mouse'||!ac)return;var t=e.target.closest('button,.btn');if(!t||t.contains(e.relatedTarget))return;var n=performance.now();if(n-ultimo<90)return;ultimo=n;suave()});
})();
