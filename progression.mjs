/** Persistent economy for the fictional depot; ore and coins have no cash value. */
const lock=Object.freeze;
const mapFrozen=xs=>lock(xs.map(x=>lock(x)));
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const whole=(v,max=1e8)=>Number.isFinite(v)?clamp(Math.floor(v),0,max):0;
export const GRADES=lock({scrap:'Лом',metal:'Металл',alloy:'Сплав',core:'Ядро'});
export const CHAPTERS=mapFrozen([
 {id:'intake',name:'Приёмка',subtitle:'Запусти склад и загрузи первый отсек.',quota:360,gradeQuota:lock({}),objectives:lock([]),unlock:'Депо и ручная тележка'},
 {id:'conduit',name:'Силовая галерея',subtitle:'Восстанови контур и отправь металл на переработку.',quota:540,gradeQuota:lock({metal:54}),objectives:mapFrozen([{id:'panel',event:'panel',need:1,label:'Замкнуть силовую цепь'}]),unlock:'Богатые жилы'},
 {id:'quench',name:'Охлаждение',subtitle:'Стабилизируй давление и подготовь сплав для магистрали.',quota:630,gradeQuota:lock({alloy:52}),objectives:mapFrozen([{id:'panel',event:'panel',need:1,label:'Настроить клапаны охлаждения'}]),unlock:'Глубокая выработка'},
 {id:'blast',name:'Глухой забой',subtitle:'Подключи линию и найди первые фрагменты ядра.',quota:720,gradeQuota:lock({metal:40,core:27}),objectives:mapFrozen([{id:'panel',event:'panel',need:1,label:'Перезапустить линию забоя'}]),unlock:'Обходной тоннель'},
 {id:'reserve',name:'Резервная печь',subtitle:'Собери переработанный сплав и удержи резервный канал.',quota:825,gradeQuota:lock({alloy:68,core:29}),objectives:mapFrozen([{id:'panel',event:'panel',need:1,label:'Настроить резервный канал'}]),unlock:'Финальная магистраль'},
 {id:'last',name:'Последняя смена',subtitle:'Подай партию для финальной плавки и запусти магистраль.',quota:940,gradeQuota:lock({alloy:85,core:54}),objectives:mapFrozen([{id:'panel',event:'panel',need:1,label:'Запустить финальную магистраль'}]),unlock:'Финал'}
]);
export const SKILLS=mapFrozen([
 {id:'forge',branch:'Добыча',name:'Закалка',desc:'Удары на 18% сильнее.',cost:1,requires:lock([]),bonus:lock({damage:.18})},
 {id:'impact',branch:'Добыча',name:'Точный скол',desc:'Удары ещё на 22% сильнее.',cost:2,requires:lock(['forge']),bonus:lock({damage:.22})},
 {id:'deep',branch:'Добыча',name:'Глубокий рез',desc:'Удары ещё на 25% сильнее.',cost:3,requires:lock(['impact']),bonus:lock({damage:.25})},
 {id:'pockets',branch:'Логистика',name:'Пояс для груза',desc:'+15 к вместимости рюкзака.',cost:1,requires:lock([]),bonus:lock({capacity:15})},
 {id:'harness',branch:'Логистика',name:'Разгрузка спины',desc:'+20 к вместимости рюкзака.',cost:2,requires:lock(['pockets']),bonus:lock({capacity:20})},
 {id:'axle',branch:'Логистика',name:'Усиленная ось',desc:'+25 к вместимости тележки.',cost:2,requires:lock(['pockets']),bonus:lock({cart:25})},
 {id:'wagon',branch:'Логистика',name:'Грузовая рама',desc:'+30 к вместимости тележки.',cost:3,requires:lock(['axle','harness']),bonus:lock({cart:30})},
 {id:'shoes',branch:'Навигация',name:'Быстрый шаг',desc:'+8% к скорости.',cost:1,requires:lock([]),bonus:lock({speed:.08})},
 {id:'route',branch:'Навигация',name:'Короткая тропа',desc:'+9% к скорости.',cost:2,requires:lock(['shoes']),bonus:lock({speed:.09})},
 {id:'lamp',branch:'Навигация',name:'Полевой сканер',desc:'+6 м к радиусу сканера.',cost:1,requires:lock([]),bonus:lock({scan:6})},
 {id:'sensor',branch:'Навигация',name:'Следы жилы',desc:'+8 м к радиусу сканера.',cost:2,requires:lock(['lamp']),bonus:lock({scan:8})},
 {id:'sort',branch:'Переработка',name:'Чистая сортировка',desc:'+10% монет за переработку. Квота не меняется.',cost:1,requires:lock([]),bonus:lock({yield:.10})},
 {id:'kiln',branch:'Переработка',name:'Ровный жар',desc:'+15% монет за переработку.',cost:2,requires:lock(['sort']),bonus:lock({yield:.15})},
 {id:'pulse',branch:'Переработка',name:'Быстрый заряд',desc:'Время заряда меньше на 18%.',cost:2,requires:lock(['sort']),bonus:lock({charge:-.18})},
 {id:'mantle',branch:'Переработка',name:'Дежурный контур',desc:'Время заряда меньше ещё на 16%.',cost:2,requires:lock(['pulse','kiln']),bonus:lock({charge:-.16})}
]);
const bySkill=Object.fromEntries(SKILLS.map(s=>[s.id,s]));
export const ACHIEVEMENTS=mapFrozen([
 {id:'firstLoad',name:'Первый вагон',desc:'Сдать первую партию.',stat:'deliveries',need:1,reward:40},
 {id:'hundred',name:'На весах',desc:'Сдать суммарно 250 единиц сырья.',stat:'processed',need:250,reward:75},
 {id:'ton',name:'Шахтный мастер',desc:'Сдать суммарно 1000 единиц сырья.',stat:'processed',need:1000,reward:180},
 {id:'bigHaul',name:'Полная тележка',desc:'Сдать не менее 80 единиц за раз.',stat:'maxHaul',need:80,reward:150},
 {id:'dozen',name:'Двенадцать рейсов',desc:'Сдать 12 партий.',stat:'deliveries',need:12,reward:115},
 {id:'panel',name:'Схема замкнута',desc:'Решить первую схему.',stat:'panel',need:1,reward:90},
 {id:'circuit',name:'Главный энергетик',desc:'Решить 5 схем.',stat:'panel',need:5,reward:200},
 {id:'alloy',name:'Из огня',desc:'Переработать 200 единиц сплава.',grade:'alloy',need:200,reward:110},
 {id:'core',name:'Ядро найдено',desc:'Переработать 75 единиц ядра.',grade:'core',need:75,reward:140},
 {id:'secret',name:'За стеной',desc:'Найти тайник.',stat:'secret',need:1,reward:95},
 {id:'builder',name:'Сборка смены',desc:'Открыть 8 навыков.',stat:'skills',need:8,reward:130},
 {id:'final',name:'Последний гудок',desc:'Завершить всю смену.',stat:'chapters',need:6,reward:380}
]);
export const SKINS=mapFrozen([
 {id:'tool-standard',slot:'tool',type:'tool',name:'Заводской серый',color:'#9fa9ae',accent:'#3a464e',price:0,chapter:0,default:true},
 {id:'tool-yellow',slot:'tool',type:'tool',name:'Сигнальный жёлтый',color:'#ffc34c',accent:'#533428',price:150,chapter:0},
 {id:'tool-teal',slot:'tool',type:'tool',name:'Гальваника',color:'#69d1b3',accent:'#1e6559',price:280,chapter:1},
 {id:'tool-burn',slot:'tool',type:'tool',name:'Жаропрочный',color:'#f87b5c',accent:'#783832',price:380,chapter:3},
 {id:'tool-violet',slot:'tool',type:'tool',name:'Графитовый неон',color:'#bb9af5',accent:'#492659',price:0,chapter:5,achievement:'core'},
 {id:'press-standard',slot:'press',type:'press',name:'Стальной цех',color:'#788b92',accent:'#48545f',price:0,chapter:0,default:true},
 {id:'press-copper',slot:'press',type:'press',name:'Медная рама',color:'#cf8461',accent:'#6a4035',price:160,chapter:0},
 {id:'press-ice',slot:'press',type:'press',name:'Голубой лёд',color:'#85bdd8',accent:'#28576c',price:300,chapter:2},
 {id:'press-acid',slot:'press',type:'press',name:'Кислотный цех',color:'#b8d759',accent:'#38512b',price:450,chapter:4},
 {id:'press-gold',slot:'press',type:'press',name:'Финальный сплав',color:'#f0bf78',accent:'#806343',price:0,chapter:5,achievement:'final'}
]);
const bySkin=Object.fromEntries(SKINS.map(s=>[s.id,s]));
const statsKeys=['deliveries','processed','maxHaul','hits','oreNodes','panel','repair','switch','secret','skills','chapters','gamble','wins','losses'];
const zeroGrades=()=>Object.fromEntries(Object.keys(GRADES).map(k=>[k,0]));
const zeroStats=()=>Object.fromEntries(statsKeys.map(k=>[k,0]));
const zeroChapter=()=>({...zeroStats(),grades:zeroGrades()});
const XP_STEP=155;
export function initialState(){
 return {version:1,chapter:0,completed:false,ore:0,coins:0,xp:0,skillPoints:1,skills:[],skins:['tool-standard','press-standard'],
  equipped:{tool:'tool-standard',press:'press-standard'},achievements:[],stats:zeroStats(),chapterStats:zeroChapter(),grades:zeroGrades()};
}
const loadNumbers=(keys,obj)=>Object.fromEntries(keys.map(k=>[k,whole(obj?.[k])]));
const limited=(list,known)=>Array.isArray(list)?[...new Set(list.filter(v=>typeof v==='string'&&Object.hasOwn(known,v)))]:[];
export function load(value){
 let v=value;
 if(typeof v==='string'){try{v=JSON.parse(v);}catch{return initialState();}}
 const s=initialState();
 if(!v||typeof v!=='object')return s;
 s.chapter=whole(v.chapter,CHAPTERS.length-1);s.completed=s.chapter===CHAPTERS.length-1&&v.completed===true;
 for(const k of ['ore','coins','xp','skillPoints'])if(Number.isFinite(v[k]))s[k]=whole(v[k]);
 s.skills=limited(v.skills,bySkill).filter((id,_,a)=>bySkill[id].requires.every(p=>a.includes(p)));
 s.skillPoints=Math.min(s.skillPoints,Math.max(0,1+Math.floor(s.xp/XP_STEP)-s.skills.reduce((n,id)=>n+bySkill[id].cost,0)));
 s.skins=[...new Set([...s.skins,...limited(v.skins,bySkin)])];
 for(const k of ['tool','press'])if(s.skins.includes(v.equipped?.[k])&&bySkin[v.equipped[k]]?.slot===k)s.equipped[k]=v.equipped[k];
 s.achievements=limited(v.achievements,Object.fromEntries(ACHIEVEMENTS.map(a=>[a.id,a])));
 s.stats=loadNumbers(statsKeys,v.stats);
 s.stats.skills=s.skills.length;s.stats.chapters=s.completed?CHAPTERS.length:s.chapter;
 s.grades=loadNumbers(Object.keys(GRADES),v.grades);
 s.chapterStats={...loadNumbers(statsKeys,v.chapterStats),grades:loadNumbers(Object.keys(GRADES),v.chapterStats?.grades)};
 return s;
}
export function effects(s){
 const out={damage:1,capacity:0,cart:0,speed:1,yield:1,scan:0,charge:1};
 for(const id of s.skills){
  const k=bySkill[id];
  if(k)for(const [field,n] of Object.entries(k.bonus))out[field]+=n;
 }
 for(const k of ['damage','speed','yield','charge'])out[k]=Math.round(out[k]*100)/100;
 return out;
}
function grantXP(s,n){
 const before=Math.floor(s.xp/XP_STEP);s.xp+=n;
 const levels=Math.floor(s.xp/XP_STEP)-before;s.skillPoints+=levels;return levels;
}
function award(s){
 const earned=[];
 for(const a of ACHIEVEMENTS){
  if(s.achievements.includes(a.id))continue;
  const count=a.grade?s.grades[a.grade]:s.stats[a.stat];
  if(count>=a.need){s.achievements.push(a.id);s.coins+=a.reward;earned.push(a.id);}
 }
 return earned;
}
export function buySkill(s,id){
 const k=Object.hasOwn(bySkill,id)?bySkill[id]:null;
 if(!k||s.skills.includes(id)||k.cost>s.skillPoints||k.requires.some(req=>!s.skills.includes(req)))return false;
 s.skillPoints-=k.cost;s.skills.push(k.id);s.stats.skills=s.skills.length;award(s);return true;
}
export function unlockSkin(s,id){
 const k=Object.hasOwn(bySkin,id)?bySkin[id]:null;
 if(!k||s.skins.includes(id)||s.chapter<k.chapter||s.coins<k.price||k.achievement&&!s.achievements.includes(k.achievement))return false;
 s.skins.push(id);s.coins-=k.price;return true;
}
export function equipSkin(s,id){
 if(!s.skins.includes(id)||!Object.hasOwn(bySkin,id))return false;
 s.equipped[bySkin[id].slot]=id;return true;
}
const names={hit:'hits',mine:'oreNodes',delivery:'deliveries',terminal:'panel'};
const events=new Set(['hits','oreNodes','panel','repair','switch','secret']);
export function record(s,event,amount=1){
 const id=Object.hasOwn(names,event)?names[event]:event, n=whole(amount,100);
 if(!events.has(id)||!n)return [];
 const oneShot=id==='panel', m=oneShot?Math.min(n,Math.max(0,1-s.chapterStats[id])):n;
 if(!m)return [];
 s.stats[id]+=m;s.chapterStats[id]+=m;
 if(id==='panel')grantXP(s,30);
 if(id==='secret'&&s.chapterStats.secret===1)grantXP(s,25);
 return award(s);
}
function deposited(cargo){
 const parts=Array.isArray(cargo)?cargo:typeof cargo==='number'?[cargo]:cargo&&typeof cargo==='object'&&('value' in cargo||'amount' in cargo)?[cargo]:Object.entries(cargo||{}).map(([grade,value])=>({grade,value}));
 const grades=zeroGrades();let raw=0;
 for(const unit of parts){
  const grade=typeof unit==='object'&&unit&&Object.hasOwn(GRADES,unit.grade)?unit.grade:'scrap';
  const n=whole(typeof unit==='number'?unit:unit?.value??unit?.amount??unit?.units,10000);
  grades[grade]+=n;raw+=n;
 }
 return {grades,raw};
}
export function bank(s,cargo){
 const {raw,grades}=deposited(cargo);
 if(!raw)return {raw:0,ore:0,coins:0,xp:0,grades,achievements:[],pointGain:0,ready:canAdvance(s)};
 const coinValue=Math.round(raw*.66*effects(s).yield);
 s.ore+=raw;s.coins+=coinValue;
 for(const k of Object.keys(GRADES)){s.grades[k]+=grades[k];s.chapterStats.grades[k]+=grades[k];}
 for(const ss of [s.stats,s.chapterStats]){ss.deliveries++;ss.processed+=raw;ss.maxHaul=Math.max(ss.maxHaul,raw);}
 const pointGain=grantXP(s,raw),achievements=award(s);
 return {raw,ore:raw,coins:coinValue,xp:raw,grades,achievements,pointGain,ready:canAdvance(s)};
}
export const MAX_STAKE=150;
export function gamble(s,stake,rng=Math.random){
 if(!Number.isInteger(stake)||stake<=0||stake>MAX_STAKE||stake>s.ore)return null;
 const roll=rng();
 if(!Number.isFinite(roll)||roll<0||roll>=1)return null;
 const won=roll<.5,payout=won?2*stake:0;
 s.ore+=payout-stake;s.stats.gamble++;s.stats[won?'wins':'losses']++;
 return {won,stake,payout,net:payout-stake,ore:s.ore};
}
const totalQuota=CHAPTERS.reduce((n,c)=>n+c.quota,0);
export function progress(s){
 const c=CHAPTERS[s.chapter]||CHAPTERS[0],deposited=s.chapterStats.processed;
 const gradeNeeds=Object.entries(c.gradeQuota).map(([id,need])=>({id,grade:id,need,have:s.chapterStats.grades[id],remaining:Math.max(0,need-s.chapterStats.grades[id]),label:GRADES[id]}));
 const objectives=c.objectives.map(o=>({...o,have:s.chapterStats[o.event],remaining:Math.max(0,o.need-s.chapterStats[o.event])}));
 const completed=s.completed===true;
 const remaining=Math.max(0,c.quota-deposited),ready=!completed&&!remaining&&gradeNeeds.every(g=>!g.remaining)&&objectives.every(o=>!o.remaining);
 const past=CHAPTERS.slice(0,s.chapter).reduce((n,x)=>n+x.quota,0), fraction=(past+Math.min(c.quota,deposited))/totalQuota;
 const overall=completed?1:Math.min(.999,fraction);
 return {chapter:s.chapter,id:c.id,name:c.name,subtitle:c.subtitle,quota:c.quota,deposited,remaining,grades:{...s.chapterStats.grades},
  gradeNeeds,objectives,ready,overall,completed,skillLevel:1+Math.floor(s.xp/XP_STEP),nextLevel:XP_STEP-(s.xp%XP_STEP)};
}
export function canAdvance(s){return progress(s).ready;}
export function completeChapter(s){
 if(!canAdvance(s))return false;
 const c=CHAPTERS[s.chapter], ended=s.chapter===CHAPTERS.length-1;
 s.stats.chapters++;s.coins+=Math.round(c.quota*.17);grantXP(s,50);
 if(ended)s.completed=true;else{s.chapter++;s.chapterStats=zeroChapter();}
 award(s);
 return true;
}
