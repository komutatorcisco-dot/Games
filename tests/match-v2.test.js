const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../prototypes/shot/shot.js'),'utf8');
const env={fwdZ:team=>team===1?1:-1};
vm.createContext(env);
for(const fn of ['pressChoice','mobileStep']){
  const start=src.indexOf('function '+fn+'(');
  assert.ok(start>=0);
  vm.runInContext(src.slice(start,src.indexOf('\n}',start)+2),env);
}
const defender=(id,x,z)=>({id,team:1,P:{p:{x,z}}});
const carrier={P:{p:{x:0,z:10},v:{x:0,z:0}}};
test('one presser even at equal distances, independent of think order',()=>{
  const a=defender('o1',-3,8), b=defender('o2',3,8);
  assert.equal(env.pressChoice(a,b,carrier,null),'o1');
  assert.equal(env.pressChoice(b,a,carrier,null),'o1');
  assert.equal(env.pressChoice(b,a,carrier,'o2'),'o2');
});
test('cover takes over when clearly closer to carrier',()=>{
  assert.equal(env.pressChoice(defender('o1',-6,9),defender('o2',1,9),carrier,'o1'),'o2');
});
test('low stays full at 30 Hz, scales after sustained overload, recovers with headroom',()=>{
  const w={elapsed:0,count:0,slow:0,fast:0,scaled:false};
  const sample=(n,dt)=>Array.from({length:n},()=>env.mobileStep(w,dt)).filter(Boolean);
  assert.deepEqual(sample(240,1/30),[]);
  assert.deepEqual(sample(5,1.2),[]);
  assert.deepEqual(sample(100,1/20),[.84]);
  assert.deepEqual(sample(100,1/30),[]);
  assert.deepEqual(sample(600,1/60),[1]);
});
