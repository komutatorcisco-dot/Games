// Coordinate engine for club matches. One simulation clock, no dependency on RAF.
// 68 x 105 m, team 0 attacks towards increasing y. Only compact state enters saves.
'use strict';
const CareerField = (()=>{
  const clamp=(n,l,h)=>Math.max(l,Math.min(h,n)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const local=(s,y)=>s?105-y:y, slot=(s,i)=>s*11+i;
  const tapes=new WeakMap(), cache=new WeakMap();
  function shape(f){
    const rows=f.split('-').map(Number), result=[[34,4]];
    rows.forEach((n,j)=>{for(let i=0;i<n;i++)result.push([34+(i-(n-1)/2)*(n>4?13:n>3?16:n===3?19:16),24+j*47/(rows.length-1)])});
    return result;
  }
  function lineup(E,M,s,L,o){
    const key=[s.xi.join(),s.fm,o.t,(L.fx||[]).length,(L.fb||[]).join(),E.offL(L).join()].join('|');
    let data=cache.get(L);
    if(!data || data.key!==key){
      const rival=E.foeXI(s,o.t,o.r), gone=E.offL(L);
      const all=[s.fm,E.fmOf(s,o.t)].flatMap((f,sd)=>shape(f).map(([x,y],i)=>{
        const sub=sd&&(L.fx||[]).find(q=>q.o===i);
        const info=rival[i],p=sd?E.W.P.get(sub?sub.k:info[0]):E.by(s,s.xi[i]);
        const rating=sd?(sub&&p?p.r:info[5]||o.r):p?p.r:55;
        const val=k=>p && ['GK','DF','MF','FW'].includes(p.p)?M.val(p,k)+rating-p.r:rating;
        return {sd,i,id:sd?i:s.xi[i],x:sd?68-x:x,y,off:sd?(L.fb||[]).includes(i):gone.includes(s.xi[i])||!p,
          rating,pass:val('pass'),run:val('run'),drib:val('drib'),tack:val('tack'),head:val('head'),shot:val('far'),keep:val('gk')};
      }));
      data={key,all};cache.set(L,data);
    }
    for(const a of data.all){
      const p=!a.sd&&E.by(s,a.id);
      const started=p?(L.mi||{})[a.id]||0:((L.fx||[]).find(v=>v.o===a.i)||{}).m||0;
      a.mod=(p?E.eff(p)-p.r-(p.gb||0):0)-Math.max(0,L.min-started-50)*.115;
    }
    return data.all;
  }
  function reset(S,A,sd){
    S.pos=A.map(a=>({x:a.x,y:local(a.sd,Math.min(49,a.y*.69))}));
    S.ball=slot(sd,A.filter(a=>a.sd===sd&&!a.off).pop().i);
    S.pos[S.ball]={x:34,y:52.5}; S.run=[];S.prev=-1;S.restart=false;S.corner=null;S.order='';S.ask=false;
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
  function minute(E,M,s,L,o,r,attack,defend,call,record){
    const A=lineup(E,M,s,L,o), lists=[0,1].map(sd=>A.map((a,i)=>a.sd===sd&&!a.off?i:-1).filter(i=>i>=0));
    const S=L.field11||(L.field11={stats:[0,1].map(()=>({passes:0,ok:0,wide:0,take:0,shots:0,xg:0,blocks:0})),lastAsk:-6});
    if(!S.pos || L.min===46 || L.min===91 || L.min===106 || S.restart)reset(S,A,L.min===46||L.min===106?1:S.restart?S.next:0);
    const P=S.pos,frames=[],out=[],skill=(i,k)=>clamp(A[i][k]+A[i].mod,15,99);
    // Кто уже бил, того держат плотнее: мяч чаще получает кто-то другой.
    const shots=S.by||(S.by={}),feeds=S.fd||(S.fd={}),marked=i=>Math.min(18,(shots[i]||0)*4.5);
    const snap=(kind='hold',point=null)=>{if(record)frames.push({kind,ball:S.ball,point:point||{...P[S.ball]},p:P.map((v,i)=>A[i].off?null:[v.x,v.y])})};
    function turnover(i){S.prev=-1;S.run=[];S.ball=i;S.stats[A[i].sd].take++}
    if(S.corner!=null){
      const team=S.corner, taker=lists[team].slice(1).sort((a,b)=>skill(b,'pass')+(A[b].y>40?12:0)-skill(a,'pass')-(A[a].y>40?12:0))[0];
      const wing=P[S.ball].x>34?1:67;
      P[taker]={x:wing,y:local(team,104)};S.ball=taker;S.prev=-1;S.run=[];
      for(const sd of [0,1])lists[sd].slice(1).sort((a,b)=>skill(b,'head')-skill(a,'head')).slice(0,5).forEach((i,j)=>{
        if(i!==taker)P[i]={x:23+j*5.4+(sd===team?1.6:0),y:local(team,sd===team?92+j%2*4:95+j%2*4)};
      });
    }
    if(A[S.ball].off){S.order='';turnover(pressure(P,lists[A[S.ball].sd],P[S.ball]).j)}
    snap();
    const steps=3+(r()<.52?1:0);
    for(let n=0;n<steps;n++){
      const b=S.ball,sd=A[b].sd, theirs=lists[1-sd],ours=lists[sd],p=P[b],z=local(sd,p.y),d=dist(p,{x:34,y:local(sd,105)});
      const plan=!sd&&!s.nat&&s.lf&&s.lf.pl?s.lf.pl.k:'',tac=sd?o.real:L.tac;
      const st=S.stats[sd];if(S.corner!=null){
        S.corner=null;
        const t={x:24+r()*20,y:local(sd,94+r()*3)};
        const duel=ours.concat(theirs).filter(i=>A[i].i&&i!==b);
        const score=i=>skill(i,'head')*.15-dist(P[i],t)+r()*4;
        const winner=duel.map(i=>[i,score(i)]).sort((a,b)=>b[1]-a[1])[0][0];
        if(A[winner].sd===sd){S.run=[A[b].id];S.prev=b;S.assist=A[b].id;S.ball=winner;S.order='header';st.ok++}
        else turnover(winner);
        st.passes++;snap('cross');continue;
      }
      let order=S.order||'';S.order='';const want=order.startsWith('pass:')?+order.slice(5):-1;if(want>=0)order='pass';const near=pressure(P,theirs,p);
      const strength=clamp(Math.log(Math.max(.12,sd?defend:attack)/1.32),-1.6,1.3);
      const press=(sd?L.tac:o.real)==='p'||sd&&call==='press';
      const back=theirs.map(i=>local(sd,P[i].y)).sort((a,b)=>b-a)[1];
      const line=Math.max(52.5,z,back);
      // The nearest defender closes down. The rest stagger cover, pivot and wide runs.
      for(let j=0;j<22;j++){
        const a=A[j];if(j===b||a.off)continue;
        const own=a.sd===sd, v=P[j], h=local(a.sd,p.y), wing=Math.abs(a.x-34)>16;
        let x=a.x,y=a.y+(h-48)*.53+(own?7:-6);
        if(!a.i){x=34+(p.x-34)*.21;y=clamp(h*.13,2.1,10)}
        else if(own){
          if(tac==='c' && a.y>46)y+=8;
          if(plan==='side'&&wing){x=34+Math.sign(x-34)*29;y+=a.y<30?11:3}
          if(plan==='mid'&&a.y>30&&!wing)x+=(34-x)*.18;
          if(plan==='far'&&a.y>35&&a.y<65&&h>63)y=78+(skill(j,'shot')-68)*.12;
          if(!sd)y+=call==='go'?7:call==='hold'?-6:0;
          if(a.y<30&&!wing)y=Math.min(y,h-5);
          if(a.y>30&&a.y<65&&h<42)y=Math.min(y,h+13);
          y=clamp(y+((j+S.stats[sd].ok)%3-1)*3,8,Math.min(99,line-.4));
          // Вторая линия подключается к атаке: инсайды и десятка входят в штрафную, а не ждут за спиной у нападающего.
          if(h>60&&a.y>42&&a.y<=65)y=Math.min(line-.4,Math.max(y,78+((j+S.stats[sd].ok)%3)*5));
          if(h>66&&a.y>42&&wing)x+=(34-x)*.42;
        }else{
          x=34+(a.x-34)*.74+(p.x-34)*.31;
          y=clamp(y+(press?6:0),6,79);
          if(a.sd&&o.read11==='side')x+=(x-34)*.17;
          if(a.sd&&o.read11==='mid')x+=(34-x)*.18;
          if(a.sd&&o.read11==='far'&&a.y>35&&h<36)y=24;
          if(j===near.j){x=p.x;y=h-1.8}
        }
        const dx=clamp(x,3,65)-v.x,dy=local(a.sd,clamp(y,1.5,102))-v.y;
        const speed=(j===near.j?4.7:6.8)+.055*(skill(j,'run')-70);
        const t=Math.min(.76,speed/(Math.hypot(dx,dy)||1));
        v.x+=dx*t;v.y+=dy*t;
      }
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
      if(shootable && !sd && !order && L.min<90 && L.min!==45 && L.min-S.lastAsk>=(d<23?13:22) && d>7 && S.run.length>=1){
        S.ask=!!L.hand;S.lastAsk=L.min;S.space=Math.round(close.d);
        // кому можно отдать: двое лучших открытых впереди, тренер выбирает по имени
        S.opts=ours.filter(i=>{const v=P[i],u=local(sd,v.y),len=dist(p,v);return i!==b&&A[i].i&&u>62&&u<=line+.2&&len>5&&len<32})
          .map(i=>[i,skill(i,'shot')*.1-dist(P[i],{x:34,y:local(sd,105)})*.25+Math.min(6,pressure(P,theirs,P[i]).d)+Math.min(4,lane(P,theirs,p,P[i]).d)])
          .sort((a,c)=>c[1]-a[1]).slice(0,2).map(q=>q[0]);
        snap();break;
      }
      // Нападающий не бьёт из любой позиции: видит партнёра в штрафной и отдаёт под удар.
      if(shootable&&!order&&A[b].y>65&&d>6&&r()<Math.min(.9,.6+(shots[b]||0)*.12-(feeds[b]||0)*.3)){
        const mates=ours.filter(i=>{const v=P[i],u=local(sd,v.y);return i!==b&&A[i].i&&A[i].y>30&&u>76&&u<=line+.2&&Math.abs(v.x-34)<20&&dist(p,v)<24});
        const rate=i=>skill(i,'shot')*.1-dist(P[i],{x:34,y:local(sd,105)})*.25+Math.min(6,pressure(P,theirs,P[i]).d)-marked(i)+r()*9;
        const to=mates.map(i=>[i,rate(i)]).sort((a,b)=>b[1]-a[1])[0];
        if(to){
          const cut=lane(P,theirs,p,P[to[0]]);st.passes++;
          if(cut.j>=0&&cut.d<1.5&&r()<.3){turnover(cut.j);snap('intercept');continue}
          S.prev=b;S.assist=A[b].id;S.ball=to[0];S.order='shoot';S.run.push(A[b].id);if(S.run.length>8)S.run.shift();st.ok++;snap('pass');continue;
        }
      }
      const shoot=shootable&&(order==='shoot'||order==='header'||(!order && (d<13||r()<clamp(.76-(d-12)*.035-Math.max(0,d-21)*(plan==='far'?.01:.035)+room*.14+(plan==='far'?.31:0),0,.96))));
      if(shoot){
        const gk=theirs[0],goalY=local(sd,105),target={x:34+(r()-.5)*7.1,y:goalY};
        const block=lane(P,theirs.slice(1),p,target);
        if(block.j>=0 && block.d<1.6 && r()<.72-block.d*.28){
          st.blocks++;turnover(block.j);snap('block');continue;
        }
        const angle=clamp((105-z)/Math.max(d,1),.18,1);
        const finish=order==='header' ? skill(b,'head') : skill(b,'shot')*.75+skill(b,'drib')*.25;
        const keeper=A[gk].i?30:skill(gk,'keep');
        const acc=clamp(.72-d*.014+(finish-70)*.005+room*.12-(1-angle)*.25,.14,.95);
        const beat=.94*clamp((.65-.021*d)*angle+(finish-keeper)*.006+strength*.07+room*.08,.05,.91);
        const k=r()>acc?'miss':r()<beat?'goal':'save';
        const e={side:sd,k,min:L.min,who:sd?null:A[b].id,distance:Math.round(d),xg:+(acc*beat).toFixed(3),build:S.run.slice(-8)};
        if(sd)e.f=A[b].i;
        if(!sd&&S.prev>=0&&S.prev!==b&&!A[S.prev].off&&A[S.prev].id===S.assist){e.as=S.assist;if(k==='goal')feeds[S.prev]=(feeds[S.prev]||0)+1}
        st.shots++;st.xg+=e.xg;shots[b]=(shots[b]||0)+1;out.push(e);
        if(k==='miss')target.x=34+(target.x>34?1:-1)*(4.3+r()*4);
        P[gk].x=34+(target.x-34)*(k==='goal'?.48:k==='save'?.92:.32);P[gk].y=local(sd,103);
        if(k==='save')Object.assign(target,P[gk]);else target.y=local(sd,106);
        snap(k,target);
        if(k==='goal'){L.sc[sd]++;S.restart=true;S.next=1-sd}
        else if(k==='save'&&r()<.32){e.c1=1;S.corner=sd;S.prev=-1;S.run=[]}
        else turnover(gk);
        break;
      }
      let best=-Infinity,to=-1,path;
      for(const i of ours){
        if(i===b||(!A[i].i&&z>31))continue;
        const v=P[i],u=local(sd,v.y),gain=u-z,len=dist(p,v);
        if(u>line+.2||len<4||len>44)continue;
        const cut=lane(P,theirs,p,v),gap=pressure(P,theirs,v).d,w=Math.abs(v.x-34);
        const bias=plan==='side'?clamp((w-14)*.29,-3,4):plan==='mid'?clamp((14-w)*.15,-3,3):plan==='far'&&u>70&&u<85&&w<17?6:0;
        const value=clamp(gain,-20,23)*(tac==='c'?.58:tac==='k'?.32:.44)+Math.min(gap,9)*.69
          -Math.abs(len-(tac==='k'?12:17))*.32-Math.max(0,3-cut.d)*2.65
          +bias+(u>82&&w<15?8:0)-marked(i)-(feeds[i]||0)*4-(i===S.prev?4:0)+r()*7;
        if(value>best){best=value;to=i;path=cut}
      }
      const named=want>=0&&want!==b&&A[want]&&!A[want].off&&A[want].sd===sd;if(named){to=want;path=lane(P,theirs,p,P[to])}
      if(order==='carry'||to<0||(!order&&A[b].i&&z<94&&r()<.16+room*.14+(skill(b,'drib')-70)*.004)){
        if(close.d<4&&r()<clamp(.43+(skill(close.j,'tack')-skill(b,'drib'))*.008-strength*.06,.08,.85)){
          turnover(close.j);snap('tackle');continue;
        }
        p.y=local(sd,Math.min(99,z+4+skill(b,'run')*.045));p.x+=(34-p.x)*.21;snap('carry');continue;
      }
      const len=dist(p,P[to]),risk=clamp(.059+Math.max(0,len-15)*.006+Math.max(0,3.8-path.d)*.084+
        (1-room)*.074+(press?.033:0)+(skill(close.j,'tack')-skill(b,'pass'))*.0035-strength*.048,.028,.75);
      st.passes++;
      if(r()<risk){turnover(path.j>=0&&path.d<4?path.j:pressure(P,theirs,P[to]).j);snap('intercept')}
      else{S.prev=b;S.assist=A[b].id;S.ball=to;S.run.push(A[b].id);if(S.run.length>8)S.run.shift();st.ok++;if(Math.abs(P[to].x-34)>17)st.wide++;
        if(named){const u=local(sd,P[to].y);if(u>72&&dist(P[to],{x:34,y:local(sd,105)})<30&&Math.abs(P[to].x-34)<21)S.order='shoot'}
        snap('pass')}
    }
    if(record)tapes.set(L,frames);
    return out;
  }
  return {minute,tape:L=>tapes.get(L)};
})();
if(typeof module!=='undefined')module.exports=CareerField;
