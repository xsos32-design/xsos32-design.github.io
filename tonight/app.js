/* 今晚：總入口。自己不存任何同事資料，都從各站現讀：
   站位＝點名班表；屆期條碼＝屆期表；非菸業績＝戰報；活動＝活動月曆。要改內容請改那幾站，這頁會跟著變。 */
(function(){
'use strict';
var $=function(i){return document.getElementById(i)},NB=window.NB;
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}
function set(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function text(u){return fetch(u+(u.indexOf('?')<0?'?':'&')+'t='+Math.floor(Date.now()/3e5),{cache:'no-store'}).then(function(r){if(!r.ok)throw 0;return r.text()})}
function script(u){return new Promise(function(ok,no){var s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.appendChild(s)})}
function lit(h,re){var m=h.match(re);return m?Function('return '+m[1])():null}
var WD='日一二三四五六';
/* 夜班會跨過半夜：早上 6 點前都還算前一晚（和戰報同一個算法） */
function shift(add){var p=/[?&]now=(\d{4})-(\d\d)-(\d\d)(?:T(\d\d))?/.exec(location.search),o={};
 if(p)o={year:+p[1],month:+p[2],day:+p[3],hour:+(p[4]||20)};else new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',hour12:false}).formatToParts(new Date()).forEach(function(x){o[x.type]=+x.value});
 return new Date(o.year,o.month-1,o.day-(o.hour%24<6?1:0)+(add||0))}
function ym(d){return d.getFullYear()+('0'+(d.getMonth()+1)).slice(-2)}
function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function md(d){return (d.getMonth()+1)+'/'+d.getDate()}
var T=shift();$('day').textContent=md(T)+' 週'+WD[T.getDay()];

/* ── 站位 ── */
var ROLL={},ME=get('rc_myname')||'';
function month(k){
 if(ROLL[k])return ROLL[k];
 var p;
 if(NB&&NB.has(['roll'])){p=Promise.resolve(NB.d('roll')[k]||null)}
 else{var pick=function(h){return {Y:lit(h,/YEAR=(\d+)/),M:lit(h,/MONTH=(\d+)/),R1:lit(h,/const R1=(\[[\s\S]*?\n\]);/),R2:lit(h,/const R2=(\[[\s\S]*?\n\]);/)}},ok=function(o){if(!o.R1||o.Y+('0'+o.M).slice(-2)!==k)throw 0;return o};
  p=text('/rollcall/rollcall_'+k+'.html').then(pick).then(ok).catch(function(){return text('/rollcall/rollcall.html').then(pick).then(ok)}).catch(function(){return null})}
 return ROLL[k]=p}
function off(x){return /^(休|本|國|A$|事|病|喪|無薪|特|加補|補)/.test(x)}
function say(x){x=(x||'').trim();if(!x)return '還沒排';if(off(x))return '休假';if(/^\d$/.test(x))return '跑 '+x;return x}
function code(o,d){if(!o||!ME)return null;var a=ME.split('|'),r=(o['R'+a[0]]||[]).find(function(p){return p[1]===a[1]});return r?(r[2].split(',')[d.getDate()-1]||''):null}
/* 沒選名字：最上面只有一條；選好以後名字縮到右上角 */
function place(){var on=!!ME;$('post').hidden=!on;$('non').hidden=!on;$('ask').hidden=on;(on?$('top'):$('ask')).appendChild($('who'))}
function post(){
 place();
 return month(ym(T)).then(function(o){
  if(!o){$('post').hidden=false;$('code').textContent='讀不到班表';$('code').className='code s';again($('plab'),'再讀一次');return}
  var h='<option value="">選你的名字</option>',there=false;[1,2].forEach(function(g){h+='<optgroup label="'+(g===1?'一組':'二組')+'">'+o['R'+g].map(function(p){var v=g+'|'+p[1];if(v===ME)there=true;return '<option value="'+esc(v)+'">'+esc(p[1])+'</option>'}).join('')+'</optgroup>'});
  if(ME&&!there){var n=ME.split('|')[1];[1,2].forEach(function(g){if(o['R'+g].some(function(p){return p[1]===n}))ME=g+'|'+n})}
  $('who').innerHTML=h.replace('選你的名字','選名字');$('who').value=ME;place();
  var c=code(o,T);$('code').className='code'+(c==null?' s':'');$('code').textContent=c==null?'班表沒有這個名字':say(c);
  $('plab').textContent=c==null?'右上角重選一次':off(c)?'今晚':c==='上班'?'今晚，站位還沒排':'你的站位';
  if(c==null){$('nx').hidden=true;return}
  return Promise.all([1,2,3].map(function(i){var d=shift(i);return month(ym(d)).then(function(m){var x=code(m,d);return '<li>'+(i===1?'明天':'週'+WD[d.getDay()])+' '+md(d)+'<b>'+esc(x==null?'還沒排':say(x))+'</b></li>'})})).then(function(a){$('nx').innerHTML=a.join('');$('nx').hidden=false})
 })}
$('who').onchange=function(){ME=this.value;set('rc_myname',ME);post();sales();lots()};
function again(el,t){var b=document.createElement('button');b.type='button';b.className='again';b.textContent=t;b.onclick=function(){location.reload()};el.textContent='';el.appendChild(b)}

/* ── 屆期條碼：規則和點名的「屆期提醒」（rollcall/expday.js）一樣，那邊改了這裡也要改 ── */
function pd(s){var a=s.split('-').map(Number);return new Date(a[0],a[1]-1,a[2])}
function addM(d,n){var r=new Date(d.getFullYear(),d.getMonth()+n,d.getDate());if(r.getDate()!==d.getDate())r.setDate(0);return r}
function addD(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
function key(l){return l.code||l.name}
function g07(l){return l.cat==='07'&&/godiva|lindt|lindor|nuxor|瑞士蓮/i.test((l.brand||'')+l.name)}
function pull(l,A){if(l.cat!=='07')return null;var s=g07(l)||l.sl==='7'||(l.sl!=='8'&&A.some(function(x){return x.sl==='7'&&key(x)===key(l)}));return addD(pd(l.exp),s?-15:-30)}
function ask(l){if(pd(l.exp)<=T)return null;for(var k=1;k<=(g07(l)?1:3);k++){var e=addM(pd(l.exp),-k);if(T>=addD(e,-7))return l.apply&&l.apply[k]?null:{l:l,k:k,by:e,late:T>=e}}return null}
/* 我負責的：誰管哪個品牌只看 rollcall/staff.js；看全部還是只看自己的，手機會記住 */
var LA=null,LOLD=false,MINE=get('tn_exp_mine')==='1';
function duty(){var n=ME.split('|')[1],S=window.STAFF;return n&&S&&S.dutyOf?S.dutyOf(n):[]}
function own(l){return duty().some(function(d){return window.STAFF.hit(d,l)})}
$('eseg').onclick=function(e){var b=e.target.closest('button');if(!b)return;MINE=b.dataset.m==='1';set('tn_exp_mine',MINE?'1':'0');lots()};
function lots(A,old){
 if(A){LA=A;LOLD=!!old}else{if(!LA)return;A=LA;old=LOLD}
 var D=duty(),me=MINE&&D.length>0,cnt=[0,0],keep=[];
 var now=[],late=[],down=[];A.forEach(function(l){if(!(l.qty>0)||l.pulled||!l.exp)return;var m=D.length>0&&own(l),a0=ask(l),p0=pull(l,A),d0=pd(l.exp)<=T||(p0&&T>=p0),n0=(a0?1:0)+(d0?1:0);cnt[0]+=n0;if(m)cnt[1]+=n0;
  if(me&&!m)return;if(me&&!n0)keep.push({l:l,by:pd(l.exp)});var a=ask(l);if(a)(a.late?late:now).push(a);var p=pull(l,A);if(pd(l.exp)<=T||(p&&T>=p))down.push({l:l,by:p||pd(l.exp)})});
 function st(a){return ['2140','2153'].map(function(s){var n=a.filter(function(x){return x.l.store===s}).length;return n?s+' 店 '+n+' 批':''}).filter(Boolean).join('、')}
 function row(t,a,by,cl,last){if(!a.length)return '';a.sort(function(x,y){return x.by-y.by});return '<details><summary><span class="n '+cl+'">'+a.length+'</span><span class="x">'+t+(last?'，'+md(a[0].by)+' 前':'')+'<span class="t">'+st(a)+'</span></span></summary><div class="in">'+a.slice(0,60).map(function(x){return '<div class="lot"><span><b>'+esc(x.l.name)+'</b>'+esc(x.l.store||'')+' 店，效期 '+esc(x.l.exp.replace(/-/g,'/'))+'，'+x.l.qty+' 個</span><em>'+by(x)+'</em></div>'}).join('')+'<a class="go" href="/rollcall/">到點名的「屆期提醒」打勾</a></div></details>'}
 $('eseg').hidden=!D.length;$('eseg').innerHTML=[[1,'我負責的'],[0,'全部']].map(function(x){return '<button type="button" data-m="'+x[0]+'" aria-pressed="'+(me===!!x[0])+'">'+x[1]+'<b>'+cnt[x[0]]+'</b></button>'}).join('');
 $('eof').hidden=!me;$('eof').textContent=me?'你負責：'+D.map(function(d){return d[2]}).join('、'):'';
 $('elist').innerHTML=(row('該下架',down,function(x){return md(x.by)+' 起'},'r')+row('要申請屆期條碼',now,function(x){return md(x.by)+' 前'},'',1)+row('過了申請期限、還沒按已申請',late,function(x){return md(x.by)+' 截止'},'g')||'<div class="good">'+(me?(keep.length?'你負責的，今晚沒有要處理的':'屆期表上沒有你負責的商品'):'今晚沒有要處理的')+'</div>')+(keep.length?row('還沒到時間',keep,function(x){return '還有 '+Math.round((x.by-T)/864e5)+' 天'},'g'):'')+(old?'<p class="none" style="padding:10px 16px;margin:0">連不上屆期表，這是上次讀到的</p>':'');
}
function expiry(){
 return text('/rollcall/expday.js').then(function(h){var m=h.match(/var API="([^"]+)"/);return fetch(m[1]+'&t='+Date.now())}).then(function(r){return r.json()}).then(function(j){if(!j.ok)throw 0;set('rc_exp',JSON.stringify(j.lots));lots(j.lots)})
 .catch(function(){var o=null;try{o=JSON.parse(get('rc_exp')||'null')}catch(e){}if(o)lots(o,true);else{var d=document.createElement('div');d.style.padding='6px 16px';$('elist').textContent='';$('elist').appendChild(d);again(d,'讀不到屆期表，再讀一次')}})}

/* ── 非菸業績：算法和戰報一樣，最後一張累計表＋之後的日報 ── */
var QD=null,LIVE=true;
function money(n){return Math.round(n).toLocaleString('en-US')}
function quest(){if(QD)return QD;var lock=NB&&NB.has(['quest/src','quest/snap.js','quest/daily.js']);
 return QD=(lock?Promise.resolve(NB.d('quest/src')):text('/quest/').then(function(h){return h.match(/var SRC='([^']+)'/)[1]})).then(function(src){
  var t='?t='+Math.floor(Date.now()/6e5),own=lock?(NB.run('quest/snap.js'),NB.run('quest/daily.js'),Promise.resolve()):Promise.all([script('/quest/snap.js'+t),script('/quest/daily.js'+t)]).catch(function(){});
  return Promise.all([own,script(src+'data.js'+t),script(src+'sales-data.js'+t)])})}
function sales(){
 var n=ME.split('|')[1];
 if(!n)return;
 return quest().then(function(){
  var rep=data.report,mo=rep.through.slice(0,7),p=salesPeople.find(function(x){return x.name===n||x.name.replace(/（.*）/,'')===n});
  if(!p){$('s1').innerHTML='<small>戰報沒有這個名字</small>';$('s2').textContent='';$('sb').hidden=true;return}
  n=p.name;var S=(window.SNAPS||[]).filter(function(s){return s.through.slice(0,7)===mo&&s.non[n]!=null}).map(function(s){return {d:+s.through.slice(8),v:s.non[n]}}).sort(function(a,b){return a.d-b.d}),D=+rep.through.slice(8);
  if(!S.length||S[S.length-1].d<D)S.push({d:D,v:p.non});var z=S[S.length-1],v=z.v,to=z.d;
  for(var d=z.d+1;d<=31;d++){var y=(window.DAILY||{})[mo+'-'+('0'+d).slice(-2)];if(y){to=d;if(y[n])v+=y[n][1]+y[n][2]}}
  var G=p.nonTarget,m=+mo.slice(5),left=G-v,pc=G?v/G*100:0;
  $('slab').textContent=(left>0?m+' 月非菸還差':m+' 月非菸超過目標');$('s1').innerHTML='$'+money(Math.abs(left));$('s1').className='big'+(left>0?'':' ok');
  $('sb').hidden=false;$('sb').firstChild.style.width=Math.min(100,pc)+'%';$('s2').innerHTML='完成 '+pc.toFixed(1)+'%，算到 '+m+'/'+to;
 }).catch(function(){$('s1').innerHTML='<small>讀不到</small>';$('sb').hidden=true;$('s2').textContent='點這裡打開戰報看'})}

/* ── 今晚的活動：活動月曆那一頁的資料 ── */
var CAL=[];
function events(){return text('/promotion/calendar.html').then(function(h){CAL=lit(h,/var CAL=(\[.*?\]);\s*\n/)||[];if(!CAL.length)throw 0;evs()}).catch(function(){$('ev').innerHTML='<p class="none" style="padding:14px 16px;margin:0">讀不到活動，先看下面的活動月曆。</p>'})}
function evs(){
 var t=iso(T),a=[],n=[];CAL.forEach(function(c){c.r.forEach(function(r){var e=r[1]||'';if(r[0]<=t&&(!e||e>=t))a.push({c:c,s:r[0],e:e});else if(r[0]>t&&pd(r[0])-T<=4*864e5)n.push({c:c,s:r[0],e:e})})});
 function left(x){return x.e?Math.round((pd(x.e)-T)/864e5):999}
 function when(x,k){return k==='n'?(x.e?'到 '+md(pd(x.e)):''):!x.e?'送完為止':k==='l'?'':left(x)<=3?'<b class="warn">再 '+left(x)+' 天結束</b>':'到 '+md(pd(x.e))}
 var L={wine:'酒',choc:'巧克力',both:'都有'};
 function row(x,k){var w=when(x,k);return '<details><summary><span class="tag '+x.c.cat+'">'+(L[x.c.cat]||'全館')+'</span><span class="x">'+esc(x.c.short)+(w?'<span class="t">'+w+'</span>':'')+'</span></summary><div class="in"><p>'+esc(x.c.n)+'</p><p>'+esc(x.c.s)+'</p></div></details>'}
 function grp(h,cl,l,k){return l.length?'<div class="gh '+cl+'">'+h+'</div>'+l.map(function(x){return row(x,k)}).join(''):''}
 a.sort(function(x,y){return (x.e||'9')<(y.e||'9')?-1:1});n.sort(function(x,y){return x.s<y.s?-1:1});
 var last=a.filter(function(x){return left(x)===0}),go=a.filter(function(x){return left(x)!==0}),days=[];n.forEach(function(x){if(days.indexOf(x.s)<0)days.push(x.s)});
 $('ev').innerHTML=grp('今晚最後一天','r',last,'l')+days.map(function(d){var k=Math.round((pd(d)-T)/864e5);return grp((k===1?'明天 ':k===2?'後天 ':'')+md(pd(d))+' 開始','g',n.filter(function(x){return x.s===d}),'n')}).join('')+grp(last.length||n.length?'還在進行':'今晚進行中','',go,'a')||'<p class="none" style="padding:14px 16px;margin:0">今晚沒有活動。</p>'}

/* ── 全部工具 ── */
var TOOLS=[
['上班用',[['點名','roll','/rollcall/'],['工作執掌','job','/job/'],['屆期表','exp','/expiry/'],['達成戰報','quest','/quest/'],['幹部班表','roster','/roster/'],['管貨分配','owner','/promotion/owner.html#r453t'],['機場位置','map','/job/airmap.html'],['活動月曆','cal','/promotion/calendar.html']]],
['商品和活動',[['酒類圖鑑','wine','/dutyliquorwiki/'],['巧克力圖鑑','choc','/chocolatewiki/'],['酒類活動','promo','/promotion/'],['巧克力活動','cpromo','/chocolatepromo/'],['推薦挑選','pick','/dutyliquorwiki/pick.html'],['銷售獎勵','rew','/dutyliquorwiki/rewards.html'],['酒類小卡','card','/promotion/card.html'],['巧克力小卡','card','/chocolatepromo/card.html']]],
['練習',[['打單模擬','sim','/job/sim.html'],['評鑑備考','ping','/pingjian/'],['看圖記憶','memo','/dutyliquorwiki/memo.html'],['影片教室','video','/dutyliquorwiki/video.html']]]];
function tools(){$('tl').innerHTML=TOOLS.map(function(g){return '<h3 class="gp">'+g[0]+'</h3><div class="tools">'+g[1].map(function(t){return '<a href="'+t[2]+'"><img src="ic/'+t[1]+'.webp" alt="" width="62" height="62">'+t[0]+'</a>'}).join('')+'</div>'}).join('')}

tools();post().then(function(){lots();return sales()},sales);expiry();events();script('/rollcall/staff.js?t='+Math.floor(Date.now()/6e5)).then(function(){lots()},function(){});
/* 從背景切回來：換日或超過 10 分鐘就重讀 */
var AT=Date.now();document.addEventListener('visibilitychange',function(){if(!document.hidden&&(+shift()!==+T||Date.now()-AT>6e5))location.reload()});
window.addEventListener('pageshow',function(e){if(e.persisted){ME=get('rc_myname')||'';post().then(sales,sales);expiry()}});
})();
