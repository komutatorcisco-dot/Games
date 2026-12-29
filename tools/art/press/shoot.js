// съёмка: base (всё тонируемое чёрным) и white (белым) для каждой позы; маска = разница
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const c=await b.newContext({viewport:{width:390,height:844}});await c.setOffline(true);const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
let h=fs.readFileSync(__dirname+'/press/shot.html','utf8');const r=(a,x)=>{if(!h.includes(a))throw Error('нет '+a.slice(0,40));h=h.split(a).join(x)};
r('vec3(.025,.112,.44)','vec3(TT*.8)');r('uniform float blink,speak;','uniform float blink,speak,TT;');r("Object.assign(s.uniforms,{","Object.assign(s.uniforms,{TT:window.TT=window.TT||{value:0},");
r('vec3 cloth=vec3(.008,.018,.045)','vec3 cloth=vec3(.011,.014,.022)');r('logo.a);','0.);');// микрофон ровно по одной оси и лицом к камере
r('mic.position.set(-.084,.2,.238)','mic.position.set(-.084,.2,.238);mic.rotation.y=.085');
r('[[0,.013,0],[.003,.067,-.018],[.022,.114,-.065],[.025,.123,-.092]]','[[0,.013,0],[0,.06,-.003],[0,.1,-.018],[0,.13,-.042]]');
r('cap.position.set(.025,.123,-.092);cap.rotation.x=-1.24','cap.position.set(0,.126,-.038);cap.rotation.x=-.8');
r('box(mic,blue,.018,.104,-.055,','box(mic,blue,0,.1,-.014,');r('print(mic,crest,.018,.104,-.036,','print(mic,crest,0,.1,.006,');
fs.writeFileSync(__dirname+'/press/shot2.html',h);
await p.goto('file://'+__dirname+'/press/shot2.html');await p.waitForTimeout(2200);
await p.evaluate(()=>{const {T,renderer,camera,scene}=G;window.W=780;window.H=912;renderer.setPixelRatio(1);renderer.setSize(W,H,false);camera.aspect=W/H;camera.updateProjectionMatrix();renderer.render(scene,camera);
G.mic.traverse(o=>{if(o.isMesh&&o.material.map)o.visible=false});
const tiles=['СТАРИКИ','VOLT','JACKSON','ДЖЕКСОНЫ','MATCH','JACKSON'],K=['#171d2b','T','#e9eef7','T','#121826','#e3e9f3'];
const tile=(t,j,on)=>{const c=document.createElement('canvas');c.width=512;c.height=208;const x=c.getContext('2d');x.fillStyle=K[j]==='T'?(on?'#fff':'#000'):K[j];x.beginPath();x.roundRect(0,0,512,208,20);x.fill();x.fillStyle=j%3===2?'#141c30':'#fff';x.textAlign='center';x.textBaseline='middle';x.font='italic 900 '+[64,76,62,62,74,62][j]+'px Arial';x.fillText(t,256,106);if(j===0||j===4){x.fillStyle=on?'#fff':'#000';x.fillRect(155,154,202,5)}return c};
const pan=(on)=>{const L=tiles.map((t,j)=>tile(t,j,on)),c=document.createElement('canvas');c.width=1536;c.height=1352;const x=c.getContext('2d');x.scale(.5,.5);x.filter='blur(2px)';for(let j=0;j<13;j++)for(let i=0;i<6;i++)x.drawImage(L[(i+2*j+Math.floor(j/3))%6],i*512+7,j*208+7,498,194);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t};
const P=[pan(0),pan(1)];let bm;G.backdrop.traverse(o=>{if(o.isMesh&&o.material.map)bm=o.material});G.welt.color.set('#232b3a');
window.tint=(on)=>{TT.value=on;G.blue.color.setRGB(on*.8,on*.8,on*.8);bm.map=P[on];bm.needsUpdate=true};
window.pose=(o)=>{const lean=.065;G.body.rotation.x=lean;G.body.position.set(0,0,-.029-lean*.195);G.turn.value=o.t||0;G.nod.value=(o.n||0)-.04;G.hairRoot.rotation.set(G.nod.value,G.turn.value,0,'YXZ');G.speak.value=o.s||0;G.blink.value=o.b||0;camera.position.set(0,.367,1.025*Math.max(1,.78/camera.aspect));camera.lookAt(0,.33,0)};
window.snap=()=>{renderer.render(scene,camera);return renderer.domElement.toDataURL()}});
console.log(JSON.stringify(await p.evaluate(()=>{pose({});G.scene.updateMatrixWorld(true);G.camera.updateMatrixWorld(true);return [[0,.1,.005],[-.023,.12,.005],[.023,.08,.005]].map(q=>{const v=G.mic.localToWorld(new G.T.Vector3(...q)).project(G.camera);return [Math.round((v.x+1)*390),Math.round((1-v.y)*456)]})})));
const F=[];for(const t of [.16,.08,0,-.08,-.16])F.push({t});for(const t of [.16,0,-.16]){F.push({t,b:1},{t,s:.4,n:.02},{t,s:.8,n:.045},{t,s:.15,n:.07})}
fs.writeFileSync(__dirname+'/press/F.json',JSON.stringify(F));for(let i=0;i<F.length;i++)for(const on of [0,1]){const u=await p.evaluate(([o,on])=>{tint(on);pose(o);G.renderer.render(G.scene,G.camera);const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(G.renderer.domElement,0,0);return c.toDataURL()},[F[i],on]);fs.writeFileSync(`${__dirname}/press/f${i}_${on}.png`,Buffer.from(u.split(',')[1],'base64'))}await b.close()})().catch(e=>{console.log(e.message.slice(0,400));process.exit(1)})
