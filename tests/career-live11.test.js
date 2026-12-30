'use strict';
require('./seed.js');
const assert=require('node:assert/strict'),fs=require('fs'),D=require('../js/careerdata.js'),E=require('../js/careereng.js'),DB=require('../js/data/careerdb.js'),CareerLife=require('../js/careerlife.js'),CareerPitch=require('../js/careerpitch.js'),M=require('../js/careermoments.js');
const LOW=new Function(fs.readFileSync(__dirname+'/../js/data/cards-low.js','utf8')+';return CARDS_LOW')();
E.setWorld(...D.world(LOW.map(([id,name,r,pos,club,lg,nat,,born])=>({key:'L:'+id,name,r,pos,club,lg,nat,born})),DB));
const s=E.create('Динамо Киев');s.seed=40;s.nf=1;E.camp(s);
const m=E.next(s); assert(!E.opp(s,m).read11);
s.book11={club:s.club,games:['side','mid','side','side']};
const o=E.opp(s,m),L=E.live(s,m);
assert.equal(o.read11,'side');
const src=fs.readFileSync(__dirname+'/../js/careermode.js','utf8');
const pick=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
const harness=new Function('E','M','CareerPitch','CareerLife','LV',`
const sheet=null,save=()=>{},haptic=()=>{},closeSheet=()=>{},drawLive=()=>{},rival=(s,id)=>E.foeXI(s,id).map(x=>E.W.P.get(x[0])||null),numsOf=()=>[],kits=()=>[],cl=(v,a,b)=>Math.max(a,Math.min(v,b));
${pick('function Pitch(cv','function endLive()')}
${pick('function liveClick(a, v)','\n  }\n')+'\n  }'}
return {click:liveClick,pitch:Pitch(null,LV.s,LV.o)};`);
const V={L,s,m,o,feed:[],sp:1},h=harness(E,M,CareerPitch,CareerLife,V);
h.click('burst'); assert(V.burst);
const was=E.tkOf(s);
for(const tk of ['wing','mid','far','wall']){
 const key=E.TK[tk][3];h.click('tk',tk);assert.equal(E.way(s),key);assert.equal(L.tac,E.TK[tk][2]);assert(!V.burst);
 if(key==='side'){const e={...o,r:E.power(s).att};assert(E.rates(s,e,1,L.tac)[0]<E.rates(s,{...e,read11:''},1,L.tac)[0])};
 for(let i=0;i<240;i++)h.pitch.step(1/30);
}
assert(h.pitch.st.pass>0);
for(let i=0;i<90;i++){if(i===0)h.click('tk','wing');if(i===80)h.click('tk','cnt');E.tick(s,L,o)}
assert.equal(L.minutes11.side,80);
E.finish(s,m,o,L.sc,[],'sim',Math.random,L);
assert.equal(E.tkOf(s),was,'после матча тактика прежняя');
assert.deepEqual(s.book11.games,['side','mid','side','side','side']);
console.log('Live 11: manager controls, real squad, scouting, season history OK');