const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const code = fs.readFileSync(path.join(__dirname,'../prototypes/shot/shot.js'),'utf8');
function fixture() {
  const shooter = {};
  const ctx = {MODE:'match',NSIDE:3,paused:false,state:'play',simT:10,shooter,
    run:{mate:{},charge:-1,passTo:{id:shooter}},B:{state:'free'},passIn:{down:9},
    input:()=>({x:0,y:0}),recvSoon:()=>true,pickReceiver:()=>({id:'mate'}),
    cancelCharge(){},hintOff(){},MATCH_ON:true,ballAtFoot:()=>true,queueLife:()=>0.7,
    startPass(){ctx.run.pass={};return true;}};
  vm.createContext(ctx);
  for (const name of ['smallMatch','clearCombo','throughPass','runQueue']) {
    const start=code.indexOf('function '+name+'(');
    assert.ok(start>=0);
    const end=name==='smallMatch'?code.indexOf('}',start)+1:code.indexOf('\n}',start)+2;
    vm.runInContext(code.slice(start,end),ctx);
  }
  return ctx;
}
for(const loft of [false,true]) test('early through ball, loft='+loft,()=>{
  const c=fixture();
  c.throughPass(loft);
  assert.equal(c.run.queue.k,'through');
  assert.equal(c.run.pass,undefined);
  c.B={state:'owned',owner:'me'};
  c.runQueue();
  assert.equal(c.run.pass.loft,loft);
  assert.equal(c.run.pass.recv.id,'mate');
  assert.equal(c.run.queue,null);
});
test('pause/reset removes the pending combination',()=>{
  const c=fixture();
  c.throughPass();
  c.clearCombo();
  assert.equal(c.run.queue,null);
  assert.equal(c.passIn.down,-1);
  c.paused=true;
  c.throughPass();
  assert.equal(c.run.queue,null);
});
test('no early through ball without an incoming pass',()=>{
  const c=fixture();
  c.recvSoon=()=>false;
  c.throughPass();
  assert.equal(c.run.queue,undefined);
});
