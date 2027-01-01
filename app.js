const $=id=>document.getElementById(id), TYPES=['income','expense','savings','investment'];
const T={bn:{app:'হিসাব ও ইনভেস্ট',balance:'হাতে আছে',income:'ইনকাম',expense:'খরচ',savings:'সঞ্চয়',investment:'ইনভেস্ট',total:'মোট',add:'নতুন হিসাব লিখুন',edit:'হিসাব সংশোধন করুন',save:'সেভ করুন',cancel:'বাতিল',amount:'টাকার পরিমাণ',purpose:'খাত / কাজের নাম',daily:'দৈনিক গ্রাফ',monthly:'মাসিক গ্রাফ',d:'দৈনিক',m:'মাসিক',list:'সব হিসাব',all:'সব ধরন',search:'খুঁজুন',more:'আরো দেখুন',empty:'কোনো হিসাব নেই। উপরের ফর্মে প্রথমটি লিখুন।',tap:'বিন্দুতে ক্লিক করুন',lang:'ভাষা',theme:'থিম',currency:'মুদ্রা',defType:'ডিফল্ট ধরন',key:'সিঙ্ক পাসওয়ার্ড',sync:'এখন সিঙ্ক করুন',wipe:'সব ডিলিট',close:'বন্ধ করুন',del:'এই হিসাবটি মুছবেন?',w1:'সব ডিভাইস থেকে সব হিসাব মুছবেন?',w2:'নিশ্চিত? এটি আর ফেরানো যাবে না।',ok:'Neon-এ সিঙ্ক হয়েছে',off:'ডিভাইসে সেভ আছে, সিঙ্ক বাকি',nokey:'সিঙ্ক করতে সেটিংসে পাসওয়ার্ড দিন',loc:'bn-BD'},
en:{app:'Income & Invest',balance:'Balance in hand',income:'Income',expense:'Expense',savings:'Savings',investment:'Invest',total:'Total',add:'Add entry',edit:'Edit entry',save:'Save',cancel:'Cancel',amount:'Amount',purpose:'Category / description',daily:'Daily graphs',monthly:'Monthly graphs',d:'Daily',m:'Monthly',list:'All entries',all:'All types',search:'Search',more:'Show more',empty:'No entries yet. Add your first one above.',tap:'Tap a point',lang:'Language',theme:'Theme',currency:'Currency',defType:'Default type',key:'Sync password',sync:'Sync now',wipe:'Delete all',close:'Close',del:'Delete this entry?',w1:'Delete all entries on every device?',w2:'Are you sure? This cannot be undone.',ok:'Synced to Neon',off:'Saved on device, sync pending',nokey:'Add the password in Settings to sync',loc:'en-US'}};
const cfg=(k,d)=>localStorage.getItem('app_'+k)||d;
const S={lang:cfg('lang','bn'),theme:cfg('theme','system'),currency:cfg('currency','৳'),defType:cfg('default_type','income'),key:cfg('key','')};
const t=k=>T[S.lang][k];
let db,rows=[],mode=null,editing=null,charts=[],syncing=false,again=false,state='';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10);
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const money=v=>S.currency+' '+Number(v).toLocaleString(t('loc'),{maximumFractionDigits:2});

