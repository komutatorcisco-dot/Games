// Coordinate engine for club matches. One simulation clock, no dependency on RAF.
// 68 x 105 m, team 0 attacks towards increasing y. Only compact state enters saves.
'use strict';
const CareerField = (()=>{
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const local=(s,y)=>s?105-y:y, slot=(s,i)=>s*11+i;
  // Подобрано по записи матчей: 4-5 передач во владении, удар в среднем с 15-16 м, издали около трети.
  // ST сила команд, XD борьба на навесе, SH удар издали, BT точность, RK риск паса, G1-G3 тяга вперёд по третям, BX штрафная,
  // AD с какого расстояния спрашивать тренера, FD отдать вместо удара, RS рывок в атаке, WD фланг, TB и TR пас на ход и его риск.
  const ST=.13,XD=1.6,SH0=1.0,SH1=.04,BT=1.14,RK=.02,G1=.16,G2=.7,G3=1.1,BX=12,AD=25,FD=.1,RS=9.4,WD=9,TB=12,TR=.04,FAR=.012,WEAK=.6,PA=.55,PB=.6,PN=.028,LK=.5,ADD=1.3,HG=110,HA=80,LP=22,OWN=1.1; // OWN: голы разошлись по команде, общая результативность осталась прежней
  // Обычная доля голов и передач по линиям. Кто забрал больше своей, того закрывают плотнее и мяч чаще идёт к другим.
  const NG={GK:0,DF:.04,MF:.115,FW:.155},NA={GK:0,DF:.07,MF:.115,FW:.11};
  const loads=(s)=>{let g=0,a=0,r=0;for(const p of s.sq){g+=p.g||0;a+=p.a||0}for(const i of s.xi){const p=s.sq.find(q=>q.i===i);r+=p?p.r:60}r/=11;
    return p=>{const k=clamp(1+(p.r-r)*.05,.7,1.4);return [clamp(((p.g||0)-NG[p.p]*k*g)/(g+8),-.07,.3),clamp(((p.a||0)-NA[p.p]*k*a)/(a+6),-.07,.3)]}};
  const tapes=new WeakMap(), cache=new WeakMap();
  function shape(f){
    const rows=f.split('-').map(Number), result=[[34,4]];
    rows.forEach((n,j)=>{for(let i=0;i<n;i++)result.push([34+(i-(n-1)/2)*(n>4?13:n>3?16:n===3?19:16),24+j*47/(rows.length-1)])});
    return result;
  }
  function lineup(E,M,s,L,o){
    const key=[s.xi.join(),s.fm,o.t,(L.fx||[]).length,(L.fb||[]).join(),E.offL(L).join(),JSON.stringify((s.ro||{})[s.fm]||0)].join('|');
    let data=cache.get(L);
    if(!data || data.key!==key){
      const rival=E.foeXI(s,o.t,o.r), gone=E.offL(L), fro=E.foeRo?E.foeRo(s,o):[], code=[s.fm,E.fmOf(s,o.t)].map(f=>E.FM9[f].split(' '));
      const load=loads(s),all=[s.fm,E.fmOf(s,o.t)].flatMap((f,sd)=>shape(f).map(([x,y],i)=>{
        const sub=sd&&(L.fx||[]).find(q=>q.o===i);
        const info=rival[i],p=sd?E.W.P.get(sub?sub.k:info[0]):E.by(s,s.xi[i]);
        const rating=sd?(sub&&p?p.r:info[5]||o.r):p?p.r:55;
        const ld=!sd&&p&&NG[p.p]!=null?load(p):[0,0];
        const val=k=>p && ['GK','DF','MF','FW'].includes(p.p)?M.val(p,k)+rating-p.r:rating;
        // роль: куда смещается, сколько даёт к силе, тянется ли к удару и к передаче
        let ro=['',0];if(p&&E.roFor&&M.RD){ro=sd?(sub?M.roAll(p,code[1][i])[0]:fro[i])||ro:E.roFor(s,p,i)}
        const rd=ro[0]?M.RD[ro[0]][4]:[1,0,0,0],rb=ro[0]?M.roB(ro[1]):0;
        return {sd,i,rw:rd[0],ry:rd[1],rb,id:sd?i:s.xi[i],x:sd?68-x:x,y,off:sd?(L.fb||[]).includes(i):gone.includes(s.xi[i])||!p,
          rating,hot:ld[0]-rd[2]*.035,fed:ld[1]-rd[3]*.03,pass:val('pass'),run:val('run'),drib:val('drib'),tack:val('tack'),head:val('head'),shot:val('far'),keep:val('gk')};
      }));
      data={key,all};cache.set(L,data);
    }
    const extra=s.nat?0:E.over9(s); // лишнее сверх предела общих прибавок
    const ft=E.fitK?E.fitK(s,o):[0,0]; // состав под тактику
    for(const a of data.all){
      const p=!a.sd&&E.by(s,a.id);
      const started=p?(L.mi||{})[a.id]||0:((L.fx||[]).find(v=>v.o===a.i)||{}).m||0;
      a.mod=(p?E.eff(p)-p.r-(p.gb||0)+((L.pm||{})[a.id]||0)*8-extra:0)-Math.max(0,L.min-started-50)*.115+ft[a.sd]+a.rb;
    }
    return data.all;
  }
  function reset(S,A,sd){
    S.pos=A.map(a=>({x:a.x,y:local(a.sd,Math.min(49,a.y*.69))}));
    S.ball=slot(sd,A.filter(a=>a.sd===sd&&!a.off).pop().i);
    S.pos[S.ball]={x:34,y:52.5}; S.run=[];S.wy=[];S.prev=-1;S.restart=false;S.corner=null;S.order='';S.ask=false;
  }
  function pressure(P,D,t){
    let d=99,j=-1;
    for(const i of D){const r=dist(P[i],t);if(r<d){d=r;j=i}}
    return {d,j};
  }
  function lane(P,D,p,t){
    const dx=t.x-p.x,dy=t.y-p.y,n=dx*dx+dy*dy||1;
    let d=99,j=-1;
    for(const i of D){
      const x=P[i].x-p.x,y=P[i].y-p.y,f=(dx*x+dy*y)/n;
      if(f<.07||f>.97)continue;
      const r=Math.hypot(x-f*dx,y-f*dy);if(r<d){d=r;j=i}
    }return {d,j}
  }
  // Розыгрыш для показа. Исход минуты уже решён, счёт и статистика не меняются: между касаниями добавляем то, что делают живые игроки —
  // стенку вместо простого ведения, передачу через третьего вместо длинной, обманное движение перед защитником, шаг с мячом перед пасом.
  function rich(F){
    if(F.length<2)return F;
    const out=[F[0]];let extra=0,prev='';
    const mid=(a,b,f)=>a.p.map((u,i)=>u&&b.p[i]?[u[0]+(b.p[i][0]-u[0])*f,u[1]+(b.p[i][1]-u[1])*f]:null), at=u=>({x:u[0],y:u[1]});
    const coin=(q,k)=>{const v=Math.sin(q.x*12.9898+q.y*78.233+k*37.719)*43758.5453;return v-Math.floor(v)};
    for(let n=1;n<F.length;n++){
      const a=F[n-1],b=F[n],c=a.ball,own=c>10?1:0,up=own?-1:1,p=a.p[c]&&at(a.p[c]);
      const deep=p&&local(own,p.y),bx9=deep>86||deep<16; // в штрафных не мудрим
      if(!p||extra>1||bx9){out.push(b);prev=b.kind;continue}
      const h=mid(a,b,.5),mates=[],foes=[];
      for(let i=0;i<22;i++)if(h[i]&&i!==c)(i>10?1:0)===own?i%11&&mates.push(i):foes.push(i);
      const free=(u,v,m)=>foes.every(i=>{const q=at(h[i]),dx=v.x-u.x,dy=v.y-u.y,f=clamp(((q.x-u.x)*dx+(q.y-u.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(q.x-u.x-dx*f,q.y-u.y-dy*f)>m});
      const gap=q=>Math.min(...foes.map(i=>dist(at(h[i]),q))), step=(kind,ball,pts,f,q=0)=>{pts[ball]=[f.x,f.y];out.push({kind,ball,point:{x:f.x,y:f.y},p:pts,q})};
      if(b.kind==='carry'&&b.ball===c){
        const to=b.point,len=dist(p,to);
        const wall=mates.map(i=>[i,at(h[i])]).filter(([,q])=>{const u=dist(p,q),v=dist(q,to);return u>4.5&&u<16&&v>3.5&&v<17&&free(p,q,1.7)&&free(q,to,1.4)}).sort((x,y)=>dist(p,x[1])-dist(p,y[1]))[0];
        if(wall&&len>4&&coin(p,1)<.62){step('pass',wall[0],mid(a,b,.45),wall[1]);out.push({...b,kind:'pass',q:1});extra++;prev='wall';continue}
        const near=foes.map(i=>at(h[i])).sort((x,y)=>dist(x,to)-dist(y,to))[0];
        if(near&&dist(near,p)<9&&len>4&&coin(p,2)<.75){ // показал в одну сторону, ушёл в другую
          const s=near.x>p.x+(to.x-p.x)*.5?1:-1,f={x:clamp(p.x+(to.x-p.x)*.35+s*1.9,2,66),y:p.y+(to.y-p.y)*.35};
          step('carry',c,mid(a,b,.35),f);const g={x:clamp(p.x+(to.x-p.x)*.7-s*2,2,66),y:p.y+(to.y-p.y)*.72};step('carry',c,mid(a,b,.7),g);out.push(b);extra++;prev='feint';continue;
        }
      }
      if(b.kind==='pass'&&b.ball!==c){
        const to=b.point,len=dist(p,to);
        if(len>13){
          const third=mates.filter(i=>i!==b.ball).map(i=>[i,at(h[i])]).filter(([,q])=>{const u=dist(p,q),v=dist(q,to);return u>4.5&&u<18&&v>5&&v<21&&u+v<len*1.45&&free(p,q,1.9)&&free(q,to,1.7)}).sort((x,y)=>dist(p,x[1])+dist(x[1],to)-dist(p,y[1])-dist(y[1],to))[0];
          if(third&&coin(p,3)<.68){step('pass',third[0],mid(a,b,.45),third[1]);out.push({...b,q:1});extra++;prev='third';continue}
        }
        // свободен — делает шаг-другой с мячом, поднимает голову и отдаёт
        if(prev!=='carry'&&prev!=='feint'&&gap(p)>6&&coin(p,4)<.6){
          const l=len||1,f={x:clamp(p.x+(to.x-p.x)/l*1.6,2,66),y:clamp(p.y+up*2.4+(to.y-p.y)/l*.6,2,103)};
          if(gap(f)>3.6){step('carry',c,mid(a,b,.3),f);out.push(b);extra+=.5;prev='pass';continue}
        }
      }
      out.push(b);prev=b.kind;
    }
    return out;
  }
  // Чем обычно кончается каждый вариант: эту же атаку проигрываем много раз на копии, настоящий матч и его случайность не трогаем.
  // ответ: { вариант: [шанс гола, шанс потерять мяч без удара] }
  function guess(E,M,s,L,o,attack,defend,call,keys,N=100){
    const F=JSON.stringify({...L.field11,ask:false,est:null}),out={};let q=(L.min+1)*7919;const r=()=>((q=Math.imul(q,1664525)+1013904223>>>0)/4294967296);
    for(const k of keys){
      let g=0,l=0;
      for(let n=0;n<N;n++){
        const c={...L,sc:[...L.sc],hand:0,try9:1,field11:JSON.parse(F)};c.field11.order=k;cache.set(c,cache.get(L));
        const ev=minute(E,M,s,c,o,r,attack,defend,call,false);
        if(ev.some(e=>!e.side&&e.k==='goal'))g++;else if(!ev.some(e=>!e.side)&&c.field11.ball>10)l++;
      }
      out[k]=[g/N,l/N];
    }
    return out;
  }
  function minute(E,M,s,L,o,r,attack,defend,call,record,add=0){
    const A=lineup(E,M,s,L,o), lists=[0,1].map(sd=>A.map((a,i)=>a.sd===sd&&!a.off?i:-1).filter(i=>i>=0));
    const S=L.field11||(L.field11={stats:[0,1].map(()=>({passes:0,ok:0,wide:0,take:0,shots:0,xg:0,blocks:0})),lastAsk:-6});
    if(!S.pos || L.min===46 || L.min===91 || L.min===106 || S.restart)reset(S,A,L.min===46||L.min===106?1:S.restart?S.next:0);
    // пенальти пробили: забили — мяч в центр, нет — у вратаря
    if(S.pen&&!L.try9){const q=S.pen;S.pen=null;reset(S,A,1-q.sd);if(L.sc[q.sd]===q.n)S.gk=1-q.sd}
    const P=S.pos,frames=[],out=[],skill=(i,k)=>clamp(A[i][k]+A[i].mod,15,99);
    // Кто уже бил, того держат плотнее: мяч чаще получает кто-то другой.
    const shots=S.by||(S.by={}),feeds=S.fd||(S.fd={}),marked=i=>Math.min(18,(shots[i]||0)*4.5+A[i].hot*HG); // hot: доля голов сверх обычной, fed: то же с передачами
    // Характер по навыкам, а не по фамилии (модель ChatGPT, choose): быстрый и техничный тащит сам, плеймейкер ищет передачу за спину, бомбардир бьёт, а не отдаёт.
    const solo=(i,room)=>clamp((skill(i,'run')*.45+skill(i,'drib')*.35+room*12-18*(1-room)-skill(i,'pass')*.72-16*(1-room)-1)/170,-.05,.08);
    const nine=i=>clamp((skill(i,'shot')-skill(i,'pass'))/240,-.05,.05), maker=i=>clamp((skill(i,'pass')-72)*.07,-1,1.4);
    // Счёт и время (замер Codex по Евро-2024): кто уступает, после 60-й чаще навешивает и рискует, кто ведёт, бережёт мяч и глубину.
    const push=sd=>{const m=L.sc[1-sd]-L.sc[sd],u=clamp((L.min-60)/20,0,1)*Math.sign(m);return sd?u:call==='go'||call==='hold'?0:u*.5};
    // Никто не пробегает за один отрезок больше, чем успел бы человек: спринт около 8 м/с, быстрые до 9.
    let was=null,wb=-1;
    const snap=(kind='hold',point=null)=>{
      if(was){
        const q=point||P[S.ball],d=dist(q,was[wb]),T=kind==='carry'?.26+d*.133:kind==='tackle'?.52:kind==='block'?.62:kind==='cross'?.42+Math.max(.33,d*.05):kind==='pass'||kind==='intercept'?.34+Math.max(.33,d*(d>26?.043:.053)):.3+Math.max(.3,d*.033);
        for(let i=0;i<22;i++){if(A[i].off||i===S.ball||i===wb||!A[i].i&&point)continue;const v=P[i],u=was[i],m=dist(v,u),mx=T*(7.2+(skill(i,'run')-60)*.045);if(m>mx){v.x=u.x+(v.x-u.x)*mx/m;v.y=u.y+(v.y-u.y)*mx/m}}
      }
      // путь мяча нашей атаки: пригодится, чтобы показать гол сезона
      if(!A[S.ball].sd&&!point){const w=S.wy||(S.wy=[]),l=w[w.length-1],q=P[S.ball];if(l&&l[0]===S.ball){l[1]=q.x;l[2]=q.y}else{w.push([S.ball,q.x,q.y]);if(w.length>6)w.shift()}}else if(A[S.ball].sd)S.wy=[];
      was=P.map(v=>({x:v.x,y:v.y}));wb=S.ball;
      if(record)frames.push({kind,ball:S.ball,point:point||{...P[S.ball]},p:P.map((v,i)=>A[i].off?null:[v.x,v.y])})};
    function turnover(i){S.tr=2;S.tn=2;S.prev=-1;S.run=[];S.ball=i;S.stats[A[i].sd].take++;S.stats[A[i].sd].wv=(S.stats[A[i].sd].wv|0)+1}
    if(S.corner!=null){
      const team=S.corner, taker=lists[team].slice(1).sort((a,b)=>skill(b,'pass')+(A[b].y>40?12:0)-A[b].fed*160-skill(a,'pass')-(A[a].y>40?12:0)+A[a].fed*160)[0];
      const wing=P[S.ball].x>34?1:67;
      P[taker]={x:wing,y:local(team,104)};S.ball=taker;S.prev=-1;S.run=[];
      for(const sd of [0,1])lists[sd].slice(1).sort((a,b)=>skill(b,'head')-skill(a,'head')).slice(0,5).forEach((i,j)=>{
        if(i!==taker)P[i]={x:23+j*5.4+(sd===team?1.6:0),y:local(team,sd===team?92+j%2*4:95+j%2*4)};
      });
    }
    if(A[S.ball].off){S.order='';turnover(pressure(P,lists[A[S.ball].sd],P[S.ball]).j)}
    // Ближняя восьмёрка открывается по диагонали внутрь, опорный страхует глубже в другом коридоре, крайний защитник
    // подстраховывает сзади, отдавший пас бежит под стенку, если за ним есть страховка. Дальний край остаётся широким.
    const lap=(i,sd,z)=>z>42&&(i+(S.stats[sd].wv|0))%5<3; // чья очередь забегать
    function support(b,sd,p,z,line,pivot){
      const ours=lists[sd],bx=p.x-34,d=Math.abs(bx)>7?-Math.sign(bx):0,out={},q=S.sp&&S.sp.sd===sd?S.sp:null;
      const free=ours.filter(i=>i!==b&&A[i].i&&i!==pivot&&A[i].y>30&&!(Math.abs(A[i].x-34)>16&&(A[i].y>50||(A[i].x-34)*bx<0&&Math.abs(bx)>7)));
      const by=i=>dist(P[i],p)+(A[i].y>65?6:0);
      let one=q&&q.age<1&&q.one!==b&&free.includes(q.one)&&dist(P[q.one],p)<24?q.one:-1;const age=one>=0?q.age+1:0;
      if(one<0)one=free.slice().sort((a,c)=>by(a)-by(c))[0];
      const up=y=>Math.min(line-.6,y),side=i=>d||(P[i].x>=p.x?1:-1);
      if(one!==undefined)out[one]=z>74?[34+(p.x-34)*.35+side(one)*3,up(Math.max(84,Math.min(92,z+5)))]:[p.x+side(one)*8,up(z+(z<40?8:6))];
      if(pivot!==undefined&&pivot!==b){const s9=d||(one!==undefined?-side(one):1);out[pivot]=z<40?[p.x+s9*(d?11:7),z+(d?3:9)]:[p.x+s9*(d?10:7),z-8]}
      const same=i=>(A[i].x-34)*bx>0&&Math.abs(A[i].x-34)>16;
      if(Math.abs(bx)>13&&z>30)for(const i of ours){if(i===b||i===one||i===pivot||!same(i))continue;
        if(A[i].y===24&&A[b].y>24){if(!lap(i,sd,z))out[i]=[p.x+(d||1)*2,Math.max(12,z-11)]}
        else if(A[b].y===24&&A[i].y>42&&z<72)out[i]=[p.x-(d||1)*1.5,up(z+12)]}
      const w=S.prev;
      if(w>=0&&w!==b&&w!==one&&w!==pivot&&A[w].sd===sd&&!A[w].off&&A[w].y>30&&z>38&&z<84&&dist(P[w],p)<20)out[w]=[p.x+(d||(P[w].x>p.x?1:-1))*7,up(z+9)];
      S.sp={sd,one,age};return out;
    }
    // Где кому стоять. С мячом: защитники расходятся, крайние поднимаются по ходу атаки, опорный рядом, вингеры держат ширину.
    // Без мяча: компактный блок, высокий только при прессинге. free — поставить сразу (удар от ворот).
    function arrange(b,{sd,p,z,line,tac,plan,call,press,pace},free){
      const theirs=lists[1-sd],near=pressure(P,theirs,p),rows=[0,1].map(q=>A.filter(a=>a.sd===q&&a.y===24).length);
      const mids=lists[sd].filter(i=>i!==b&&A[i].y>30&&A[i].y<65).sort((a,c)=>A[a].y-A[c].y||Math.abs(A[a].x-34)-Math.abs(A[c].x-34)),pivot=mids[0];
      const wave=S.stats[sd].wv|0; // номер атаки: кто сейчас открывается, а кто оттягивает
      const low=clamp(z*.68+3,13,56),high=clamp(z*.52+43,47,line-.4),bx=p.x-34;
      // Поддержка мяча (замер Codex: у игрока с мячом часто нет никого рядом). Роли держатся хотя бы одно действие.
      const help=free?{}:support(b,sd,p,z,line,pivot);
      // Кто при обороне остаётся впереди (замер по двум матчам Metrica: самый высокий в 43–47 м от своих ворот): один нападающий, второй чуть ниже.
      const fw=theirs.filter(i=>A[i].y>62&&Math.abs(A[i].x-34)<=16).sort((u,v)=>skill(v,'run')-skill(u,'run')),out9=fw.length?fw:theirs.filter(i=>A[i].y>55).sort((u,v)=>skill(v,'run')-skill(u,'run')).slice(0,1);
      for(let j=0;j<22;j++){
        const a=A[j];if(j===b||a.off)continue;
        const own=a.sd===sd,v=P[j],h=local(a.sd,p.y),w=a.x-34,wing=Math.abs(w)>16,k=clamp((a.y-24)/47,0,1),sg=Math.sign(w)||1;
        let x,y;
        if(!a.i){x=34+bx*.18;y=own?clamp(h*.2,5,12):clamp(h*.13,2.1,10);if(!own&&h<30&&!theirs.some(i=>A[i].i&&local(a.sd,P[i].y)<h-1&&Math.abs(P[i].x-p.x)<8))y=clamp(h*.34,2,6)}
        else if(own){
          x=34+w*1.08+bx*.12;y=low+(high-low)*k;
          if(a.y===24){
            if(wing&&rows[sd]>3){x=34+sg*29;y=low+(z<30?6:z<58?13:21)}
            else if(z<42)x=34+w*(rows[sd]>3?1.6:1.05)+(rows[sd]>3?bx*.12:0);
            else x=34+w*1.2+bx*.2;
          }else if(j===pivot){x=34+bx*.4;y=z<62?z+10:Math.min(y,z-9);if(z<62&&Math.abs(x-p.x)<5)x+=(bx>0?-6:6)}
          else if(a.y<65){y=clamp(y,z<45?z+15:z-14,z<45?z+24:z+20);if(z>62&&a.y>42&&(j+wave)%2)y=Math.min(line-.4,86)}
          else{ if(wing)x=34+sg*26;y=clamp(y+((j+wave)%3-1)*3,0,line-.4);}
          // Крайний защитник своей стороны по очереди забегает за спину вингеру и навешивает от лицевой.
          if(a.y===24&&wing&&rows[sd]>3&&w*bx>-40&&lap(j,sd,z)){x=34+sg*30;y=Math.min(line-.4,Math.max(y,z+9))}
          if(plan==='side'&&wing){x=34+sg*29;y+=a.y<30?5:3}
          if(plan==='mid'&&a.y>30&&!wing)x+=(34-x)*.2;
          if(tac==='c'&&a.y>46)y+=6;
          // У чужой штрафной: дальний край и нападающие в штрафную, ближний край держит ширину.
          if(z>64&&a.y>42){const far=wing&&sg!==(Math.sign(bx)||1);
            if(a.y>50||far){
              // Нападающий через раз оттягивает защитника на себя, в его зону врываются инсайды и десятка.
              const drop=a.y>65&&!wing&&(wave+j)%2,edge=!wing&&a.y<=65&&(wave+j)%3>0;
              y=line-.4-(drop?8:edge?9:(j%3)*1.6);y=Math.min(y,z>86?97:94);
              if(wing)x=34+sg*(far?7:Math.abs(bx)>15?11:20);else if(drop)x+=(bx>0?-5:5);
            }}
          if(plan==='far'&&a.y>35&&a.y<65&&z>63)y=78;
          if(!sd)y+=(call==='go'?6:call==='hold'?-6:0)+E.TK[E.tkOf(s)][5];
          y+=push(sd)*(a.y===24?(wing&&sg>0?6:1):4);
          if(a.i&&j!==pivot){if(z<80)x=34+(x-34)*a.rw;y+=a.ry}
          if(help[j])[x,y]=help[j];
          y=clamp(y,8,Math.min(99,line-.4));
        }else{
          const lo=clamp(h*.57-1,6,47)+(press?4:0),deep=h<32?21:27,up9=out9.indexOf(j);
          x=34+w*.72+bx*.34;y=lo+deep*k+push(a.sd)*(a.y===24?3:6);
          if(up9>=0&&h<62){const c9=a.sd?o.real==='c':L.tac==='c';y=(up9?27:38)+h*.33+(c9?4:0);x=34+w*.5-bx*(up9?-.2:.25)}
          else if(wing&&a.y>55&&h<40)y=Math.min(y,Math.max(lo+10,h+3));
          else if(h<62&&k>.3)y=Math.min(y,Math.max(lo+5,h-1));
          if(a.sd&&o.read11==='side')x+=(x-34)*.17;
          if(a.sd&&o.read11==='mid')x+=(34-x)*.18;
          if(a.sd&&o.read11==='far'&&a.y>35&&h<36)y=Math.max(y,20);
          // Свой защитник держит ближайшего нападающего, стоя ближе к воротам.
          if(h<45&&k<.6&&up9<0){let m=-1,md=11;for(const i of lists[sd]){if(i===b)continue;const q=P[i],r9=Math.hypot(q.x-x,local(a.sd,q.y)-y);if(r9<md){md=r9;m=i}}
            if(m>=0){x+=(P[m].x-x)*.5;y=Math.min(y,y+(local(a.sd,P[m].y)-1.6-y)*.5)}}
          // Защитников с мячом у их ворот не накрывают, пока нет прессинга.
          if(j===near.j){const gap=h>72&&!press?6.5:h>52&&!press?3.4:1.8;x=p.x+(34-p.x)*.06;y=h-gap}
          y=clamp(y,4,82);
        }
        if(free){v.x=clamp(x,3,65);v.y=local(a.sd,clamp(y,1.5,102));continue}
        const dx=clamp(x,3,65)-v.x,dy=local(a.sd,clamp(y,1.5,102))-v.y;
        const speed=(j===near.j?5.2:own&&a.y>42&&z>55?RS:6.6)+(own&&z>55?.085:.055)*(skill(j,'run')-70),q=Math.min(.8,speed*(pace||1)/(Math.hypot(dx,dy)||1));
        v.x+=dx*q;v.y+=dy*q;
      }
      return near;
    }
    // Удар от ворот: защитники открываются у штрафной, соперник отходит в свой блок.
    if(S.gk!=null&&S.corner==null&&A[S.ball].sd===S.gk){
      const sd=S.gk,b=lists[sd][0];S.ball=b;P[b]={x:34,y:local(sd,6)};S.tr=0;S.run=[];S.prev=-1;
      const c={sd,p:P[b],z:6,line:52.5,tac:sd?o.real:L.tac,plan:'',call:null,press:(sd?L.tac:o.real)==='p'};
      arrange(b,c,1);arrange(b,c,1);
    }
    S.gk=null;
    snap();
    // концовка: темп выше, в добавленное время играют столько, сколько показал судья
    const steps=4+(L.min>75?1:0)+Math.round(add*ADD),late=clamp((L.min-58)/26,0,1),chase=sd=>{const m=L.sc[1-sd]-L.sc[sd];return 1+late*(m===1?.34:m===2?.6:m>2?.2:m===0?.18:.14)};
    for(let n=0;n<steps;n++){
      const b=S.ball,sd=A[b].sd, theirs=lists[1-sd],ours=lists[sd],p=P[b],z=local(sd,p.y),d=dist(p,{x:34,y:local(sd,105)});
      const plan=!sd?E.way(s):'',tac=sd?o.real:L.tac;
      const st=S.stats[sd];if(S.corner!=null){
        S.corner=null;
        const t={x:24+r()*20,y:local(sd,94+r()*3)};
        const duel=ours.concat(theirs).filter(i=>A[i].i&&i!==b);
        const score=i=>skill(i,'head')*.15-dist(P[i],t)-A[i].hot*18+r()*4;
        const winner=duel.map(i=>[i,score(i)]).sort((a,b)=>b[1]-a[1])[0][0];
        if(A[winner].sd===sd){S.run=[A[b].id];S.prev=b;S.assist=A[b].id;S.ball=winner;S.order='header';st.ok++}
        else turnover(winner);
        st.passes++;S.tr=0;snap('cross');continue;
      }
      let order=S.order||'';S.order='';const want=order.startsWith('pass:')?+order.slice(5):-1;if(want>=0)order='pass';
      const edge=clamp(Math.log(Math.max(.12,sd?defend:attack)/1.32),-1.6,1.3);const strength=edge<0?edge*WEAK:edge*.75; // сильный давит, но не громит в каждом туре
      const press=(sd?L.tac:o.real)==='p'||sd&&call==='press';
      const back=theirs.map(i=>local(sd,P[i].y)).sort((a,b)=>b-a)[1];
      const line=Math.max(52.5,z,back);
      const near=arrange(b,{sd,p,z,line,tac,plan,call,press,pace:(S.lead?PA:1)*(S.tn>0?S.tn===2?.35:.7:1)});S.lead=0;S.tn=Math.max(0,(S.tn||0)-1);
      // Separate overlapping runs without displacing the carrier.
      for(let j=0;j<22;j++)if(!A[j].off)for(let i=0;i<j;i++)if(!A[i].off){
        const u=P[i],v=P[j],dx=u.x-v.x,dy=u.y-v.y;
        if(Math.abs(dx)>5.6||Math.abs(dy)>5.6)continue;
        const l=Math.hypot(dx,dy);if(l>=5.6)continue;
        const w=(5.6-l)*(i===b||j===b?1:.5),sx=l?dx*w/l:w,sy=l?dy*w/l:0;
        if(i!==b){u.x=clamp(u.x+sx,2,66);u.y=clamp(u.y+sy,1,104)}
        if(j!==b){v.x=clamp(v.x-sx,2,66);v.y=clamp(v.y-sy,1,104)}
      }
      const close=pressure(P,theirs,p),room=clamp(close.d/6,0,1);
      const shootable=d<32&&z>72&&Math.abs(p.x-34)<21;
      if(shootable && !sd && !order && L.min<90 && L.min!==45 && L.min-S.lastAsk>=(d<23?13:22) && d>7 && d<AD && S.run.length>=1){
        S.ask=!!L.hand;S.lastAsk=L.min;S.space=Math.round(close.d);
        // кому можно отдать: двое лучших открытых впереди, тренер выбирает по имени
        S.opts=ours.filter(i=>{const v=P[i],u=local(sd,v.y),len=dist(p,v);return i!==b&&A[i].i&&u>62&&u<=line+.2&&len>5&&len<32})
          .map(i=>[i,skill(i,'shot')*.1-dist(P[i],{x:34,y:local(sd,105)})*.25+Math.min(6,pressure(P,theirs,P[i]).d)+Math.min(4,lane(P,theirs,p,P[i]).d)])
          .sort((a,c)=>c[1]-a[1]).slice(0,2).map(q=>q[0]);
        if(L.hand&&!L.try9)S.est=guess(E,M,s,L,o,attack,defend,call,['shoot','carry',...(S.opts.length?S.opts.map(i=>'pass:'+i):['pass'])]);
        snap();break;
      }
      // Чистый выход: впереди только вратарь. Бегущий сближается и бьёт сам, пас вбок остаётся, если партнёр уже у пустого угла.
      const clear=z>62&&Math.abs(p.x-34)<20&&!theirs.some(i=>A[i].i&&local(sd,P[i].y)>z+.5&&Math.abs(P[i].x-p.x-(34-p.x)*.4)<8);
      if(clear&&!order&&d>16&&close.d>1.2&&r()<.8){
        p.y=local(sd,Math.min(93,z+6+skill(b,'run')*.05));p.x+=(34-p.x)*.35;S.tr=0;snap('carry');continue;
      }
      // Нападающий не бьёт из любой позиции: видит партнёра в штрафной и отдаёт под удар.
      const full=A[b].y===24&&Math.abs(A[b].x-34)>16;
      if(!order&&full&&z>74&&r()<.6||shootable&&!order&&A[b].y>65&&d>9&&r()<Math.min(.9,FD-nine(b)+A[b].hot*1.2-A[b].fed*1.6+(shots[b]||0)*.12-(feeds[b]||0)*.3)){
        const mates=ours.filter(i=>{const v=P[i],u=local(sd,v.y);return i!==b&&A[i].i&&A[i].y>30&&u>84&&u<=line+.2&&Math.abs(v.x-34)<15&&dist(p,v)<(full?34:27)});
        const rate=i=>skill(i,'shot')*.1-dist(P[i],{x:34,y:local(sd,105)})*.25+Math.min(6,pressure(P,theirs,P[i]).d)-marked(i)+r()*9;
        const to=mates.map(i=>[i,rate(i)]).sort((a,b)=>b[1]-a[1])[0];
        if(to){
          const cut=lane(P,theirs,p,P[to[0]]);st.passes++;
          if(cut.j>=0&&cut.d<1.5&&r()<.3){turnover(cut.j);snap('intercept');continue}
          S.prev=b;S.assist=A[b].id;S.ball=to[0];S.order='shoot';S.run.push(A[b].id);if(S.run.length>8)S.run.shift();st.ok++;snap('pass');continue;
        }
      }
      // Навес с края: борьба в штрафной, чаще выигрывает защита.
      if(!order&&z>(full?74:80)&&Math.abs(p.x-34)>17&&r()<(full?.75:plan==='side'?.5:.34)*(1+.5*push(sd))*clamp(1+(skill(b,'pass')-70)*.012-A[b].fed*3,.4,1.5)){
        const box=i=>A[i].i&&i!==b&&local(sd,P[i].y)>86&&Math.abs(P[i].x-34)<17,mine=ours.filter(i=>box(i)&&local(sd,P[i].y)<=line+.2);
        if(mine.length>1){
          const t={x:34+(p.x>34?-1:1)*(r()*7-1),y:local(sd,94+r()*4)};
          const win=mine.concat(theirs.filter(box)).map(i=>[i,skill(i,'head')*.15-dist(P[i],t)*.8+(A[i].sd===sd?0:XD)-A[i].hot*18+r()*7]).sort((a,c)=>c[1]-a[1])[0][0];
          st.passes++;
          if(A[win].sd===sd){S.prev=b;S.assist=A[b].id;S.run.push(A[b].id);if(S.run.length>8)S.run.shift();S.ball=win;S.order='header';st.ok++;st.wide++}else turnover(win);
          snap('cross');continue;
        }
      }
      // Фол в штрафной: чем плотнее защитник и чем смелее игрок с мячом, тем вероятнее. Пробьют отдельно
      if(!L.try9&&!S.pen&&close.j>=0&&z>88.5&&Math.abs(p.x-34)<20.2&&L.min<90&&L.min!==45&&r()<PN*(order==='carry'?1.8:order==='header'?.6:1)*clamp(1.35-close.d*.11,.2,1.2)*clamp(1+(skill(b,'drib')-skill(close.j,'tack'))*.02,.5,1.7)){
        S.pen={sd,n:L.sc[sd]};S.corner=null;S.run=[];S.order='';st.shots++;st.xg+=.76;snap('tackle');break;
      }
      const shoot=shootable&&(order==='shoot'||order==='header'||(!order && (d<12||r()<clamp(SH0-(d-12)*SH1+room*.1+(plan==='far'?.3:0)+(tac==='c'?.03:0),0,.96))));
      if(shoot){
        const gk=theirs[0],goalY=local(sd,105),target={x:34+(r()-.5)*7.1,y:goalY};
        const block=lane(P,theirs.slice(1),p,target);
        const quick=S.quick;S.quick=0; // удар сразу после точного паса: закрыть его труднее
        if(block.j>=0 && block.d<1.6 && r()<(.55-block.d*.2)*(quick?.55:1)){
          st.blocks++;turnover(block.j);snap('block');
          if(r()<.2){S.corner=sd;S.run=[];break}
          continue;
        }
        const angle=clamp((105-z)/Math.max(d,1),.18,1);
        const finish=order==='header' ? skill(b,'head') : skill(b,'shot')*.75+skill(b,'drib')*.25;
        const keeper=A[gk].i?30:skill(gk,'keep');
        // насколько вратарю тянуться: расстояние от него до линии удара
        const gx=target.x-p.x,gy=goalY-p.y,gn=gx*gx+gy*gy||1,gf=clamp(((P[gk].x-p.x)*gx+(P[gk].y-p.y)*gy)/gn,0,1),reach=Math.hypot(P[gk].x-p.x-gx*gf,P[gk].y-p.y-gy*gf);
        const acc=clamp(.72-d*.014+(finish-70)*.005+room*.12-(1-angle)*.25,.14,.95);
        const beat=Math.min(.9,chase(sd)*(sd?BT:BT*OWN)*clamp((.65-.021*d-Math.max(0,d-15)*FAR)*angle+clamp((finish-keeper)*.006,-.1,.07)+strength*ST+room*.08+(quick?.06:0)+clamp((reach-1.7)*.05,-.07,.14),.05,.91));
        // Везение выравнивается: кто создал много и не забил, тому в следующий раз повезёт чаще; кто забил с полумомента, тому реже. xG показываем без поправки
        const luck=clamp(1+(st.xg-L.sc[sd]+clamp(((s.lk9||[])[sd]||0)*.22,-1.2,1.2))*LK,.6,1.9); // s.lk9 — сколько голов недобрали за сезон мы и соперники
        const k=r()>acc*Math.min(1.12,Math.sqrt(luck))?'miss':r()<Math.min(.94,beat*luck)?'goal':'save';
        const e={side:sd,k,min:L.min,who:sd?null:A[b].id,distance:Math.round(d),xg:+(acc*beat).toFixed(3),at:[Math.round(sd?68-p.x:p.x),Math.round(z)],build:S.run.slice(-8)};
        if(sd)e.f=A[b].i;
        if(!sd&&S.prev>=0&&S.prev!==b&&!A[S.prev].off&&A[S.prev].id===S.assist&&r()<.76){e.as=S.assist;if(k==='goal')feeds[S.prev]=(feeds[S.prev]||0)+1}
        st.shots++;st.xg+=e.xg;shots[b]=(shots[b]||0)+1;out.push(e);
        if(k==='miss'){const post=r()<.05;if(post)e.post=1;target.x=34+(target.x>34?1:-1)*(post?3.7:4.3+r()*4)}
        P[gk].x=34+(target.x-34)*(k==='goal'?.48:k==='save'?.92:.32);P[gk].y=local(sd,103);
        if(k==='save')Object.assign(target,P[gk]);else target.y=local(sd,106);
        if(k==='goal'&&!sd){const w=(S.wy||[]).filter(v=>v[0]!==b).slice(-5);e.tr=w.map(v=>[Math.round(v[1]),Math.round(v[2])]).concat([[Math.round(p.x),Math.round(p.y)],[Math.round(target.x),105]])}
        snap(k,target);
        if(k==='goal'){L.sc[sd]++;S.gk=null;S.restart=true;S.next=1-sd}
        else if(k==='miss'){S.gk=1-sd;turnover(gk)}
        else if(r()<clamp(.7+(keeper-75)*.008-(finish-70)*.004-(d<11?.1:0),.3,.9)){if(r()<.55)S.gk=1-sd;turnover(gk)} // поймал
        else if(r()<.6){e.c1=1;S.corner=sd;S.prev=-1;S.run=[]} // отбил за лицевую
        else{ // отбил в поле: мяч у того, кто ближе к отскоку
          const drop={x:clamp(target.x+(target.x>=34?1:-1)*(2+r()*6),6,62),y:local(sd,96-r()*7)};
          const first=ours.concat(theirs).filter(i=>A[i].i).map(i=>[i,dist(P[i],drop)-(A[i].sd===sd?0:.8)-skill(i,'run')*.02+r()*2.5]).sort((a,c)=>a[1]-c[1])[0][0];
          Object.assign(P[first],drop);e.reb=1;
          if(A[first].sd===sd){S.ball=first;S.prev=-1;S.run=[];S.order=dist(drop,{x:34,y:goalY})<17?'shoot':''}else turnover(first);
        }
        break;
      }
      // Пас на ход за спину последнему защитнику: бегущий уходит в штрафную или к лицевой.
      const through=(i,u)=>A[i].y>42&&u>line-5&&z>48&&z<u-5&&u<93;
      let best=-Infinity,to=-1,path;
      for(const i of ours){
        if(i===b||(!A[i].i&&z>34))continue;
        const v=P[i],u=local(sd,v.y),gain=u-z,len=dist(p,v);
        if(u>line+.2||len<4||len>44)continue;
        const cut=lane(P,theirs,p,v),gap=pressure(P,theirs,v).d,w=Math.abs(v.x-34);
        const bias=plan==='side'?clamp((w-14)*.29,-3,4):plan==='mid'?clamp((14-w)*.15,-3,3):plan==='far'&&u>70&&u<85&&w<17?6:0;
        // У своих ворот мяч ходит спокойно и коротко, в центре ищут край и щель, у чужих играют остро. Отобрали мяч — сразу вперёд.
        const fast=S.tr>0?(tac==='c'?.62:.38):0,go=Math.max(fast,(z<38?G1:z<66?G2:G3)*(tac==='c'?1.4:tac==='k'?.95:1.05)*(1+.18*push(sd))*(1+Math.min(8,S.run.length)*.09));
        const ideal=fast?18:z<38?13:15,wide=Math.abs(v.x-p.x)>24&&gap>7?2.4:0;
        const value=clamp(gain,-20,23)*go+Math.min(gap,9)*.62
          -Math.abs(len-ideal)*.26-Math.max(0,len-24)*(fast?.18:.42)-Math.max(0,3.2-cut.d)*2.9
          +bias+wide+(z>26&&z<82&&w>16&&gap>3?WD:0)+(through(i,u)?TB+maker(b)+(tac==='c'?2:0):0)+(u>84&&w<15?BX:0)-(A[i].i?0:4.5)-(z>66&&gain<-14?3:0)+(A[i].y===24&&w>16&&u>64?LP:0)-marked(i)-(feeds[i]||0)*4-(z>48?A[i].fed*HA:0)-(i===S.prev?4.5:0)+Math.max(0,len-18)*(skill(b,'pass')-72)*.012+r()*5;
        if(value>best){best=value;to=i;path=cut}
      }
      const named=want>=0&&want!==b&&A[want]&&!A[want].off&&A[want].sd===sd;if(named){to=want;path=lane(P,theirs,p,P[to])}
      if(order==='carry'||to<0||(!order&&A[b].i&&z<94&&r()<(z<38?.04:.12)+room*.13+(skill(b,'drib')-70)*.002+solo(b,room))){
        if(close.d<(order?8:4)&&r()<clamp(.43+(skill(close.j,'tack')-skill(b,'drib'))*.008-strength*.06,.08,.85)*(order?clamp(1.3-close.d*.09,.4,1):1)){ // обводка по приказу: чем ближе соперник, тем опаснее
          turnover(close.j);snap('tackle');continue;
        }
        p.y=local(sd,Math.min(99,z+3.5+skill(b,'run')*.045));p.x+=(34-p.x)*(z>74?.22:.06);S.tr=Math.max(0,(S.tr||0)-1);snap('carry');continue;
      }
      S.tr=Math.max(0,(S.tr||0)-1);
      const len=dist(p,P[to]),behind=through(to,local(sd,P[to].y)),risk=clamp(RK+.02*Math.max(0,push(sd))+(z>70?.035:0)+(behind?TR:0)+Math.max(0,len-15)*.006+Math.max(0,3.8-path.d)*.084+
        (1-room)*.074+(press?.033:0)-(named?.06:0)+(skill(close.j,'tack')-skill(b,'pass'))*.0035-strength*(ST-.022),.028,.75);
      st.passes++;
      if(r()<risk){turnover(path.j>=0&&path.d<4?path.j:pressure(P,theirs,P[to]).j);snap('intercept')}
      else{S.prev=b;S.assist=A[b].id;S.ball=to;S.run.push(A[b].id);if(S.run.length>8)S.run.shift();st.ok++;if(Math.abs(P[to].x-34)>17)st.wide++;
        if(behind){const q=P[to],u=local(sd,q.y);q.y=local(sd,Math.min(96,u+7+skill(to,'run')*.03));if(Math.abs(q.x-34)<18)q.x+=(34-q.x)*.2}
        if(named){const u=local(sd,P[to].y);if(u>72&&dist(P[to],{x:34,y:local(sd,105)})<30&&Math.abs(P[to].x-34)<21){S.order='shoot';S.quick=1}}
        // Пока мяч летит, обе команды уже смещаются к тому, кто его примет.
        const w=P[to],u=local(sd,w.y);arrange(to,{sd,p:w,z:u,line:Math.max(52.5,u,theirs.map(i=>local(sd,P[i].y)).sort((a,c)=>c-a)[1]),tac,plan,call,press,pace:PB});S.lead=1;
        snap('pass')}
    }
    if(record)tapes.set(L,rich(frames));
    return out;
  }
  return {minute,tape:L=>tapes.get(L)};
})();
if(typeof module!=='undefined')module.exports=CareerField;
