'use strict';
require('./seed.js');
const assert=require('node:assert/strict'), CP=require('../js/careerpitch.js');
const E=require('../js/careereng.js'), life=require('../js/careerlife.js');
const opt=key=>({plan:sd=>sd?'':key,form:()=> '4-3-3',foe:()=> '4-2-3-1',tac:sd=>sd?'p':'k',sp:()=>1,push:()=>0,edge:.5,idx:i=>i,profile:(sd,i)=>({pass:60+i*3,run:58+i*3,tack:90-i*3,drib:65+i*2,far:78})});
function batch(key) {
  let total=0,wide=0,edge=0;
  for(let n=1;n<=10;n++){
    let seed=n;
    const p=CP(null,opt(key),()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
    p.kick(0);
    for(let i=0;i<2700;i++)p.step(1/30);
    for(const a of p.P.flat())assert(Number.isFinite(a.x+a.y));
    const r=p.st.routes[0];total+=r.passes;wide+=r.wide;edge+=r.boxEdge;
  }
  assert(total>50); return {total,wide:wide/total,edge:edge/total};
}
const side=batch('side'),mid=batch('mid'),far=batch('far');console.log({side,mid,far});
assert(side.wide>mid.wide+.1);
assert(far.edge>side.edge);