// IndexedDB: version 2 copies the old entries into the new store
const open=()=>new Promise((ok,no)=>{const q=indexedDB.open('FinanceDashboard_v3_DB',2);
q.onupgradeneeded=()=>{const d=q.result,s=d.createObjectStore('tx2',{keyPath:'id'});
 if(d.objectStoreNames.contains('transactions'))q.transaction.objectStore('transactions').getAll().onsuccess=e=>e.target.result.forEach(r=>s.put({id:uid(),date:r.date,type:r.type,amount:r.amount,purpose:r.purpose,updated_at:Date.now(),deleted:false,dirty:true}))};
q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const all=()=>new Promise((ok,no)=>{const q=db.transaction('tx2').objectStore('tx2').getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const put=list=>new Promise((ok,no)=>{const x=db.transaction('tx2','readwrite');list.forEach(r=>x.objectStore('tx2').put(r));x.oncomplete=ok;x.onerror=()=>no(x.error)});

async function save(list){await put(list.map(r=>({...r,updated_at:Math.max(Date.now(),(r.updated_at||0)+1),dirty:true})));await load();sync()}
async function load(){rows=(await all()).filter(r=>!r.deleted).sort((a,b)=>b.date.localeCompare(a.date)||b.updated_at-a.updated_at);render()}

async function sync(){
 if(!S.key)return status('nokey');
 if(syncing){again=true;return}
 syncing=true;
 try{
  const changes=(await all()).filter(r=>r.dirty).map(({dirty,...r})=>r);
  const res=await fetch('/api/tx',{method:'POST',headers:{'Content-Type':'application/json','x-app-key':S.key},body:JSON.stringify({changes})});
  if(!res.ok)throw new Error(res.status);
  const server=await res.json(), local=new Map((await all()).map(r=>[r.id,r]));
  await put(server.filter(s=>{const l=local.get(s.id);return !l||!l.dirty||s.updated_at>=l.updated_at}).map(s=>({...s,dirty:false})));
  await load();status('ok');
 }catch(e){status('off')}
 syncing=false;if(again){again=false;sync()}
}
function status(s){state=s;$('status').textContent=s?t(s):''}

function el(tag,text,cls){const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e}
function render(){
 const cls={income:'inc',expense:'exp',savings:'sav',investment:'inv'};
 $('stats').innerHTML=TYPES.map(k=>`<div class="stat" style="background:var(--${cls[k]}-bg);color:var(--${k})">${t('total')} ${t(k)}<strong>${money(sum(k))}</strong></div>`).join('');
 renderCharts();
}
const sum=k=>rows.filter(r=>r.type===k).reduce((a,r)=>a+Number(r.amount),0);
function entry(r){
 const row=el('div','','row'),ed=el('button','✎','light'),rm=el('button','🗑','light');
 ed.ariaLabel=t('edit');rm.ariaLabel=t('del');
 ed.onclick=()=>{editing=r;['date','type','amount','purpose'].forEach(k=>$(k).value=r[k]);formState();$('form').scrollIntoView({behavior:'smooth'})};
 rm.onclick=()=>{if(confirm(t('del')+'\n'+r.purpose)){if(editing?.id===r.id)reset();save([{...r,deleted:true}])}};
 row.append(el('span',`${r.date} • ${r.purpose} • ${money(r.amount)}`),ed,rm);return row;
}
function renderCharts(){
 charts.forEach(c=>c.destroy());charts=[];
 $('charts').replaceChildren();$('charts').classList.toggle('hidden',!mode);
 ['daily','monthly'].forEach(m=>$(m).classList.toggle('on',mode===m));
 if(!mode||!window.Chart)return;
 const css=getComputedStyle(document.body),v=n=>css.getPropertyValue(n).trim();
 TYPES.forEach(k=>{
  const map={};
  [...rows].reverse().filter(r=>r.type===k).forEach(r=>{const key=r.date.slice(0,mode==='daily'?10:7);(map[key]??=[]).push(r)});
  const keys=Object.keys(map).sort(),data=keys.map(x=>map[x].reduce((a,r)=>a+Number(r.amount),0)),color=v('--'+k);
  const card=el('div','','card'),info=el('div',t('tap'),'info'),box=el('div','','box'),cv=document.createElement('canvas');
  box.append(cv);card.append(el('h3',t(mode==='daily'?'d':'m')+' '+t(k)),info,box);$('charts').append(card);
  const show=i=>{info.replaceChildren(el('b',`${keys[i]} • ${money(data[i])}`),...map[keys[i]].map(entry))};
  const axis={ticks:{color:v('--muted')},grid:{color:v('--border')}};
  charts.push(new Chart(cv,{data:{labels:keys.map(x=>mode==='daily'?x.slice(5):x),datasets:[{type:'bar',data,backgroundColor:color+'66',borderColor:color,borderWidth:1,borderRadius:8,maxBarThickness:18},{type:'line',data,borderColor:color,pointBackgroundColor:color,pointRadius:4.5,pointHitRadius:14,tension:.3}]},
   options:{maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:axis,y:{...axis,beginAtZero:true}},onClick:(_,a)=>{if(a.length)show(a[0].index)}}}));
 });
}
function formState(){$('formTitle').textContent=t(editing?'edit':'add');$('cancel').classList.toggle('hidden',!editing)}
function reset(){editing=null;$('form').reset();$('date').value=today();$('type').value=S.defType;formState()}
const dark=matchMedia('(prefers-color-scheme: dark)');
function theme(){
 const on=S.theme==='dark'||(S.theme==='system'&&dark.matches),c=on?'#000000':'#ffffff',root=document.documentElement;
 document.body.classList.toggle('dark',on);
 root.style.colorScheme=on?'dark':'light';root.style.background=c;
 document.querySelector('meta[name="theme-color"]').content=c;
}
function lang(){
 document.documentElement.lang=S.lang;
 document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
 document.querySelectorAll('.types').forEach(s=>{const v=s.value;s.replaceChildren(...TYPES.map(k=>new Option(t(k),k)));if(v)s.value=v});
 $('amount').placeholder=`${t('amount')} (${S.currency})`;$('purpose').placeholder=t('purpose');
 formState();status(state);render();
}
['lang','theme','currency','defType','key'].forEach(k=>{$(k).onchange=e=>{S[k]=e.target.value.trim();localStorage.setItem('app_'+(k==='defType'?'default_type':k),S[k]);theme();lang();if(k==='defType')$('type').value=S[k];if(k==='key')sync()}});
// $('form').onsubmit=async e=>{e.preventDefault();const r={...(editing||{id:uid(),deleted:false}),date:$('date').value,type:$('type').value,amount:Number($('amount').value),purpose:$('purpose').value.trim()};if(!r.purpose)return;reset();await save([r])};
$('form').onsubmit=async e=>{
 e.preventDefault();
 const r={  ...(editing||{id:uid(),deleted:false}), date:$('date').value,
  type:$('type').value, amount:Number($('amount').value), purpose:$('purpose').value.trim()
 }; if(!r.purpose || $('amount').value.trim()==='') return; reset(); await save([r]);};
$('cancel').onclick=reset;
['daily','monthly'].forEach(m=>$(m).onclick=()=>{mode=mode===m?null:m;renderCharts()});
const drawer=o=>{$('settings').classList.toggle('open',o);$('backdrop').classList.toggle('hidden',!o)};
$('menu').onclick=()=>drawer(true);$('close').onclick=$('backdrop').onclick=()=>drawer(false);
$('sync').onclick=sync;
$('wipe').onclick=async()=>{if(confirm(t('w1'))&&confirm(t('w2'))){await sync();await save((await all()).map(r=>({...r,deleted:true})));reset();drawer(false)}};
dark.onchange=()=>{theme();render()};
addEventListener('online',sync);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js');
(async()=>{db=await open();theme();lang();['theme','currency','defType','key'].forEach(k=>$(k).value=S[k]);$('lang').value=S.lang;reset();await load();sync()})();
