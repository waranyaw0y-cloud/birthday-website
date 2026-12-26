const $=s=>document.querySelector(s), scene=$('#scene');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const rand=(a,b)=>a+Math.random()*(b-a);
let userName='', ac;
function el(cls,html='',parent=scene,tag='div'){const e=document.createElement(tag);e.className=cls;e.innerHTML=html;parent.append(e);return e}

/* เสียงเอฟเฟกต์ สร้างด้วยโค้ด */
function tone(f,t=0,d=.15,type='sine',v=.15){const o=ac.createOscillator(),g=ac.createGain(),s=ac.currentTime+t;o.type=type;o.frequency.value=f;g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.001,s+d);o.connect(g).connect(ac.destination);o.start(s);o.stop(s+d)}
function boom(){const n=ac.sampleRate*1.5,b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);for(let i=0;i<n;i++)a[i]=(Math.random()*2-1)*(1-i/n)**3;const s=ac.createBufferSource(),f=ac.createBiquadFilter();s.buffer=b;f.type='lowpass';f.frequency.value=600;s.connect(f).connect(ac.destination);s.start()}
const fanfare=()=>[[523,0],[659,.18],[784,.36],[1047,.54,.9]].forEach(([f,t,d=.2])=>tone(f,t,d,'sawtooth',.12));
const pick=()=>tone(660,0,.1), drop=()=>tone(440,0,.15,'triangle'), chime=()=>[880,1108,1318].forEach((f,i)=>tone(f,i*.12,.5));

/* ฉาก และข้อความขึ้นทีละคำ */
async function go(bg='plaid'){scene.classList.remove('on');await sleep(1200);scene.innerHTML='';document.body.className=bg;requestAnimationFrame(()=>scene.classList.add('on'))}
function say(parent,text,cls=''){const p=el(cls,'',parent,'p');const words=window.Intl&&Intl.Segmenter?[...new Intl.Segmenter('th',{granularity:'word'}).segment(text)].map(s=>s.segment):text.split(/(\s)/);words.forEach((w,i)=>{const s=el('w','',p,'span');s.textContent=w;s.style.animationDelay=i*.18+'s'});return p}
function hold(ms){return new Promise(res=>{const end=()=>{clearTimeout(t);scene.removeEventListener('click',end);res()};const t=setTimeout(end,ms);setTimeout(()=>scene.addEventListener('click',end),800)})}
const gift=(cls='')=>el('abs gift '+cls,'<svg viewBox="0 0 100 100"><path fill="#e5534b" d="M14 45h72v48H14zM8 30h84v17H8z"/><path fill="#eee" d="M43 30h14v63H43z"/><path fill="none" stroke="#e5534b" stroke-width="7" d="M50 30C20 30 25 5 40 12s10 18 10 18 0-11 10-18 20 18-10 18"/></svg>');
function bubble(tag){const b=el('abs box low');if(tag){el('tag','',b).textContent=userName}return b}
function ribbons(){for(let i=0;i<150;i++){const r=el('rib','',document.body);r.style.cssText=`left:${rand(0,100)}vw;background:hsl(${rand(0,360)} 85% 60%);animation-delay:${rand(0,1.5)}s`;setTimeout(()=>r.remove(),5200)}}

/* เค้ก (ใช้ก้อนเดียวกันทุกฉาก) */
const cake=document.createElement('div');cake.className='cake';
cake.innerHTML='<div class="plate"></div><div class="body"></div><div class="top"></div>';
const topEl=cake.querySelector('.top');

