(() => {
  'use strict';
  if (document.getElementById('ts-winter')) return;
  // Campaign ends at midnight in Japan after January 15.
  if (Date.now() >= Date.parse('2027-01-16T00:00:00+09:00')) return;
  const root = document.createElement('div');
  root.id = 'ts-winter';
  const style = document.createElement('style');
  style.textContent = `
    @layer tsShell { #app .head > .top,#app .head > .util,.full-head > .article-top,.full-head > .full-util{display:none!important} }
    #ts-winter{position:fixed;inset:0;pointer-events:none;z-index:12;overflow:hidden}
    #ts-winter canvas{width:100%;height:100%;display:block}
    @media(prefers-reduced-motion:reduce){#ts-winter{display:none}}
    @media print{#ts-ny-banner,#ts-winter{display:none}}
  `;
  document.head.append(style);
  root.innerHTML = '<canvas aria-hidden="true"></canvas>';
  const banner = document.createElement('div');
  banner.id='ts-ny-banner';
  banner.lang='ja';
  banner.style.cssText='all:initial!important;display:block!important;position:sticky!important;top:0!important;width:100%!important;max-width:100%!important;height:34px!important;overflow:hidden!important;z-index:2147483000!important;background:#101c36!important;';
  const shadow=banner.attachShadow({mode:'open'});
  const message='🎍 謹賀新年！チームユニフォームのご注文が新春15％OFF。2027年1月15日まで。お見積もりは <a href="https://lin.ee/qE1TJJ5" target="_blank" rel="noopener">LINE</a> または <a href="https://www.instagram.com/teamspirit_jp/" target="_blank" rel="noopener">Instagram</a> へ。　✦　';
  shadow.innerHTML = `
    <style>
      .track {
        display: flex;
        width: max-content;
        height: 34px;
        align-items: center;
        animation: marquee var(--duration, 18s) linear infinite;
      }
      .group {
        flex: none;
        white-space: nowrap;
        color: #fff0cc;
        font: 600 13px/1.4 system-ui, sans-serif;
        letter-spacing: .03em;
      }
      a { color: #ffdb8c; text-underline-offset: 2px; }
      button {
        position: absolute;
        inset: 0 0 0 auto;
        width: 34px;
        border: 0;
        background: #101c36;
        color: #ffe2a2;
        cursor: pointer;
      }
      @keyframes marquee { to { transform: translateX(-50%); } }
      .track.paused, .track:has(a:focus-visible) { animation-play-state: paused; }
      @media (hover:hover) { .track:has(a:hover) { animation-play-state: paused; } }
    </style>
    <div class="track"></div>
    <button type="button" aria-label="お知らせを一時停止">Ⅱ</button>`;
  const track = shadow.querySelector('.track');
  const pause = shadow.querySelector('button');
  pause.addEventListener('click', () => {
    const paused = track.classList.toggle('paused');
    pause.textContent = paused ? '▶' : 'Ⅱ';
    pause.setAttribute('aria-label', paused ? 'お知らせを再生' : 'お知らせを一時停止');
  });
  function fill() {
    const group = document.createElement('div');
    group.className = 'group';
    group.innerHTML = message;
    track.replaceChildren(group);
    const width = group.getBoundingClientRect().width;
    if (!width) return;
    const repeats = Math.ceil(innerWidth / width);
    for (let i = 1; i < repeats; i++) group.insertAdjacentHTML('beforeend', message);
    track.style.setProperty('--duration', (width * repeats / 60) + 's');
    const copy = group.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelectorAll('a').forEach(a => a.tabIndex = -1);
    track.append(copy);
  }
  const canvas=root.querySelector('canvas'), ctx=canvas.getContext('2d');
  let w=0,h=0,frame=0,last=0,next=0;
  const bursts=[], colors=['#ffc96b','#ff687b','#fff2c0','#8ee1ff'];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function resize(){
    w=innerWidth;h=innerHeight;
    const d=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);
  }
  function burst(){
    const x=w*(.12+Math.random()*.76),y=h*(.12+Math.random()*.32);
    const color=colors[Math.floor(Math.random()*colors.length)];
    bursts.push({age:0,x,y,particles:Array.from({length:44},(_,i)=>{
      const a=i*Math.PI*2/44, v=32+Math.random()*62;
      return {vx:Math.cos(a)*v,vy:Math.sin(a)*v,color};
    })});
  }
  function draw(t){
    const dt=last?Math.min((t-last)/1000,.05):0;last=t;
    ctx.clearRect(0,0,w,h);
    if(t>=next){if(bursts.length<3)burst();next=t+1100+Math.random()*1400;}
    for(let i=bursts.length-1;i>=0;i--){
      const b=bursts[i];b.age+=dt;
      if(b.age>1.65){bursts.splice(i,1);continue;}
      const a=b.age,fade=Math.max(0,1-a/1.65);
      for(const p of b.particles){
        const x=b.x+p.vx*a,y=b.y+p.vy*a+12*a*a;
        ctx.globalAlpha=fade*.85;ctx.strokeStyle=p.color;ctx.lineWidth=1.6;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-p.vx*.09,y-(p.vy+24*a)*.09);ctx.stroke();
      }
    }
    ctx.globalAlpha=1;frame=requestAnimationFrame(draw);
  }
  function sync(){
    if(frame)cancelAnimationFrame(frame);
    frame=last=next=0;bursts.length=0;
    ctx.clearRect(0,0,w,h);
    if(!document.hidden&&!reduced.matches)frame=requestAnimationFrame(draw);
  }
  function mount(){
    if(!banner.isConnected)document.body.prepend(banner);
    if(!root.isConnected)document.body.append(root);
  }
  function init(){mount();fill();resize();sync();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
  window.addEventListener('resize',()=>{resize();fill();},{passive:true});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  window.addEventListener('ts:mounted',mount);
  document.addEventListener('ts:mounted',mount);
})();
