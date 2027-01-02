/* 천기누설 · Stage Box 분석 엔진 (화면과 분리된 순수 계산부)
 * - 박스: Darvas 방식(고점 뒤 K일 미돌파 → 상단 확정, 상단 확정일부터 저점 K일 미이탈 → 박스 확정)
 *   Stage Box 봇 화면 7장(BE·SNDK·MU 9/25, NVDA·LLY 10/15, BE·META 10/16)과 상단·하단·확정일이 모두 일치하는 방식
 * - 천기누설(삼선 게이지·EMA·스토캐스틱): 하이킨아시 기준 — 천기누설 봇 화면(BE·CRDO 10/15)과 값이 일치하는 방식
 * - 30주 SMA: 주봉 종가(진행 중인 주 포함) 30개 평균 / 거래량 배수: 당일 ÷ 직전 50일 평균
 */
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- KJC(김종철) 9가지 핵심 기법 · 3:3:3 비중 (v1.6.0)
  // 아래 블록은 KJC 판독 차트 v1.3.0 (kjc-chart-data/kjc/index.html) 엔진에서 필요한 함수만 원문 그대로 옮긴 것. 그쪽 규칙이 바뀌면 이 블록도 다시 옮겨야 함
  var KJC9 = (function () {
/* KJC9 BEGIN */
function sma(c,p){var o=new Array(c.length).fill(null),s=0;for(var i=0;i<c.length;i++){s+=c[i];if(i>=p)s-=c[i-p];if(i>=p-1)o[i]=s/p;}return o;}
function rsi(c,p){var o=new Array(c.length).fill(null),g=0,l=0;
  for(var i=1;i<c.length;i++){var d=c[i]-c[i-1],up=d>0?d:0,dn=d<0?-d:0;
    if(i<=p){g+=up;l+=dn;if(i===p){g/=p;l/=p;o[i]=l===0?100:100-100/(1+g/l);}}
    else{g=(g*(p-1)+up)/p;l=(l*(p-1)+dn)/p;o[i]=l===0?100:100-100/(1+g/l);}}
  return o;}
function stoch(h,l,c,k,s){var raw=new Array(c.length).fill(null);
  for(var i=k-1;i<c.length;i++){var hh=-Infinity,ll=Infinity;for(var j=i-k+1;j<=i;j++){if(h[j]>hh)hh=h[j];if(l[j]<ll)ll=l[j];}
    raw[i]=hh===ll?50:(c[i]-ll)/(hh-ll)*100;}
  var o=new Array(c.length).fill(null);
  for(var i2=k-1+s-1;i2<c.length;i2++){var t=0;for(var j2=i2-s+1;j2<=i2;j2++)t+=raw[j2];o[i2]=t/s;}
  return o;}
function atr(h,l,c,p){var o=new Array(c.length).fill(null),s=0;
  for(var i=1;i<c.length;i++){var tr=Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]));
    if(i<=p){s+=tr;if(i===p)o[i]=s/p;}else o[i]=(o[i-1]*(p-1)+tr)/p;}
  return o;}
function pivots(a,w,low){var out=[];
  for(var i=w;i<a.length-w;i++){if(a[i]==null)continue;var ok=true;
    for(var k=1;k<=w;k++){var x=a[i-k],y=a[i+k];if(x==null||y==null){ok=false;break;}
      if(low?(x<a[i]||y<=a[i]):(x>a[i]||y>=a[i])){ok=false;break;}}
    if(ok)out.push(i);}
  return out;}
function confirmed(list,i,w,back){   /* list는 오름차순 — 이분 탐색으로 구간만 잘라 낸다 */
  function lb(x){var lo=0,hi=list.length;while(lo<hi){var m=(lo+hi)>>1;if(list[m]<x)lo=m+1;else hi=m;}return lo;}
  return list.slice(back==null?0:lb(i-back),lb(i-w+1));}
function build(bars,opts){
  opts=opts||{};
  var n=bars.length,o=[],h=[],l=[],c=[],v=[];
  for(var i=0;i<n;i++){o.push(bars[i].o);h.push(bars[i].h);l.push(bars[i].l);c.push(bars[i].c);v.push(bars[i].v==null?0:bars[i].v);}
  var P=opts.periods||[5,20,60,120,240],m={};
  P.forEach(function(p){m[p]=sma(c,p);});
  var body=c.map(function(x,i){return Math.abs(x-o[i]);});
  var ab=sma(body,20), vav=sma(v,50);
  var X={n:n,bars:bars,o:o,h:h,l:l,c:c,v:v,m:m,P:P,body:body,ab:ab,vav:vav,
    rsi:rsi(c,14),st:stoch(h,l,c,14,3),atr:atr(h,l,c,14),monthly:!!opts.monthly};
  X.pv={};
  [5,6,20,60,240].forEach(function(p){ if(!m[p])return; var w=p===6?2:(p===5?3:(p===20?5:8));
    X.pv[p]={w:w,hi:pivots(m[p],w,false),lo:pivots(m[p],w,true)};});
  X.ph=pivots(h,5,false); X.pl=pivots(l,5,true);
  return X;
}
function gc(a,b,i){return i>0&&a[i]!=null&&b[i]!=null&&a[i-1]!=null&&b[i-1]!=null&&a[i-1]<=b[i-1]&&a[i]>b[i];}
function dc(a,b,i){return i>0&&a[i]!=null&&b[i]!=null&&a[i-1]!=null&&b[i-1]!=null&&a[i-1]>=b[i-1]&&a[i]<b[i];}
function up(a,i){return i>1&&a[i]!=null&&a[i-2]!=null&&a[i]>a[i-1]&&a[i-1]<=a[i-2];}
function maxOf(a,s,e){var x=-Infinity;for(var i=Math.max(0,s);i<=e;i++)if(a[i]>x)x=a[i];return x;}
function minOf(a,s,e){var x=Infinity;for(var i=Math.max(0,s);i<=e;i++)if(a[i]<x)x=a[i];return x;}
function fmt(x){return x==null||!isFinite(x)?"—":(Math.abs(x)>=1000?x.toFixed(0):x.toFixed(2));}
var INC={},INC_K=[];
function incGet(kind,X,from){
  var key=[kind,from,X.monthly?1:0,X.P.join(","),X.bars[0].t,X.c[0],X.v[0]].join("|"),C=INC[key],n=X.n,ok=!!C&&C.upto<=n-1;
  if(ok)for(var i=0;i<C.upto;i++)if(X.c[i]!==C.c[i]||X.h[i]!==C.h[i]||X.l[i]!==C.l[i]||X.o[i]!==C.o[i]||X.v[i]!==C.v[i]||X.bars[i].t!==C.t[i]){ok=false;break;}
  if(!ok){C=INC[key]={upto:0,ev:[],st:{}};INC_K=INC_K.filter(function(k){return k!==key;});INC_K.push(key);if(INC_K.length>10)delete INC[INC_K.shift()];}
  return C;}
function incSet(C,X){var m=X.n-1;C.upto=m;C.o=X.o.slice(0,m);C.h=X.h.slice(0,m);C.l=X.l.slice(0,m);C.c=X.c.slice(0,m);C.v=X.v.slice(0,m);C.t=X.bars.slice(0,m).map(function(b){return b.t;});}
function cloneSt(s){var o={};Object.keys(s).forEach(function(k){o[k]=Object.assign({},s[k]);});return o;}
function xBack(L,B,i,dir,back){for(var j=i;j>Math.max(1,i-back);j--)if(dir>0?gc(L,B,j):dc(L,B,j))return j;return -1;}
function ltLegs(L,B,c,i,d,back,win){
  var x2=xBack(L,B,i,d,back);if(x2<0)return null;var g=xBack(L,B,x2-1,-d,back);if(g<0)return null;var x1=xBack(L,B,g-1,d,back);if(x1<0)return null;
  var s=Math.max(0,x1-win),ext=d>0?minOf(c,s,x1):maxOf(c,s,x1);
  return {x1:x1,g:g,x2:x2,ext:ext,hold:d>0?minOf(c,x1,x2)>ext:maxOf(c,x1,x2)<ext,lvl:d>0?maxOf(c,x1,g):minOf(c,x1,g)};}
