import * as T from './three.module.js';
import {createSoftRenderer} from './soft3d.mjs';
import {buildWorld} from './world.mjs';
import * as P from './progression.mjs';
import * as Story from './story.mjs';
const $=id=>document.getElementById(id);
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const fmt=x=>Number(x||0).toLocaleString('ru-RU');
const esc=x=>String(x??'').replace(/[<>&"']/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[k]);
const KEY='util-last-shift.v1',cfg={fx:true,low:false,sensitivity:1};
let saved;try{saved=JSON.parse(localStorage.getItem(KEY)||'null');}catch{}
let state=P.load(saved?.state),heldOre=validCargo(saved?.heldOre),haul=validCargo(saved?.haul),readNotes=new Set(Array.isArray(saved?.notes)?saved.notes:[]);
if(saved?.cfg){cfg.fx=saved.cfg.fx!==false;cfg.low=Boolean(saved.cfg.low);cfg.sensitivity=clamp(Number(saved.cfg.sensitivity)||1,.45,1.8);}
function validCargo(v){return Array.isArray(v)?v.filter(x=>Object.hasOwn(P.GRADES,x?.grade)&&Number.isInteger(x?.value)&&x.value>0&&x.value<=35).slice(0,200):[];}
const raw=c=>c.reduce((a,x)=>a+x.value,0);
const rendererOptions={antialias:!cfg.low,alpha:false,powerPreference:'high-performance'};
let renderer,soft=false;try{
 const webCanvas=document.createElement('canvas');
 const context=webCanvas.getContext('webgl2',rendererOptions)||webCanvas.getContext('webgl',rendererOptions);
 if(context)renderer=new T.WebGLRenderer({...rendererOptions,canvas:webCanvas,context});
}catch{}
if(!renderer){renderer=createSoftRenderer(T);soft=true;document.documentElement.dataset.renderer='software';}
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.23;
renderer.setClearColor(0x261525,1);
const canvas=renderer.domElement;canvas.setAttribute('aria-label','Трёхмерная промышленная площадка');canvas.tabIndex=0;
$('canvas-host').append(canvas);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,1,.065,180);
scene.add(camera);
const world=buildWorld(T,scene),colliders=world.colliders||[],clock=new T.Clock();
const eye=new T.Vector3(clamp(Number(saved?.player?.x)||0,-46,46),1.68,Number.isFinite(saved?.player?.z)?clamp(saved.player.z,-46,46):11),forward=new T.Vector3(),desired=new T.Vector3(),vel=new T.Vector3();
camera.rotation.order='YXZ';
let yaw=Number(saved?.player?.yaw)||0,pitch=clamp(Number(saved?.player?.pitch)||0,-1.47,1.42),bob=0,mode='menu',tim=0,uiTime=0,mineCooldown=0,toolSwing=0,chargeEnd=saved?.pending?.length?2:0,lastTint='',pull=false,focused=null,panelName='job',flashId=0,pending=validCargo(saved?.pending),activeCut=null,cutID=0,blockLMB=0,drag=null,groundScan=0,lastRoll='';
if(!pending.length)pending=null;
const isTouch=matchMedia('(pointer:coarse)').matches;
const keys=new Set(),stick={x:0,z:0,pointer:null};
let mining=false;
const palette={scrap:0xa4abb3,metal:0x5adbb8,alloy:0xefad62,core:0xd9a5ff};
const gates=[{x:0,z:-8.5},{x:-20,z:18},{x:24,z:15},{x:-25,z:-25},{x:27,z:-28},{x:0,z:-37}];
const gradeAt={scrap:0,metal:1,alloy:2,core:3};
const layout=[
 ['scrap',0,6.2],['scrap',5,4],['scrap',-12,13],['scrap',13,9],['scrap',-8,20],['scrap',8,20],['scrap',-16,3],['scrap',17,2],
 ['metal',-20,14],['metal',-24,18],['metal',-17,25],['metal',-26,8],['metal',-24,-10],['metal',-16,-11],
 ['alloy',23,15],['alloy',22,4],['alloy',20,23],['alloy',25,-4],['alloy',27,-27],['alloy',19,-30],
 ['core',-24,-24],['core',-18,-26],['core',-26,-33],['core',-12,-36],['core',15,-32],['core',6,-40]
];
const material=(color,metalness=.46,roughness=.55)=>new T.MeshStandardMaterial({color,metalness,roughness});
const blk=material(0x212e2e),silver=material(0x658583),edge=material(0x9ca8a3),warning=material(0xed990e,.3),lamp=new T.MeshBasicMaterial({color:0xb8ffcd});
const mesh=(geom,mat,x=0,y=0,z=0,parent=scene)=>{const a=new T.Mesh(geom,mat);a.position.set(x,y,z);parent.add(a);return a;};
const box=(x,y,z,mat,px,py,pz,parent=scene)=>mesh(new T.BoxGeometry(x,y,z),mat,px,py,pz,parent);
function placard(text,hex='#b0facd',wide=3.1){
 const can=document.createElement('canvas');can.width=512;can.height=128;
 const c=can.getContext('2d');c.fillStyle='#192728';c.fillRect(0,0,512,128);c.fillStyle=hex;c.fillRect(0,0,9,128);c.font='bold 34px monospace';c.textBaseline='middle';c.fillText(text,29,64,454);
 const tx=new T.CanvasTexture(can);tx.colorSpace=T.SRGBColorSpace;const a=new T.Mesh(new T.PlaneGeometry(wide,wide/4),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide}));return a;
}
const cart=new T.Group();scene.add(cart);
const homeCart={x:2.6,z:8.2,ry:0};
cart.position.set(saved?.cart?.x??homeCart.x,0,saved?.cart?.z??homeCart.z);
if(!Number.isFinite(cart.position.x)||!Number.isFinite(cart.position.z)||Math.abs(cart.position.x)>47||Math.abs(cart.position.z)>47)cart.position.set(homeCart.x,0,homeCart.z);
cart.rotation.y=Number.isFinite(saved?.cart?.ry)?saved.cart.ry:0;
box(1.34,.19,1.85,silver,0,.53,0,cart);
for(const s of [-1,1]){
 box(.11,.52,1.85,blk,s*.62,.81,0,cart);
 box(.07,.08,1.9,warning,s*.64,1.07,0,cart);
 for(const z of [-.61,.64]){
  const wheel=mesh(new T.CylinderGeometry(.28,.28,.14,18),blk,s*.7,.29,z,cart);wheel.rotation.z=Math.PI/2;
  const hub=mesh(new T.CylinderGeometry(.125,.125,.18,12),edge,s*.7,.29,z,cart);hub.rotation.z=Math.PI/2;
 }
}
box(1.3,.52,.11,silver,0,.81,.865,cart);box(1.3,.52,.11,silver,0,.81,-.865,cart);
box(.99,.16,.17,edge,0,.91,1.21,cart);
const cargoDecor=new T.Group();cart.add(cargoDecor);
const oreGeo=new T.DodecahedronGeometry(.22,0),rockGeo=new T.IcosahedronGeometry(1,1);
const oreMaterials=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,new T.MeshStandardMaterial({color:v,roughness:.43,metalness:.36,emissive:v,emissiveIntensity:.13})]));
function updateCargo(){cargoDecor.clear();haul.slice(0,24).forEach(({grade},i)=>{const q=mesh(oreGeo,oreMaterials[grade],((i%3)-1)*.32,.68+Math.floor(i/9)*.18,((Math.floor(i/3)%3)-1)*.45,cargoDecor);q.rotation.set(i*.65,i*.45,i*.21);});}
updateCargo();
const processor=new T.Group();scene.add(processor);processor.position.set(0,0,-8.65);
box(1.65,.18,2.4,warning,0,.10,.53,processor);box(1.47,.07,2.15,blk,0,.202,.53,processor);
const sign=placard('ПРИЁМ РУДЫ');sign.position.set(-2.2,2.45,.3);processor.add(sign);
const betting=new T.Group();scene.add(betting);betting.position.set(7.5,0,-3.3);
box(1.6,2.3,.65,blk,0,1.15,0,betting);box(1.41,.84,.08,material(0x466757,.1,.76),0,1.42,.372,betting);
const boardSign=placard('ТЕРМИНАЛ / 0 × 2','#f8c083',2.4);boardSign.position.set(0,2.68,.37);betting.add(boardSign);
box(1.21,.06,.12,warning,0,.72,.405,betting);box(.10,.10,.10,lamp,.55,1.83,.42,betting);
const terminal=new T.Group();scene.add(terminal);
box(.93,.18,.77,silver,0,.14,0,terminal);box(.21,1.3,.22,silver,0,.74,0,terminal);
const screenBox=box(1.2,.69,.22,blk,0,1.54,0,terminal);box(1,.50,.045,lamp,0,1.54,.122,terminal);
const ts=placard('СИЛОВОЙ КОНТУР','#acfcd2',1.8);ts.position.set(0,2.16,.22);terminal.add(ts);
const accentMat=material(0x758993);
const frameAccent=new T.Group();scene.add(frameAccent);
for(const [x,z] of [[-4.34,-10],[4.34,-10]])box(.34,2.6,.15,accentMat,x,1.65,z,frameAccent);
const headMat=material(0x9fa9ae),pipeMat=material(0x344c50),glowMat=new T.MeshBasicMaterial({color:0xa7ffd9});
const tool=new T.Group();camera.add(tool);
box(.105,.57,.10,pipeMat,.16,-.16,-.035,tool);
box(.32,.15,.13,headMat,.15,.11,-.03,tool);box(.08,.095,.16,warning,.30,.11,-.03,tool);
box(.065,.023,.14,glowMat,.13,.16,-.03,tool);
const groundHand=box(.138,.22,.21,material(0x6d5847),.155,-.33,.006,tool);
function syncSkins(){
 const k=state.equipped.tool+'|'+state.equipped.press;if(k===lastTint)return;lastTint=k;
 for(const s of P.SKINS)if(s.id===state.equipped.tool){headMat.color.set(s.color);glowMat.color.set(s.accent);}
 else if(s.id===state.equipped.press){accentMat.color.set(s.color);}
}
const robots=new T.Group();scene.add(robots);robots.visible=false;
const robotShell=material(0x24292d,.4,.7),robotFace=new T.MeshBasicMaterial({color:0xf9a674});
for(const px of [-2,2]){const r=new T.Group();r.position.set(px,0,-9.6);robots.add(r);box(.8,1.18,.59,robotShell,0,1.3,0,r);box(.69,.46,.59,robotShell,0,2.16,0,r);box(.44,.07,.07,robotFace,0,2.16,.33,r);for(const q of [-1,1]){box(.17,.80,.19,robotShell,.27*q,.48,0,r);box(.19,.84,.23,robotShell,.53*q,1.33,0,r);}}
const nodes=[],rockDust=[],chunks=[],logs=[],ringGeo=new T.TorusGeometry(.92,.032,5,28),lineColor=material(0x50665f,.2,.6);
let seed=202609;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const [grade,x,z] of layout){
 const g=new T.Group();g.position.set(x,0,z);scene.add(g);
 const color=oreMaterials[grade],basic=new T.MeshBasicMaterial({color:palette[grade],transparent:true,opacity:.58});const ring=mesh(ringGeo,basic,0,.03,0,g);ring.rotation.x=-Math.PI/2;
 const hull=mesh(rockGeo,material(0x3e4d4d,.62,.61),0,.65,0,g);hull.scale.set(1.22,.93,.9);hull.rotation.y=rnd()*4;
 for(let j=0;j<7;j++){const a=rnd()*Math.PI*2,k=.61+rnd()*.27;const q=mesh(oreGeo,color,Math.cos(a)*k,.64+rnd()*.57,Math.sin(a)*k*.79,g);q.scale.setScalar(.9+rnd()*.72);q.rotation.set(rnd()*3,a,rnd()*2);}
 const durability={scrap:3,metal:4,alloy:5,core:6}[grade];nodes.push({g,x,z,durability,hp:durability,grade,ring,depleted:0,flash:0});
}
for(const [idx,x,z] of [[0,-11,9],[1,-28,20],[2,24,21],[3,-22,-32],[4,24,-33],[5,11,-41]]){
 const q=new T.Group();q.position.set(x,.26,z);scene.add(q);box(.40,.16,.6,silver,0,0,0,q);box(.27,.025,.46,lamp,0,.09,0,q);
 const emblem=mesh(new T.OctahedronGeometry(.10),lamp,0,.3,0,q);logs.push({id:idx,q,emblem,x,z});
}
const dustGeo=new T.BoxGeometry(.065,.065,.065),dustMat=new T.MeshBasicMaterial({color:0xffbd6f});
for(let i=0;i<34;i++){const o=mesh(dustGeo,dustMat);o.visible=false;rockDust.push({o,v:new T.Vector3(),dead:0});}
function burst(x,y,z,amount){
 for(let j=0;j<amount;j++){const d=rockDust.find(d=>!d.o.visible);if(!d)break;d.dead=tim+.38+rnd()*.35;d.v.set((rnd()-.5)*6,2+rnd()*3,(rnd()-.5)*6);d.o.position.set(x,y,z);d.o.visible=true;}
}
function spawnChunk(grade,value,x,z){
 const a=mesh(oreGeo,oreMaterials[grade],x,.23,z);a.scale.setScalar(.96+value*.023);a.rotation.set(rnd()*3,rnd()*3,rnd()*3);
 chunks.push({grade,value,a,at:tim});
}
function deleteChunk(i){const c=chunks.splice(i,1)[0];if(c)scene.remove(c.a);}
function save(){try{localStorage.setItem(KEY,JSON.stringify({state,heldOre,haul,pending,seenIntro:Boolean(saved?.seenIntro),player:{x:eye.x,z:eye.z,yaw,pitch},cfg,notes:[...readNotes],cart:{x:cart.position.x,z:cart.position.z,ry:cart.rotation.y}}));}catch{}}
function syncChapter(){
 const loc=gates[state.chapter];terminal.position.set(loc.x,0,loc.z);terminal.visible=state.chapter>0&&!state.completed;
 for(const n of nodes)n.g.visible=gradeAt[n.grade]<=Math.min(state.chapter,3)&&n.depleted<=tim;
 for(const l of logs)l.q.visible=l.id<=state.chapter&&!readNotes.has(l.id);
 updateCargo();syncSkins();
}
syncChapter();
const audio={ctx:null,hum:null,volume:null};
function unlockAudio(){
 if(!cfg.fx)return;try{
  audio.ctx??=new (window.AudioContext||window.webkitAudioContext)();
  if(!audio.hum){const a=audio.ctx,o=a.createOscillator(),gain=a.createGain();o.type='sine';o.frequency.value=43;gain.gain.value=.012;o.connect(gain);gain.connect(a.destination);o.start();audio.hum=o;audio.volume=gain;}
  audio.volume.gain.value=.012;audio.ctx.resume().catch(()=>{});
 }catch{}
}
function sfx(style){
 if(!cfg.fx)return;unlockAudio();const a=audio.ctx;if(!a)return;
 const library={hit:[139,58,.15,'triangle'],broken:[273,82,.33,'triangle'],pickup:[519,744,.16,'sine'],press:[112,34,.48,'sawtooth'],advance:[410,945,.38,'sine'],panel:[300,460,.20,'square'],warn:[198,133,.25,'sine']};
 const [f,h,d,w]=library[style]||library.hit,o=a.createOscillator(),g=a.createGain(),t=a.currentTime;
 o.type=w;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(h,t+d);g.gain.setValueAtTime(.034,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g);g.connect(a.destination);o.start(t);o.stop(t+d+.03);
}
function ping(text){clearTimeout(flashId);$('flash').hidden=false;$('flash').textContent=text;flashId=setTimeout(()=>{$('flash').hidden=true;},3000);}
function statTrack(before){const newest=state.achievements.filter(x=>!before.has(x));if(newest.length){const a=P.ACHIEVEMENTS.find(q=>q.id===newest.at(-1));setTimeout(()=>ping('Достижение: '+(a?.name||'')),500);}}
const effects=()=>P.effects(state),handCap=()=>36+effects().capacity,cartCap=()=>84+effects().cart;
function dist(x,z){return Math.hypot(x-eye.x,z-eye.z);}
function to(x,z){const dx=x-eye.x,dz=z-eye.z;return (dx*Math.sin(-yaw)+dz*-Math.cos(yaw))/(Math.hypot(dx,dz)||1);}
function findFocus(){
 let best=null,high=-Infinity;
 const add=(tag,x,z,r,data,view=.19)=>{const d=dist(x,z);if(d>r)return;const seen=to(x,z);if(d>(tag==='chunk'||tag==='cart'?1.55:.85)&&seen<view)return;const score=2.2*seen-d*.70+(tag==='chunk'?.20:0);
 if(score>high){high=score;best={tag,data,d};}};
 for(const n of nodes)if(n.g.visible)add('node',n.x,n.z,3.8,n,.67);
 for(const c of chunks)add('chunk',c.a.position.x,c.a.position.z,2.9,c,.10);
 for(const l of logs)if(l.q.visible)add('log',l.x,l.z,2.8,l,.12);
 if(!pull)add('cart',cart.position.x,cart.position.z,3.4,null,.08);
 if(dist(0,-8.15)<3.15)add('processor',0,-8.3,3.5,null,-1);
 if(terminal.visible&&state.chapterStats.panel<1)add('terminal',terminal.position.x,terminal.position.z,3.0,null,.10);
 add('risk',betting.position.x,betting.position.z,3.15,null,.12);
 if(!best&&pull)return{tag:'pull',data:null};
 return best;
}
function mine(){
 if(tim<mineCooldown||tim<blockLMB||mode!=='play')return;
 const q=findFocus();if(q?.tag!=='node')return;
 const n=q.data;mineCooldown=tim+.46;toolSwing=1;n.hp-=effects().damage;n.flash=tim+.12;
 const ach=new Set(state.achievements);P.record(state,'hit');burst(n.x,.91,n.z,4);
 if(n.hp<=0){
  n.depleted=tim+({scrap:20,metal:27,alloy:33,core:43}[n.grade]);n.g.visible=false;
  const val={scrap:7,metal:10,alloy:13,core:17}[n.grade],count=n.grade==='core'?2:3;
  for(let i=0;i<count;i++){const a=i/count*Math.PI*2+rnd()*.42;spawnChunk(n.grade,val,n.x+Math.cos(a)*.99,n.z+Math.sin(a)*.99);}
  P.record(state,'oreNode');sfx('broken');burst(n.x,1,n.z,11);ping('Руда на земле. Нажми E, чтобы подобрать.');statTrack(ach);save();
 }else sfx('hit');
}
function use(){
 if(mode!=='play')return;
 const q=findFocus(),a=new Set(state.achievements);
 if(q?.tag==='processor'){
  if(tim<chargeEnd){ping('Пресс ещё работает');return;}
  const access=cart.position.distanceTo(new T.Vector3(0,0,-8.3))<5.6;
  if((access&&haul.length)||heldOre.length){
   pending=[...heldOre,...(access?haul:[])];heldOre=[];
   if(access)haul=[];pull=false;updateCargo();chargeEnd=tim+3.6*effects().charge;save();sfx('press');ping('Пресс принял партию…');return;
  }
  if(P.canAdvance(state)||state.completed){if(state.completed)playCut('final');else advance();return;}
  ping('Подвези тележку с рудой или принеси её в руках');return;
 }
 if(q?.tag==='chunk'){
  if(raw(heldOre)+q.data.value>handCap()){ping('Руки заняты. Отнеси руду в тележку.');sfx('warn');return;}
  const {grade,value}=q.data;heldOre.push({grade,value});deleteChunk(chunks.indexOf(q.data));sfx('pickup');save();return;
 }
 if(q?.tag==='cart'||q?.tag==='pull'){
  if(heldOre.length){
   const keep=[];let moved=0;for(const c of heldOre){if(raw(haul)+c.value<=cartCap()){haul.push(c);moved+=c.value;}else keep.push(c);}
   heldOre=keep;updateCargo();sfx('pickup');ping(moved?'В тележку: '+moved+' ед.':'Тележка уже полная');save();if(moved)return;
  }
  pull=!pull;ping(pull?'Везёшь тележку. E — поставить.':'Тележка поставлена.');save();return;
 }
 if(q?.tag==='terminal'){openPanel('circuit');return;}
 if(q?.tag==='risk'){openPanel('risk');return;}
 if(q?.tag==='log'){
  const i=q.data.id;readNotes.add(i);q.data.q.visible=false;P.record(state,'secret');sfx('pickup');statTrack(a);save();openPanel('logs');return;
 }
 if(q?.tag==='node')ping('Удерживай ЛКМ, чтобы добывать руду');
 else ping('Здесь нечего взять. Подойди ближе.');
}
function advance(){
 const result=P.completeChapter(state);
 if(!result)return;save();syncChapter();sfx('advance');
 if(state.completed)playCut('final');else playCut('chapter');
}
const fallbackStory=[
 {title:'Приёмка',messages:[{speaker:'Диспетчер',text:'Контракт принят. Найди лом, загрузи тележку, довези её до приёмной площадки.'}]},
 {title:'Силовая галерея',messages:[{speaker:'Голос в рации',text:'Я Лада. В архиве приёмки номера деталей совпадают с номерами пропусков. Проверь терминал.'}]},
 {title:'Охлаждение',messages:[{speaker:'Лада',text:'Цех не просто давит металл. Кто-то использует его, чтобы запустить старый подземный узел.'}]},
 {title:'Глухой забой',messages:[{speaker:'Диспетчер',text:'Обходной тоннель закрыт. Закончи норму. Дальше мы сами.'}]},
 {title:'Резервная печь',messages:[{speaker:'Лада',text:'Я нашла список смен. В каждой — один работник. У каждой — пустая графа «выход».'}]},
 {title:'Последняя смена',messages:[{speaker:'Начальник смены',text:'Закрой квоту. Тебе положено личное собеседование.'}]}
];
const fallbackFinal={title:'Пропуск № 006',messages:[
 {speaker:'Начальник смены',text:'Норма выполнена. Теперь пройдёмте под главный пресс. Это часть контракта.'},
 {speaker:'Ты',text:'Две фигуры перехватывают меня и толкают под плиту. На раме загорается красный сигнал.'},
 {speaker:'Лада · рация',text:'Если слышишь меня, смотри на зелёный индикатор. Я добралась до резервной линии.'},
 {speaker:'Служебное оповещение',text:'Внешнее управление подключено. Источник сигнала: неизвестен.'}
]};
const words=[
 ['ЯНТАРЬ','МЯТА','ИНДИГО','БЕЛЫЙ'],['СЕВЕР','ЗАПАД','ПИТАНИЕ','КОНТУР'],['НИЖНИЙ','ЛЕВЫЙ','ГЛАВНЫЙ','ОБХОД'],['БЕТА','ДЕЛЬТА','РЕЗЕРВ','АЛЬФА'],['ЧЕТЫРЕ','ДВА','НОЛЬ','СЕМЬ']
];
const paths=[[2,0,1],[1,3,0],[3,0,2,1],[2,1,0,3],[3,1,0,2,3]];
let circuitPos=0;
const noteFallback=['«Смена 005. Автоматика просит пройти под плиту. В инструкции об этом ничего нет.»','«С каждой новой сменой номер на пропуске растёт ровно на один. Число сотрудников не меняется.»','«Ночной маршрут обхода проложен поверх эвакуационного. Стрелки указывают в разные стороны.»','«Резервная линия не числится на плане. Кто-то подписывал её вручную: Л.»','«В каталоге пресс числится отключённым с 2041 года. Питание поступает с другой стороны.»','«Смена 006. Если пропуск уже горит красным, рация всё ещё работает.»'];
const getChapterStory=i=>Story.STORY?.[i]||fallbackStory[i];
const getNote=i=>{const n=(Story.LOGS||Story.LORE||Story.NOTES||[])[i];return typeof n==='string'?n:n?.text||n?.body||noteFallback[i];};
function setMode(m){
 mode=m;keys.clear();mining=false;drag=null;stick.x=stick.z=0;
 $('cover').hidden=m!=='menu';$('hud').hidden=m!=='play';$('panel').hidden=m!=='panel';$('shade').hidden=m!=='panel';$('sceneText').hidden=m!=='cut';
 if(m!=='play'&&document.pointerLockElement===canvas)document.exitPointerLock();
 if(m==='play')canvas.focus({preventScroll:true});
}
function capture(){
 if(isTouch||document.pointerLockElement===canvas)return;
 try{const p=canvas.requestPointerLock?.();p?.catch?.(()=>{});}catch{}
}
document.addEventListener('pointerlockerror',()=>{if(mode==='play')ping('Мышь не захвачена. Зажми ЛКМ и веди мышью, чтобы смотреть.');});
function linesOf(o){
 const v=Array.isArray(o)?o:o?.messages||o?.lines||o?.beats;
 return Array.isArray(v)?v.map(q=>typeof q==='string'?{speaker:'Рация',text:q}:q).filter(q=>typeof q?.text==='string'):[];
}
function playCut(which){
 const part=getChapterStory(state.chapter);
 let entry;
 if(which==='final')entry=Story.FINAL||Story.CUTSCENES?.final||fallbackFinal;
 else if(which==='intro')entry=Story.INTRO||Story.CUTSCENES?.intro||part;
 else entry=part;
 const lines=linesOf(entry);
 activeCut={which,title:entry?.title||part?.title||P.CHAPTERS[state.chapter].name,lines:lines.length?lines:linesOf(which==='final'?fallbackFinal:part),i:0,time:tim};
 if(!activeCut.lines.length)activeCut.lines=[{speaker:'Система',text:'Следующее задание получено.'}];
 cutID++;setMode('cut');$('next').focus({preventScroll:true});renderCut();
}
function renderCut(){
 const c=activeCut,l=c.lines[c.i];$('sceneIndex').textContent=(c.which==='final'?'СИГНАЛ ПРЕРВАН':'СМЕНА / '+String(state.chapter+1).padStart(2,'0'))+' · '+(c.i+1)+'/'+c.lines.length;
 $('sceneTitle').textContent=c.title;$('speaker').textContent=l.speaker||l.who||'Система';$('speech').textContent=l.text;
 $('next').innerHTML=c.i===c.lines.length-1?(c.which==='final'?'В титры <b>↵</b>':'На площадку <b>↵</b>'):'Дальше <b>↵</b>';
 $('sceneText').classList.toggle('blackout',c.which==='final'&&c.i===c.lines.length-1);
 c.time=tim;
}
function continueCut(skip=false){
 if(mode!=='cut')return;
 if(!skip&&activeCut.i+1<activeCut.lines.length){activeCut.i++;sfx('panel');renderCut();return;}
 if(activeCut.which==='final'){activeCut=null;openPanel('credits');return;}
 activeCut=null;enterPlay();
}
function enterPlay(lock=false){setMode('play');blockLMB=tim+.16;syncChapter();if(lock)capture(); }
function openPanel(p){panelName=p;setMode('panel');renderPanel();$('close').focus({preventScroll:true});}
function goOut(){if(panelName==='credits'){setMode('menu');refreshCover();return;}if(mode==='panel'&&panelName==='controls'){setMode('menu');return;}enterPlay(true);}
function refreshCover(){
 const text=state.completed?'Закрытый файл / эпилог':state.stats.processed||state.chapter?'Продолжить смену':'Начать смену';
 $('start').innerHTML=esc(text)+' <b>↗</b>';
}
refreshCover();
const panelTitles={job:'Текущая смена',skills:'Дерево навыков',skins:'Облики',achievements:'Достижения',logs:'Перехваченные записи',settings:'Настройки',risk:'Терминал / 0 × 2',circuit:'Подключение контура',controls:'Управление',credits:'Сигнал потерян'};
const tabs=['job','skills','skins','achievements','logs','settings'];
const actionButton=(k,label,disabled=false,v='')=>'<button class="line" type="button" data-do="'+esc(k)+'" data-v="'+esc(v)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
function renderPanel(){
 const f=P.progress(state),b=$('body');$('panelTitle').textContent=panelTitles[panelName]||'Планшет';
 $('tabs').innerHTML=tabs.includes(panelName)?tabs.map(k=>'<button type="button" class="'+(k===panelName?'active':'')+'" data-tab="'+k+'">'+esc(({job:'Смена',skills:'Навыки',skins:'Облики',achievements:'Ачивки',logs:'Архив',settings:'Настройки'})[k])+'</button>').join(''):'';
 b.scrollTop=0;let html='';
 if(panelName==='job'){
  html='<div class="readout"><span class="eyebrow">ГЛАВА '+(f.chapter+1)+' / 6</span><h3>'+esc(f.name)+'</h3><p>'+esc(f.subtitle)+'</p><p>Квота: <b>'+fmt(Math.min(f.deposited,f.quota))+' / '+fmt(f.quota)+'</b></p><progress max="1" value="'+f.overall+'"></progress>'+f.gradeNeeds.map(g=>'<p>'+g.label+': <b>'+fmt(Math.min(g.have,g.need))+' / '+fmt(g.need)+'</b></p>').join('')+f.objectives.map(o=>'<p>'+esc(o.label)+' '+(o.remaining?'○':'✓')+'</p>').join('')+'<p>'+esc(routeHint())+'</p></div><p class="sheetNote">Подойди к жиле и удерживай ЛКМ. Затем подбери обломки, нажми E у тележки, чтобы переложить груз, и ещё раз E, чтобы её везти. Отвези тележку к площадке перед прессом.</p>'+actionButton('scan','Включить сканер жил');
 }else if(panelName==='skills'){
  html='<p>Доступно очков: <b>'+state.skillPoints+'</b> · Уровень '+f.skillLevel+'</p>'+[...new Set(P.SKILLS.map(x=>x.branch))].map(branch=>'<h3>'+esc(branch)+'</h3><div class="rows">'+P.SKILLS.filter(x=>x.branch===branch).map(s=>{
   const owned=state.skills.includes(s.id),req=s.requires.filter(x=>!state.skills.includes(x)),disabled=owned||state.skillPoints<s.cost||req.length>0;
   return '<section><h3>'+esc(s.name)+'</h3><p>'+esc(s.desc)+'</p>'+(req.length?'<p>Нужно: '+req.map(id=>esc(P.SKILLS.find(k=>k.id===id)?.name)).join(', ')+'</p>':'')+actionButton('skill',owned?'✓ Открыто':'Открыть · '+s.cost+' оч.',disabled,s.id)+'</section>';
  }).join('')+'</div>').join('');
 }else if(panelName==='skins'){
  html='<p>Кредиты: <b>'+fmt(state.coins)+'</b>. Облики не влияют на характеристики.</p>'+['tool','press'].map(slot=>'<h3>'+(slot==='tool'?'Инструмент':'Пресс')+'</h3><div class="rows">'+P.SKINS.filter(k=>k.slot===slot).map(k=>{
   const has=state.skins.includes(k.id),ok=k.chapter<=state.chapter&&(!k.achievement||state.achievements.includes(k.achievement));
   const label=k.achievement&&!ok?'За достижение':k.chapter>state.chapter?'С главы '+(k.chapter+1):has?'Применить':k.price?'Открыть · '+fmt(k.price):'Забрать';
   return '<section style="border-top:3px solid '+esc(k.color)+'"><h3>'+esc(k.name)+'</h3>'+actionButton(has?'equip':'skin',state.equipped[slot]===k.id?'✓ Выбран':label,state.equipped[slot]===k.id||!ok||(!has&&state.coins<k.price),k.id)+'</section>';
  }).join('')+'</div>').join('');
 }else if(panelName==='achievements'){
  html='<p>Открыто <b>'+state.achievements.length+' / '+P.ACHIEVEMENTS.length+'</b></p><div class="rows">'+P.ACHIEVEMENTS.map(a=>'<section><h3>'+(state.achievements.includes(a.id)?'✓ ':'○ ')+esc(a.name)+'</h3><p>'+esc(a.desc)+'</p><small>'+fmt(Math.min(a.need,a.grade?state.grades[a.grade]:state.stats[a.stat]))+' / '+a.need+' · '+a.reward+' кр.</small></section>').join('')+'</div>';
 }else if(panelName==='logs'){
  html='<p class="sheetNote">Архив: '+readNotes.size+' / '+logs.length+'</p>'+([...readNotes].sort((a,b)=>a-b).map(i=>'<div class="readout"><span class="eyebrow">ЛОГ '+String(i+1).padStart(2,'0')+'</span><p>'+esc(getNote(i))+'</p></div>').join('')||'<p>Пока пусто. Ищи небольшие светящиеся записи по краям площадок.</p>');
 }else if(panelName==='risk'){
  html='<div class="readout"><span class="eyebrow">ТОЛЬКО ИГРОВАЯ РУДА · ШАНС 50/50</span><h3>Запас: '+fmt(state.ore)+'</h3><p>Победа возвращает двойную ставку, проигрыш — ноль. Не влияет на сюжетную квоту. Запас руды можно обменять на кредиты для обликов. Без реальных денег.</p><form id="roll"><label>Руда в ставке <input class="boardInput" name="stake" type="number" min="1" max="'+Math.max(1,Math.min(P.MAX_STAKE,state.ore))+'" value="'+Math.max(1,Math.min(25,state.ore))+'" required></label><button class="primary" '+(state.ore===0?'disabled':'')+'>Подбросить</button></form><p id="rollResult" role="status">'+esc(lastRoll)+'</p>'+actionButton('convert','Обменять 25 руды на 10 кредитов',state.ore<25)+'</div>';
 }else if(panelName==='circuit'){
  const w=words[state.chapter-1], seq=paths[state.chapter-1]; if(!w||!seq){enterPlay();return;}
  html='<div class="readout"><h3>Активируй команды слева направо</h3><p>'+seq.map((j,i)=>'<strong class="'+(i<circuitPos?'success':'')+'">'+esc(w[j])+ (i<circuitPos?' ✓':'')+'</strong>').join(' → ')+'</p><p>Введено '+circuitPos+' / '+seq.length+'</p><div class="rows">'+w.map((x,j)=>actionButton('relay',x,false,j)).join('')+'</div></div>';
 }else if(panelName==='settings'){
  html='<div class="rows"><section><h3>Звук</h3>'+actionButton('sound',cfg.fx?'Выключить':'Включить')+'</section><section><h3>Графика</h3>'+actionButton('graphics',cfg.low?'Повысить качество':'Снизить качество')+'</section><section><h3>Сохранение</h3>'+actionButton('menu','В главное меню')+'</section><section><h3>Тележка</h3>'+actionButton('recall','Отправить к прессу')+'<p>Груз сохраняется.</p></section></div><label>Чувствительность мыши <input id="sens" type="range" min=".45" max="1.8" step=".05" value="'+cfg.sensitivity+'"></label><p class="sheetNote">Игра автоматически сохраняется в этом браузере.</p>';
 }else if(panelName==='controls'){
  html='<div class="readout"><p><kbd>WASD</kbd> или стрелки — движение, <kbd>Shift</kbd> — бег. <b>Мышь</b> — камера, <kbd>ЛКМ</kbd> — добыча (можно удерживать), <kbd>E</kbd> — взять руду, нагрузить/везти тележку, сдать партию. <kbd>Tab</kbd> — планшет, <kbd>Q</kbd> — сканер.</p><p>Первый щелчок по площадке захватывает мышь. Если браузер не разрешит захват, зажми ЛКМ и веди мышью для обзора. На сенсорном экране используются джойстик, свайп и кнопки.</p></div>';
 }else if(panelName==='credits'){
  html='<div class="readout"><span class="eyebrow">КОНЕЦ ПЕРВОЙ СМЕНЫ</span><h3>Линия всё ещё жива</h3><p>Смена закрыта. Исход не подтверждён.</p><p>'+fmt(state.stats.processed)+' ед. переработано · '+fmt(state.stats.deliveries)+' партий · '+state.achievements.length+' достижений</p></div>'+actionButton('return','Продолжить в свободном режиме')+actionButton('menu','В главное меню');
 }
 b.innerHTML=html;
}
function handleAction(k,v){
 const known=new Set(state.achievements);
 if(k==='skill'){if(P.buySkill(state,v))sfx('advance');}
 else if(k==='skin'){if(P.unlockSkin(state,v)){P.equipSkin(state,v);sfx('pickup');}}
 else if(k==='equip')P.equipSkin(state,v);
 else if(k==='sound'){cfg.fx=!cfg.fx;if(cfg.fx)unlockAudio();else if(audio.volume)audio.volume.gain.value=0;}
 else if(k==='graphics'){cfg.low=!cfg.low;fit();}
 else if(k==='convert'&&state.ore>=25){state.ore-=25;state.coins+=10;lastRoll='Обмен выполнен: +10 кредитов.';sfx('pickup');}
 else if(k==='recall'){cart.position.set(homeCart.x,0,homeCart.z);cart.rotation.y=0;pull=false;}
 else if(k==='scan'){scanner();enterPlay(true);return;}
 else if(k==='return'){robots.visible=false;enterPlay();return;}
 else if(k==='menu'){setMode('menu');refreshCover();save();return;}
 else if(k==='relay'){
  const seq=paths[state.chapter-1];
  if(Number(v)===seq[circuitPos]){circuitPos++;sfx('panel');if(circuitPos===seq.length){P.record(state,'panel');circuitPos=0;syncChapter();save();enterPlay();ping('Контур готов.');statTrack(known);return;}}
  else{circuitPos=0;sfx('warn');}
 }
 statTrack(known);syncSkins();save();renderPanel();
}
$('panel').addEventListener('click',e=>{const t=e.target.closest('button');if(t?.dataset.tab){panelName=t.dataset.tab;renderPanel();}if(t?.dataset.do)handleAction(t.dataset.do,t.dataset.v);});
$('body').addEventListener('submit',e=>{if(e.target.id!=='roll')return;e.preventDefault();const n=Number(new FormData(e.target).get('stake')),res=P.gamble(state,n);lastRoll=res?(res.won?'Выигрыш: зачислено '+fmt(res.payout)+' ед. (чистыми +'+fmt(res.net)+').':'Проигрыш: −'+fmt(res.stake)+' ед.'): 'Проверь сумму ставки.';if(res)sfx(res.won?'advance':'warn');save();renderPanel();});
$('body').addEventListener('input',e=>{if(e.target.id==='sens'){cfg.sensitivity=Number(e.target.value);save();}});
$('start').onclick=()=>{
 unlockAudio();
 if(state.completed){openPanel('credits');return;}
 if(state.chapter===0&&state.stats.deliveries===0&&!saved?.seenIntro){if(!saved)saved={};saved.seenIntro=true;save();playCut('intro');}else enterPlay(true);
};
$('controls').onclick=()=>openPanel('controls');$('pauseBtn').onclick=$('touchDesk').onclick=()=>openPanel('job');$('close').onclick=goOut;
$('next').onclick=()=>continueCut();$('skip').onclick=()=>continueCut(true);$('touchUse').onclick=use;
$('touchMine').onpointerdown=e=>{e.preventDefault();e.target.setPointerCapture(e.pointerId);mining=true;mine();};
for(const name of ['pointerup','pointercancel','lostpointercapture'])$('touchMine').addEventListener(name,()=>mining=false);
function stickMove(e){const a=$('stick').getBoundingClientRect();const x=e.clientX-a.left-a.width/2,z=e.clientY-a.top-a.height/2,l=Math.max(29,Math.hypot(x,z));stick.x=x/l;stick.z=z/l;$('stick').querySelector('i').style.transform='translate('+stick.x*25+'px,'+stick.z*25+'px)';}
$('stick').onpointerdown=e=>{stick.pointer=e.pointerId;$('stick').setPointerCapture(e.pointerId);stickMove(e);};$('stick').onpointermove=e=>{if(e.pointerId===stick.pointer)stickMove(e);};
for(const n of ['pointerup','pointercancel','lostpointercapture'])$('stick').addEventListener(n,()=>{stick.pointer=null;stick.x=stick.z=0;$('stick').querySelector('i').style.transform='';});
const motion=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(mode==='cut'&&e.code==='Enter'&&e.target.id!=='next'&&e.target.id!=='skip'){e.preventDefault();if(!e.repeat)continueCut();return;}
 if(mode==='panel'){if(e.code==='Escape'||e.code==='Tab'&&e.target===canvas){e.preventDefault();goOut();}return;}
 if(mode!=='play')return;
 if(motion.has(e.code)){e.preventDefault();keys.add(e.code);return;}
 if(e.repeat)return;
 if(e.code==='KeyE'){e.preventDefault();use();}
 if(e.code==='KeyQ'){e.preventDefault();scanner();}
 if(e.code==='Tab'||e.code==='Escape'){e.preventDefault();openPanel('job');}
});
document.addEventListener('keyup',e=>keys.delete(e.code));
function turn(dx,dy,touch=false){const scale=(touch?.0043:.0028)*cfg.sensitivity;yaw-=dx*scale;pitch=clamp(pitch-dy*scale,-1.47,1.42);}
canvas.addEventListener('pointerdown',e=>{
 if(mode!=='play'||e.button!==0)return;e.preventDefault();
 if(e.pointerType==='touch'||document.pointerLockElement!==canvas){
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);
  if(e.pointerType!=='touch'){mine();capture();mining=true;}
 }else{mining=true;mine();}
});
document.addEventListener('mousemove',e=>{if(mode==='play'&&document.pointerLockElement===canvas)turn(e.movementX,e.movementY);});
canvas.addEventListener('pointermove',e=>{if(!drag||mode!=='play'||document.pointerLockElement===canvas)return;turn(e.clientX-drag.x,e.clientY-drag.y,e.pointerType==='touch');drag.x=e.clientX;drag.y=e.clientY;});
for(const k of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(k,()=>{mining=false;drag=null;});
window.addEventListener('blur',()=>{keys.clear();mining=false;save();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){save();keys.clear();mining=false;}});
function scanner(){groundScan=tim+5;sfx('panel');ping('Сканер активирован: доступные жилы подсвечены.');}
function isSolid(x,z,margin=.31){if(Math.abs(x)>46.5||Math.abs(z)>46.5)return true;return colliders.some(o=>Math.abs(x-o.x)<o.w/2+margin&&Math.abs(z-o.z)<o.d/2+margin);}
function playerStep(dt){
 const key=(a,b)=>keys.has(a)||keys.has(b),strafe=Number(key('KeyD','ArrowRight'))-Number(key('KeyA','ArrowLeft'))+stick.x,move=Number(key('KeyW','ArrowUp'))-Number(key('KeyS','ArrowDown'))-stick.z;
 const l=Math.max(1,Math.hypot(strafe,move)),run=key('ShiftLeft','ShiftRight'), speed=(pull?5.7:run?8.3:6.25)*effects().speed;
 const sx=(strafe*Math.cos(yaw)-move*Math.sin(yaw))/l,sz=(-strafe*Math.sin(yaw)-move*Math.cos(yaw))/l;
 desired.set(sx*speed,0,sz*speed);vel.lerp(desired,1-Math.exp(-11*dt));
 const X=eye.x+vel.x*dt,Z=eye.z+vel.z*dt;
 if(!isSolid(X,eye.z))eye.x=X;else vel.x=0;
 if(!isSolid(eye.x,Z))eye.z=Z;else vel.z=0;
 if(pull){
  const tx=eye.x+Math.sin(yaw)*1.85,tz=eye.z+Math.cos(yaw)*1.85,blend=1-Math.exp(-9*dt);
  const x=cart.position.x+(tx-cart.position.x)*blend,z=cart.position.z+(tz-cart.position.z)*blend;
  if(!isSolid(x,cart.position.z,.44))cart.position.x=x;
  if(!isSolid(cart.position.x,z,.44))cart.position.z=z;
  cart.rotation.y+=Math.atan2(Math.sin(yaw-cart.rotation.y),Math.cos(yaw-cart.rotation.y))*blend;
  if(cart.position.distanceTo(new T.Vector3(eye.x,0,eye.z))>5.5){pull=false;ping('Тележка зацепилась. Подойди и нажми E.');}
 }
 const gait=Math.hypot(vel.x,vel.z),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 bob+=gait*dt*1.35;
 camera.position.copy(eye);camera.position.y=1.68+(reduced?0:Math.sin(bob*2)*Math.min(.032,gait*.006));
 camera.rotation.set(pitch,yaw,reduced?0:Math.sin(bob)*Math.min(.01,gait*.002),'YXZ');
 tool.position.set(.49,-.41+(reduced?0:Math.sin(bob)*.018),-.97+toolSwing*.22);
 tool.rotation.set(.16-toolSwing*1.46,0,.24+toolSwing*.31);
 if(mining)mine();
}
function cameraCut(){
 const c=activeCut,late=c?.which==='final',t=c?clamp((tim-c.time)*.52,0,1):0;tool.visible=false;
 if(mode==='menu'){const a=Math.sin(tim*.11);camera.position.set(13+2.6*a,6.1,17-1.6*a);camera.lookAt(-3,4,-12);return;}
 if(!c)return;
 if(late){
  const ix=c.i,close=ix>0, y=close?1.64:3.1;
  camera.position.set(close?0:3.4*(1-t),y,close?-11.6-1.08*t:-5.15-1.65*t);
  camera.lookAt(close?.08:0,close?4.8:3.9,-13.7);robots.visible=true;
 }else{
  const a=(c.i%3)*.52+t*.22;
  if(c.which==='chapter'&&state.chapter>0){const p=gates[state.chapter];camera.position.set(p.x+5.4+t*3.1,3.55,p.z+7.5);camera.lookAt(p.x,1.2,p.z);}
  else{camera.position.set(8.7+a*2.7,4.7+a*.4,9.5-a*1.4);camera.lookAt(0,4,-13);}
 }
}
function angle(x,z){const bearing=Math.atan2(-(x-eye.x),-(z-eye.z))-yaw;return ['↑','↖','←','↙','↓','↘','→','↗'][((Math.round(bearing/(Math.PI/4))%8)+8)%8];}
function routeFocus(){
 const f=P.progress(state);
 if(f.completed)return {name:'Свободный режим',x:0,z:-8};
 if(f.ready||raw(heldOre)>handCap()*.84||raw(haul)>cartCap()*.83)return {x:0,z:-8,name:f.ready?'Пресс / закрыть норму':'Пресс / сдача'};
 if(f.objectives.some(q=>q.remaining)&&f.deposited>=f.quota*.55){const p=gates[state.chapter];return {...p,name:'Силовой контур'};}
 const grade=f.gradeNeeds.find(q=>q.remaining)?.grade;
 const n=nodes.filter(n=>n.g.visible&&(!grade||n.grade===grade)).sort((a,b)=>dist(a.x,a.z)-dist(b.x,b.z))[0];
 if(n)return {...n,name:P.GRADES[n.grade]+' / жила'};
 if(f.objectives.some(q=>q.remaining))return {...gates[state.chapter],name:'Силовой контур'};
 return {x:0,z:-8,name:'Пресс / сдача'};
}
function routeHint(){const q=routeFocus();return angle(q.x,q.z)+' '+q.name+' · '+Math.round(dist(q.x,q.z))+' м';}
function hud(){
 const f=P.progress(state);
 $('chapterNum').textContent='ГЛАВА '+(f.chapter+1)+' / '+P.CHAPTERS.length;
 $('chapterTitle').textContent=f.name;
 $('objective').textContent=f.completed?'Кампания завершена. Можно продолжать добычу.':f.ready?'Задание выполнено. Нажми E у приёмной площадки.':'Квота: '+fmt(Math.min(f.deposited,f.quota))+' / '+fmt(f.quota)+(f.gradeNeeds.length?' · '+f.gradeNeeds.map(g=>g.label+' '+Math.min(g.need,g.have)+'/'+g.need).join(' · '):'')+(f.objectives.some(o=>o.remaining)?' · Контур ○':'');
 $('route').textContent=routeHint();$('quota').value=clamp(f.deposited/f.quota,0,1);
 $('hands').textContent=raw(heldOre)+' / '+handCap();$('cargo').textContent=raw(haul)+' / '+cartCap();$('vault').textContent=fmt(state.ore);$('credits').textContent=fmt(state.coins);
 const see=findFocus(),n=see?.data,label=see?.tag;
 $('pointer').classList.toggle('hit',Boolean(see));$('actionHint').textContent=label==='node'?'ЛКМ · '+P.GRADES[n.grade]+' '+Math.max(1,Math.ceil(n.hp))+'/'+n.durability:label==='chunk'?'E · подобрать '+n.value+' ед.':label==='log'?'E · прочитать запись':label==='terminal'?'E · открыть схему':label==='risk'?'E · терминал ставок':label==='processor'?(tim<chargeEnd?'ИДЁТ ПЕРЕРАБОТКА':f.ready?'E · сдать груз / закрыть главу':'E · сдать руду / закрыть главу'):label==='cart'?(heldOre.length?'E · положить руду':'E · везти тележку'):label==='pull'?'E · '+(heldOre.length?'положить руду':'поставить тележку'):'';
}
function fit(){
 renderer.setPixelRatio(cfg.low?Math.min(devicePixelRatio,.85):Math.min(devicePixelRatio,1.4));
 renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
}
fit();window.addEventListener('resize',fit);
let savedAt=0;
function frame(){
 const dt=Math.min(.06,clock.getDelta());tim+=dt;
 if(mode==='play')playerStep(dt);else if(mode==='menu'||mode==='cut')cameraCut();
 tool.visible=mode==='play';toolSwing=Math.max(0,toolSwing-dt*3.4);
 if(tim-groundScan>.4||mode==='play')for(const q of nodes){
  if(q.depleted>0&&q.depleted<=tim){q.depleted=0;q.hp=q.durability;if(gradeAt[q.grade]<=Math.min(state.chapter,3))q.g.visible=true;}
  q.g.scale.setScalar(q.flash>tim?1.03:1);q.ring.material.opacity=groundScan>tim&&dist(q.x,q.z)<28+effects().scan?.91:.32;
 }
 for(const x of chunks){x.a.position.y=.24+Math.sin(tim*2+x.at)*.035;x.a.rotation.y+=.62*dt;}
 for(const q of logs)if(q.q.visible){q.emblem.position.y=.32+Math.sin(tim*2+q.id)*.07;q.emblem.rotation.y+=dt;}
 for(const d of rockDust)if(d.o.visible){if(tim>d.dead){d.o.visible=false;continue;}d.v.y-=dt*12;d.o.position.addScaledVector(d.v,dt);}
 let ramTarget=5.5;
 if(pending){
  if(tim>=chargeEnd){const a=new Set(state.achievements),sum=P.bank(state,pending);pending=null;save();ping('Сдано '+sum.raw+' ед. · +'+sum.coins+' кр.'+(sum.ready?' · Глава готова':'') );sfx('advance');statTrack(a);}
  else ramTarget=3.0+Math.cos((chargeEnd-tim)*8)*.72;
 }
 if(activeCut?.which==='final'&&activeCut.i>0)ramTarget=activeCut.i>=activeCut.lines.length-1?1.36:2.4;
 if(world.ram)world.ram.position.y+=(ramTarget-world.ram.position.y)*(1-Math.exp(-2.2*dt));
 world.update?.(dt,tim);
 if(mode==='play'&&tim-uiTime>.10){uiTime=tim;hud();}
 if(mode==='play'&&tim-savedAt>8){savedAt=tim;save();}
 renderer.render(scene,camera);requestAnimationFrame(frame);
}
cameraCut();requestAnimationFrame(frame);
