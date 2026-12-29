// кадры вратаря и бьющего одной камерой: k<n>.png — вид, m<n>.png — маска (красный — форма, зелёный — кожа, синий — гетры)
const {chromium}=require('playwright'),fs=require('fs');const PART=process.argv[2];
const CAM=[0,3,17.5],FK=2000,FP=1250; // пикселей на единицу тангенса: вратарь, бьющий
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1400,height:900}});p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:8791/r.html');await p.waitForFunction('window.ready',null,{timeout:60000});
const J=[];const seq=(set,clip,t0,t1,fps,o)=>{const n=Math.round((t1-t0)*fps);for(let i=0;i<=n;i++)J.push({set,clip,t:t0+i/fps,o})};
seq('idle','goalkeeper_idle',0,4.4,2.5,{});seq('hi','goalkeeper_diving_save_2',.2,1.5,16,{flip:1});seq('lo','goalkeeper_body_block',.2,1.25,16,{});seq('mid','goalkeeper_catch',.25,1.2,12,{x:.1});seq('top','goalkeeper_catch_4',.3,1.15,14,{x:.3});seq('kick','soccer_penalty_kick',0,1.2,18,{r:Math.PI,x:-.87,z:13.25});
const mine=J.map((j,i)=>[j,i]).filter(([j])=>PART==='kick'?j.set==='kick':PART==='a'?/idle|hi/.test(j.set):!/idle|hi|kick/.test(j.set)),out=[];
await p.evaluate(()=>{R3.setSize(1400,900);Cam.aspect=1400/900;});
for(const [j,i] of mine){const k=j.set==='kick',F=k?FP:FK;const r=await p.evaluate(([j,F,CAM,k])=>{Cam.position.set(...CAM);Cam.rotation.set(0,0,0);Cam.fov=2*Math.atan(450/F)*180/Math.PI;Cam.setViewOffset(1400,900,0,k?500:330,1400,900);Cam.updateProjectionMatrix();const m=pose(j.clip,j.t,j.o);look(!k,'');const a=snap();look(!k,'mask');const b=snap();return [m,a,b]},[j,F,CAM,k]);
 fs.writeFileSync(`out/k${i}.png`,Buffer.from(r[1].split(',')[1],'base64'));fs.writeFileSync(`out/m${i}.png`,Buffer.from(r[2].split(',')[1],'base64'));out.push({i,set:j.set,t:+j.t.toFixed(3),l:r[0].l,r:r[0].r,hip:r[0].hip,F,oy:k?500:330});}