function k9(X){
  var f0=X.monthly?25:60;   /* (v1.3.0) 월봉은 24개월선이 생긴 때부터 (전에는 상장 5년 이후만) */
  if(X.n<2)return k9core(X,f0,X.n,{});
  var C=incGet('k',X,f0);C.ev=C.ev.concat(k9core(X,Math.max(f0,C.upto),X.n-1,C.st));incSet(C,X);
  return C.ev.concat(k9core(X,Math.max(f0,X.n-1),X.n,cloneSt(C.st)));
}
function k9core(X,lo0,hi0,ST){
  function S(id){return ST[id]||(ST[id]={});}
  var n=X.n,P=X.P,c=X.c,m=X.m,ev=[];
  var A5=m[P[0]],A20=m[P[1]],A60=m[P[2]],A120=P.length>4?m[P[3]]:null,A240=m[P[P.length-1]];
  var nm={a5:P[0],a20:P[1],a60:P[2],a240:P[P.length-1]};
  var pvc={};function pv(a,key,w){var k=key+"|"+w;if(!pvc[k])pvc[k]={hi:pivots(a,w,false),lo:pivots(a,w,true),w:w};return pvc[k];}
  function add(i,k,side,tier,name,note){ev.push({i:i,t:X.bars[i].t,k:k,side:side,tier:tier,name:name,note:note||""});}
  function ok(a,i){return a&&a[i]!=null&&a[i-1]!=null;}
  function lastCross(a,b,i,dir,back){for(var j=i;j>Math.max(1,i-back);j--){if(dir>0?gc(a,b,j):dc(a,b,j))return j;}return -1;}
  function stays(a,b,s,e,dir){for(var j=s;j<=e;j++){if(a[j]==null||b[j]==null)return false;if(dir>0?a[j]<=b[j]:a[j]>=b[j])return false;}return true;}
  function maxC(s,e){return maxOf(c,s,e);} function minC(s,e){return minOf(c,s,e);}
  /* ①③ 상방(N)/하방(역N): 교차 → 눌림(반등)에서 기준선 지지(저항) → 종가 전고점 돌파(전저점 이탈) */
  function nPat(L,B,key,lab,w){
    var q=pv(L,key,w),fired=S('n'+key);
    for(var i=lo0;i<hi0;i++){if(!ok(L,i)||!ok(B,i))continue;
      [1,-1].forEach(function(d){
        var g=lastCross(L,B,i,d,250);if(g<0||!stays(L,B,g,i,d))return;
        var piv=confirmed(d>0?q.lo:q.hi,i,q.w,null).filter(function(k){return k>g;});if(!piv.length)return;
        var p=piv[piv.length-1],lvl=d>0?maxC(g,p):minC(g,p),fk=d+"|"+g+"|"+p;if(fired[fk])return;
        /* 같은 파동에서 이미 돌파(이탈)한 수준이면 제외 */
        if(piv.length>1){var pp=piv[piv.length-2],plv=d>0?maxC(g,pp):minC(g,pp);if(d>0?lvl<=plv:lvl>=plv)return;}
        if(!(d>0?c[i]>lvl:c[i]<lvl))return;fired[fk]=1;
        add(i,lab==="20"?1:3,d>0?"buy":"sell","C",d>0?lab+"상방("+lab+"N) 완성":lab+"하방("+lab+"역N) 완성",
          (d>0?"전고점 ":"전저점 ")+fmt(lvl)+(d>0?" 종가 돌파 · ":" 종가 이탈 · ")+(d>0?"눌림에서 ":"반등에서 ")+"MA"+(lab==="20"?nm.a60:nm.a240)+(d>0?" 지지":" 저항"));});}
  }
  nPat(A20,A60,"20","20",5);nPat(A60,A240,"60","60",8);
  /* ② 60선 쌍바닥/쌍봉 — 쌍봉 완성 [원문·장원]: 60선 M자 뒤 20선이 전저점 이탈 / 쌍바닥은 거울쌍: 60선 W자(B2>B1) 뒤 20선이 전고점 돌파 */
  /* (v1.3.0) 20선이 60선보다 먼저 움직이므로, 두 번째 바닥(봉우리)이 확정되기 전 8봉 안에 나온 돌파(이탈)도 확정일에 표시 (전에는 놓쳤음) */
  function crossed(a,lv,from,i,d){for(var j=i;j>from;j--)if(d>0?(a[j]>lv&&a[j-1]<=lv):(a[j]<lv&&a[j-1]>=lv))return true;return false;}
  (function(){var q6=pv(A60,"60",8),q2=pv(A20,"20",5),doneB=S('dB'),doneS=S('dS');
    for(var i=lo0;i<hi0;i++){if(!ok(A20,i))continue;
      var Lw=confirmed(q6.lo,i,q6.w,160);
      if(Lw.length>=2){var b1=Lw[Lw.length-2],b2=Lw[Lw.length-1];
        if(b2===i-q6.w&&A60[b2]>A60[b1]&&!doneB["w"+b2]){doneB["w"+b2]=1;add(i,2,"buy","A","60선 쌍바닥(W) 형성","두 번째 바닥 "+X.bars[b2].t+"이 첫 바닥보다 높음");}
        var Hs=confirmed(q2.hi,i,q2.w,null).filter(function(k){return k<b2;});
        if(A60[b2]>A60[b1]&&Hs.length&&!doneB[b2]){var hv=A20[Hs[Hs.length-1]];
          if(A20[i]>hv&&crossed(A20,hv,i===b2+q6.w?b2:i-1,i,1)){doneB[b2]=1;add(i,2,"buy","C","60선 쌍바닥 완성","MA"+nm.a20+"이 전고점 "+fmt(hv)+" 돌파");}}}
      var Hh=confirmed(q6.hi,i,q6.w,160);
      if(Hh.length>=2){var t1=Hh[Hh.length-2],t2=Hh[Hh.length-1];
        if(t2===i-q6.w&&!doneS["m"+t2]){doneS["m"+t2]=1;add(i,2,"sell","A","60선 쌍봉(M) 형성","봉우리 "+X.bars[t1].t+" · "+X.bars[t2].t);}
        var Ls=confirmed(q2.lo,i,q2.w,null).filter(function(k){return k<t2;});
        if(Ls.length&&!doneS[t2]){var lv=A20[Ls[Ls.length-1]];
          if(A20[i]<lv&&crossed(A20,lv,i===t2+q6.w?t2:i-1,i,-1)){doneS[t2]=1;add(i,2,"sell","C","60선 쌍봉 완성","MA"+nm.a20+"이 전저점 "+fmt(lv)+" 이탈");}}}
    }})();
  /* ④ 인서트/역인서트: 20·60 교차 뒤 두 선 사이에 120 또는 240선이 끼는 배열. 교차마다 한 번
     (v1.3.0) 교차 봉에서는 두 선 간격이 거의 0이라 장기선이 끼어들 틈이 없다. 교차 뒤 60봉 안에 20선이 같은 방향으로 가면서 그 배열이 되는 첫 봉에서 잡는다 */
  (function(){var done=S("ins");
    for(var i=lo0;i<hi0;i++){if(!ok(A20,i)||!ok(A60,i))continue;
      [1,-1].forEach(function(d){var g=lastCross(A20,A60,i,d,60);if(g<0||done[d+"|"+g]||!stays(A20,A60,g,i,d)||!(d>0?A20[i]>A20[i-1]:A20[i]<A20[i-1]))return;
        var hit=[[A120,P[3]],[A240,nm.a240]].filter(function(z){var a=z[0];return a&&a[i]!=null&&(d>0?A60[i]<a[i]&&a[i]<A20[i]:A20[i]<a[i]&&a[i]<A60[i]);});if(!hit.length)return;
        done[d+"|"+g]=1;add(i,4,d>0?"buy":"sell","B",d>0?"인서트 패턴":"역인서트 패턴","MA"+nm.a20+(d>0?" 골든크로스 ":" 데드크로스 ")+X.bars[g].t+" · 사이에 "+hit.map(function(z){return "MA"+z[1];}).join("·"));});}
  })();
  /* ⑤ 5파동 (5선/20선/60선, 기준선 20/60/240): 기준선 위에서만 셈, 이탈 시 무효 */
  function wave(L,B,key,w,lab){var q=pv(L,key,w),seen=S('w'+key);
    for(var i=lo0;i<hi0;i++){if(!ok(L,i)||!ok(B,i))continue;
      [1,-1].forEach(function(d){var g=lastCross(L,B,i,d,400);if(g<0||!stays(L,B,g,i,d))return;
        var pk=confirmed(d>0?q.hi:q.lo,i,q.w,null).filter(function(k){return k>g;});
        var seq=[];pk.forEach(function(k){if(!seq.length||(d>0?L[k]>L[seq[seq.length-1]]:L[k]<L[seq[seq.length-1]]))seq.push(k);});
        if(seq.length>=1){var v1=L[seq[0]];var key3=lab+d+"3|"+g;
          if(!seen[key3]&&(d>0?(L[i]>v1&&L[i-1]<=v1):(L[i]<v1&&L[i-1]>=v1))){seen[key3]=1;
            add(i,5,d>0?"buy":"sell","B",lab+"선 5파동 "+(d>0?"3파 돌파":"3파 이탈"),"1파 "+(d>0?"고점 ":"저점 ")+fmt(v1)+(d>0?" 돌파":" 이탈")+" · 기준 MA"+(lab===String(nm.a5)?nm.a20:lab===String(nm.a20)?nm.a60:nm.a240));}}
        if(seq.length>=3){var k5=seq[2],key5=lab+d+"5|"+k5;
          if(!seen[key5]&&i===k5+q.w){seen[key5]=1;
            add(i,5,d>0?"sell":"buy","A",lab+"선 5파동 "+(d>0?"완성 · 조정 경계":"하락 완성 · 반등 가능 자리"),"5파 "+(d>0?"고점 ":"저점 ")+X.bars[k5].t);}}
      });}
  }
  wave(A5,A20,"5",3,String(nm.a5));wave(A20,A60,"20",5,String(nm.a20));wave(A60,A240,"60",8,String(nm.a60));
  /* ⑥ 중방 [원문]: 60선이 240선 하향 이탈 → 반드시 반등 → (a) 240 재돌파=상승 전환 / (b) 240 저항=재하락. 거울쌍(상향 돌파 후 되돌림)도 함께 */
  (function(){var q=pv(A60,"60",8),done=S("jb");
    for(var i=lo0;i<hi0;i++){if(!ok(A60,i)||!ok(A240,i))continue;
      var g=lastCross(A60,A240,i,-1,250);
      if(g>=0){var lo=confirmed(q.lo,i,q.w,null).filter(function(k){return k>g;});
        if(lo.length&&gc(A60,A240,i)&&!done["a"+g]){done["a"+g]=1;add(i,6,"buy","B","중방 · 240선 재돌파","MA"+nm.a60+" 반등 후 MA"+nm.a240+" 상향 돌파 = 상승 전환");}
        var hi=confirmed(q.hi,i,q.w,null).filter(function(k){return lo.length&&k>lo[0];});
        if(hi.length&&i===hi[0]+q.w&&A60[hi[0]]<A240[hi[0]]&&!done["b"+g]){done["b"+g]=1;add(i,6,"sell","B","중방 · 240선 저항 재하락","MA"+nm.a60+" 반등이 MA"+nm.a240+" 아래에서 꺾임");}}
      var u=lastCross(A60,A240,i,1,250);
      if(u>=0){var h2=confirmed(q.hi,i,q.w,null).filter(function(k){return k>u;});
        if(h2.length&&dc(A60,A240,i)&&!done["c"+u]){done["c"+u]=1;add(i,6,"sell","B","중방(되돌림) · 240선 이탈","거울쌍 해석: 되돌림이 MA"+nm.a240+" 하향 이탈");}
        var l2=confirmed(q.lo,i,q.w,null).filter(function(k){return h2.length&&k>h2[0];});
        if(l2.length&&i===l2[0]+q.w&&A60[l2[0]]>A240[l2[0]]&&!done["d"+u]){done["d"+u]=1;add(i,6,"buy","A","중방(되돌림) · 240선 지지","거울쌍 해석: 되돌림이 MA"+nm.a240+" 위에서 재상승");}}
    }})();
  /* ⑦ 롱텀 쌍봉 [원문]: Dead → Gold → 전고점 돌파 실패 → Dead(경고) → 전저점 이탈(강력 하방). 쌍바닥은 거울쌍.
     (v1.2.0) 60선 롱텀(기준선 240선) 추가, 쌍바닥의 전저점 확인 구간을 쌍봉과 똑같이 「첫 교차 ~ 재교차」로 맞춤 */
  function longT(L,B,key,pre,bn,back,win){var done=S(key);
    for(var i=lo0;i<hi0;i++){if(!ok(L,i)||!ok(B,i))continue;
      [1,-1].forEach(function(d){
        /* d=-1 쌍봉: 최근 교차 순서 Dead(x1)→Gold(g)→Dead(x2) */
        var T=ltLegs(L,B,c,i,d,back,win);if(!T||!T.hold)return;
        var x2=T.x2,lvl=T.lvl,key2=d+"|"+x2;
        if(i===x2&&!done[key2+"w"]){done[key2+"w"]=1;add(i,7,d>0?"buy":"sell","A",pre+(d>0?"롱텀 쌍바닥 · 재 골든크로스":"롱텀 쌍봉 · 재 데드크로스"),d>0?"전저점을 지키고 MA"+bn+" 재돌파":"전고점 돌파 실패 후 MA"+bn+" 재이탈");}
        if(!stays(L,B,x2,i,d>0?1:-1))return;
        /* (v1.3.0) 20선은 주가보다 늦다: 재교차 봉에서 이미 기준 가격을 넘었으면 그 봉이 완성 (전에는 놓쳤음) */
        if(!done[key2+"c"]&&(d>0?c[i]>lvl:c[i]<lvl)){done[key2+"c"]=1;
          add(i,7,d>0?"buy":"sell","C",pre+(d>0?"롱텀 쌍바닥 완성":"롱텀 쌍봉 완성"),(d>0?"전고점 ":"전저점 ")+fmt(lvl)+(d>0?" 돌파 = 강력 상방":" 이탈 = 강력 하방"));}
      });}}
  longT(A20,A60,'lt','',nm.a60,200,60);longT(A60,A240,'lt60',nm.a60+"선 ",nm.a240,600,180);
  /* ⑧ 갈매기 [원문]: 쌍봉처럼 꺾이다 저점이 높아지며 재상승(기준선이 받침). 역갈매기는 거울쌍 */
  /* (v1.3.0) 기준선이 「받쳐 준다」: 첫 봉우리부터 지금까지 기준선 쪽을 벗어나지 않아야 한다 (전에는 마지막 골 한 봉만 확인) */
  function held(L,B,s,e,d){for(var j=s;j<=e;j++)if(B[j]==null||(d>0?L[j]<B[j]:L[j]>B[j]))return false;return true;}
  function gull(L,B,key,w,lab){var q=pv(L,key,w),done=S('g'+key);
    for(var i=lo0;i<hi0;i++){if(!ok(L,i)||!ok(B,i))continue;
      var H=confirmed(q.hi,i,q.w,200),Lo=confirmed(q.lo,i,q.w,200);
      if(H.length>=2&&Lo.length>=2){var l2=Lo[Lo.length-1],l1=Lo[Lo.length-2],h2=H[H.length-1],h1=H[H.length-2];
        if(i===l2+q.w&&h1<l1&&l1<h2&&h2<l2&&L[l2]>L[l1]&&held(L,B,h1,i,1)&&!done["b"+l2]){done["b"+l2]=1;add(i,8,"buy","A",lab+"선 갈매기","두 번 꺾였지만 저점이 높아짐 · MA"+(lab===String(nm.a20)?nm.a60:nm.a240)+" 받침");}}
      if(H.length>=2&&Lo.length>=2){var hh2=H[H.length-1],hh1=H[H.length-2],ll2=Lo[Lo.length-1],ll1=Lo[Lo.length-2];
        if(i===hh2+q.w&&ll1<hh1&&hh1<ll2&&ll2<hh2&&L[hh2]<L[hh1]&&held(L,B,ll1,i,-1)&&!done["s"+hh2]){done["s"+hh2]=1;add(i,8,"sell","A",lab+"선 역갈매기","반등했지만 고점이 낮아짐 · MA"+(lab===String(nm.a20)?nm.a60:nm.a240)+" 누름");}}
    }}
  gull(A20,A60,"20",5,String(nm.a20));gull(A60,A240,"60",8,String(nm.a60));
  /* 새끼 갈매기형(33혁명 26번): 5일선이 쌍봉처럼 꺾이다 재상승 — 보완 조건 「5상방 · 20선과 60선 위」 (하락은 거울쌍) */
  (function(){var q=pv(A5,"5",3),done=S("bg");
    for(var i=lo0;i<hi0;i++){if(!ok(A5,i)||!ok(A20,i)||!ok(A60,i))continue;
      var H=confirmed(q.hi,i,q.w,60),Lo=confirmed(q.lo,i,q.w,60);if(H.length<2||Lo.length<2)continue;
      var l2=Lo[Lo.length-1],l1=Lo[Lo.length-2],h2=H[H.length-1],h1=H[H.length-2];
      if(i===l2+q.w&&h1<l1&&l1<h2&&h2<l2&&A5[l2]>A5[l1]&&c[i]>A20[i]&&c[i]>A60[i]&&A5[i]>A5[i-1]&&!done["b"+l2]){done["b"+l2]=1;add(i,8,"buy","A","새끼 갈매기(5선)","5선 저점 높아짐 · 5상방 · 20·60선 위");}
      if(i===h2+q.w&&l1<h1&&h1<l2&&l2<h2&&A5[h2]<A5[h1]&&c[i]<A20[i]&&c[i]<A60[i]&&A5[i]<A5[i-1]&&!done["s"+h2]){done["s"+h2]=1;add(i,8,"sell","A","새끼 역갈매기(5선)","5선 고점 낮아짐 · 5하방 · 20·60선 아래");}
    }})();
  ev.sort(function(a,b){return a.i-b.i;});
  return ev;
}
var K333_PCT=[0,30,60,100];
function run333(X,ev){
  var A20=X.m[X.P[1]],pos=0,trades=[],byI={},block=false;
  ev.forEach(function(e){(byI[e.i]=byI[e.i]||[]).push(e);});
  var idx=Object.keys(byI).map(Number).sort(function(a,b){return a-b;});
  idx.forEach(function(i){var es=byI[i],sells=es.filter(function(e){return e.side==="sell";}),buys=es.filter(function(e){return e.side==="buy";});
    /* 매도기법 3단 대응: 경계(캔들)·축소(이평선·추세) 1/3씩, 이평선 완성형 2/3, 정리(Part5 확정형) 남은 물량 전량 + 재진입 보류 */
    if(sells.some(function(e){return e.tier==="F";}))block=true;
    /* 재진입 보류 해제: 완성형(전고점 돌파) 신호 또는 추세 회복(종가 20선 위 + 20선 > 60선) */
    if(block&&buys.length&&(buys.some(function(e){return e.tier==="C";})||(A20[i]!=null&&X.c[i]>A20[i]&&X.m[X.P[2]][i]!=null&&A20[i]>X.m[X.P[2]][i])))block=false;
    if(sells.length&&pos>0){var fin=sells.some(function(e){return e.tier==="F";}),heavy=sells.some(function(e){return e.tier==="C";});
      var np=fin?0:Math.max(0,pos-(heavy?2:1));
      trades.push({i:i,t:X.bars[i].t,side:"sell",from:pos,to:np,pct:K333_PCT[pos]-K333_PCT[np],full:np===0,heavy:heavy||fin,why:sells});pos=np;return;}
    if(sells.length)return;
    var np2=pos,used=[];
    buys.forEach(function(e){if(np2>=3)return;
      if(block)return;                                      /* 정리 뒤 재진입 보류 */
      if(np2>=1&&!(A20[i]!=null&&X.c[i]>A20[i]))return;   /* 20선 회복 전 증액 금지 */
      if(np2===2&&e.tier!=="C")return;                     /* 마지막 40%는 전고점 돌파 확인 후 */
      np2++;used.push(e);block=false;});
    if(np2>pos){trades.push({i:i,t:X.bars[i].t,side:"buy",from:pos,to:np2,pct:K333_PCT[np2]-K333_PCT[pos],why:used});pos=np2;}
  });
  return {pos:pos,pct:K333_PCT[pos],trades:trades,block:block};
}
function status(X,ev9){
  var P=X.P,i=X.n-1,c=X.c,out=[],A20=X.m[P[1]],A60=X.m[P[2]],A240=X.m[P[P.length-1]];
  function dt(k){return String(X.bars[k].t).slice(2,10).replace(/-/g,".");}
  function ok(L,B){return L&&B&&L[i]!=null&&B[i]!=null&&L[i-1]!=null&&B[i-1]!=null;}
  function past(k,side,tier,from,pre){var r=null;ev9.forEach(function(e){if(e.k===k&&e.side===side&&e.tier===tier&&e.i>=from&&(pre==null||(pre?e.name.indexOf(pre)===0:!/^\d+선 /.test(e.name))))r=e;});return r;}
  function firstBreak(from,lvl,d,a){for(var k=from;k<=i;k++)if(d>0?a[k]>lvl:a[k]<lvl)return k;return -1;}
  function push(k,name,d,state,steps,need,val,by){out.push({k:k,name:name,side:d>0?"buy":"sell",state:state,steps:steps,need:need,by:by||"종가",gap:need!=null&&val?(need/val-1)*100:null});}
  /* ①③ 상방/하방 */
  function N(L,B,k,ln,bn,w){if(!ok(L,B))return;var d=L[i]>B[i]?1:-1,g=xBack(L,B,i,d,250);if(g<0)return;
    var nm=ln+"선 "+(d>0?"상방":"하방"),s1=[1,ln+"선이 "+bn+"선을 "+(d>0?"상향":"하향")+" 돌파 ("+dt(g)+")"],pv=confirmed(pivots(L,w,d>0),i,w,null).filter(function(x){return x>g;});
    if(!pv.length){push(k,nm,d,"wait",[s1,[0,(d>0?"눌림에서 ":"반등에서 ")+bn+"선 "+(d>0?"지지":"저항")+" 확인"],[0,(d>0?"전고점 종가 돌파":"전저점 종가 이탈")]],null);return;}
    var p=pv[pv.length-1],lvl=d>0?maxOf(c,g,p):minOf(c,g,p),b=firstBreak(p+1,lvl,d,c),s2=[1,bn+"선 "+(d>0?"지지":"저항")+" 확인 ("+dt(p)+")"];
    push(k,nm,d,b>=0?"done":"wait",[s1,s2,[b>=0?1:0,(d>0?"전고점 ":"전저점 ")+fmt(lvl)+(d>0?" 종가 돌파":" 종가 이탈")+(b>=0?" ("+dt(b)+")":"")]],b>=0?null:lvl,c[i]);}
  /* ⑦ 롱텀 + 분기점 A */
  function LT(L,B,pre,bn,back,win){if(!ok(L,B))return;var d=L[i]>B[i]?1:-1,T=ltLegs(L,B,c,i,d,back,win);
    if(T&&T.hold){var b=firstBreak(T.x2,T.lvl,d,c);
      push(7,pre+(d>0?"롱텀 쌍바닥":"롱텀 쌍봉"),d,b>=0?"done":"wait",[[1,bn+"선 재교차 ("+dt(T.x2)+")"],[1,d>0?"전저점 지킴":"전고점 돌파 실패"],[b>=0?1:0,(d>0?"전고점 ":"전저점 ")+fmt(T.lvl)+(d>0?" 종가 돌파":" 종가 이탈")+(b>=0?" ("+dt(b)+")":"")]],b>=0?null:T.lvl,c[i]);return;}
    var x2=xBack(L,B,i,d,back);if(x2<0)return;var x1=xBack(L,B,x2-1,-d,back);if(x1<0)return;var s=Math.max(0,x1-win),ext=d>0?maxOf(c,s,x1):minOf(c,s,x1);
    if(d>0?maxOf(c,x1,i)>ext:minOf(c,x1,i)<ext)return;
    push(7,pre+(d>0?"롱텀 쌍봉 분기점":"롱텀 쌍바닥 분기점"),d,"fork",[[1,bn+"선을 "+(d>0?"내려갔다 다시 올라옴":"올라갔다 다시 내려옴")+" ("+dt(x2)+")"],
      [0,(d>0?"전고점 ":"전저점 ")+fmt(ext)+(d>0?" 종가 돌파 → 상승 확정":" 종가 이탈 → 하락 확정")],[0,"못 넘고 "+bn+"선을 다시 "+(d>0?"이탈 → 롱텀 쌍봉":"돌파 → 롱텀 쌍바닥")]],ext,c[i]);}
  /* ② 60선 쌍바닥/쌍봉: 더 최근 것 하나 */
  function W(){if(!ok(A20,A60))return;var lo=confirmed(pivots(A60,8,true),i,8,160),hi=confirmed(pivots(A60,8,false),i,8,160),l2=lo.length>1?lo[lo.length-1]:-1,h2=hi.length>1?hi[hi.length-1]:-1;
    if(l2<0&&h2<0)return;var d=l2>h2?1:-1,a=d>0?lo:hi,z1=a[a.length-2],z2=a[a.length-1];if(d>0&&!(A60[z2]>A60[z1]))return;
    var q=confirmed(pivots(A20,5,d<0),i,5,null).filter(function(k){return k<z2;});if(!q.length)return;
    var lvl=A20[q[q.length-1]],e=past(2,d>0?"buy":"sell","C",z2),over=d>0?A20[i]>lvl:A20[i]<lvl,nm=d>0?"쌍바닥":"쌍봉";if(!e&&over)return;
    push(2,P[2]+"선 "+nm,d,e?"done":"wait",[[1,P[2]+"선 "+(d>0?"바닥":"봉우리")+" 2개 ("+dt(z1)+" · "+dt(z2)+")"],[e?1:0,P[1]+"선이 "+(d>0?"전고점 ":"전저점 ")+fmt(lvl)+(d>0?" 돌파":" 이탈")+(e?" ("+dt(e.i)+")":"")]],e?null:lvl,A20[i],P[1]+"선");}
  /* ⑥ 중방: 60선이 240선 아래로 내려간 뒤의 반등 */
  function J(){if(!ok(A60,A240)||A60[i]>=A240[i])return;var g=xBack(A60,A240,i,-1,250);if(g<0)return;var n6=P[2],n2=P[P.length-1];
    var lo=confirmed(pivots(A60,8,true),i,8,null).filter(function(k){return k>g;}),rise=i>4&&A60[i]>A60[i-5];
    push(6,n6+"선 중방",1,"fork",[[1,n6+"선이 "+n2+"선 하향 이탈 ("+dt(g)+")"],[lo.length||rise?1:0,n6+"선 반등"+(lo.length?" ("+dt(lo[0])+")":"")],[0,n2+"선 "+fmt(A240[i])+" 재돌파 → 상승 전환 / 저항 → 재하락"]],A240[i],A60[i],n6+"선");}
  N(A20,A60,1,P[1],P[2],5);N(A60,A240,3,P[2],P[P.length-1],8);W();LT(A20,A60,"",P[2],200,60);LT(A60,A240,P[2]+"선 ",P[P.length-1],600,180);J();
  var O={wait:0,fork:1,done:2};
  return out.sort(function(a,b){return O[a.state]-O[b.state]||(a.gap==null?99:Math.abs(a.gap))-(b.gap==null?99:Math.abs(b.gap));});}