/* กล้องและท่ามือ */
const cursor=$('#cursor'), cam=$('#cam');
let game=null, landmarker, camOn=false;
async function startCamera(status){
  if(camOn)return;
  try{
    cam.srcObject=await navigator.mediaDevices.getUserMedia({video:true});cam.hidden=false;
    status.textContent='กำลังโหลดระบบจับมือ...';
    const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
    const v=await import(base+'/vision_bundle.mjs');
    landmarker=await v.HandLandmarker.createFromOptions(await v.FilesetResolver.forVisionTasks(base+'/wasm'),{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'},runningMode:'VIDEO',numHands:1});
    camOn=true;status.textContent='กล้องพร้อมแล้ว';track();
  }catch(e){
    cam.srcObject?.getTracks().forEach(t=>t.stop());cam.srcObject=null;cam.hidden=true;
    landmarker?.close();landmarker=null;camOn=false;
    status.textContent='ใช้กล้องไม่ได้ ใช้เมาส์ลากแทนได้';
  }
}
let pinching=false,fistAt=0,last=-1;
function track(){
  if(!camOn)return;
  requestAnimationFrame(track);
  if(!game||cam.currentTime===last)return;last=cam.currentTime;
  const h=landmarker.detectForVideo(cam,performance.now()).landmarks[0];
  cursor.hidden=!h;
  if(!h){fistAt=0;if(pinching){pinching=false;game.up()}return}
  const d=(a,b)=>Math.hypot(h[a].x-h[b].x,h[a].y-h[b].y), size=d(0,9);
  const map=v=>Math.min(1,Math.max(0,(v-.5)*1.5+.5));
  const x=map(1-(h[4].x+h[8].x)/2)*innerWidth, y=map((h[4].y+h[8].y)/2)*innerHeight;
  cursor.style.left=x+'px';cursor.style.top=y+'px';
  const fist=[8,12,16,20].every(i=>d(i,0)<d(i-2,0));
  const ratio=d(4,8)/size;
  if(fist&&!game.held){fistAt=fistAt||Date.now();if(Date.now()-fistAt>1500){fistAt=0;game.finish()}return}
  fistAt=0;
  if(!pinching&&ratio<.3){pinching=true;game.down(x,y)}
  else if(pinching&&ratio>.55){pinching=false;game.up()}
  game.move(x,y);
  cursor.classList.toggle('pinch',pinching);
}

/* มินิเกม */
const inRect=(x,y,r)=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom;
function play({items,speed,zone,title}){return new Promise(res=>{
  scene.append(cake);
  const hint=el('hint',title+' จีบมือค้าง = หยิบ, แบมือ = ปล่อย, กำมือค้าง = เสร็จ (เมาส์: กดลากแล้วปล่อย)');
  const status=el('', 'กรุณากดอนุญาตให้ใช้กล้อง',hint);
  const floats=items.map(it=>{const e=el('float',it.html);return{e,it,x:rand(80,innerWidth-80),y:rand(120,innerHeight*.6),a:rand(0,6.3),k:1,next:0}});
  const spots=zone==='edge'?[...Array(8)].map((_,i)=>[210+180*Math.cos(i*Math.PI/4),60+50*Math.sin(i*Math.PI/4)]):zone==='center'?[[175,60],[245,60]]:[];
  const slots=spots.map(([px,py])=>{const b=el('slot','',cake);b.style.left=px+'px';b.style.top=py+'px';return{b,px,py,item:null}});
  const gap=(e,x,y)=>{const r=e.getBoundingClientRect();return Math.hypot(r.x+r.width/2-x,r.y+r.height/2-y)};
  const place=(slot,it)=>{const e=el('deco',it.html,cake);e.style.left=slot.px+'px';e.style.top=slot.py+'px';e.style.zIndex=Math.round(slot.py)+2;slot.item={e,it};slot.b.hidden=true};
  let prev=performance.now(),alive=true;
  (function loop(now){if(!alive)return;const dt=Math.min((now-prev)/1000,.05);prev=now;
    floats.forEach(f=>{if(now>f.next){f.k=rand(.4,1.4);f.a+=rand(-1,1);f.next=now+rand(900,2500)}
      let vx=Math.cos(f.a),vy=Math.sin(f.a);f.x+=vx*speed*f.k*dt;f.y+=vy*speed*f.k*dt;
      if(f.x<40||f.x>innerWidth-40)vx=f.x<40?Math.abs(vx):-Math.abs(vx);
      if(f.y<100||f.y>innerHeight-60)vy=f.y<100?Math.abs(vy):-Math.abs(vy);
      f.a=Math.atan2(vy,vx);f.e.style.transform=`translate(${f.x}px,${f.y}px)`});
    requestAnimationFrame(loop)})(prev);
  const g=game={held:null,
    down(x,y){
      if(g.held)return;
      const old=slots.filter(t=>t.item&&gap(t.item.e,x,y)<65).sort((p,q)=>gap(p.item.e,x,y)-gap(q.item.e,x,y))[0];
      if(old){g.held={it:old.item.it,from:{x,y},origin:old};old.item.e.remove();old.item=null;old.b.hidden=false}
      else{const f=floats.find(f=>Math.hypot(f.x-x,f.y-y)<65);if(!f)return;g.held={it:f.it}}
      g.held.e=el('float',g.held.it.html);pick();g.move(x,y);
    },
    move(x,y){const h=g.held;if(!h)return;h.e.style.transform=`translate(${x}px,${y}px)`;
      const c=h.it.color;
      if(c&&h.done!==c&&(inRect(x,y,cake.querySelector('.body').getBoundingClientRect())||inRect(x,y,topEl.getBoundingClientRect()))){h.done=c;cake.style.setProperty('--c',c);drop()}
      if(h.from){if(Math.hypot(x-h.from.x,y-h.from.y)<90)return;h.from=null}
      const t=slots.filter(t=>!t.item&&gap(t.b,x,y)<60).sort((p,q)=>gap(p.b,x,y)-gap(q.b,x,y))[0];
      if(!t)return;
      place(t,h.it);h.e.remove();g.held=null;drop()},
    up(){const h=g.held;if(!h)return;if(h.origin&&!h.origin.item)place(h.origin,h.it);h.e.remove();g.held=null},
    finish(){if(!alive)return;alive=false;game=null;if(g.held)g.held.e.remove();slots.forEach(t=>t.b.remove());cursor.hidden=true;scene.onpointerdown=scene.onpointermove=scene.onpointerup=null;chime();res()}
  };
  scene.onpointerdown=e=>g.down(e.clientX,e.clientY);
  scene.onpointermove=e=>g.move(e.clientX,e.clientY);
  scene.onpointerup=()=>g.up();
  el('done','เสร็จแล้ว',scene,'button').onclick=()=>g.finish();
  if(camOn)status.textContent='';else startCamera(status);
})}

const COLORS=['#e53935','#43a047','#fdd835','#f48fb1','#6d4c41','#222','#fff','#fff1c9','#64b5f6'];
const bags=COLORS.map(c=>({color:c,html:`<svg width="70" height="90" viewBox="0 0 70 90"><path d="M8 8Q35 -4 62 8L42 68H28Z" fill="${c}" stroke="#333" stroke-width="3"/><path d="M28 68h14l-3 16-4-6-4 6Z" fill="#bbb" stroke="#333" stroke-width="2"/></svg>`}));
const toppings=['🍓','🍬','🍫','🍒','🍉','🍊','🫐'].map(t=>({html:t}));
const candles=[['#e53935','#fff'],['#1e88e5','#fff'],['#43a047','#fdd835'],['#f48fb1','#f48fb1'],['#8e24aa','#fff']]
  .map(([a,b])=>({html:`<i class="candle" style="background:repeating-linear-gradient(45deg,${a} 0 8px,${b} 8px 14px)"></i>`}))
  .concat([...'0123456789'].map(n=>({html:`<b class="num" style="color:hsl(${n*36} 75% 55%)">${n}</b>`})));

/* โต๊ะและไฟพวง */
function decorate(){
  el('table');
  const l=el('lights','<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0Q25 200 50 0Q75 200 100 0"/></svg>');
  for(let a=0;a<2;a++)for(let i=1;i<12;i++){const t=i/12,b=el('bulb','',l);b.style.cssText=`left:${a*50+t*50}%;top:${400*t*(1-t)}%;animation-delay:${rand(0,2)}s`}
}

/* ลำดับเรื่อง */
function meow(){
  const o=ac.createOscillator(),g=ac.createGain(),f=ac.createBiquadFilter(),t=ac.currentTime;
  o.type='sawtooth';
  o.frequency.setValueAtTime(500,t);
  o.frequency.linearRampToValueAtTime(850,t+.25);
  o.frequency.linearRampToValueAtTime(420,t+.8);
  f.type='bandpass'; f.frequency.value=1200; f.Q.value=2;
  g.gain.setValueAtTime(.001,t);
  g.gain.linearRampToValueAtTime(.3,t+.1);
  g.gain.exponentialRampToValueAtTime(.001,t+.85);
  o.connect(f).connect(g).connect(ac.destination);
  o.start(t); o.stop(t+.9);
}

const CAT_SIT=`<svg class="sit" viewBox="0 0 200 220">
<path d="M145 195q50 5 40-60" fill="none" stroke="#8b6b48" stroke-width="18" stroke-linecap="round"/>
<ellipse cx="100" cy="155" rx="56" ry="60" fill="#a8865f"/>
<path d="M48 135l24 8M45 158l25 5M152 135l-24 8M155 158l-25 5" stroke="#4f3a27" stroke-width="7" stroke-linecap="round"/>
<ellipse cx="100" cy="166" rx="28" ry="43" fill="#fff"/>
<ellipse cx="78" cy="208" rx="18" ry="11" fill="#fff" stroke="#ccc"/>
<ellipse cx="122" cy="208" rx="18" ry="11" fill="#fff" stroke="#ccc"/>
<path d="M52 62L54 6l40 26zM148 62l-2-56-40 26z" fill="#8b6b48"/>
<circle cx="100" cy="72" r="52" fill="#a8865f"/>
<path d="M84 25l3 20M100 21v27M116 25l-3 20M50 75l18 3M150 75l-18 3" stroke="#4f3a27" stroke-width="6" stroke-linecap="round"/>
<ellipse cx="100" cy="95" rx="30" ry="21" fill="#fff"/>
<g class="eye" fill="#2d2a12"><ellipse cx="79" cy="70" rx="8" ry="10"/><ellipse cx="121" cy="70" rx="8" ry="10"/></g>
<path d="M94 86h12l-6 7z" fill="#e88a98"/>
<path d="M100 93q-6 10-13 3M100 93q6 10 13 3M70 92l-34-5M70 99l-32 6M130 92l34-5M130 99l32 6" fill="none" stroke="#444" stroke-width="2"/>
</svg>`;

const CAT_NAP=`<svg class="nap" viewBox="0 0 200 220">
<ellipse cx="115" cy="175" rx="75" ry="42" fill="#a8865f"/>
<path d="M115 135v25M140 138l-4 24M164 150l-12 18" stroke="#4f3a27" stroke-width="8" stroke-linecap="round"/>
<path d="M30 158l2-42 30 22zM96 158l-2-42-30 22z" fill="#8b6b48"/>
<circle cx="63" cy="170" r="40" fill="#a8865f"/>
<ellipse cx="63" cy="188" rx="24" ry="15" fill="#fff"/>
<path d="M40 170q8 7 16 0M70 170q8 7 16 0M58 182l5 5 5-5" fill="none" stroke="#333" stroke-width="3"/>
<path d="M183 185q-10 40-105 25" fill="none" stroke="#8b6b48" stroke-width="18" stroke-linecap="round"/>
<text x="105" y="110" font-size="30" fill="#fff">z Z z</text>
</svg>`;

function addFriends(){
  const cat=el('cat',CAT_SIT+CAT_NAP+'<span>เหมียว~</span>');
  el('basket','<div>🍎🍇🍊<br>🍌🍓🍐</div><i></i>');
  (async()=>{
    for(;;){
      cat.className='cat'; await sleep(8000);
      cat.classList.add('talk'); meow(); await sleep(1500);
      cat.classList.remove('talk'); await sleep(5000);
      cat.className='cat sleep'; await sleep(9000);
    }
  })();
}

async function story(){
  await go(); gift('wiggle');
  say(bubble(true),'คุณตื่นขึ้นมาในวันสำคัญของตัวเอง คุณเจอกับกล่องของขวัญที่ตั้งอยู่ ในขณะที่คุณสังเกตมันอยู่นั้น กล่องก็ขยับดุ๊กดิ๊กขึ้นมา คุณประหลาดใจกับสิ่งที่เห็นได้แต่คิดว่า “ กล่องของขวัญ.. แปลกๆ ”');
  await hold(300000);

  await go(); gift();
  const b=bubble(); say(b,userName+' เลือกที่จะ...');
  const choice=await new Promise(res=>['หยิบขึ้นมาเปิด','ปล่อยไว้'].forEach((t,i)=>el('',t,b,'button').onclick=()=>{pick();res(i)}));
  await go(); gift();
  say(bubble(),choice?'คุณปล่อยมันไว้ แต่ไม่ทันไรก็มีบางอย่างพุ่งออกมา...':'คุณเลือกที่จะหยิบขึ้นมา และเปิดดูข้างในนั้นคุณเห็น...');
  await sleep(10000); fanfare(); ribbons(); await sleep(4000);
  await sleep(10000); fanfare(); ribbons(); await sleep(4000);

  const box=scene.querySelector('.gift');
  box.classList.add('wiggle'); box.style.cursor='pointer';
  await new Promise(r=>box.onclick=r); chime();

  await go(); scene.append(cake);
  const card=el('card','แต่งเค้กนี้<br><small>จาก ที่รักของคุณ</small>',cake);
  say(bubble(true),'คุณก็พบว่ากล่องแปลกๆ เมื่อกี้หายไป เหลือเพียงเค้ก ที่ยังไม่ได้แต่งพร้อมการ์ดบางอย่าง เมื่อขึ้นดูชัดๆ มันเขียนไว้ว่า “ แต่งเค้กนี้ จาก ที่รักของคุณ ”');
  await hold(300000);

  await go(); card.remove(); await play({title:'ปาดครีม:',items:bags,speed:90});
  await go(); await play({title:'วางท็อปปิ้งลงในช่องรอบขอบ:',items:toppings,speed:250,zone:'edge'});
  await go(); await play({title:'ปักเทียนลงในช่องตรงกลาง:',items:candles,speed:420,zone:'center'});

  camOn=false; cam.srcObject?.getTracks().forEach(t=>t.stop()); cam.hidden=true;
  $('#song1').pause(); $('#song2').play().catch(()=>{});
  await go('night'); decorate(); scene.append(cake);
  let m=say(scene,'หลับตาลง และขอพรในวันเกิดของคุณ','abs box msg');
  await hold(600000);
  const next=async(text)=>{m.classList.add('out');await sleep(2000);m.remove();chime();m=say(scene,text,'abs box msg')};
  await next('สุขสันวันเกิดนะคนเก่ง'); await sleep(10000);
  await next('โตขึ้นอีกปีแล้วนะ'); await sleep(20000);
  await next('เก่งมากที่เดินทางมาไกลขนาดนี้ ไม่ว่าคำขอของคุณจะเป็นอะไรเราอยากจะอวยพรให้เธอ..');
  const photoFiles=['1.jpg','2.jpg','3.png','4.png','5.png','6.jpg'];
  const photos=[[6,20],[9,46],[24,70],[65,70],[80,46],[83,20]].map(([x,y],i)=>{const p=el('photo',`รูป ${i+1}<img src="images/${photoFiles[i]}" alt="" onerror="this.remove()">`);p.style.cssText=`left:${x}%;top:${y}%`;p.animate({opacity:[0,1]},{duration:2000,delay:i*2500,fill:'both'});return p});
  await hold(300000);
  photos.forEach(p=>p.animate({opacity:0},{duration:1500,fill:'forwards'}).finished.then(()=>p.remove()));
  await next('ขอให้คำขอของเธอเป็นจริง..'); addFriends(); await sleep(60000);
  m.classList.add('out');
}

/* หน้าแรก */
(function index(){
  scene.classList.add('on');
  const f=el('abs box','โปรดกรอกชื่อของคุณ<input required maxlength="30" placeholder="ใส่ชื่อ เช่น น้องดาว"><button>ยืนยัน</button>',scene,'form');
  f.style.top='32vh';
  f.onsubmit=e=>{e.preventDefault();userName=f.querySelector('input').value.trim();if(!userName)return;
    localStorage.setItem('userName',userName);
    ac=new AudioContext();pick();
    $('#song1').play().catch(()=>{});
    const s2=$('#song2');s2.muted=true;s2.play().then(()=>{s2.pause();s2.currentTime=0}).catch(()=>{}).finally(()=>s2.muted=false);
    f.onsubmit=x=>x.preventDefault();story()};
})();