fs.writeFileSync(`out/${PART}.json`,JSON.stringify(out));console.log(PART,out.length);
if(PART==='kick'){ // фон, штанги, мяч
 await p.evaluate(()=>{man.visible=false;S3.children.filter(o=>o.isMesh).forEach(o=>o.visible=false);});
 const bg=await p.evaluate(async([CAM])=>{const T=THREE,G=new T.Group();S3.add(G);const F=1500,W=1500,H=1800;R3.setSize(W,H);Cam.clearViewOffset();Cam.aspect=W/H;Cam.fov=2*Math.atan(H/2/F)*180/Math.PI;Cam.setViewOffset(W,H,0,120,W,H);Cam.updateProjectionMatrix();R3.setClearColor('#0a1020',1);
  let sd=7;const rn=()=>(sd=(sd*16807)%2147483647)/2147483647;
  // газон: текстура, полосы, разметка
  const c=document.createElement('canvas');c.width=c.height=2048;const g=c.getContext('2d'),im=await new Promise(y=>{const i=new Image();i.onload=()=>y(i);i.src='grass3.webp'});for(let y=0;y<4;y++)for(let x=0;x<4;x++)g.drawImage(im,x*512,y*512,512,512);
  g.globalCompositeOperation='multiply';g.fillStyle='#8fc48a';g.fillRect(0,0,2048,2048);g.globalCompositeOperation='source-over';for(let i=0;i<12;i++){g.fillStyle=i%2?'rgba(170,235,150,.12)':'rgba(0,20,10,.12)';g.fillRect(0,i*2048/12,2048,2048/12)}
  // мир 36×36, z от -14 до 22
  const u=2048/36,X=x=>(x+18)*u,Z=z=>(z+14)*u;g.strokeStyle='rgba(255,255,255,.92)';g.lineWidth=.11*u;const ln=(...a)=>{g.beginPath();a.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));g.stroke()};ln([-18,0],[18,0]);ln([-5.2,0],[-5.2,4.2],[5.2,4.2],[5.2,0]);ln([-14,0],[-14,15],[14,15],[14,0]);g.fillStyle='#fff';g.beginPath();g.arc(X(0),Z(11),.1*u,0,7);g.fill();
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;const gr=new T.Mesh(new T.PlaneGeometry(36,36),new T.MeshStandardMaterial({map:t,roughness:1}));gr.rotation.x=-Math.PI/2;gr.position.z=4;G.add(gr);
  // свет от ворот к точке
  const sp=new T.SpotLight('#fff',1300,60,.62,.9,1.8);sp.position.set(0,17,9);sp.target.position.set(0,0,5);G.add(sp,sp.target);
  // щиты
  const a=document.createElement('canvas');a.width=2048;a.height=96;const q=a.getContext('2d');q.fillStyle='#0e1730';q.fillRect(0,0,2048,96);q.font='900 54px Arial';q.textBaseline='middle';q.fillStyle='#e9eefc';for(let i=0;i<4;i++){q.fillText('СТАРИКИ ДЖЕКСОНЫ',1024+(i-1.5)*1000-318+500,50)}const at=new T.CanvasTexture(a);at.colorSpace=T.SRGBColorSpace;const bd=new T.Mesh(new T.PlaneGeometry(20,.94),new T.MeshBasicMaterial({map:at}));bd.position.set(0,.47,-5.5);G.add(bd);
  // трибуна: люди рядами, темно и чуть размыто
  const N=2600,geo=new T.CapsuleGeometry(.2,.42,3,8),hd=new T.SphereGeometry(.125,10,8),M=new T.MeshStandardMaterial({roughness:1}),A=new T.InstancedMesh(geo,M,N),Hh=new T.InstancedMesh(hd,M,N),m=new T.Matrix4(),co=new T.Color(),P=['#26345f','#1d2950','#34426f','#7f8bb0','#c7cfe4','#8c2f3c','#b98d2e','#2b5b78','#1a2038'],SK=['#d9ab8a','#b98362','#8a5a3e','#e8c3a4'];let n=0;
  for(let r=0;r<26&&n<N;r++)for(let x=-13;x<=13&&n<N;x+=.56){if(rn()<.05)continue;const px=x+(r%2)*.28+rn()*.12,py=1.5+r*.5+rn()*.1,pz=-7-r*.75;m.makeTranslation(px,py,pz);A.setMatrixAt(n,m);A.setColorAt(n,co.set(P[Math.floor(rn()*P.length)]).multiplyScalar(.75+rn()*.4));m.makeTranslation(px+rn()*.05,py+.52,pz+.05);Hh.setMatrixAt(n,m);Hh.setColorAt(n,co.set(SK[Math.floor(rn()*4)]).multiplyScalar(.8));n++}A.count=Hh.count=n;G.add(A,Hh);
  const st=new T.Mesh(new T.PlaneGeometry(40,26),new T.MeshBasicMaterial({color:'#0b1226'}));st.position.set(0,6.9,-17);st.rotation.x=-.98;G.add(st);
  S3.fog=new T.Fog('#0d1530',20,46);R3.toneMappingExposure=.72;const full=snap();G.visible=false;S3.fog=null;R3.toneMappingExposure=1.05;
  // штанги отдельно
  R3.setClearColor(0,0);const post=new T.Group(),mt=new T.MeshStandardMaterial({color:'#fff',roughness:.35}),cy=(l)=>new T.Mesh(new T.CylinderGeometry(.065,.065,l,20),mt);for(const s of [-1,1]){const k=cy(2.5);k.position.set(s*3.1,1.25,0);post.add(k)}const br=cy(6.33);br.rotation.z=Math.PI/2;br.position.set(0,2.5,0);post.add(br);S3.add(post);Cam.aspect=1;R3.setSize(1200,600);Cam.aspect=2;Cam.fov=2*Math.atan(300/2000)*180/Math.PI;Cam.setViewOffset(1200,600,0,200,1200,600);Cam.updateProjectionMatrix();const posts=snap();post.visible=false;
  // мяч: 8 поворотов
  const bx=new T.Box3().setFromObject(ball),sz=bx.getSize(new T.Vector3()),ce=bx.getCenter(new T.Vector3()),w=new T.Group();ball.position.sub(ce);w.add(ball);w.scale.setScalar(2/sz.x);S3.add(w);R3.setSize(128,128);const oc=new T.PerspectiveCamera(13,1,.1,50);oc.position.set(0,1.5,9);oc.lookAt(0,0,0);const balls=[];for(let i=0;i<8;i++){w.rotation.set(-i*Math.PI/4*.98,.5,.3);R3.render(S3,oc);balls.push(R3.domElement.toDataURL('image/png'))}return {full,posts,balls}},[CAM]);
 const sv=(n,d)=>fs.writeFileSync('out/'+n,Buffer.from(d.split(',')[1],'base64'));sv('bg.png',bg.full);sv('posts.png',bg.posts);bg.balls.forEach((d,i)=>sv(`ball${i}.png`,d));}
await b.close()})().catch(e=>{console.log(e.message.slice(0,500));process.exit(1)})