/* KJC9 END */
  return { build: build, k9: k9, run333: run333, status: status, PCT: K333_PCT };
  })();

  var DEFAULTS = {
    darvasK: 3,          // 박스 확정에 필요한 일수
    chasePct: 9,         // 상단 위 이 % 이내까지만 '돌파 유효(매수 가능)' — 특강 영상 봇: EBAY +8.2% 유효 · BTI +10.3% 지난 돌파 (경계는 그 사이)
    chasePctV: 1,        // 이전 기본값 5 → 9 자동 변경 표시
    nearPct: 3,          // 하단 위 이 % 이내 = 하단 근접
    lowStopPct: 1,       // 저점매수 손절 = 하단 아래 이 %
    volStrong: 2.0,      // 50일 평균 대비 이 배 이상 = 기준 충족
    volWeak: 1.0,
    volLabel: 1.5,       // 50일 평균 대비 이 배 이상인 날은 거래량 막대 바로 위에 배수 표시 (v1.2.5)        // 이 배 미만 = 빈약
    smaWeeks: 30,        // 단계 분석 주봉 이평
    slopeWeeks: 4,       // 30주선 기울기 비교 기간(주)
    slopePct: 1.0,       // 기울기 판정 기준 %
    maType: 'SMA',       // 천기누설 이평선 종류
    ma1: 5, ma2: 20, ma3: 60,
    split: '532',        // 천기누설 분할 비율 (1·2·3번째로 올라선 선 순서)
    candleMode: 'std',   // std = 일반 캔들 색, ha = 하이킨아시
    touchMode: 'touch',  // touch = 저가가 이평선 터치, close = 종가 이탈
    stochK: 14, stochSmooth: 3, stochD: 3,
    stochLow: 20,        // 이 값 이하 = '20 부근(과매도)' — 천기누설 기준 20 / 80 (v1.2.3)
    stochLowV: 1,        // v1.2.3 이전 저장값 25 → 20 자동 변경 표시
    stochHigh: 80,       // 이 값 이상 = 과매수 (참고 표시 — 매매 판정에는 쓰지 않음)
    basis: 'close',      // close = 종가로 돌파·이탈 판정, intraday = 장중 고가·저가(예약 주문 체결 기준)
    maxBoxPct: 30,       // 박스 폭(상단÷하단−1)이 이 % 초과 = 박스 폭 과대(예약 매수 보류)
    stageFilter: 'mark', // mark = 2단계 아닌 진입 신호를 회색으로 구분, only2 = 2단계에서만 진입(시뮬레이션 제외), off = 구분 안 함
    method: 'classic',   // 매매 방식: classic = Stage Box(박스 규칙만), nova = 천기누설(매뉴얼 5-1: EMA 3선 돌파마다 분할 매수·이탈마다 매도), fusion = 융합(박스 진입·손절 + 천기누설 관리)
    fusionVar: '1',      // 융합 세부 방식 (v1.3.0): '1' = 천기누설 신호 그대로 · '2' = 박스 진입 + 천기누설 관리 · '3' = 천기누설 신호 + 박스 손절 · '4' = KJC 우선 + 천기누설 보조 (v1.7.0)
    novaTrim: '3',       // 3선 꼬임(정배열 깨짐) 시 정리: '3' = 1/3, '2' = 1/2, '0' = 안 함(경고만) — 노바·융합 공통
    nEma1: 8, nEma2: 13, nEma3: 21, nEmaBase: 55,  // 노바 천기누설 지수이평(종가 기준): 3선 + 기준선
    gaugeBasis: 'ha',    // 천기누설 계산 기준: ha = 하이킨아시(HA 종가 ↔ HA 종가 EMA, HA 스토캐스틱 — 매뉴얼 봇), close = 실제 종가(이전 방식)
    sigRange: 'all'      // 차트 신호 표시 기간 (v1.3.1): all = 전체, 6m = 최근 6개월, 3m = 최근 3개월 — 화면 표시만, 계산·이력·비교표는 그대로
  };

  var SPLITS = { '532': [0.5, 0.3, 0.2], '334': [0.3, 0.3, 0.4], '333': [1 / 3, 1 / 3, 1 / 3] };
  var METHODS = { nova: '천기누설', fusion: '융합', classic: 'Stage Box' };
  var METHOD_DESC = { classic: '박스 돌파 매수 · 이탈 손절', nova: 'EMA 3선 돌파마다 분할 매수 · 이탈마다 매도', fusion: '천기누설 신호 기반 4종 (①·②·③·④)' };
  var METHOD_ORDER = ['nova', 'fusion', 'classic'];
  // 융합 3종 (v1.3.0) — 매수·매도 신호는 천기누설 기준
  var FUSION_VARS = { '1': '융합① 천기누설 신호', '2': '융합② 박스 진입 + 천기누설 관리', '3': '융합③ 천기누설 신호 + 박스 손절', '4': '융합④ KJC 우선 + 천기누설 보조' };
  var FUSION_SHORT = { '1': '융합①', '2': '융합②', '3': '융합③', '4': '융합④' };
  var FUSION_DESC = { '1': '천기누설 신호 그대로 (박스는 참고)', '2': '박스 돌파·저점으로 첫 매수 → 천기누설 532로 관리', '3': '천기누설 신호 + 박스 하단 이탈 시 전량 손절', '4': 'KJC 9기법 신호로 사고팔고, KJC 매수 흐름일 때 천기누설 비중까지 늘림' };
  // 1년 결과 비교표 행 순서
  var CMP_ORDER = ['nova', 'f1', 'f2', 'f3', 'f4', 'classic'];
  var CMP_NAMES = { nova: '천기누설', f1: '융합①', f2: '융합②', f3: '융합③', f4: '융합④', classic: 'Stage Box' };
  var CMP_DESC = { nova: 'EMA 3선 돌파마다 분할 매수 · 이탈마다 매도', f1: FUSION_DESC['1'], f2: FUSION_DESC['2'], f3: FUSION_DESC['3'], f4: FUSION_DESC['4'], classic: '박스 돌파 매수 · 이탈 손절' };
  var TRIMS = { '3': 1 / 3, '2': 1 / 2, '0': 0 };
  var TRIM_TEXT = { '3': '1/3', '2': '1/2', '0': '안 함' };
  var ADD_UNIT = 0.3;  // 보유 중 상단 돌파 시 추가 매수 = 첫 매수(1단위)의 30%

  function num(x, d) { var n = Number(x); return isFinite(n) ? n : d; }

  function normSettings(s) {
    var o = {}, k;
    for (k in DEFAULTS) o[k] = DEFAULTS[k];
    if (s) for (k in s) if (Object.prototype.hasOwnProperty.call(DEFAULTS, k)) o[k] = s[k];
    var ints = ['darvasK', 'smaWeeks', 'slopeWeeks', 'ma1', 'ma2', 'ma3', 'stochK', 'stochSmooth', 'stochD', 'nEma1', 'nEma2', 'nEma3', 'nEmaBase'];
    for (var i = 0; i < ints.length; i++) o[ints[i]] = Math.max(1, Math.round(num(o[ints[i]], DEFAULTS[ints[i]])));
    var fl = ['chasePct', 'nearPct', 'lowStopPct', 'volStrong', 'volWeak', 'slopePct', 'stochLow', 'stochHigh', 'maxBoxPct', 'volLabel'];
    for (i = 0; i < fl.length; i++) o[fl[i]] = Math.max(0, num(o[fl[i]], DEFAULTS[fl[i]]));
    if (!(s && s.stochLowV) && o.stochLow === 25) o.stochLow = 20; // v1.2.3: 이전 기본값 25 → 천기누설 기준 20
    o.stochLowV = 1;
    if (!(s && s.chasePctV) && o.chasePct === 5) o.chasePct = 9; // 이전 기본값 5 → 영상 봇과 맞는 9 (직접 바꾼 값은 그대로)
    o.chasePctV = 1;
    if (!SPLITS[o.split]) o.split = DEFAULTS.split;
    if (o.maType !== 'EMA') o.maType = 'SMA';
    if (o.candleMode !== 'ha') o.candleMode = 'std';
    if (o.touchMode !== 'close') o.touchMode = 'touch';
    if (o.basis !== 'intraday') o.basis = 'close';
    if (o.gaugeBasis !== 'close') o.gaugeBasis = 'ha';
    if (o.stageFilter !== 'only2' && o.stageFilter !== 'off') o.stageFilter = 'mark';
    if (o.sigRange !== '6m' && o.sigRange !== '3m') o.sigRange = 'all';
    if (!Object.prototype.hasOwnProperty.call(METHODS, o.method)) o.method = DEFAULTS.method;
    o.fusionVar = String(o.fusionVar);
    if (!Object.prototype.hasOwnProperty.call(FUSION_VARS, o.fusionVar)) o.fusionVar = DEFAULTS.fusionVar;
    o.novaTrim = String(o.novaTrim);
    if (!Object.prototype.hasOwnProperty.call(TRIMS, o.novaTrim)) o.novaTrim = DEFAULTS.novaTrim;
    return o;
  }

  // 미국 증시 단축장(13시 조기 폐장): 추수감사절 다음 날, 12/24·7/3(월~목일 때)
  function isHalfDay(t) {
    var y = +t.slice(0, 4), m = +t.slice(5, 7), d = +t.slice(8, 10);
    var dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (m === 11 && dow === 5 && d - 1 >= 22 && d - 1 <= 28) return true;
    if (m === 12 && d === 24 && dow >= 1 && dow <= 4) return true;
    if (m === 7 && d === 3 && dow >= 1 && dow <= 4) return true;
    return false;
  }

  function sma(arr, n) {
    var out = new Array(arr.length), s = 0, cnt = 0;
    for (var i = 0; i < arr.length; i++) {
      s += arr[i]; cnt++;
      if (cnt > n) { s -= arr[i - n]; cnt = n; }
      out[i] = cnt === n ? s / n : null;
    }
    return out;
  }

  function ema(arr, n) {
    var out = new Array(arr.length), k = 2 / (n + 1), prev = null, s = 0;
    for (var i = 0; i < arr.length; i++) {
      if (i < n - 1) { s += arr[i]; out[i] = null; continue; }
      if (i === n - 1) { s += arr[i]; prev = s / n; out[i] = prev; continue; }
      prev = arr[i] * k + prev * (1 - k); out[i] = prev;
    }
    return out;
  }

  // 날짜(YYYY-MM-DD) → 그 주 월요일 키
  function weekKey(d) {
    var t = new Date(d + 'T12:00:00Z');
    var dow = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - dow);
    return t.toISOString().slice(0, 10);
  }

  function heikinAshi(b) {
    var out = [], po = null, pc = null;
    for (var i = 0; i < b.length; i++) {
      var c = (b[i].o + b[i].h + b[i].l + b[i].c) / 4;
      var o = i === 0 ? (b[i].o + b[i].c) / 2 : (po + pc) / 2;
      out.push({ t: b[i].t, o: o, h: Math.max(b[i].h, o, c), l: Math.min(b[i].l, o, c), c: c });
      po = o; pc = c;
    }
    return out;
  }

  // 배당 조정: 배당락일(ex-date) 전 봉의 시·고·저·종가에 (1 − 배당금 ÷ 배당락 전날 종가)를 곱함 (Yahoo 수정종가와 같은 방식)
  // 특강 영상 봇(BTI 박스 상단 54.39 · MU·BTI EMA · LLY·NVDA·META 30주선)은 배당 조정 가격으로 계산됨. div = [[날짜, 배당금], ...]
  function applyDividends(b, div) {
    if (!b || !b.length || !div || !div.length) return b;
    var dv = div.filter(function (x) { return x && x[1] > 0 && x[0] > b[0].t && x[0] <= b[b.length - 1].t; }).sort(function (x, y) { return x[0] < y[0] ? -1 : 1; });
    if (!dv.length) return b;
    var out = new Array(b.length), f = 1, k = dv.length - 1;
    for (var i = b.length - 1; i >= 0; i--) {
      while (k >= 0 && b[i].t < dv[k][0]) { if (dv[k][1] < b[i].c) f *= 1 - dv[k][1] / b[i].c; k--; }
      if (f === 1) { out[i] = b[i]; continue; }
      var y = {}; for (var q in b[i]) y[q] = b[i][q];
      y.o = b[i].o * f; y.h = b[i].h * f; y.l = b[i].l * f; y.c = b[i].c * f; out[i] = y;
    }
    return out;
  }

  // Darvas 박스 목록. 각 박스: top, bottom, ti(상단일), bi(하단일), ci(확정일)
  // pend(선택): 날마다 '형성 중 박스' — 상단은 확정(K일 미돌파), 하단은 아직 K일이 안 지난 잠정 저점
  // 규칙: ① 고점이 K일 동안 안 깨지면 상단 확정 ② 하단은 '상단 확정일'부터 찾기 시작 ③ 하단을 찾는 동안 가격이 상단을 넘어도 상단은 그대로
  function findBoxes(b, K, pend) {
    var boxes = [], st = 'top', T = 0, ti = -1, B = 0, bi = -1;
    for (var i = 0; i < b.length; i++) {
      var x = b[i];
      if (pend) pend[i] = null;
      if (st === 'top') {
        if (ti < 0 || x.h > T) { T = x.h; ti = i; continue; }
        if (i - ti < K) continue;
        st = 'bot'; B = x.l; bi = i;
      } else {
        if (x.l < B) { B = x.l; bi = i; }
        if (i - bi >= K) { boxes.push({ top: T, bottom: B, ti: ti, bi: bi, ci: i }); st = 'top'; ti = -1; continue; }
      }
      if (pend) pend[i] = { top: T, bottom: B, ti: ti, bi: bi };
    }
    return boxes;
  }

  function stochastic(b, n, sm, dn) {
    var fast = new Array(b.length);
    for (var i = 0; i < b.length; i++) {
      if (i < n - 1) { fast[i] = null; continue; }
      var hh = -Infinity, ll = Infinity;
      for (var j = i - n + 1; j <= i; j++) { if (b[j].h > hh) hh = b[j].h; if (b[j].l < ll) ll = b[j].l; }
      fast[i] = hh === ll ? 50 : 100 * (b[i].c - ll) / (hh - ll);
    }
    function smaNull(a, m) {
      var o = new Array(a.length);
      for (var i = 0; i < a.length; i++) {
        if (i < m - 1) { o[i] = null; continue; }
        var s = 0, ok = true;
        for (var j = i - m + 1; j <= i; j++) { if (a[j] == null) { ok = false; break; } s += a[j]; }
        o[i] = ok ? s / m : null;
      }
      return o;
    }
    var k = smaNull(fast, sm), d = smaNull(k, dn);
    return { k: k, d: d };
  }

  // 오늘 새 박스가 확정돼 기준 박스가 바뀌었으면 전날까지의 박스를 돌려줌 (안 바뀌었으면 null)
  function prevBox(boxes, boxAt, i) { var a = i > 0 ? boxAt[i - 1] : -1; return a >= 0 && a !== boxAt[i] ? boxes[a] : null; }

  // 장중(예약 주문) 판정: 오늘 장 마감 뒤에야 확정된 박스에는 오늘 장중에 주문을 걸 수 없으므로 전날까지 확정된 박스만 인정 (v1.5.1)
  function boxKnown(R, S, i, used, old) { return S.basis !== 'intraday' || used === old || R.boxAt[i] === R.boxAt[i - 1]; }
  // 돌파 체결가가 상단보다 chasePct 넘게 위면 '추격 구간' — ② 카드의 「추격 매수 금지」와 신호 문구를 맞춤 (v1.5.1)
  function isLate(p, top, S) { return (p / top - 1) * 100 > S.chasePct; }
  function cautionTxt(p, top, bx, S) {
    return (isLate(p, top, S) ? ' · ⚠ 상단보다 ' + sgn(pct(p, top)) + ' 위 — 추격 구간, 신규 매수 보류' : '') + (bx.wide ? ' · ⚠ 박스 폭 ' + bx.width.toFixed(0) + '% 과대 — 예약 매수 보류 대상' : '');
  }

  function volGrade(r, S) {
    if (r == null) return { code: 'na', text: '거래량 정보 없음' };
    if (r >= S.volStrong) return { code: 'strong', text: '기준(' + S.volStrong + '배) 충족' };
    if (r >= S.volWeak) return { code: 'weak', text: '기준(' + S.volStrong + '배) 미달 — 돌파 신뢰도 낮음' };
    return { code: 'poor', text: '빈약 — 가짜 돌파 가능성 높음' };
  }

  var STAGE_TEXT = {
    1: '1단계: 바닥 다지기 — 30주선 부근, 상향 돌파 확인 후 진입',
    2: '2단계: 상승 추세 — 매수/보유 구간',
    3: '3단계: 천정권 — 신규 매수 자제, 보유분 관리',
    4: '4단계: 하락 추세 — 매수 금지 구간'
  };

  function analyze(bars, settings) {
    var S = normSettings(settings);
    var n = bars.length;
    var R = { S: S, bars: bars, n: n };
    if (!n) return R;
    var closes = bars.map(function (x) { return x.c; });
    var vols = bars.map(function (x) { return x.v || 0; });

    // 30주 SMA (진행 중인 주 포함) + 단계
    var sma30 = new Array(n), wk = [], curKey = null;
    for (var i = 0; i < n; i++) {
      var k = weekKey(bars[i].t);
      if (k !== curKey) { wk.push(bars[i].c); curKey = k; } else wk[wk.length - 1] = bars[i].c;
      if (wk.length >= S.smaWeeks) {
        var s = 0;
        for (var j = wk.length - S.smaWeeks; j < wk.length; j++) s += wk[j];
        sma30[i] = s / S.smaWeeks;
      } else sma30[i] = null;
    }
    var lagDays = S.slopeWeeks * 5, stage = new Array(n), slope = new Array(n), prevStage = 0;
    for (i = 0; i < n; i++) {
      if (sma30[i] == null || i < lagDays || sma30[i - lagDays] == null) { stage[i] = null; slope[i] = null; continue; }
      var sl = (sma30[i] / sma30[i - lagDays] - 1) * 100;
      slope[i] = sl;
      var rising = sl > S.slopePct, falling = sl < -S.slopePct, st;
      if (bars[i].c > sma30[i] && rising) st = 2;
      else if (bars[i].c < sma30[i] && falling) st = 4;
      else st = (prevStage === 2 || prevStage === 3) ? 3 : 1;
      stage[i] = st; prevStage = st;
    }
    R.sma30 = sma30; R.stage = stage; R.slope = slope;

    // 거래량 배수 (당일 ÷ 직전 50일 평균)
    var volRatio = new Array(n), vs = 0;
    for (i = 0; i < n; i++) {
      if (i >= 50) { volRatio[i] = vs / 50 > 0 ? vols[i] / (vs / 50) : null; vs -= vols[i - 50]; }
      else volRatio[i] = null;
      vs += vols[i];
    }
    R.volRatio = volRatio;
    R.vol50 = sma(vols, 50);

    // 천기누설 3선 / 캔들 색 / 스토캐스틱
    var maf = S.maType === 'EMA' ? ema : sma;
    R.maPeriods = [S.ma1, S.ma2, S.ma3];
    R.ma = R.maPeriods.map(function (p) { return maf(closes, p); });
    R.ha = heikinAshi(bars);
    var colorSrc = S.candleMode === 'ha' ? R.ha : bars;
    R.isRed = colorSrc.map(function (x) { return x.c < x.o; });
    // 천기누설 기준 시세: 하이킨아시(기본) 또는 실제 봉
    R.gHa = S.gaugeBasis === 'ha';
    R.gc = R.gHa ? R.ha.map(function (x) { return x.c; }) : closes;
    R.gName = R.gHa ? 'HA 종가' : '종가';
    R.stoch = stochastic(R.gHa ? R.ha : bars, S.stochK, S.stochSmooth, S.stochD);

    // 노바 천기누설: EMA 3선(8·13·21) + 기준선(55)
    R.novaPeriods = [S.nEma1, S.nEma2, S.nEma3, S.nEmaBase];
    R.nema = R.novaPeriods.map(function (p) { return ema(R.gc, p); });
    var nAll = new Array(n), nBelow = new Array(n), nAlign = new Array(n), nCnt = new Array(n);
    for (i = 0; i < n; i++) {
      var e1 = R.nema[0][i], e2 = R.nema[1][i], e3 = R.nema[2][i], eb = R.nema[3][i];
      if (e1 == null || e2 == null || e3 == null || eb == null) { nAll[i] = nBelow[i] = nAlign[i] = nCnt[i] = null; continue; }
      nCnt[i] = (e1 > eb ? 1 : 0) + (e2 > eb ? 1 : 0) + (e3 > eb ? 1 : 0);
      nAll[i] = nCnt[i] === 3;                       // 3선 모두 기준선 위
      nBelow[i] = e1 < eb && e2 < eb && e3 < eb;     // 3선 모두 기준선 아래
      nAlign[i] = e1 > e2 && e2 > e3;                // 정배열(나란히) — 깨지면 꼬임
    }
    R.nAll = nAll; R.nBelow = nBelow; R.nAlign = nAlign; R.nCnt = nCnt;

    // 박스
    var pend = new Array(n), boxes = findBoxes(bars, S.darvasK, pend), boxAt = new Array(n), bpos = -1;
    R.pend = pend;
    for (i = 0; i < n; i++) {
      while (bpos + 1 < boxes.length && boxes[bpos + 1].ci <= i) bpos++;
      boxAt[i] = bpos;
    }
    R.boxes = boxes; R.boxAt = boxAt;
    boxes.forEach(function (bx) { bx.width = (bx.top / bx.bottom - 1) * 100; bx.wide = bx.width > S.maxBoxPct; });
    R.half = bars.map(function (x) { return isHalfDay(x.t); });

      // 신호 시뮬레이션
    // 전날까지 확정돼 있던 박스(예약 주문이 걸려 있던 가격)가 오늘 새 박스로 바뀐 날에도 그 상단 돌파·하단 이탈을 놓치지 않는다 (META 2026-09-04)
    var tr = SPLITS[S.split], ev = [], hold = false, stop = null, rem = 0, sold = 0, entry = null, lowArmed = true, lowStop = null;
    var posArr = new Array(n);
    for (i = 1; i < n; i++) {
      posArr[i] = hold ? rem : 0;
      var bx = boxAt[i] >= 0 ? boxes[boxAt[i]] : null;
      if (!bx) continue;
      var c = bars[i].c, pc = bars[i - 1].c, vr = volRatio[i], top = bx.top, bot = bx.bottom;
      var intra = S.basis === 'intraday', hiP = intra ? bars[i].h : c, loP = intra ? bars[i].l : c, op = bars[i].o;
      var exited = false, cond = false, obx = prevBox(boxes, boxAt, i);
      if (obx && hiP > obx.top && pc <= obx.top) { bx = obx; top = obx.top; }   // 전날 박스 상단 돌파
      if (obx && loP < obx.bottom && pc >= obx.bottom) bot = obx.bottom;        // 전날 박스 하단 이탈
      var okStage = S.stageFilter !== 'only2' || stage[i] === 2;
      if (hold) {
        if (entry === 'low' && lowStop != null) {
          if (loP < lowStop) {
            ev.push({ i: i, type: 'BD', act: 'exit', price: intra ? Math.min(lowStop, op) : c, level: lowStop, text: '저점 진입 손절선 ' + fmt(lowStop) + ' (하단 −' + S.lowStopPct + '%) 이탈 — 전량 손절' });
            hold = false; exited = true;
          }
        } else if (loP < bot) {
          ev.push({ i: i, type: 'BD', act: 'exit', price: intra ? Math.min(bot, op) : c, level: bot, text: '박스 하단 ' + fmt(bot) + ' 이탈 — 전량 손절' });
          hold = false; exited = true;
        }
        if (exited) { }
        else if (entry === 'bo' && stop != null && loP < stop) {
          ev.push({ i: i, type: 'STOP', act: 'exit', price: intra ? Math.min(stop, op) : c, level: stop, text: '스탑라인 ' + fmt(stop) + ' 재이탈 — 매도' });
          hold = false; exited = true;
        }
      }
      if (!exited && hiP > top && pc <= top && (hold || okStage) && boxKnown(R, S, i, bx, obx)) {
        var g = volGrade(vr, S), bp = intra ? Math.max(top, op) : c;
        ev.push({ i: i, type: 'BO', act: hold ? 'add' : 'buy', price: bp, level: top, vol: vr, grade: g.code, stage: stage[i], wide: bx.wide, late: isLate(bp, top, S), half: R.half[i],
          text: (hold ? '박스 상단 ' + fmt(top) + ' 돌파 — 추가 매수 +30%' : '박스 상단 ' + fmt(top) + ' 돌파 — 매수') + ' · 거래량 ' + fmtR(vr) + ' ' + g.text + (R.half[i] ? ' (단축장 — 거래량 배수 왜곡)' : '') + cautionTxt(bp, top, bx, S) + ' · 스탑 ' + fmt(top) });
        hold = true; stop = top; rem = 1; sold = 0; entry = 'bo'; lowStop = null;
      }
      // 하단 근접 + 스토캐스틱 저점 매수(기법 ④)는 천기누설 스토캐스틱을 쓰므로 Stage Box 방식에서는 제외 — 융합 방식에서 사용
      posArr[i] = hold ? rem : 0;
    }
    ev.forEach(function (e) { if (e.type === 'BO' || e.type === 'LOW') e.offStage = S.stageFilter !== 'off' && e.stage !== 2; });
    R.events = ev; R.pos = posArr;
    R.state = { hold: hold, stop: stop, rem: rem, sold: sold, entry: entry };
    R.summary = summarize(R);

    // 매매 방식 3종: 기존(위 시뮬레이션) · 노바 천기누설 · 융합 — 같은 시세로 모두 계산해 1년 결과를 비교
    R.sims = { classic: { events: ev, state: R.state } };
    R.sims.nova = simNova(R, S);
    R.sims.f1 = { events: R.sims.nova.events, state: R.sims.nova.state };   // 융합①: 천기누설 신호 그대로
    R.sims.f2 = simChunVar(R, S, '2');
    R.sims.f3 = simChunVar(R, S, '3');
    R.sims.f4 = simKjcFirst(R, S);
    R.sims.fusion = R.sims['f' + S.fusionVar];
    R.nsum = novaSummary(R);
    R.csum = chunSummary(R, R.sims.nova);
    R.fcsum = fusionChun(R);
    R.fsum = fusionInfo(R);
    R.cmp = compareAll(R);
    R.mode = S.method;
    return R;
  }

  // ---------------------------------------------------------------- 천기누설 (폴더 매뉴얼 5-1): 종가가 EMA 3선(8·13·21)을 하나 뚫고 올라설 때마다
  // 분할 비율(532·334·333)만큼 매수, 하나 깨질 때마다 같은 비율만큼 매도 → 비중 = 종가가 위에 있는 선 수(0~3개)의 누적 비율
  function chunCum(S) { var tr = SPLITS[S.split]; return [0, tr[0], tr[0] + tr[1], 1]; }
  // 선 이탈 뒤 남는 비중. 532: 노바 설명대로 나올 때도 5·3·2 — 첫 이탈 50%, 두 번째 30%, 세 번째 20% 매도 (100 → 50 → 20 → 0%)
  // 334·333: 노바 봇 카드처럼 위에 남은 선 수의 누적 비중 (334: 100 → 60 → 30 → 0%). k = 마지막 매수 뒤 이미 이탈한 선 수, m = 이번에 이탈한 선 수, cnt = 위에 남은 선 수
  function sellTo(S, pos, cnt, k, m) {
    if (cnt <= 0) return 0;
    if (S.split !== '532') return Math.min(pos, chunCum(S)[cnt]);
    var tr = SPLITS['532'];
    for (var j = k; j < k + m; j++) pos -= j < 3 ? tr[j] : pos;
    return pos > 1e-9 ? pos : 0;
  }
  function pctTxt(f) { return Math.round(f * 100) + '%'; }
  function simNova(R, S) {
    var b = R.bars, n = R.n, P = R.novaPeriods, cum = chunCum(S), ev = [], pos = 0, prev = null, brk = 0, cntArr = new Array(n);
    for (var i = 0; i < n; i++) {
      var e = [R.nema[0][i], R.nema[1][i], R.nema[2][i]];
      if (e[0] == null || e[1] == null || e[2] == null) { cntArr[i] = null; continue; }
      var tgt, c = b[i].c, g0 = R.gc[i], cnt = 0, k;   // c = 체결가(실제 종가), g0 = 선 판정 기준가
      for (k = 0; k < 3; k++) if (g0 > e[k]) cnt++;
      cntArr[i] = cnt;
      if (prev === null) { prev = cnt; continue; }   // 데이터 시작 시점에 이미 위에 있던 선은 '돌파'로 보지 않음
      var pc = b[i - 1].c, gp = R.gc[i - 1], up = [], dn = [];
      for (k = 0; k < 3; k++) {
        var pe = R.nema[k][i - 1];
        if (pe == null) continue;
        if (gp <= pe && g0 > e[k]) up.push('EMA' + P[k]);
        if (gp > pe && g0 <= e[k]) dn.push('EMA' + P[k]);
      }
      if (cnt > prev && cum[cnt] > pos + 1e-9) {
        var amt = cum[cnt] - pos;
        ev.push({ i: i, type: 'CB', act: pos > 1e-9 ? 'add' : 'buy', unit: amt, price: c, cnt: cnt,
          text: R.gName + '가 ' + (up.length ? up.join('·') : '선') + ' 위로 — ' + pctTxt(amt) + ' 매수 · 3선 중 ' + cnt + '개 위 → 비중 ' + pctTxt(cum[cnt]) });
        pos = cum[cnt]; brk = 0;
      } else if (cnt < prev && pos > 1e-9 && (tgt = sellTo(S, pos, cnt, brk, prev - cnt)) < pos - 1e-9) {
        var sell = pos - tgt; brk += prev - cnt;
        if (tgt <= 1e-9) {
          ev.push({ i: i, type: 'CX', act: 'exit', price: c, cnt: cnt, text: R.gName + '가 ' + (dn.length ? dn.join('·') : '선') + ' 아래로 — ' + (cnt ? '3선 중 ' + cnt + '개 위' : '3선 모두 아래') + ' → 남은 ' + pctTxt(pos) + ' 전량 매도' });
          pos = 0;
        } else {
          ev.push({ i: i, type: 'CS', act: 'sell', frac: sell / pos, fracCur: true, unit: sell, price: c, cnt: cnt,
            text: R.gName + '가 ' + (dn.length ? dn.join('·') : '선') + ' 아래로 — ' + pctTxt(sell) + ' 매도 · 3선 중 ' + cnt + '개 위 → 비중 ' + pctTxt(tgt) });
          pos = tgt;
        }
      }
      prev = cnt;
    }
    R.cCnt = cntArr;
    return { events: ev, state: { hold: pos > 1e-9, rem: pos, cnt: prev, brk: brk } };
  }

  // ---------------------------------------------------------------- 융합②·③ (v1.3.0): 매수·매도 신호는 천기누설(532) 기준
  // ② 첫 매수 = Stage Box 상단 돌파 또는 하단 근접 + 스토캐스틱 저점 (100%) → 이후 천기누설 532: 선 이탈마다 비중 축소, 선 재돌파 시 다시 채움, 3선 모두 아래 = 전량
  // ③ 천기누설 신호 그대로 + 보유 중 박스 하단을 위에서 아래로 이탈하면 전량 손절
  function simChunVar(R, S, v) {
    var b = R.bars, n = R.n, P = R.novaPeriods, cum = chunCum(S), ev = [], pos = 0, prev = null, brk = 0;
    var boxes = R.boxes, boxAt = R.boxAt, stage = R.stage, intra = S.basis === 'intraday', lowArmed = true, lowStop = null;
    for (var i = 0; i < n; i++) {
      var e = [R.nema[0][i], R.nema[1][i], R.nema[2][i]];
      if (e[0] == null || e[1] == null || e[2] == null) continue;
      var tgt, c = b[i].c, g0 = R.gc[i], cnt = 0, k;   // c = 체결가(실제 종가), g0 = 선 판정 기준가
      for (k = 0; k < 3; k++) if (g0 > e[k]) cnt++;
      if (prev === null) { prev = cnt; continue; }
      var pc = b[i - 1].c, gp = R.gc[i - 1], up = [], dn = [];
      for (k = 0; k < 3; k++) {
        var pe = R.nema[k][i - 1];
        if (pe == null) continue;
        if (gp <= pe && g0 > e[k]) up.push('EMA' + P[k]);
        if (gp > pe && g0 <= e[k]) dn.push('EMA' + P[k]);
      }
      var bx = boxAt[i] >= 0 ? boxes[boxAt[i]] : null, done = false, op = b[i].o;
      if (pos <= 1e-9) lowStop = null;
      // ② 저점 진입 손절 (v1.3.1): 저점 진입한 거래는 진입 하단 −lowStopPct% 아래로 내려가면 남은 물량 전량 손절
      if (v === '2' && pos > 1e-9 && lowStop != null) {
        var loS = intra ? b[i].l : c;
        if (loS < lowStop) {
          ev.push({ i: i, type: 'BD', act: 'exit', price: intra ? Math.min(lowStop, op) : c, level: lowStop, text: '저점 진입 손절선 ' + fmt(lowStop) + ' (하단 −' + S.lowStopPct + '%) 이탈 — 남은 ' + pctTxt(pos) + ' 전량 손절 (융합②)' });
          pos = 0; lowStop = null; done = true;
        }
      }
      // ③ 박스 하단 손절: 보유 중, 전날 종가가 하단 위였는데 오늘 하단 아래로
      if (v === '3' && pos > 1e-9 && bx) {
        var loP = intra ? b[i].l : c, bot = bx.bottom, obd = prevBox(boxes, boxAt, i);
        if (obd && pc >= obd.bottom && loP < obd.bottom) bot = obd.bottom;   // 전날 박스 하단 이탈
        if (pc >= bot && loP < bot) {
          ev.push({ i: i, type: 'BD', act: 'exit', price: intra ? Math.min(bot, op) : c, level: bot, text: '박스 하단 ' + fmt(bot) + ' 이탈 — 남은 ' + pctTxt(pos) + ' 전량 손절 (융합③)' });
          pos = 0; done = true;
        }
      }
      // ② 미보유 → 박스 신호로만 첫 매수
      if (!done && v === '2' && pos <= 1e-9) {
        var cond = false;
        if (bx) {
          var top = bx.top, hiP = intra ? b[i].h : c, okStage = S.stageFilter !== 'only2' || stage[i] === 2, vr = R.volRatio[i], obu = prevBox(boxes, boxAt, i);
          var bt = obu && hiP > obu.top && pc <= obu.top ? obu : bx, btop = bt.top;   // 전날 박스 상단 돌파 포함
          if (hiP > btop && pc <= btop && okStage && boxKnown(R, S, i, bt, obu)) {
            var g = volGrade(vr, S), bp = intra ? Math.max(btop, op) : c;
            ev.push({ i: i, type: 'BO', act: 'buy', unit: 1, price: bp, level: btop, vol: vr, grade: g.code, stage: stage[i], wide: bt.wide, late: isLate(bp, btop, S), half: R.half[i],
              text: '박스 상단 ' + fmt(btop) + ' 돌파 — 100% 매수 (이후 천기누설 532 관리) · 3선 중 ' + cnt + '개 위 · 거래량 ' + fmtR(vr) + ' ' + g.text + cautionTxt(bp, btop, bt, S) });
            pos = 1; brk = 0; done = true; lowStop = null;
          } else if (okStage) {
            var pb = R.pend[i], lbot, ltop, lpend;
            if (pb && pb.bi < i) { lbot = pb.bottom; ltop = pb.top; lpend = true; } else { lbot = bx.bottom; ltop = top; lpend = false; }
            if (c >= lbot && c <= ltop) {
              var kk = R.stoch.k[i];
              cond = (c - lbot) / lbot * 100 <= S.nearPct && kk != null && kk <= S.stochLow;
              if (cond && lowArmed) {
                lowStop = lbot * (1 - S.lowStopPct / 100);
                ev.push({ i: i, type: 'LOW', act: 'buy', unit: 1, price: c, level: lbot, stage: stage[i], pend: lpend,
                  text: (lpend ? '형성 중 박스 잠정 하단 ' + fmt(lbot) + ' ' : '하단 ' + fmt(lbot) + ' ') + '근접(+' + ((c - lbot) / lbot * 100).toFixed(1) + '%) + 스토캐스틱 ' + kk.toFixed(0) + ' — 100% 매수 (이후 천기누설 532 관리) · 3선 중 ' + cnt + '개 위 · 손절 ' + fmt(lowStop) });
                pos = 1; brk = 0; done = true;
              }
            }
          }
        }
        lowArmed = !cond;
        prev = cnt;
        continue;
      }
      // 천기누설 532: 선 이탈 → 비중을 위에 남은 선 수에 맞춤, 선 돌파 → 비중 채움
      if (!done) {
        if (cnt > prev && cum[cnt] > pos + 1e-9 && (v !== '2' || pos > 1e-9)) {
          var amt = cum[cnt] - pos;
          ev.push({ i: i, type: 'CB', act: pos > 1e-9 ? 'add' : 'buy', unit: amt, price: c, cnt: cnt,
            text: R.gName + '가 ' + (up.length ? up.join('·') : '선') + ' 위로 — ' + pctTxt(amt) + ' 매수 · 3선 중 ' + cnt + '개 위 → 비중 ' + pctTxt(cum[cnt]) });
          pos = cum[cnt]; brk = 0;
        } else if (cnt < prev && pos > 1e-9 && (tgt = sellTo(S, pos, cnt, brk, prev - cnt)) < pos - 1e-9) {
          var sell = pos - tgt; brk += prev - cnt;
          if (tgt <= 1e-9) {
            ev.push({ i: i, type: 'CX', act: 'exit', price: c, cnt: cnt, text: R.gName + '가 ' + (dn.length ? dn.join('·') : '선') + ' 아래로 — ' + (cnt ? '3선 중 ' + cnt + '개 위' : '3선 모두 아래') + ' → 남은 ' + pctTxt(pos) + ' 전량 매도' });
            pos = 0;
          } else {
            ev.push({ i: i, type: 'CS', act: 'sell', frac: sell / pos, fracCur: true, unit: sell, price: c, cnt: cnt,
              text: R.gName + '가 ' + (dn.length ? dn.join('·') : '선') + ' 아래로 — ' + pctTxt(sell) + ' 매도 · 3선 중 ' + cnt + '개 위 → 비중 ' + pctTxt(tgt) });
            pos = tgt;
          }
        }
      }
      prev = cnt;
    }
    ev.forEach(function (x) { if (x.type === 'BO' || x.type === 'LOW') x.offStage = S.stageFilter !== 'off' && x.stage !== 2; });
    return { events: ev, state: { hold: pos > 1e-9, rem: pos, cnt: prev, brk: brk, lowStop: pos > 1e-9 ? lowStop : null } };
  }

  // ---------------------------------------------------------------- 융합④ (v1.7.0): KJC(김종철 기법) 1순위, 천기누설 2순위
  // 살지 팔지는 KJC 9가지 핵심 기법(3:3:3)이 정함. KJC 비중이 0이면 천기누설이 매수 신호여도 사지 않음
  // KJC 를 보유 중이고 KJC 의 마지막 신호가 매수이면 천기누설 비중까지 늘림(둘 중 큰 쪽). KJC 매도 신호가 나오면 늘린 몫을 모두 줄여 KJC 비중으로 돌아감
  // 천기누설 비중: 매수·박스 하단 손절은 융합③과 같음. 매도는 기준가가 3선 모두와 기준선(EMA55) 아래로 내려간 날 전량
  // 시세 160거래일 미만(KJC 계산 불가)이면 천기누설 비중의 절반까지만
  function kjcInfo(R) {
    var n = R.n, K = { ok: false, pct: 0, pos: new Array(n), dir: new Array(n), trades: [], ev: [], X: null, top: -1, last: -1 };
    for (var i = 0; i < n; i++) { K.pos[i] = 0; K.dir[i] = 0; }
    if (n < 160) return K;   // 60일선 구조를 읽을 수 없는 짧은 시세
    try {
      var X = KJC9.build(R.bars), ev = KJC9.k9(X), r = KJC9.run333(X, ev), j = 0, p = 0, d = 0, by = {};
      ev.forEach(function (e) { by[e.i] = e.side === 'sell' || by[e.i] === -1 ? -1 : 1; if (e.name === '60선 쌍봉 완성') K.top = e.i; if (e.i > K.last) K.last = e.i; });
      for (i = 0; i < n; i++) { while (j < r.trades.length && r.trades[j].i === i) p = KJC9.PCT[r.trades[j++].to] / 100; if (by[i]) d = by[i]; K.pos[i] = p; K.dir[i] = d; }
      K.ok = true; K.X = X; K.ev = ev; K.trades = r.trades; K.pct = p;
    } catch (e) { K.err = String(e && e.message || e); K.ok = false; for (i = 0; i < n; i++) { K.pos[i] = 0; K.dir[i] = 0; } }
    return K;
  }
  function kjcFirst(ok, a, k, dir) { return !ok ? a / 2 : k <= 1e-9 ? 0 : dir > 0 ? Math.max(k, a) : k; }
  function simKjcFirst(R, S) {
    var b = R.bars, n = R.n, P = R.novaPeriods, cum = chunCum(S), ev = [], a = 0, kp = 0, dir = 0, pos = 0, prev = null, intra = S.basis === 'intraday', aSince = -1;
    var boxes = R.boxes, boxAt = R.boxAt, K = R.kjc = kjcInfo(R), evs = {};
    K.ev.forEach(function (x) { (evs[x.i] = evs[x.i] || []).push(x); });
    for (var i = 0; i < n; i++) {
      var c = b[i].c, g0 = R.gc[i], a0 = a, k0 = kp, d0 = dir, px = c, ct = '', kt = '', stopLv = null, cnt = null, k;
      var e = [R.nema[0][i], R.nema[1][i], R.nema[2][i]], base = R.nema[3][i];
      if (e[0] != null && e[1] != null && e[2] != null) {
        cnt = 0; for (k = 0; k < 3; k++) if (g0 > e[k]) cnt++;
        if (prev !== null) {
          var bx = boxAt[i] >= 0 ? boxes[boxAt[i]] : null, pc = b[i - 1].c;
          if (a > 1e-9 && bx) {
            var loP = intra ? b[i].l : c, bot = bx.bottom, obd = prevBox(boxes, boxAt, i);
            if (obd && pc >= obd.bottom && loP < obd.bottom) bot = obd.bottom;
            if (pc >= bot && loP < bot) { stopLv = bot; a = 0; ct = '박스 하단 ' + fmt(bot) + ' 이탈 — 천기누설 손절'; }
          }
          if (stopLv == null) {
            if (a > 1e-9 && cnt === 0 && base != null && g0 < base) { a = 0; ct = R.gName + '가 3선과 EMA' + P[3] + ' 모두 아래로 — 천기누설 매도'; }
            else if (cnt > prev && cum[cnt] > a + 1e-9) {
              var up = []; for (k = 0; k < 3; k++) if (R.nema[k][i - 1] != null && R.gc[i - 1] <= R.nema[k][i - 1] && g0 > e[k]) up.push('EMA' + P[k]);
              a = cum[cnt]; if (a0 <= 1e-9) aSince = i; ct = R.gName + '가 ' + (up.length ? up.join('·') : '선') + ' 위로 — 천기누설 ' + pctTxt(a0) + ' → ' + pctTxt(a);
            }
          }
        }
        prev = cnt;
      }
      kp = K.pos[i]; dir = K.dir[i];
      if (evs[i] && (Math.abs(kp - k0) > 1e-9 || dir !== d0)) {
        var nm = []; evs[i].forEach(function (x) { if ((x.side === 'buy' ? 1 : -1) === dir && nm.indexOf(x.name) < 0) nm.push(x.name); });
        kt = 'KJC ' + nm.join('·') + ' — KJC ' + (Math.abs(kp - k0) > 1e-9 ? pctTxt(k0) + ' → ' + pctTxt(kp) : (dir > 0 ? '매수 흐름' : '매도 신호'));
      }
      var tg = kjcFirst(K.ok, a, kp, dir), d = tg - pos;
      if (Math.abs(d) < 1e-9) continue;
      // KJC 상태가 그대로였으면 천기누설이 만든 변화, 아니면 KJC 가 만든 변화
      var byC = Math.abs(kjcFirst(K.ok, a0, kp, dir) - pos) < 1e-9, tx = byC ? ct : kt;
      if (byC && stopLv != null && intra) px = Math.min(stopLv, b[i].o);
      if (!byC && d > 0 && a > kp + 1e-9) tx += ' (천기누설 비중 ' + pctTxt(a) + '까지 늘림)';
      var o = { i: i, price: px, cnt: cnt, unit: Math.abs(d), text: tx + ' · 비중 ' + pctTxt(pos) + ' → ' + pctTxt(tg) };
      if (d > 0) { o.type = byC ? 'CB' : 'KB'; o.act = pos > 1e-9 ? 'add' : 'buy'; }
      else if (tg <= 1e-9) { o.type = byC && stopLv != null ? 'BD' : 'KX'; o.act = 'exit'; if (byC && stopLv != null) o.level = stopLv; }
      else { o.type = byC ? 'CS' : 'KS'; o.act = 'sell'; o.frac = -d / pos; o.fracCur = true; if (byC && stopLv != null) o.level = stopLv; }
      ev.push(o); pos = tg <= 1e-9 ? 0 : tg;
    }
    return { events: ev, state: { hold: pos > 1e-9, rem: pos, cnt: prev, brk: 0, a: a, k: kp, dir: dir, aSince: a > 1e-9 ? aSince : -1 } };
  }
  // 융합④ ③·④ 카드 문구와 다음 기준 가격
  function kjcFirstInfo(R, out, bx) {
    var S = R.S, P = R.novaPeriods, st = R.sims.f4.state, K = R.kjc, cum = out.cum, e = out.e, c = out.price, gn = out.gName, i = R.n - 1, b = R.bars;
    function px(v) { return fmt(v) + ' (' + sgn(pct(v, c)) + ')'; }
    function tgt(a) { return kjcFirst(K.ok, a, st.k, st.dir); }
    var td = out.today[out.today.length - 1], split = 'KJC ' + (K.ok ? pctTxt(st.k) : '계산 안 됨') + ' · 천기누설 ' + pctTxt(st.a);
    if (td) {
      out.code = td.act === 'exit' ? 'cexit' : td.act === 'sell' ? 'csell' : 'cbuy';
      out.text = (td.act === 'exit' ? (td.type === 'BD' ? '전량 손절' : '전량 매도') : td.act === 'sell' ? '일부 매도' : '매수') + ' — 오늘 ' + td.text;
    } else if (st.rem >= 1 - 1e-9) { out.code = 'cfull'; out.text = '100% 보유 — ' + split; }
    else if (st.hold) { out.code = 'cpart'; out.text = '부분 보유 — 비중 ' + pctTxt(st.rem) + ' · ' + split; }
    else { out.code = 'cout'; out.text = K.ok ? 'KJC 매수 신호 대기' + (st.a > 1e-9 ? ' — 천기누설은 매수 상태지만 KJC가 1순위라 아직 사지 않음' : '') : '관망 — 천기누설 매수 신호 대기'; }
    out.label = CHUN_STATUS[out.code] + (out.code === 'cpart' ? ' ' + pctTxt(st.rem) : '');
    out.part = { a: st.a, k: st.k, ok: K.ok, dir: st.dir, aSince: st.aSince >= 0 ? b[st.aSince].t : '' };
    out.levels = []; out.action = [];
    var A = out.action;
    // KJC 기준 가격이 먼저
    if (K.ok) KJC9.status(K.X, K.ev).filter(function (x) { return x.state === 'wait' && x.need != null && x.by === '종가' && Math.abs(x.gap) <= 15 && (x.side === 'buy' || st.hold); }).slice(0, 3).forEach(function (x) {
      var buy = x.side === 'buy';
      out.orders.push({ k: 'KJC ' + x.name + ' (종가 ' + (buy ? '돌파 → 매수' : '이탈 → 매도') + ')', v: x.need });
      A.push('KJC ' + x.name + ': 종가 ' + fmt(x.need) + ' (' + sgn(x.gap) + ') ' + (buy ? '돌파 시 매수 신호' : '이탈 시 매도 신호'));
    });
    [0, 1, 2].sort(function (x, y) { return e[y] - e[x]; }).forEach(function (k) {
      if (out.above[k]) return;
      var na = cum[e.filter(function (w, j) { return j === k || w < e[k]; }).length], w = tgt(na);
      if (na <= st.a + 1e-9 || w <= st.rem + 1e-9) return;
      out.levels.push({ k: k, p: P[k], v: e[k], above: false, weight: w });
      A.push('내일 ' + gn + ' ' + px(e[k]) + ' 초과 → EMA' + P[k] + ' 돌파, 비중 ' + pctTxt(w) + ' (' + pctTxt(w - st.rem) + ' 매수)');
    });
    if (st.a > 1e-9 && out.base != null && tgt(0) < st.rem - 1e-9) {
      var all = e.concat([out.base]), m = 0, w0 = tgt(0); all.forEach(function (v, j) { if (v < all[m]) m = j; });
      out.levels.push({ k: m, p: P[m], v: all[m], above: true, weight: w0 });
      A.push('내일 ' + gn + ' ' + px(all[m]) + ' 아래 → 3선과 EMA' + P[3] + ' 모두 이탈, 비중 ' + pctTxt(w0) + '로 축소. 선 하나만 깨지면 팔지 않음');
      if (bx && R.summary.price >= bx.bottom) {
        out.orders.push({ k: '박스 하단 손절 (' + (S.basis === 'intraday' ? '장중' : '종가') + ' 이 아래 → 비중 ' + pctTxt(w0) + ')', v: bx.bottom });
        A.push('박스 하단 ' + fmt(bx.bottom) + ' 아래로 내려가면 비중 ' + pctTxt(w0) + '로 축소');
      }
    }
    if (!K.ok) { out.extra.push('시세가 짧아(160거래일 미만) KJC를 계산할 수 없음 — 천기누설 비중의 절반까지만 사용'); return out; }
    if (st.hold) A.push(st.dir > 0 ? 'KJC 매도 신호가 나오면 KJC 비중으로 바로 줄임 (KJC가 1순위)' : 'KJC 마지막 신호가 매도 — 천기누설이 매수여도 늘리지 않음 (KJC 매수 신호 대기)');
    var lt = null; K.ev.forEach(function (x) { if (x.i === K.last && (x.side === 'buy' ? 1 : -1) === st.dir) lt = lt ? { i: x.i, side: x.side, name: lt.name.indexOf(x.name) < 0 ? lt.name + '·' + x.name : lt.name } : { i: x.i, side: x.side, name: x.name }; });
    out.kjcLast = lt ? { t: b[lt.i].t, side: lt.side, name: lt.name } : null;
    if (K.top >= 0 && i - K.top <= 20) { out.warn = '⚠ KJC 60선 쌍봉 완성 (' + b[K.top].t + ') — 과거 시험에서 뒤 수익이 평소보다 낮았던 신호, 신규 매수는 신중히'; A.unshift(out.warn); }
    return out;
  }

  // 융합 ③·④ 카드용: 천기누설 상태(선택한 융합 시뮬레이션 기준) + 방식별 보완
  function fusionChun(R) {
    var S = R.S, v = S.fusionVar, sim = R.sims.fusion, out = chunSummary(R, sim), s = R.summary, bx = s.box, i = R.n - 1;
    out.extra = []; out.orders = [];
    if (out.code === 'na') return out;
    if (v === '4') return kjcFirstInfo(R, out, bx);
    var todayBuy = out.today.filter(function (x) { return x.type === 'BO' || x.type === 'LOW'; })[0];
    var todayBD = out.today.filter(function (x) { return x.type === 'BD'; })[0];
    if (todayBuy) { out.code = 'cbuy'; out.text = '매수 — ' + todayBuy.text; out.label = CHUN_STATUS.cbuy; }
    if (todayBD) { out.code = 'cexit'; out.text = '전량 손절 — ' + todayBD.text; out.label = CHUN_STATUS.cexit; }
    if (v === '2' && !sim.state.hold && !todayBD) {
      out.code = 'cout'; out.label = '진입 대기';
      out.text = '진입 대기 — 융합②는 박스 신호(상단 돌파 · 하단 근접 + 스토캐스틱 ' + S.stochLow + ' 이하)로만 첫 매수';
      out.levels = []; out.action = [];
      var A = out.action;
      if (bx) {
        if (s.status === 'inside' || s.status === 'near') {
          A.push(bx.wide ? '박스 폭 과대 — 상단 ' + fmt(bx.top) + ' 예약 매수 보류 (새 박스 대기)' : '상단 ' + fmt(bx.top) + ' 돌파 시 100% 매수');
          out.orders.push({ k: bx.wide ? '(보류) 상단 돌파 — 박스 폭 과대' : '예약 매수 (상단 돌파 · 100%)', v: bx.top });
          if (s.status === 'near') {
            var kk = s.stochK;
            A.push('하단 근접 — 스토캐스틱 ' + (kk == null ? '-' : kk.toFixed(0)) + (kk != null && kk <= S.stochLow ? ' (' + S.stochLow + ' 이하 충족)' : ' → ' + S.stochLow + ' 이하로 내려오면 저점 매수'));
          }
        } else if (s.status === 'breakout' || s.status === 'extended') A.push('박스 상단 위 · 미보유 — 추격 매수 안 함 (상단 재돌파 또는 새 박스 대기)');
        else if (s.status === 'breakdown') A.push('박스 하단 ' + fmt(bx.bottom) + ' 이탈 — 새 박스 대기');
      } else A.push('확정된 박스가 아직 없습니다 — 새 박스 대기');
      var pb = R.pend && R.pend[i];
      if (pb && pb.bi < i) A.push('새 박스 형성 중 — 잠정 하단 ' + fmt(pb.bottom) + ' 위 ' + S.nearPct + '% 이내 + 스토캐스틱 ' + S.stochLow + ' 이하면 저점 매수');
      A.push('매수 후에는 천기누설 532로 관리 — 선 이탈마다 비중 축소 · 선 재돌파 시 다시 채움 · 3선 모두 아래 전량 (저점 진입은 하단 −' + S.lowStopPct + '% 손절)');
    } else if (v === '2') {
      if (sim.state.lowStop != null) {
        out.orders.unshift({ k: '저점 진입 손절 (' + (S.basis === 'intraday' ? '장중' : '종가') + ' 이 아래 → 전량, 하단 −' + S.lowStopPct + '%)', v: sim.state.lowStop });
        out.action.unshift('저점 진입 보유 중 — ' + fmt(sim.state.lowStop) + ' (진입 하단 −' + S.lowStopPct + '%) 아래로 내려가면 남은 물량 전량 손절');
      }
      out.extra.push('융합② — 박스 신호로 진입한 거래를 천기누설 532 규칙으로 관리 중 (최대 100%)');
    }
    if (v === '3') {
      if (!sim.state.hold && !todayBD && out.cnt > 0 && out.code === 'cout') out.text = '관망 — 3선 중 ' + out.cnt + '개 위 (새로 뚫고 올라서는 선부터 매수)';
      if (sim.state.hold && bx && s.price < bx.bottom) {
        // 이미 박스 하단 아래에서 (다시) 매수한 상태: 하단을 '위에서 아래로' 깨는 손절은 하단 위로 올라선 뒤부터 적용
        out.action.push('현재가가 이미 박스 하단 ' + fmt(bx.bottom) + ' 아래 — 박스 손절은 하단 위로 올라선 뒤부터 적용, 지금은 선 이탈·3선 모두 아래로 관리 (융합③)');
      } else if (sim.state.hold && bx) {
        out.orders.push({ k: '박스 하단 손절 (' + (S.basis === 'intraday' ? '장중' : '종가') + ' 이 아래 → 전량)', v: bx.bottom });
        out.action.push('박스 하단 ' + fmt(bx.bottom) + ' 아래로 내려가면 남은 물량 전량 손절 (융합③)');
      } else if (bx) out.extra.push('융합③ — 매수 후 박스 하단(' + fmt(bx.bottom) + ') 이탈 시 전량 손절');
    }
    if (v === '1') out.extra.push('융합① — 매수·매도는 천기누설 신호 그대로, 박스는 참고');
    return out;
  }
  // 융합 ② 카드(Stage Box)의 할 일 · ④ 추가 가격
  function fusionInfo(R) {
    var S = R.S, v = S.fusionVar, st = R.sims.fusion.state, bx = R.summary.box, act = [];
    if (v === '1') act.push('융합①은 박스를 참고로만 봅니다 — 매매는 천기누설 신호 (③ · ④)');
    else if (v === '2') act.push(st.hold ? '박스 신호로 진입 완료 — 이후 매매는 천기누설 532 (③ · ④)' + (st.lowStop != null ? ' · 저점 진입 손절 ' + fmt(st.lowStop) : '') : '첫 매수는 박스 신호로 — 상단 돌파 또는 하단 근접 + 스토캐스틱 ' + S.stochLow + ' 이하 (저점 진입은 하단 −' + S.lowStopPct + '% 손절) (③ · ④)');
    else if (v === '4') act.push('매수·매도는 KJC 신호가 먼저 (③ · ④)' + (st.hold && bx && R.summary.price >= bx.bottom && R.fcsum.orders.some(function (o) { return o.k.indexOf('박스 하단 손절') === 0; }) ? ' — 박스 하단 ' + fmt(bx.bottom) + ' 이탈 시 천기누설로 늘린 몫 손절' : ' — 박스는 천기누설로 늘린 몫의 손절선으로만 사용'));
    else act.push(st.hold && bx && R.summary.price < bx.bottom ? '현재가가 이미 박스 하단 ' + fmt(bx.bottom) + ' 아래 — 박스 손절은 하단 위로 올라선 뒤부터 적용 (③ · ④)' : st.hold && bx ? '손절선 = 박스 하단 ' + fmt(bx.bottom) + ' (이탈 시 전량) — 매수·분할 매도는 천기누설 신호 (③ · ④)' : '매수는 천기누설 신호 (③ · ④) — 보유 중 박스 하단 이탈 시 전량 손절');
    return { actions: act, orders: R.fcsum.orders };
  }

  // ---------------------------------------------------------------- (v1.2.x 융합 — v1.3.0부터 사용 안 함) 진입 = Stage Box 돌파·저점 신호 중 3선 모두 55선 위일 때만
  // 손절 = Stage Box (돌파선 재이탈 · 박스 하단 이탈, 저점 진입은 하단 −lowStopPct%) / 관리 = 꼬임 시 1회 정리 · 3선 모두 55선 아래면 전량
  function simFusion(R, S) {
    var bars = R.bars, n = R.n, boxes = R.boxes, boxAt = R.boxAt, stage = R.stage, volRatio = R.volRatio, P = R.novaPeriods;
    var trimF = TRIMS[S.novaTrim], ev = [], hold = false, stop = null, rem = 0, entry = null, lowArmed = true, lowStop = null, trimmed = false, entryI = -1, lbot, ltop, lpend;
    for (var i = 1; i < n; i++) {
      var bx = boxAt[i] >= 0 ? boxes[boxAt[i]] : null;
      if (!bx) continue;
      var c = bars[i].c, pc = bars[i - 1].c, vr = volRatio[i], top = bx.top, bot = bx.bottom;
      var intra = S.basis === 'intraday', hiP = intra ? bars[i].h : c, loP = intra ? bars[i].l : c, op = bars[i].o;
      var exited = false, cond = false;
      var okStage = S.stageFilter !== 'only2' || stage[i] === 2;
      // 3선 조건: 종가 판정이면 그날 종가, 장중 판정(예약 주문)이면 주문을 거는 전날 종가 기준
      var nOkBO = (intra ? R.nAll[i - 1] : R.nAll[i]) === true, nOkLow = R.nAll[i] === true;
      if (hold) {
        if (entry === 'low' && lowStop != null) {
          if (loP < lowStop) {
            ev.push({ i: i, type: 'BD', act: 'exit', price: intra ? Math.min(lowStop, op) : c, level: lowStop, text: '저점 진입 손절선 ' + fmt(lowStop) + ' (하단 −' + S.lowStopPct + '%) 이탈 — 전량 손절' });
            hold = false; exited = true;
          }
        } else if (loP < bot) {
          ev.push({ i: i, type: 'BD', act: 'exit', price: intra ? Math.min(bot, op) : c, level: bot, text: '박스 하단 ' + fmt(bot) + ' 이탈 — 전량 손절' });
          hold = false; exited = true;
        }
        if (!exited && entry === 'bo' && stop != null && loP < stop) {
          ev.push({ i: i, type: 'STOP', act: 'exit', price: intra ? Math.min(stop, op) : c, level: stop, text: '스탑라인 ' + fmt(stop) + ' 재이탈 — 매도' });
          hold = false; exited = true;
        }
        if (!exited && R.nBelow[i] === true) {
          ev.push({ i: i, type: 'NS', act: 'exit', price: c, text: '3선(' + P[0] + '·' + P[1] + '·' + P[2] + ') 모두 ' + P[3] + '선 아래 — 전량 매도' });
          hold = false; exited = true;
        }
        if (!exited && !trimmed && i > entryI && R.nAlign[i - 1] === true && R.nAlign[i] === false) {
          trimmed = true;
          if (trimF > 0) {
            rem = Math.max(0, rem * (1 - trimF));
            ev.push({ i: i, type: 'NT', act: 'sell', frac: trimF, fracCur: true, price: c, text: '3선 꼬임(정배열 깨짐) — ' + TRIM_TEXT[S.novaTrim] + ' 정리 · ' + R.nCnt[i] + '/3 ' + P[3] + '선 위 (잔여 ' + Math.round(rem * 100) + '%)' });
          } else ev.push({ i: i, type: 'NW', act: 'none', price: c, text: '3선 꼬임(정배열 깨짐) — 경고 (정리 안 함 설정)' });
        }
      }
      if (!exited && hiP > top && pc <= top && (hold || okStage)) {
        var g = volGrade(vr, S);
        if (nOkBO) {
          ev.push({ i: i, type: 'BO', act: hold ? 'add' : 'buy', price: intra ? Math.max(top, op) : c, level: top, vol: vr, grade: g.code, stage: stage[i], wide: bx.wide, half: R.half[i],
            text: (hold ? '박스 상단 ' + fmt(top) + ' 돌파 — 추가 매수 +30%' : '박스 상단 ' + fmt(top) + ' 돌파 — 매수') + ' · 3선 모두 ' + P[3] + '선 위 · 거래량 ' + fmtR(vr) + ' ' + g.text + (R.half[i] ? ' (단축장 — 거래량 배수 왜곡)' : '') + (bx.wide ? ' · 박스 폭 ' + bx.width.toFixed(0) + '% 과대' : '') + ' · 스탑 ' + fmt(top) });
          if (!hold) { trimmed = false; entryI = i; }
          hold = true; stop = top; rem = 1; entry = 'bo'; lowStop = null;
        } else {
          var cntB = intra ? R.nCnt[i - 1] : R.nCnt[i];
          ev.push({ i: i, type: 'SKIP', act: 'none', price: c, level: top, stage: stage[i], vol: vr, text: '박스 상단 ' + fmt(top) + ' 돌파 — 3선 ' + (cntB == null ? '-' : cntB) + '/3만 ' + P[3] + '선 위 → ' + (hold ? '추가 매수 안 함' : '진입 안 함') });
        }
      } else if (!exited && !hold && okStage && (function () {
          // 하단 기준: 새 박스가 형성 중(상단 확정 · 하단은 확정 전, 그 저점을 하루 이상 지킴)이면 그 잠정 하단, 아니면 확정 박스 하단
          var pb = R.pend[i];
          if (pb && pb.bi < i) { lbot = pb.bottom; ltop = pb.top; lpend = true; } else { lbot = bot; ltop = top; lpend = false; }
          return c >= lbot && c <= ltop;
        })()) {
        var kk = R.stoch.k[i];
        var near = (c - lbot) / lbot * 100 <= S.nearPct;
        cond = near && kk != null && kk <= S.stochLow;
        if (cond && lowArmed) {
          if (nOkLow) {
            lowStop = lbot * (1 - S.lowStopPct / 100);
            ev.push({ i: i, type: 'LOW', act: 'buy', price: c, level: lbot, stage: stage[i], pend: lpend, text: (lpend ? '형성 중 박스 잠정 하단 ' + fmt(lbot) + ' ' : '') + '하단 근접(+' + ((c - lbot) / lbot * 100).toFixed(1) + '%) + 스토캐스틱 ' + kk.toFixed(0) + ' — 저점 진입 · 3선 모두 ' + P[3] + '선 위 · 손절 ' + fmt(lowStop) });
            hold = true; stop = lowStop; rem = 1; entry = 'low'; trimmed = false; entryI = i;
          } else ev.push({ i: i, type: 'SKIP', act: 'none', price: c, level: lbot, stage: stage[i], text: (lpend ? '잠정 하단 ' : '') + '하단 근접 + 스토캐스틱 ' + kk.toFixed(0) + ' 저점 신호 — 3선 ' + (R.nCnt[i] == null ? '-' : R.nCnt[i]) + '/3만 ' + P[3] + '선 위 → 진입 안 함' });
        }
      }
      lowArmed = !cond;
    }
    ev.forEach(function (e) { if (e.type === 'BO' || e.type === 'LOW') e.offStage = S.stageFilter !== 'off' && e.stage !== 2; });
    return { events: ev, state: { hold: hold, stop: stop, rem: rem, entry: entry, trimmed: trimmed, entryI: entryI, lowStop: lowStop } };
  }

  // ---------------------------------------------------------------- 거래 손익: 매번 첫 매수 1단위, 보유 중 돌파 추가 매수 0.3단위, 보유 중이면 오늘 종가로 평가
  function ledger(R, events) {
    var last = R.bars[R.n - 1].c, trades = [], cur = null;
    for (var k = 0; k < events.length; k++) {
      var e = events[k], p = e.price;
      if (!(p > 0) || !e.act || e.act === 'none') continue;
      if (e.act === 'buy') {
        if (cur) { cur.proceeds += cur.shares * p; cur.shares = 0; cur.xi = e.i; cur.xp = p; }
        var u0 = e.unit != null ? e.unit : 1;
        cur = { ei: e.i, ep: p, kind: e.type, shares: u0 / p, base: u0 / p, cost: u0, proceeds: 0, adds: 0, sells: 0, xi: null, xp: null, xtype: null };
        trades.push(cur);
        continue;
      }
      if (!cur) continue;
      if (e.act === 'add') { var ua = e.unit != null ? e.unit : ADD_UNIT; cur.shares += ua / p; cur.base = cur.shares; cur.cost += ua; cur.adds++; }
      else if (e.act === 'sell') {
        var q = (e.fracCur ? cur.shares : cur.base) * e.frac;
        if (e.closeAll || q >= cur.shares - 1e-12) q = cur.shares;
        cur.proceeds += q * p; cur.shares -= q; cur.sells++;
        if (cur.shares <= 1e-12) { cur.shares = 0; cur.xi = e.i; cur.xp = p; cur.xtype = e.type; cur = null; }
      } else if (e.act === 'exit') {
        cur.proceeds += cur.shares * p; cur.shares = 0; cur.xi = e.i; cur.xp = p; cur.xtype = e.type; cur = null;
      }
    }
    trades.forEach(function (t) { t.open = t.xi == null; t.value = t.proceeds + t.shares * last; t.pnl = t.value - t.cost; t.ret = t.pnl / t.cost; });
    return trades;
  }

  function tradeStats(trades, ws) {
    var o = { n: 0, wins: 0, pnl: 0, best: null, worst: null, open: 0, list: [] };
    trades.forEach(function (t) {
      if (t.ei < ws) return;
      o.n++; o.list.push(t);
      if (t.pnl > 0) o.wins++;
      o.pnl += t.pnl;
      if (o.best == null || t.pnl > o.best) o.best = t.pnl;
      if (o.worst == null || t.pnl < o.worst) o.worst = t.pnl;
      if (t.open) o.open++;
    });
    o.winRate = o.n ? o.wins / o.n : null;
    return o;
  }

  // 1년 운용 수익 (v1.6.0): ws 전날 종가부터 오늘 종가까지, 전체 자금을 그날 비중만큼 넣고 따랐을 때의 수익(복리). 1년 전에 사서 이어 온 보유도 포함
  function equity(R, events, ws) {
    var b = R.bars, v = 1, w = 0, q = 0;
    for (var i = 0; i < R.n; i++) {
      var p = i ? b[i - 1].c : b[0].c;
      for (; q < events.length && events[q].i === i; q++) {
        var e = events[q];
        if (!e.act || e.act === 'none' || !(e.price > 0)) continue;
        if (i >= ws) v *= 1 + w * (e.price / p - 1);
        p = e.price;
        if (e.act === 'exit') w = 0;
        else if (e.act === 'sell') w = e.unit != null ? Math.max(0, w - e.unit) : w * (1 - e.frac);
        else w = Math.min(1, e.act === 'buy' ? (e.unit != null ? e.unit : 1) : w + (e.unit != null ? e.unit : 0));
      }
      if (i >= ws) v *= 1 + w * (b[i].c / p - 1);
    }
    return v - 1;
  }

  // 최근 252거래일(약 1년) 안에 진입한 거래만 집계 + 1년 보유(252거래일 전 종가 매수 → 오늘 종가)
  function compareAll(R) {
    var n = R.n, b = R.bars, ws = Math.max(1, n - 252), last = b[n - 1].c;
    var out = { ws: ws, days: n - ws, from: b[ws - 1].t, bh: last / b[ws - 1].c - 1, trades: {} };
    CMP_ORDER.forEach(function (k) {
      var tr = ledger(R, R.sims[k].events);
      out.trades[k] = tr;
      out[k] = tradeStats(tr, ws);
      out[k].eq = equity(R, R.sims[k].events, ws);
    });
    return out;
  }

  // 내일 종가 P로 EMA를 한 번 더 계산할 때 짧은 선(a)이 긴 선(b) 위가 되는 경계 가격 — 내일 종가 > x 이면 a > b
  function crossPrice(Ea, na, Eb, nb) {
    if (Ea == null || Eb == null) return null;
    var aa = 2 / (na + 1), ab = 2 / (nb + 1), d = aa - ab;
    if (!(d > 1e-12)) return null;   // a가 b보다 짧은 기간일 때만 계산
    return ((1 - ab) * Eb - (1 - aa) * Ea) / d;
  }

  var NOVA_STATUS = { nbuy: '매수 신호', nsell: '매도 신호', nhold: '보유 구간', nwarn: '꼬임 경고', nout: '관망', nwait: '대기', na: '데이터 부족' };
  var CHUN_STATUS = { cbuy: '매수', csell: '일부 매도', cexit: '전량 매도', cfull: '100% 보유', cpart: '부분 보유', cout: '관망', na: '데이터 부족' };

  // 천기누설 오늘 상태 · 내일 종가 기준 가격
  // (c = 기준가: HA 종가 또는 실제 종가) EMA 성질: 내일 종가 > 오늘 EMA ⇔ 내일 종가 > 내일 EMA → 각 선의 '내일 돌파·이탈 가격' = 오늘 EMA 값
  function chunSummary(R, simArg) {
    var S = R.S, n = R.n, i = n - 1, b = R.bars, P = R.novaPeriods, sim = simArg || R.sims.nova, cum = chunCum(S), c = R.gc[i], gn = R.gName;
    var e = [0, 1, 2].map(function (k) { return R.nema[k][i]; });
    var out = { e: e, base: R.nema[3][i], P: P, price: c, gName: gn, longCnt: R.nCnt[i], cum: cum, state: sim.state, haRed: R.ha[i].c < R.ha[i].o,
      today: sim.events.filter(function (x) { return x.i === i; }), action: [], levels: [] };
    if (e[0] == null || e[1] == null || e[2] == null) { out.code = 'na'; out.label = CHUN_STATUS.na; out.text = '데이터 부족 (' + P[2] + '거래일 이상 필요)'; return out; }
    out.above = e.map(function (v) { return c > v; });
    out.cnt = out.above.filter(Boolean).length;
    out.align = e[0] > e[1] && e[1] > e[2];
    out.baseAbove = out.base != null ? c > out.base : null;
    var pos = sim.state.rem, t = out.today.map(function (x) { return x.type; });
    if (t.indexOf('CB') >= 0) { out.code = 'cbuy'; out.text = '매수 — 오늘 ' + out.today.filter(function (x) { return x.type === 'CB'; })[0].text; }
    else if (t.indexOf('CX') >= 0) { out.code = 'cexit'; out.text = '전량 매도 — 오늘 ' + gn + (out.cnt ? '가 선 이탈 (3선 중 ' + out.cnt + '개 위) — 남은 비중 모두 매도' : '가 3선 모두 아래로'); }
    else if (t.indexOf('CS') >= 0) { out.code = 'csell'; out.text = '일부 매도 — ' + out.today.filter(function (x) { return x.type === 'CS'; })[0].text; }
    else if (pos >= 1 - 1e-9) { out.code = 'cfull'; out.text = '100% 보유 — ' + (out.cnt === 3 ? gn + '가 3선 모두 위' : gn + '가 3선 중 ' + out.cnt + '개 위'); }
    else if (pos > 1e-9) { out.code = 'cpart'; out.text = '부분 보유 — 비중 ' + pctTxt(pos) + ' (3선 중 ' + out.cnt + '개 위)'; }
    else { out.code = 'cout'; out.text = out.cnt ? '관망 — 3선 중 ' + out.cnt + '개 위 (' + (sim.events.length ? '이미 전량 매도' : '데이터 시작 시점부터 위') + ' · 새로 뚫는 선부터 매수)' : '관망 — ' + gn + '가 3선 모두 아래'; }
    out.label = CHUN_STATUS[out.code] + (out.code === 'cpart' ? ' ' + pctTxt(pos) : '');
    // 내일 종가 기준 가격: 높은 선부터
    var ord = [0, 1, 2].sort(function (x, y) { return e[y] - e[x]; });
    ord.forEach(function (k) {
      var v = e[k], ab = out.above[k];
      // 내일 종가가 v 바로 위/아래일 때 위에 있게 되는 선 수
      var cntAfter = e.filter(function (w, j) { return ab ? (j !== k && w < v) : (j === k || w < v); }).length;
      out.levels.push({ k: k, p: P[k], v: v, above: ab, cntAfter: cntAfter, weight: ab && pos > 1e-9 ? sellTo(S, pos, cntAfter, sim.state.brk || 0, out.cnt - cntAfter) : cum[cntAfter] });
    });
    var A = out.action;
    function px(v) { return fmt(v) + ' (' + sgn(pct(v, c)) + ')'; }
    out.levels.forEach(function (L) {
      if (L.above && pos > 1e-9 && L.weight < pos - 1e-9) A.push('내일 ' + gn + ' ' + px(L.v) + ' 이하 → EMA' + L.p + ' 이탈, 비중 ' + pctTxt(L.weight) + (L.weight <= 1e-9 ? ' (전량 매도)' : ' (' + pctTxt(pos - L.weight) + ' 매도)'));
      if (!L.above && L.weight > pos + 1e-9) A.push('내일 ' + gn + ' ' + px(L.v) + ' 초과 → EMA' + L.p + ' 돌파, 비중 ' + pctTxt(L.weight) + ' (' + pctTxt(L.weight - pos) + ' 매수)');
    });
    if (out.code === 'cout' && out.cnt && !A.length) A.push('위에 있던 선 중 하나가 깨졌다가 다시 올라서거나, 아래에 있는 선을 새로 뚫으면 매수');
    return out;
  }

  function novaSummary(R) {
    var S = R.S, n = R.n, i = n - 1, b = R.bars, P = R.novaPeriods, sim = R.sims.fusion, tt = TRIM_TEXT[S.novaTrim];
    var e = R.nema.map(function (a) { return a[i]; });
    var out = { e: e, P: P, cnt: R.nCnt[i], all: R.nAll[i], below: R.nBelow[i], align: R.nAlign[i], state: sim.state, price: b[i].c,
      haRed: R.ha[i].c < R.ha[i].o, today: sim.events.filter(function (x) { return x.i === i; }), action: [] };
    if (e[0] == null || e[1] == null || e[2] == null || e[3] == null) {
      out.code = 'na'; out.label = NOVA_STATUS.na; out.text = '데이터 부족 (' + P[3] + '거래일 이상 필요)'; out.cross = [null, null, null];
      out.buyPrice = out.sellPrice = out.trimPrice = null;
      return out;
    }
    out.cross = [0, 1, 2].map(function (k) { return crossPrice(e[k], P[k], e[3], P[3]); });
    var ok = out.cross.every(function (x) { return x != null; });
    out.buyPrice = ok ? Math.max.apply(null, out.cross) : null;   // 내일 종가 > 이 값 → 3선 모두 기준선 위
    out.sellPrice = ok ? Math.min.apply(null, out.cross) : null;  // 내일 종가 < 이 값 → 3선 모두 기준선 아래
    var a1 = crossPrice(e[0], P[0], e[1], P[1]), a2 = crossPrice(e[1], P[1], e[2], P[2]);
    out.trimPrice = a1 != null && a2 != null ? Math.max(a1, a2) : null; // 내일 종가 ≤ 이 값 → 정배열 깨짐(꼬임)
    var t = out.today.map(function (x) { return x.type; }), hold = sim.state.hold;
    if (t.indexOf('NB') >= 0) { out.code = 'nbuy'; out.text = '매수 신호 — 오늘 3선 모두 ' + P[3] + '선 위로'; }
    else if (t.indexOf('NS') >= 0) { out.code = 'nsell'; out.text = '매도 신호 — 오늘 3선 모두 ' + P[3] + '선 아래로'; }
    else if (t.indexOf('NT') >= 0 || t.indexOf('NW') >= 0) { out.code = 'nwarn'; out.text = '꼬임 — 오늘 정배열이 깨짐' + (t.indexOf('NT') >= 0 ? ' (' + tt + ' 정리)' : ' (경고)'); }
    else if (out.all && out.align) { out.code = 'nhold'; out.text = '보유 구간 — 3선 정배열 · 모두 ' + P[3] + '선 위'; }
    else if (out.all) { out.code = 'nwarn'; out.text = '경고 — 3선 꼬임 (아직 모두 ' + P[3] + '선 위)'; }
    else if (out.below) { out.code = 'nout'; out.text = '관망 — 3선 모두 ' + P[3] + '선 아래'; }
    else if (hold) { out.code = 'nwarn'; out.text = '경고 — 3선 중 ' + out.cnt + '개만 ' + P[3] + '선 위 (꼬임)'; }
    else { out.code = 'nwait'; out.text = '대기 — 3선 중 ' + out.cnt + '개 ' + P[3] + '선 위 (신호 미완성)'; }
    out.label = NOVA_STATUS[out.code] + (out.code === 'nwait' ? ' ' + out.cnt + '/3' : '');
    var A = out.action, bp = out.buyPrice, sp = out.sellPrice, c = out.price;
    function px(v) { return fmt(v) + ' (' + sgn(pct(v, c)) + ')'; }
    if (out.code === 'nbuy') A.push('오늘 종가 기준 매수 신호 — 매수 후 3선이 나란히 가는 동안 보유');
    if (out.code === 'nsell') A.push('남은 물량 전량 매도 — 다시 3선 모두 ' + P[3] + '선 위로 올라설 때까지 대기');
    if (hold && out.code !== 'nsell') {
      if (!sim.state.trimmed && out.align && out.trimPrice != null && out.trimPrice > 0)
        A.push('보유 유지 — 내일 종가 ' + px(out.trimPrice) + ' 이하면 정배열이 깨져 꼬임 ' + (TRIMS[S.novaTrim] > 0 ? '→ ' + tt + ' 정리' : '경고'));
      else if (sim.state.trimmed) A.push('이번 거래는 꼬임 ' + (TRIMS[S.novaTrim] > 0 ? tt + ' 정리를 이미 함' : '경고가 이미 나옴') + ' — 3선이 ' + P[3] + '선 위에 있으면 계속 보유');
      if (sp != null) A.push(sp > 0 ? '내일 종가 ' + px(sp) + ' 미만이면 3선 모두 ' + P[3] + '선 아래 → 전량 매도' : '내일 하루 종가로는 3선이 모두 ' + P[3] + '선 아래로 내려가지 않음 — 보유');
    }
    if (!hold && out.code !== 'nbuy' && out.code !== 'nsell') {
      if (out.all) A.push('3선이 이미 모두 ' + P[3] + '선 위 — 새로 뚫고 올라서는 신호를 기다림 (데이터 시작 시점부터 위)');
      else if (bp != null) A.push(bp > 0 ? '내일 종가 ' + px(bp) + ' 초과면 3선 모두 ' + P[3] + '선 위 → 매수 신호' : '내일 종가와 관계없이 3선 모두 ' + P[3] + '선 위로 올라섬 → 매수 신호');
    }
    return out;
  }

  // 융합 방식의 오늘 할 일·예약 가격 (박스 상태는 기존 summarize 결과를 그대로 사용)
  function fusionSummary(R) {
    var S = R.S, s = R.summary, ns = R.nsum, st = R.sims.fusion.state, bx = s.box, P = R.novaPeriods;
    var trimF = TRIMS[S.novaTrim], tt = TRIM_TEXT[S.novaTrim], c = s.price, act = [], orders = [];
    var c3 = ns.all ? '3선 모두 ' + P[3] + '선 위 ✅' : '3선 ' + (ns.cnt == null ? '-' : ns.cnt) + '/3만 ' + P[3] + '선 위 ❌';
    var out = { actions: act, orders: orders, state: st, cond3: c3 };
    if (st.hold) {
      var stopV, stopK;
      if (st.entry === 'low') { stopV = st.lowStop; stopK = '손절 (저점 진입 하단 −' + S.lowStopPct + '%)'; }
      else if (bx && st.stop != null && bx.bottom > st.stop) { stopV = bx.bottom; stopK = '손절 (박스 하단 이탈)'; }
      else { stopV = st.stop; stopK = '손절 (돌파선 재이탈)'; }
      out.stop = stopV;
      act.push('보유 중 (' + (st.entry === 'low' ? '저점 진입' : '돌파 진입') + ') — ' + fmt(stopV) + ' 아래로 내려가면 전량 손절 (박스 규칙)');
      act.push('관리 — 3선 꼬임(정배열 깨짐) 시 ' + (trimF > 0 ? tt + ' 정리' : '경고만') + (st.trimmed ? ' (이번 거래는 이미 ' + (trimF > 0 ? '정리함' : '경고 나옴') + ')' : '') + ' · 3선 모두 ' + P[3] + '선 아래면 전량 매도');
      orders.push({ k: stopK, v: stopV });
      if (bx && (s.status === 'inside' || s.status === 'near')) {
        act.push('상단 ' + fmt(bx.top) + ' 돌파 + 3선 모두 ' + P[3] + '선 위면 +30% 추가 매수 (현재 ' + c3 + ')');
        orders.push({ k: bx.wide ? '(보류) 추가 매수 — 박스 폭 과대' : '예약 추가 매수 (상단 돌파 +30%)', v: bx.top });
      }
      if (trimF > 0 && !st.trimmed && ns.align && ns.trimPrice != null && ns.trimPrice > 0) orders.push({ k: '꼬임 ' + tt + ' 정리 (내일 종가 이하)', v: ns.trimPrice });
      if (ns.sellPrice != null) orders.push(ns.sellPrice > 0 ? { k: '전량 매도 (3선 모두 ' + P[3] + '선 아래, 내일 종가 미만)', v: ns.sellPrice } : { k: '전량 매도 (3선 모두 ' + P[3] + '선 아래)', t: '내일 하루로는 불가' });
    } else if (!bx) {
      act.push('확정된 박스가 아직 없습니다 — 새 박스가 생길 때까지 대기 (융합 방식은 박스 신호로만 진입)');
    } else if (s.status === 'inside' || s.status === 'near') {
      act.push((bx.wide ? '박스 폭 과대 — 상단 ' + fmt(bx.top) + ' 예약 매수 보류' : '상단 ' + fmt(bx.top) + ' 돌파 시 매수') + ' — 단, 3선 모두 ' + P[3] + '선 위일 때만 (현재 ' + c3 + ')');
      orders.push({ k: bx.wide ? '(보류) 상단 돌파 — 박스 폭 과대' : '예약 매수 (상단 돌파)', v: bx.top });
      if (ns.buyPrice != null) orders.push(ns.all && ns.buyPrice <= 0 ? { k: '3선 조건 (내일 종가 기준)', t: '충족 유지' } : { k: '3선 조건 (내일 종가 이 값 초과)', v: ns.buyPrice > 0 ? ns.buyPrice : null, t: ns.buyPrice > 0 ? null : '충족' });
      if (s.status === 'near') {
        var k = s.stochK;
        if (k != null && k <= S.stochLow) act.push('하단 근접 + 스토캐스틱 ' + k.toFixed(0) + ' → 3선 조건 충족 시 저점 진입, 손절 ' + fmt(bx.bottom * (1 - S.lowStopPct / 100)));
        else act.push('하단 근접 — 스토캐스틱 ' + (k == null ? '-' : k.toFixed(0)) + ', 20 부근 + 3선 조건 충족 시 저점 진입 후보');
        orders.push({ k: '저점 진입 시 손절 (하단 −' + S.lowStopPct + '%)', v: bx.bottom * (1 - S.lowStopPct / 100) });
      }
    } else if (s.status === 'breakout' || s.status === 'extended') {
      act.push('박스 상단 위 · 미보유 — 추격 매수 안 함. 상단 아래로 내려왔다가 다시 돌파하거나 새 박스가 생기면 그날 3선 조건을 확인해 진입 (현재 ' + c3 + ')');
      orders.push({ k: '박스 상단 (참고)', v: bx.top });
    } else if (s.status === 'breakdown') {
      act.push('박스 하단 ' + fmt(bx.bottom) + ' 이탈 — 신규 진입 금지 (새 박스 대기)');
      orders.push({ k: '박스 하단 (이탈 기준)', v: bx.bottom });
    }
    var pb = R.pend && R.pend[R.n - 1];
    if (!st.hold && pb && pb.bi < R.n - 1) {
      var pd = pct(c, pb.bottom), pk = s.stochK;
      act.push('새 박스 형성 중 — 상단 ' + fmt(pb.top) + ' / 잠정 하단 ' + fmt(pb.bottom) + ' (' + R.bars[pb.bi].t + ' 저점, ' + S.darvasK + '일 미이탈 시 확정) · 현재 하단 대비 ' + sgn(pd) +
        (pd <= S.nearPct && pk != null && pk <= S.stochLow ? (ns.all ? ' → 하단 근접 + 스토캐스틱 ' + pk.toFixed(0) + ' + 3선 조건 충족 = 저점 진입' : ' → 하단 근접 + 스토캐스틱 충족, 3선 조건 미충족') : ' — 하단 위 ' + S.nearPct + '% 이내 + 스토캐스틱 ' + S.stochLow + ' 이하 + 3선 조건이면 저점 진입'));
      orders.push({ k: '잠정 하단 저점 진입 시 손절 (−' + S.lowStopPct + '%)', v: pb.bottom * (1 - S.lowStopPct / 100) });
    }
    if (!st.hold && S.stageFilter !== 'off' && s.stage !== 2 && (s.status === 'inside' || s.status === 'near' || s.status === 'breakout'))
      act.push('단, 현재 ' + (s.stage ? s.stage + '단계' : '단계 판정 불가') + ' — 기법상 신규 매수는 2단계에서만 (돌파·저점 신호 신뢰도 낮음)');
    return out;
  }

  function fmt(x) {
    if (x == null || !isFinite(x)) return '-';
    return x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtR(r) { return r == null ? '-' : r.toFixed(1) + '배'; }
  function pct(a, b) { return (a / b - 1) * 100; }
  function sgn(p) { return (p >= 0 ? '+' : '') + p.toFixed(1) + '%'; }

  function summarize(R) {
    var S = R.S, n = R.n, i = n - 1, b = R.bars[i];
    var out = { i: i, date: b.t, price: b.c, stage: R.stage[i], stageText: R.stage[i] ? STAGE_TEXT[R.stage[i]] : '데이터 부족(30주 필요)' };
    out.sma30 = R.sma30[i];
    out.smaPct = R.sma30[i] ? pct(b.c, R.sma30[i]) : null;
    // 매뉴얼 봇 표시: 3단계인데 30주선 아래 = 3→4단계 전환 (단계 번호·신호 계산은 그대로, 문구만)
    out.stage34 = out.stage === 3 && out.smaPct != null && out.smaPct < 0;
    if (out.stage34) out.stageText = '3→4단계 전환 — 30주선을 ' + sgn(out.smaPct) + ' 하향 이탈, 청산 검토';
    out.vol = b.v; out.volRatio = R.volRatio[i]; out.volGrade = volGrade(R.volRatio[i], S);
    var bx = R.boxAt[i] >= 0 ? R.boxes[R.boxAt[i]] : null;
    out.box = bx;
    out.stochK = R.stoch.k[i]; out.stochD = R.stoch.d[i];
    out.ma = R.ma.map(function (a) { return a[i]; });
    out.aboveCount = out.ma.filter(function (v) { return v != null && b.c > v; }).length;
    out.isRed = R.isRed[i];
    out.state = R.state;
    out.halfDay = R.half[i];
    out.boxWidth = bx ? bx.width : null;
    out.wideBox = !!(bx && bx.wide);
    var lines = [], status = 'none', action = [];
    if (!bx) {
      status = 'none';
      lines.push('확정된 박스가 아직 없습니다 (데이터 기간 내 박스 미형성).');
      action.push('새 박스가 만들어질 때까지 대기 (박스 신호로만 매매)');
    } else {
      out.boxAgeDays = Math.round((Date.parse(b.t) - Date.parse(R.bars[bx.ci].t)) / 864e5);
      var up = pct(b.c, bx.top), dn = pct(b.c, bx.bottom);
      if (b.c > bx.top) {
        if (up <= S.chasePct) {
          status = 'breakout';
          lines.push('박스 상단 ' + fmt(bx.top) + ' 돌파 (' + sgn(up) + ') — 손절 ' + fmt(bx.top) + ' 재이탈 (' + sgn(pct(bx.top, b.c)) + ')');
          action.push('돌파 유효 구간: 신규 매수 또는 보유 중이면 +30% 추가 매수, 스탑 ' + fmt(bx.top) + ' 예약 매도');
        } else {
          status = 'extended';
          lines.push('지난 돌파 — 현재가가 박스 상단 ' + fmt(bx.top) + '보다 ' + sgn(up) + ' 위');
          lines.push('이 가격을 손절로 쓰면 ' + sgn(pct(bx.top, b.c)) + ' 거리 → 추격 매수 금지');
          action.push('새 박스가 만들어질 때까지 대기 (보유 중이면 스탑 ' + fmt(bx.top) + ' 재이탈 · 하단 ' + fmt(bx.bottom) + ' 이탈까지 보유)');
        }
      } else if (b.c < bx.bottom) {
        status = 'breakdown';
        lines.push('박스 하단 ' + fmt(bx.bottom) + ' 이탈 (' + sgn(dn) + ') — 박스 규칙상 청산');
        action.push('보유 중이면 전량 손절, 신규 진입 금지 (새 박스 대기)');
      } else {
        var near = dn <= S.nearPct;
        status = near ? 'near' : 'inside';
        lines.push('박스 내부: 상단 ' + fmt(bx.top) + ' (' + sgn(pct(bx.top, b.c)) + ' 위) / 하단 ' + fmt(bx.bottom) + ' (' + sgn(pct(bx.bottom, b.c)) + ')');
        if (bx.wide) {
          lines.push('⚠ 박스 폭 ' + bx.width.toFixed(0) + '% — 기준 ' + S.maxBoxPct + '% 초과 (급등락 중 생긴 박스)');
          action.push('박스 폭 과대 — 상단 ' + fmt(bx.top) + ' 예약 매수 보류, 더 좁은 새 박스가 생길 때까지 대기 · 하단 ' + fmt(bx.bottom) + ' 이탈 시 손절');
        } else action.push('상단 ' + fmt(bx.top) + ' 돌파 시 매수 (예약 매수) · 하단 ' + fmt(bx.bottom) + ' 이탈 시 손절 (예약 매도)');
        if (near && !R.state.hold) action.push('하단 근접 — Stage Box 방식은 박스 규칙만 사용 (하단 근접 + 천기누설 스토캐스틱 저점 매수는 융합 방식)');
      }
    }
    if (S.stageFilter !== 'off' && out.stage !== 2 && (status === 'inside' || status === 'near' || status === 'breakout') && !(out.state.hold))
      action.push('단, 현재 ' + (out.stage ? out.stage + '단계' : '단계 판정 불가') + ' — 기법상 신규 매수는 2단계에서만 (돌파 신호 신뢰도 낮음)');
    if (out.state.hold && out.state.entry === 'low' && out.state.stop != null)
      action.unshift('저점 진입 보유 중 — 손절 ' + fmt(out.state.stop) + ' (진입 박스 하단 −' + S.lowStopPct + '%) 이탈 시 전량 매도');
    out.status = status; out.lines = lines; out.action = action;
    // 예약 주문 가격표
    var orders = [];
    if (bx) {
      var lowHold = R.state.hold && R.state.entry === 'low' && R.state.stop != null;
      if (lowHold) orders.push({ k: '보유분 손절 (저점 진입 하단 −' + S.lowStopPct + '%)', v: R.state.stop });
      if (status === 'inside' || status === 'near') {
        orders.push({ k: bx.wide ? '(보류) 상단 돌파 — 박스 폭 과대' : lowHold ? '예약 추가 매수 (상단 돌파 +30%)' : '예약 매수 (상단 돌파)', v: bx.top });
        if (!lowHold) orders.push({ k: '예약 매도 (하단 이탈 손절)', v: bx.bottom });
      } else if (status === 'breakout' || status === 'extended') {
        orders.push({ k: '스탑라인 (재이탈 매도)', v: bx.top });
        orders.push({ k: '박스 하단 (이탈 손절)', v: bx.bottom });
      } else if (status === 'breakdown') {
        orders.push({ k: '박스 하단 (이탈 기준)', v: bx.bottom });
      }
    }
    out.orders = orders;
    var recent = R.events.filter(function (e) { return e.i >= n - 5; });
    out.recent = recent;
    return out;
  }

  var API = { DEFAULTS: DEFAULTS, SPLITS: SPLITS, STAGE_TEXT: STAGE_TEXT, METHODS: METHODS, METHOD_DESC: METHOD_DESC, METHOD_ORDER: METHOD_ORDER, FUSION_VARS: FUSION_VARS, FUSION_SHORT: FUSION_SHORT, FUSION_DESC: FUSION_DESC, CMP_ORDER: CMP_ORDER, CMP_NAMES: CMP_NAMES, CMP_DESC: CMP_DESC, CHUN_STATUS: CHUN_STATUS, chunCum: chunCum, sellTo: sellTo, TRIMS: TRIMS, TRIM_TEXT: TRIM_TEXT, NOVA_STATUS: NOVA_STATUS, analyze: analyze, applyDividends: applyDividends, isHalfDay: isHalfDay, findBoxes: findBoxes, normSettings: normSettings, fmt: fmt, fmtR: fmtR, volGrade: volGrade, weekKey: weekKey, ema: ema, crossPrice: crossPrice, ledger: ledger, tradeStats: tradeStats };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.BoxEngine = API;
})(typeof window !== 'undefined' ? window : this);
