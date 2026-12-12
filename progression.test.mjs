import test from 'node:test';
import assert from 'node:assert/strict';
import {
 GRADES,CHAPTERS,MAX_STAKE,initialState,load,bank,record,progress,
 completeChapter,canAdvance,buySkill,effects,unlockSkin,equipSkin,gamble
} from './progression.mjs';
test('first depot is panel-free, later gates show exact shortfalls and reject bypasses',()=>{
 const s=initialState();
 assert.equal(progress(s).objectives.length,0);
 assert.equal(completeChapter(s),false);
 bank(s,360);assert(completeChapter(s));
 assert.equal(s.chapter,1);assert.equal(s.ore,360);
 assert.deepEqual(progress(s).gradeNeeds,[{id:'metal',grade:'metal',need:54,have:0,remaining:54,label:GRADES.metal}]);
 bank(s,[{grade:'scrap',value:550}]);assert(!canAdvance(s));
 record(s,'panel');assert(!canAdvance(s));
 bank(s,[{grade:'metal',value:54}]);assert(canAdvance(s));
 assert(completeChapter(s));assert.equal(s.chapterStats.processed,0);assert.equal(s.grades.metal,54);
});
test('skills have costs/dependencies and boost logistics without altering raw quota',()=>{
 const s=initialState();assert(!buySkill(s,'impact'));assert(buySkill(s,'forge'));assert(!buySkill(s,'forge'));
 assert.equal(effects(s).damage,1.18);assert.equal(s.skillPoints,0);
 bank(s,620);assert(buySkill(s,'impact'));assert(buySkill(s,'pockets'));assert(buySkill(s,'sort'));
 const before=progress(s).deposited,result=bank(s,[{grade:'core',value:60}]);
 assert.equal(progress(s).deposited-before,60);assert.equal(result.coins,44);
 assert.equal(effects(s).damage,1.4);assert.equal(effects(s).capacity,15);assert.equal(effects(s).yield,1.1);
});
test('cosmetics are optional, equip to correct slot, and save across reload',()=>{
 const s=initialState();assert(!unlockSkin(s,'tool-yellow'));
 bank(s,[{grade:'metal',value:220}]);assert(unlockSkin(s,'tool-yellow'));assert(equipSkin(s,'tool-yellow'));
 const before=effects(s);assert.deepEqual(before,effects({...s,equipped:{tool:'tool-standard',press:'press-standard'}}));
 assert.deepEqual(load(JSON.stringify(s)),s);
 assert(!unlockSkin(s,'tool-violet'));assert(!equipSkin(s,'press-acid'));
});
test('coinflip is the stated 0x / 2x and never changes chapter count, XP or quotas',()=>{
 const s=initialState();bank(s,100);
 const before=JSON.stringify(progress(s));const xp=s.xp;
 assert.deepEqual(gamble(s,25,()=>.49999),{won:true,stake:25,payout:50,net:25,ore:125});
 assert.deepEqual(gamble(s,25,()=>.5),{won:false,stake:25,payout:0,net:-25,ore:100});
 for(const stake of [0,-1,.99,101,MAX_STAKE+1])assert.equal(gamble(s,stake,()=>.1),null);
 assert.equal(gamble(s,25,()=>1),null);assert.equal(gamble(s,25,()=>NaN),null);
 assert.equal(s.ore,100);assert.equal(s.stats.gamble,2);assert.equal(s.xp,xp);
 assert.equal(JSON.stringify(progress(s)),before);
});
test('panel XP is one-shot per chapter and final rewards cannot be collected twice',()=>{
 const s=initialState();
 for(const [i,c] of CHAPTERS.entries()){
  const grades=Object.entries(c.gradeQuota).map(([grade,value])=>({grade,value}));
  const gradeSum=grades.reduce((n,x)=>n+x.value,0);
  bank(s,[{grade:'scrap',value:c.quota-gradeSum},...grades]);
  if(i){
   const xp=s.xp;record(s,'panel');record(s,'panel');assert.equal(s.xp-xp,30);
  }
  assert(completeChapter(s));
 }
 assert(s.completed);assert.equal(progress(s).overall,1);assert(s.achievements.includes('final'));
 const money=s.coins;assert.equal(completeChapter(s),false);assert.equal(s.coins,money);
 assert(unlockSkin(s,'press-gold'));assert(equipSkin(s,'press-gold'));
});
test('typical routes of 40–80 raw per haul and 45–80 sec predict a 60–90 min run',()=>{
 const s=initialState();
 let seed=8318,t=0,trips=0;
 const draw=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 while(!s.completed){
  if(s.chapter){record(s,'panel');t+=55;}
  while(!canAdvance(s)){
   const raw=40+Math.floor(draw()*41);
   const metal=Math.round(raw*.30),alloy=s.chapter>=2?Math.round(raw*.17):0,core=s.chapter>=3?Math.round(raw*.08):0;
   bank(s,{scrap:raw-metal-alloy-core,metal,alloy,core});trips++;
   t+=45+Math.floor(draw()*36);
  }
  assert(completeChapter(s));
 }
 assert(t/60>=60&&t/60<=90,{t,trips});assert(s.stats.gamble===0);
 console.log('Typical simulation:',trips,'hauls,',Math.round(t/60),'min, tasks and ore included.');
});
