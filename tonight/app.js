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
var T=shift();$('day').textContent=md(T)+'（週'+WD[T.getDay()]+'）';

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
function post(){
 return month(ym(T)).then(function(o){
  if(!o){$('code').textContent='讀不到班表';$('code').className='code s';again($('plab'),'再讀一次');return}
  var h='<option value="">選你的名字</option>',there=false;[1,2].forEach(function(g){h+='<optgroup label="'+(g===1?'一組':'二組')+'">'+o['R'+g].map(function(p){var v=g+'|'+p[1];if(v===ME)there=true;return '<option value="'+esc(v)+'">'+esc(p[1])+'</option>'}).join('')+'</optgroup>'});
  if(ME&&!there){var n=ME.split('|')[1];[1,2].forEach(function(g){if(o['R'+g].some(function(p){return p[1]===n}))ME=g+'|'+n})}
  $('who').innerHTML=h;$('who').value=ME;
  var c=code(o,T);$('code').className='code'+(c==null?' s':'');$('code').textContent=c==null?'先選名字':say(c);
  $('plab').textContent=c==null?'選一次就會記住，和點名同一個名字':off(c)?'今晚':c==='上班'?'今晚，站位還沒排':'你的站位';
  if(c==null){$('nx').hidden=true;return}
  return Promise.all([1,2,3].map(function(i){var d=shift(i);return month(ym(d)).then(function(m){var x=code(m,d);return '<li>'+(i===1?'明天':'週'+WD[d.getDay()])+' '+md(d)+'<b>'+esc(x==null?'還沒排':say(x))+'</b></li>'})})).then(function(a){$('nx').innerHTML=a.join('');$('nx').hidden=false})
 })}
$('who').onchange=function(){ME=this.value;set('rc_myname',ME);post();sales()};
function again(el,t){var b=document.createElement('button');b.type='button';b.className='again';b.textContent=t;b.onclick=function(){location.reload()};el.textContent='';el.appendChild(b)}

