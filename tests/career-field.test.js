require('./seed.js');
let initial=42;Math.random=()=>((initial=Math.imul(initial,1664525)+1013904223>>>0)/4294967296);
const fs=require('fs'),D=require('../js/careerdata.js'),E=require('../js/careereng.js'),DB=require('../js/data/careerdb.js');
global.CareerMoments=require('../js/careermoments.js');global.CareerField=require('../js/careerfield.js');
const LOW=new Function(fs.readFileSync(__dirname+'/../js/data/cards-low.js','utf8')+';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id,name,r,pos,club,lg,nat,,born])=>({key:'L:'+id,name,r,pos,club,lg,nat,born})),DB));
const s=E.create('Динамо Киев');s.seed=40;s.nf=1;E.camp(s);

const assert=require('node:assert/strict'),m=E.next(s),o=E.opp(s,m);
function run(seed,k,mode,action='shoot',tactic='k'){
  const state=JSON.parse(JSON.stringify(s)),opp={...o};
  let L=E.live(state,m);assert.equal(L.sim11,1);
  L.hand=1;L.tac=tactic;const tk9=Object.keys(E.TK).find(x=>E.TK[x][3]===(k||''));state.tk=tk9;state.tac=E.TK[tk9][2];const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  let asks=0;
  for(let i=0;i<90;i++){
    if(i===41&&mode==='reload')L=JSON.parse(JSON.stringify(L));
    if(i===12&&mode==='red'){L.bn=[state.xi[4]];L.fb=[3]}
    if(L.field11?.ask){L.field11.order=action;L.field11.ask=false;asks++}
    const ev=E.tick(state,L,opp,r),f=L.field11,t=CareerField.tape(L);
    assert.equal(f.pos.length,22);assert(f.pos.every(p=>Number.isFinite(p.x+p.y)));
    assert(t.length>=2);
    if(mode==='red'&&i>=12)assert(t.every(frame=>!frame.p[4]&&!frame.p[14]));
    while(CareerMoments.due(L))CareerMoments.auto(state,L,opp,r); // пенальти бьём сразу
    for(const e of ev){
      if(e.st===2)continue;
      assert.equal(t.at(-1).kind,e.k);
      assert(e.distance<=32 && e.xg>0 && e.xg<1);
      const b=t.at(-1).ball;assert.equal(+(b>=11),e.side);
      if(!e.side)assert.equal(state.xi[b],e.who);
      if(e.as)assert.equal(e.as,e.build.at(-1));
    }
  }
  for(const sd of [0,1]){
    assert.equal(L.sc[sd],L.ev.filter(e=>e.side===sd&&e.k==='goal').length);
    assert.equal(L.field11.stats[sd].shots,L.ev.filter(e=>e.side===sd).length);
  }
  return {score:L.sc,shots:L.ev.length,build:L.ev.filter(e=>e.build.length>0).length,stat:L.field11.stats[0],asks};
}
const a=run(49,'mid');assert.deepEqual(a,run(49,'mid','reload'));
run(8,'side','red');
assert.notDeepEqual(run(23,'side'),run(23,'side',null,'pass'));
assert.notDeepEqual(run(23,'side'),run(23,'side',null,'shoot','c'));
const res={};for(const k of ['side','mid','far','auto']){
  const rows=Array.from({length:50},(_,i)=>run(i+1,k==='auto'?'':k,'normal',['pass','carry','shoot'][i%3]));
  const sum=f=>rows.reduce((n,x)=>n+f(x),0);
  res[k]={wide:sum(x=>x.stat.wide)/sum(x=>x.stat.ok),shots:sum(x=>x.shots),build:sum(x=>x.build),goals:sum(x=>x.score[0]+x.score[1]),asks:sum(x=>x.asks)};
}
assert(res.side.wide>res.mid.wide+.1);
console.log(JSON.stringify(res));
const base=JSON.stringify(s);
function clockCheck(hand,seed=1209){
  const copy=JSON.parse(base),l=E.live(copy,m),opp={...o};l.hand=hand;l.field11=undefined;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<90;i++){E.tick(copy,l,opp,r);if(l.field11.ask)l.field11.ask=false}
  return l.ev.map(e=>[e.min,e.k,e.distance,e.who,e.side]);
}
assert.deepEqual(clockCheck(1),clockCheck(1));
// когда тренер выбирает сам, атаки чуть реже опасны (HAND), но это тот же футбол
{const n=h=>Array.from({length:40},(_,i)=>clockCheck(h,1209+i*77).filter(e=>!e[4]&&/goal|save|miss/.test(e[1])).length).reduce((a,b)=>a+b),q=n(1)/n(0);assert(q>.65&&q<1.1,'удары в ручном и авто: '+q);console.log('ручной к авто',q.toFixed(2))}