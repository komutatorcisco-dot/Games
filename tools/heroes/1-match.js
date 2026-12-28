const fs=require('fs');
const nz=s=>s.toLowerCase().normalize('NFC').replace(/ё/g,'е').replace(/й/g,'и').replace(/[^a-zа-я]/g,'');
const P=JSON.parse(fs.readFileSync(process.argv[2]+'/ph/world.json'));const by=new Map(),add=(k,p)=>{if(!k)return;if(!by.has(k))by.set(k,new Set());by.get(k).add(p)};
P.forEach(p=>{const w=p.t.split(' ');add(nz(p.t),p);add(nz(w[w.length-1]),p);if(w.length>2)add(nz(w.slice(1).join('')),p);if(w.length===2){add(nz(w[1]+w[0]),p)}});
const G={};fs.readdirSync(process.env.PHOTOS).filter(f=>/[а-яё]/i.test(f)&&/\.(png|webp|avif)$/i.test(f)&&!/getty|440nw/i.test(f)).forEach(f=>{const b=nz(f.replace(/\.[a-z]+$/i,''));(G[b]=G[b]||[]).push(f)});
const out=[],amb=[],no=[];for(const[b,F]of Object.entries(G)){const c=[...(by.get(b)||[])].sort((a,z)=>z.r-a.r);if(!c.length){no.push(b);continue}const p=c[0];if(c[1]&&c[1].r>p.r-6){amb.push(b+': '+c.slice(0,4).map(x=>x.t+' '+x.r+' '+x.c).join(' | '));continue}if(p.r<74){amb.push(b+'? '+p.t+' '+p.r+' '+p.c);continue}out.push({...p,F})}
const m=new Map();out.forEach(o=>{const q=m.get(o.k);if(q)q.F.push(...o.F);else m.set(o.k,o)});fs.writeFileSync(process.argv[2]+'/ph/match.json',JSON.stringify([...m.values()]));
console.log('найдено',m.size,'файлов',[...m.values()].reduce((a,o)=>a+o.F.length,0));console.log('НЕОДНОЗНАЧНО\n'+amb.join('\n'));console.log('НЕТ',no.join(' '));console.log(P.filter(p=>p.r>=85&&!m.has(p.k)).map(p=>p.t+' '+p.r).join(', '))