/* ── 屆期條碼：規則和點名的「屆期提醒」（rollcall/expday.js）一樣，那邊改了這裡也要改 ── */
function pd(s){var a=s.split('-').map(Number);return new Date(a[0],a[1]-1,a[2])}
function addM(d,n){var r=new Date(d.getFullYear(),d.getMonth()+n,d.getDate());if(r.getDate()!==d.getDate())r.setDate(0);return r}
function addD(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n)}
function key(l){return l.code||l.name}
function g07(l){return l.cat==='07'&&/godiva|lindt|lindor|nuxor|瑞士蓮/i.test((l.brand||'')+l.name)}
function pull(l,A){if(l.cat!=='07')return null;var s=g07(l)||l.sl==='7'||(l.sl!=='8'&&A.some(function(x){return x.sl==='7'&&key(x)===key(l)}));return addD(pd(l.exp),s?-15:-30)}
function ask(l){if(pd(l.exp)<=T)return null;for(var k=1;k<=(g07(l)?1:3);k++){var e=addM(pd(l.exp),-k);if(T>=addD(e,-7))return l.apply&&l.apply[k]?null:{l:l,k:k,by:e,late:T>=e}}return null}
function lots(A,old){
 var now=[],late=[],down=[];A.forEach(function(l){if(!(l.qty>0)||l.pulled||!l.exp)return;var a=ask(l);if(a)(a.late?late:now).push(a);var p=pull(l,A);if(pd(l.exp)<=T||(p&&T>=p))down.push({l:l,by:p||pd(l.exp)})});
 function st(a){return ['2140','2153'].map(function(s){var n=a.filter(function(x){return x.l.store===s}).length;return n?s+' 店 '+n+' 批':''}).filter(Boolean).join('、')}
 $('e1').innerHTML=now.length+'<small>批</small>';$('e2').innerHTML=(now.length?st(now).split('、').join('<br>'):'今晚沒有要申請的')+(old?'<br>上次讀到的':'');
 function list(t,a,by){if(!a.length)return '';a.sort(function(x,y){return x.by-y.by});return '<h3>'+t+' '+a.length+' 批</h3>'+a.slice(0,60).map(function(x){return '<div class="lot"><span><b>'+esc(x.l.name)+'</b>'+esc(x.l.store||'')+' 店，效期 '+esc(x.l.exp.replace(/-/g,'/'))+'，'+x.l.qty+' 個</span><em>'+by(x)+'</em></div>'}).join('')}
 var more=[late.length?'過了申請期限 '+late.length+' 批':'',down.length?'該下架 '+down.length+' 批':''].filter(Boolean).join('、');
 $('elist').innerHTML=now.length+late.length+down.length?'<details><summary>看是哪幾批<span class="t">'+(more?'另外還有'+more:'點開看品名和截止日')+'</span></summary><div class="in">'+list('要申請屆期條碼',now,function(x){return md(x.by)+' 前'})+list('該下架',down,function(x){return md(x.by)+' 起'})+list('過了申請期限、還沒按已申請',late,function(x){return md(x.by)+' 截止'})+'<a class="go" href="/rollcall/">到點名的「屆期提醒」打勾</a></div></details>':'';
}
function expiry(){
 return text('/rollcall/expday.js').then(function(h){var m=h.match(/var API="([^"]+)"/);return fetch(m[1]+'&t='+Date.now())}).then(function(r){return r.json()}).then(function(j){if(!j.ok)throw 0;set('rc_exp',JSON.stringify(j.lots));lots(j.lots)})
 .catch(function(){var o=null;try{o=JSON.parse(get('rc_exp')||'null')}catch(e){}if(o)lots(o,true);else{$('e1').innerHTML='<small>讀不到</small>';again($('e2'),'再讀一次')}})}

/* ── 非菸業績：算法和戰報一樣，最後一張累計表＋之後的日報 ── */
var QD=null,LIVE=true;
function money(n){return Math.round(n).toLocaleString('en-US')}
function quest(){if(QD)return QD;var lock=NB&&NB.has(['quest/src','quest/snap.js','quest/daily.js']);
 return QD=(lock?Promise.resolve(NB.d('quest/src')):text('/quest/').then(function(h){return h.match(/var SRC='([^']+)'/)[1]})).then(function(src){
  var t='?t='+Math.floor(Date.now()/6e5),own=lock?(NB.run('quest/snap.js'),NB.run('quest/daily.js'),Promise.resolve()):Promise.all([script('/quest/snap.js'+t),script('/quest/daily.js'+t)]).catch(function(){});
  return Promise.all([own,script(src+'data.js'+t),script(src+'sales-data.js'+t)])})}
function sales(){
 var n=ME.split('|')[1];
 if(!n){$('s1').innerHTML='<small>先選名字</small>';$('s2').textContent='';$('sb').hidden=true;return}
 return quest().then(function(){
  var rep=data.report,mo=rep.through.slice(0,7),p=salesPeople.find(function(x){return x.name===n||x.name.replace(/（.*）/,'')===n});
  if(!p){$('s1').innerHTML='<small>戰報沒有這個名字</small>';$('s2').textContent='';$('sb').hidden=true;return}
  n=p.name;var S=(window.SNAPS||[]).filter(function(s){return s.through.slice(0,7)===mo&&s.non[n]!=null}).map(function(s){return {d:+s.through.slice(8),v:s.non[n]}}).sort(function(a,b){return a.d-b.d}),D=+rep.through.slice(8);
  if(!S.length||S[S.length-1].d<D)S.push({d:D,v:p.non});var z=S[S.length-1],v=z.v,to=z.d;
  for(var d=z.d+1;d<=31;d++){var y=(window.DAILY||{})[mo+'-'+('0'+d).slice(-2)];if(y){to=d;if(y[n])v+=y[n][1]+y[n][2]}}
  var G=p.nonTarget,m=+mo.slice(5),left=G-v,pc=G?v/G*100:0;
  $('slab').textContent=(left>0?m+' 月非菸還差':m+' 月非菸超過目標');$('s1').innerHTML='$'+money(Math.abs(left));$('s1').className='big'+(left>0?'':' ok');
  $('sb').hidden=false;$('sb').firstChild.style.width=Math.min(100,pc)+'%';$('s2').innerHTML='完成 '+pc.toFixed(1)+'%<br>算到 '+m+'/'+to;
 }).catch(function(){$('s1').innerHTML='<small>讀不到</small>';$('sb').hidden=true;var a=document.createElement('a');a.href='/quest/';a.textContent='打開戰報看';$('s2').textContent='';$('s2').appendChild(a)})}

/* ── 今晚的活動：活動月曆那一頁的資料 ── */
var CAL=[],EC='all';
function events(){return text('/promotion/calendar.html').then(function(h){CAL=lit(h,/var CAL=(\[.*?\]);\s*\n/)||[];if(!CAL.length)throw 0;evs()}).catch(function(){$('ev').innerHTML='<p class="none">讀不到活動，先看活動月曆。</p><a class="go" href="/promotion/calendar.html">打開活動月曆</a>'})}
function evs(){
 var t=iso(T),a=[],n=[];CAL.forEach(function(c){c.r.forEach(function(r){var e=r[1]||'';if(r[0]<=t&&(!e||e>=t))a.push({c:c,s:r[0],e:e});else if(r[0]>t&&pd(r[0])-T<=4*864e5)n.push({c:c,s:r[0],e:e})})});
 var F=[['all','全部'],['wine','酒'],['choc','巧克力']],hit=function(x){return EC==='all'||x.c.cat===EC||x.c.cat==='both'};
 $('evs').innerHTML=F.map(function(f){return '<button type="button" data-c="'+f[0]+'" aria-pressed="'+(EC===f[0])+'">'+f[1]+'</button>'}).join('');
 function when(x){if(!x.e)return md(pd(x.s))+' 起';var k=Math.round((pd(x.e)-T)/864e5);return md(pd(x.s))+' 到 '+md(pd(x.e))+(k===0?'，<b class="warn">今晚最後一天</b>':k<=3?'，<b class="warn">再 '+k+' 天結束</b>':'')}
 function row(x,soon){return '<details><summary>'+esc(x.c.short)+'<span class="t">'+(soon?'<b class="ok">'+md(pd(x.s))+' 開始</b>'+(x.e?'，到 '+md(pd(x.e)):''):when(x))+'</span></summary><div class="in"><p>'+esc(x.c.n)+'</p><p>'+esc(x.c.s)+'</p></div></details>'}
 a.sort(function(x,y){return (x.e||'9')<(y.e||'9')?-1:1});n.sort(function(x,y){return x.s<y.s?-1:1});a=a.filter(hit);n=n.filter(hit);
 $('ev').innerHTML=(a.map(function(x){return row(x)}).join('')||'<p class="none">今晚沒有這一類的活動。</p>')+(n.length?'<h2>快開始的活動</h2>'+n.map(function(x){return row(x,true)}).join(''):'')+'<a class="go" href="/promotion/calendar.html">看整個月的活動月曆</a>'}
$('evs').onclick=function(e){var b=e.target.closest('button');if(b){EC=b.getAttribute('data-c');evs()}};

/* ── 全部工具 ── */
var TOOLS=[
['班','點名','今天誰站哪、複製回報、屆期打勾','/rollcall/','班表 站位 換班 組假'],
['班','工作執掌','每個站位要做什麼、賣場規則','/job/','職掌 符號 規則 打單'],
['班','屆期表','登錄、盤點、下架、每日回報','/expiry/','效期 條碼 巧克力 菸'],
['班','個人達成戰報','業績、促銷進度、獎金','/quest/','業績 目標 排名'],
['班','幹部班表','理級和組長的班、調班','/roster/','副理 組長 值星'],
['班','管貨責任分配','誰管哪個巧克力品牌','/promotion/owner.html#r453t','負責人 巧克力'],
['班','機場位置圖','機位、櫃位在哪一層','/job/airmap.html','地圖 登機門 樓層'],
['賣','酒類活動比較','本月和上個月差在哪','/promotion/','折扣 促銷 滿額贈 威士忌'],
['賣','巧克力活動比較','本月折扣、滿額贈、單一促銷價','/chocolatepromo/','折扣 促銷'],
['賣','酒類折扣小卡','現場快查酒的折扣','/promotion/card.html','折扣'],
['賣','巧克力折扣小卡','現場快查巧克力的折扣','/chocolatepromo/card.html','折扣'],
['賣','酒類速讀','每支酒的話術、規格、圖片','/dutyliquorwiki/','威士忌 白蘭地 商品 話術'],
['賣','巧克力速讀','每款巧克力的話術、圖片','/chocolatewiki/','商品 話術'],
['賣','推薦挑選','照預算、口味、送誰來挑酒','/dutyliquorwiki/pick.html','推薦 送禮'],
['賣','銷售獎勵圖牆','獎金、贈酒、禮券有哪些','/dutyliquorwiki/rewards.html','獎勵 禮券'],
['練','打單模擬器','照步驟練習收銀機操作','/job/sim.html','結帳 收銀 付款'],
['練','評鑑備考台','評分表、英文口試、筆試','/pingjian/','六心級 口試'],
['練','看圖記憶練習','用圖片和口訣背商品','/dutyliquorwiki/memo.html','記憶']];
var TC='班';
function tools(){var q=$('q').value.trim().toLowerCase(),F=[['班','上班用'],['賣','商品和活動'],['練','練習'],['all','全部']];
 $('ts').innerHTML=F.map(function(f){return '<button type="button" data-c="'+f[0]+'" aria-pressed="'+(!q&&TC===f[0])+'">'+f[1]+'</button>'}).join('');
 $('tl').innerHTML=TOOLS.filter(function(t){return (q||TC==='all'||t[0]===TC)&&(!q||(t[1]+t[2]+t[4]).toLowerCase().indexOf(q)>=0)}).map(function(t){return '<a href="'+t[3]+'"><b>'+t[1]+'</b><span>'+t[2]+'</span></a>'}).join('')||'<p class="none">沒有找到，換個字試試。</p>'}
$('ts').onclick=function(e){var b=e.target.closest('button');if(b){TC=b.getAttribute('data-c');$('q').value='';tools()}};
$('q').oninput=tools;

tools();post().then(sales,sales);expiry();events();
/* 從背景切回來：換日或超過 10 分鐘就重讀 */
var AT=Date.now();document.addEventListener('visibilitychange',function(){if(!document.hidden&&(+shift()!==+T||Date.now()-AT>6e5))location.reload()});
window.addEventListener('pageshow',function(e){if(e.persisted){ME=get('rc_myname')||'';post().then(sales,sales);expiry()}});
})();
