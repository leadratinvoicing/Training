/* eslint-disable */
// Page logic: renders the schedule, seat map, bookings, certificates and trainer admin.
import { LOGO_SRC } from '../assets/logo.js';
import { xlsxBlob } from './xlsx.js';

export function startApp() {
{

const TRACKS=[
 {id:'p1',grp:'admin',name:'Admin Training – Part 1',short:'Part 1',sub:'Basic Setup & Configuration',dur:90,max:5},
 {id:'p2',grp:'admin',name:'Admin Training – Part 2',short:'Part 2',sub:'Reports & Data Analysis',dur:90,max:5},
 {id:'p3',grp:'admin',name:'Admin Training – Part 3',short:'Part 3',sub:'Advanced Features & Process Understanding',dur:120,max:5},
 {id:'user',grp:'user',name:'User Training',short:'User',sub:'Mobile & Web App basics · 45 min',dur:45,max:10},
 /* Pool refresher trainings: open to every client, no booking rules, fixed language per session. */
 {id:'ra',grp:'admin',pool:1,name:'Admin Refresher Training',short:'Refresher',sub:'Pool training · Wed 4:30 PM Hindi · Thu 4:30 PM English',dur:60,max:5},
 {id:'ru',grp:'user',pool:1,name:'User Refresher Training',short:'Refresher',sub:'Pool training · Wed 11 AM English · Thu 11 AM Hindi',dur:60,max:10},
 /* Dedicated (private) trainings: no slot to pick; the client sends a request and a trainer confirms the date and time. */
 {id:'da',grp:'admin',ded:1,min:5,who:'admins',name:'Dedicated Admin Training',short:'Dedicated',sub:'Private session for your team · minimum 5 admins · trainer confirms the date',dur:120,max:0},
 {id:'du',grp:'user',ded:1,min:10,who:'users',name:'Dedicated User Training',short:'Dedicated',sub:'Private session for your team · minimum 10 users · trainer confirms the date',dur:45,max:0}];
/* An 'admin' session is an Admin Training slot: its first booking sets which part it teaches (s.part). */
const SLOT={id:'admin',grp:'admin',name:'Admin Training slot',short:'Admin',sub:'Any part · set by the first booking',dur:120,max:5};
const PARTS=['p1','p2','p3'];
const isPool=t=>!!(TRACKS.find(x=>x.id===t)||{}).pool;
const isDed=t=>!!(TRACKS.find(x=>x.id===t)||{}).ded;
const DEDIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17l-5.9 3 1.2-6.5L2.5 8.9 9.1 8z"/></svg>';
/* Subtitle for one booked or selected session: a pool training shows only its own details, not the whole weekly plan. */
const subOf=t=>isPool(t)?`Pool training · ${T(t).dur} min`:T(t).sub;
const PROG={admin:'Admin Training',user:'User Training'};
const DAYS=50;
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const pd=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const addD=(s,n)=>{const d=pd(s);d.setDate(d.getDate()+n);return ymd(d)};
const fDate=s=>pd(s).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
const fDateS=s=>pd(s).toLocaleDateString('en-IN',{day:'numeric',month:'short'});
const fTime=t=>{const [h,m]=String(t).split(':').map(Number);return `${(h%12)||12}:${pad(m)} ${h<12?'AM':'PM'}`};
const mins=t=>{const [h,m]=String(t).split(':').map(Number);return h*60+m};
const endT=(t,d)=>{const x=mins(t)+(+d||60);return `${pad(Math.floor(x/60)%24)}:${pad(x%60)}`};
const range=s=>`${fTime(s.time)} – ${fTime(endT(s.time,s.dur))}`;
const lbl=n=>'S-'+pad(n);
const T=id=>TRACKS.find(t=>t.id===id)||(id==='admin'?SLOT:null)||{id,name:String(id),short:String(id),sub:'',grp:'user',dur:60,max:5};
const today=()=>ymd(new Date());
const nowMin=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const rid=(p,n)=>{const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';for(const x of crypto.getRandomValues(new Uint8Array(n)))s+=a[x%a.length];return p+s};
const SEATART='<svg viewBox="0 0 92 72" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M8 14 Q46 -2 84 14" stroke-linecap="round"/><g fill="currentColor" stroke="none" opacity=".25"><rect x="8" y="30" width="16" height="14" rx="4"/><rect x="30" y="30" width="16" height="14" rx="4"/><rect x="52" y="30" width="16" height="14" rx="4"/><rect x="74" y="30" width="16" height="14" rx="4"/><rect x="8" y="52" width="16" height="14" rx="4"/><rect x="52" y="52" width="16" height="14" rx="4"/><rect x="74" y="52" width="16" height="14" rx="4"/></g><rect x="30" y="52" width="16" height="14" rx="4" fill="currentColor" stroke="none"/></svg>';
const POOLIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 21v-5h-5"/></svg>';
const USERIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.6 2.5 3 5.2"/></svg>';
const MEDAL='<svg viewBox="0 0 96 96" fill="none" stroke="currentColor" stroke-width="4" aria-hidden="true"><path d="M30 8l10 26M66 8L56 34" stroke-linecap="round"/><circle cx="48" cy="58" r="26"/><circle cx="48" cy="58" r="16" opacity=".35"/><path d="M41 58l5 5 9-10" stroke-linecap="round" stroke-linejoin="round"/></svg>';

let db=null,user=null,uid=null,isAdmin=false,canWrite=null,dl=null;
const sessions=new Map(), seats=new Map();
let accounts=[], me={profile:null,items:{},certs:{}}, cfg={}, gotSessions=false, toast='', adminOpen=false, openSeatsOf=new Set(), openAcc=new Set(), sheetOpen=false;
const S={track:'p1',grp:null,date:null,sid:null,count:1,sel:[],form:null,last:null};
let docs=[], moveOpen=null;
const grpOf=t=>t==='user'||t==='ru'||t==='du'?'user':'admin';
/* Client account from /book/start (subdomain, email, mobile in E.164). */
const client=()=>{try{const c=JSON.parse(localStorage.getItem('lr_client')||'null');return c&&c.subdomain&&c.mobile?c:null}catch{return null}};
const fPhone=m=>{const s=String(m||'');const x=s.match(/^\+(91)(\d{5})(\d{5})$/);return x?`+${x[1]} ${x[2]} ${x[3]}`:s};
const fWhen=ms=>new Date(ms).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'});
/* Company (tenant) rules, mirrored from the server: 7-day pause after any booking, and no Admin + User Training on the same date. */
const tLock=()=>{const t=me.tenant;return t&&+t.lockUntil>Date.now()?t:null};
const clash=(k,tid=S.track)=>{if(isPool(tid))return false;const d=me.tenant&&me.tenant.dates&&me.tenant.dates[k];return !!d&&d.includes(grpOf(tid)==='admin'?'user':'admin')};
/* One training per day: dates when this company (or this browser) already has a booking, pool refreshers included. */
const busy=k=>!!(me.tenant&&(me.tenant.busy||[]).includes(k))||myItems().some(i=>i.date===k&&i.status!=='cancelled');
const certImg=new Map();

const taken=sid=>seats.get(sid)||new Map();
const left=s=>Math.max(0,(+s.cap||0)-[...taken(s.id).keys()].filter(n=>n<=s.cap).length);
const isPast=s=>s.date<today()||(s.date===today()&&mins(s.time)<=nowMin());
const isPastDT=(d,t)=>d<today()||(d===today()&&mins(t)<=nowMin());
const list=()=>[...sessions.values()];
/* Can session s take a booking for training t? An Admin Training slot takes any part until its first booking. */
const fitsT=(s,t)=>s.track===t||(s.track==='admin'&&PARTS.includes(t)&&(!s.part||s.part===t));
/* Session s as seen when booking training t (an Admin slot shows the part's name and length). */
const asT=(s,t)=>s&&s.track==='admin'&&PARTS.includes(t)?{...s,track:t,dur:T(t).dur}:s;
const forTD=(t,d)=>list().filter(s=>fitsT(s,t)&&s.date===d&&s.status!=='closed').map(s=>asT(s,t)).sort((a,b)=>mins(a.time)-mins(b.time));
/* The session picked in the booking flow, as seen for the chosen training. */
const curS=()=>{const s=sessions.get(S.sid);return s&&fitsT(s,S.track)?asT(s,S.track):null};
const myItems=()=>Object.values(me.items||{}).filter(x=>x&&x.bid);
const myCerts=()=>Object.values(me.certs||{}).filter(c=>c&&c.cid&&c.status!=='revoked');

function live(ok,txt){const l=$('#live');l.classList.toggle('ok',ok);l.lastElementChild.textContent=txt}
function notice(t){$('#notice').classList.toggle('hide',!t);$('#noticeTxt').textContent=t||''}

/* ---------- training status & rules ---------- */
function trackState(tid,items=myItems()){
 const mine=items.filter(i=>i.track===tid);
 const att=mine.filter(i=>i.status==='attended').sort((a,b)=>b.date.localeCompare(a.date));
 const conf=mine.filter(i=>i.status==='confirmed').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 const miss=mine.filter(i=>i.status==='noshow').sort((a,b)=>b.date.localeCompare(a.date));
 if(isDed(tid)){const rq=mine.filter(i=>i.status==='requested').sort((a,b)=>b.at-a.at)[0];if(rq)return{k:'req',label:'Request under review',item:rq,note:`${rq.people} ${T(tid).who} · sent ${fWhen(rq.at)}`}}
 if(conf.length){const c=conf[0];return{k:'sch',label:'Training Scheduled',item:c,note:isPastDT(c.date,c.time)?'Awaiting attendance update':`${fDate(c.date)} · ${fTime(c.time)} IST`}}
 if(att.length)return{k:'done',label:'Training Completed',item:att[0],note:`Attended ${fDate(att[0].date)}`};
 if(isPool(tid))return{k:'pend',label:'Open to all',note:'No booking limits · join any session'};
 if(isDed(tid)){const dc=mine.filter(i=>i.status==='declined').sort((a,b)=>b.at-a.at)[0];return{k:'pend',label:'On request',note:dc?'Your last request was declined'+(dc.reply?': '+dc.reply:'')+'. You can send a new one.':`For ${T(tid).min}+ ${T(tid).who} · no slot to pick`}}
 if(miss.length){const until=addD(miss[0].date,7);if(until>today())return{k:'miss',label:'Missed · rebook after 7 days',item:miss[0],note:`Next slot opens ${fDate(until)}`,until}}
 return{k:'pend',label:'Training Pending',note:'Not booked yet'};
}
function anchorDate(tid){const st=trackState(tid);return st.item&&(st.k==='sch'||st.k==='done')?st.item.date:null}
function elig(tid){
 const st=trackState(tid);let min=today();
 if(isDed(tid))return{ok:true,min,note:''};
 if(isPool(tid))return{ok:true,min,note:'Pool training: open to every client without any booking limits. Each session is held in the language shown.'};
 if(st.k==='done'&&tid!=='user')return{ok:false,title:`${T(tid).short} completed`,why:'Well done. Move on to the next part or your certification.'};
 /* Booked or paused: don't lock, show the slots from 7 days after the current booking instead. */
 const why=[];
 if(st.k==='sch'){const m=addD(st.item.date,7);if(m>min)min=m;why.push(`${T(tid).short} is booked for ${fDate(st.item.date)}. Showing the next slots, from ${fDate(m)}.`)}
 const nx=me.tenant&&me.tenant.nextDate;
 if(nx&&nx>min){min=nx;why.length=0;why.push(`${me.tenant.company} already has a training booked, so the next one can be from ${fDate(nx)} (7 days after the current booking).`)}
 if(st.until)min=st.until;
 if(tid==='p2'){const a=anchorDate('p1');if(!a)return{ok:false,title:'Book Part 1 first',why:'Part 2 – Reports & Data Analysis is held at least 7 days after Part 1, once your CRM has data.'};const m=addD(a,7);if(m>min)min=m}
 if(tid==='p3'){const a=anchorDate('p2');if(!a)return{ok:false,title:'Book Part 2 first',why:'Part 3 – Advanced Features follows Part 2.'};const m=addD(a,1);if(m>min)min=m}
 return{ok:true,min,note:why.length?why.join(' '):st.until?`You missed your last session — booking reopens ${fDate(st.until)}.`:tid==='p2'?`Part 2 opens 7 days after your Part 1 (from ${fDate(min)}).`:tid==='p3'?`Available after your Part 2 (from ${fDate(min)}).`:''};
}
function certState(prog){
 const c=myCerts().filter(x=>x.program===prog).sort((a,b)=>b.issued.localeCompare(a.issued))[0];
 if(c)return{k:'cd',label:'Certification Completed',cert:c};
 const done=TRACKS.filter(t=>t.grp===prog&&!t.pool).some(t=>trackState(t.id).k==='done');
 return done?{k:'cp',label:'Certification Pending'}:{k:'lock',label:'Unlocks after training'};
}

/* ---------- progress board & journey ---------- */
function rBoard(){
 const card=t=>{const st=trackState(t.id),e=elig(t.id);
  const cls={pend:t.pool?'b-sch':'b-pend',sch:'b-sch',done:'b-done',miss:'b-miss',req:'b-cp'}[st.k];
  const book=lb=>`<button class="btn sm" data-book="${t.id}">${lb}</button>`;
  const act=st.k==='req'?book('View request'):t.ded&&st.k==='pend'?book('Request dedicated training'):st.k==='sch'?`<div class="acts">${st.item.link?`<a class="btn sm pri" href="${esc(st.item.link)}" target="_blank" rel="noopener">Join Teams</a>`:''}<button class="btn sm" data-tk="${esc(st.item.bid)}">View ticket</button>${book(t.pool?'Book another':t.ded?'Request another':'Book next slot')}</div>`:e.ok?`<button class="btn sm ${st.k==='pend'&&PARTS.includes(t.id)?'pri':''}" data-book="${t.id}">${st.k==='done'?'Book another batch':t.pool?'Join a session':'Book slot'}</button>`:st.k==='done'?'':`<span class="mut" style="font-size:13px">${esc(e.title)}</span>`;
  const k=t.ded?'Dedicated training · on request':t.pool?'Pool training · '+t.dur+' min':PARTS.includes(t.id)?T(t.id).dur+' min':'45 min';
  const h=t.pool||t.ded?t.name:PARTS.includes(t.id)?t.short+' · '+t.sub:t.sub.split(' · ')[0];
  const sched=t.pool?`<span class="when pool-when">${esc(t.sub.split(' · ').slice(1).join(' · '))}</span>`:'';
  return `<div class="card st${t.pool?' pool':''}${t.ded?' ded':''}"><span class="k">${esc(k)}</span><h3>${esc(h)}</h3><span class="badge ${cls}">${esc(st.label)}</span><span class="when">${esc(st.note)}</span>${sched}${act}</div>`};
 const certCard=p=>{const c=certState(p);
  return `<div class="card st cert"><span class="k">Academy certification</span><h3>${esc(PROG[p])} certificate</h3><span class="badge ${c.k==='cd'?'b-cd':c.k==='cp'?'b-cp':'b-pend'}">${esc(c.label)}</span><span class="when">${c.k==='cd'?'Issued '+esc(fDate(c.cert.issued)):c.k==='cp'?'Complete the Academy program':'Complete '+esc(PROG[p])+' first'}</span>${c.k==='cd'?'<a class="btn sm pri" href="#certificates">View certificate</a>':c.k==='cp'?'<a class="btn sm" href="#certify">Start certification</a>':''}</div>`};
 /* Two sections: Admin Training (parts 1–3, refresher, certificate) and User Training (training, refresher, certificate).
    Shown as two tabs; the active tab holds the booking area and the status cards of that training (see rTabs). */
 const cards=p=>{const ts=TRACKS.filter(t=>t.grp===p);return ts.filter(t=>!t.pool).map(card).join('')+ts.filter(t=>t.pool).map(card).join('')+certCard(p)};
 $('#pcAdmin').innerHTML=cards('admin');$('#pcUser').innerHTML=cards('user');
 rTabs();
 const its=myItems(),anySch=its.some(i=>i.status==='confirmed'),anyDone=its.some(i=>i.status==='attended'),anyCert=myCerts().length>0;
 const step=anyCert?5:anyDone?4:anySch?3:its.length?2:1;
 [...$('#journey').children].forEach((li,i)=>{li.className=i+1<step||(anyCert&&i===4)?'done':i+1===step?'cur':'';li.firstElementChild.textContent=i+1<step||(anyCert&&i===4)?'✓':String(i+1)});
 const co=me.profile&&me.profile.company;
 $('#hello').textContent=co?`Welcome, ${co}`:'Welcome to Leadrat CRM onboarding';
}

/* ---------- booking: track & date ---------- */
function rTracks(){
 const g=grp=>TRACKS.filter(t=>t.grp===grp).map(t=>{const st=trackState(t.id),e=elig(t.id);
  const tag=st.k==='req'?'<span class="tag lk">In review</span>':t.ded?'<span class="tag">On request</span>':st.k==='done'?'<span class="tag ok">Done</span>':st.k==='sch'?'<span class="tag ok">Booked</span>':!e.ok?'<span class="tag lk">Locked</span>':st.k==='miss'?'<span class="tag lk">Wait</span>':`<span class="tag">${t.dur} min</span>`;
  return `<button class="trk" data-t="${t.id}" aria-pressed="${t.id===S.track}"><i class="ic">${t.ded?DEDIC:t.pool?POOLIC:t.grp==='user'?USERIC:t.short.slice(-1)}</i><strong>${esc(t.pool||t.ded?t.name:t.grp==='admin'?t.short:t.name)}</strong><small>${esc(t.sub)}</small>${tag}</button>`}).join('');
 const part=grp=>`<div class="grp">${PROG[grp]}</div><div class="tracks">${g(grp)}</div>`;
 $('#tracks').innerHTML=part(tabOf());
}
function dayState(k,min){
 if(k<min||clash(k)||busy(k))return['',0];
 const ss=forTD(S.track,k).filter(s=>!isPast(s));if(!ss.length)return['',0];
 const st=ss.map(s=>status(s)[0]);return[st.includes('ok')?'ok':st.includes('warn')?'warn':'full',ss.length];
}
function pickDefaultDate(){
 const e=elig(S.track);if(!e.ok){S.date=null;return}
 const ok=k=>k>=e.min&&!clash(k)&&!busy(k)&&forTD(S.track,k).some(s=>!isPast(s));
 if(S.date&&ok(S.date))return;
 S.date=null;for(let i=0;i<DAYS;i++){const k=addD(today(),i);if(ok(k)){S.date=k;break}}
}
function status(s){
 if(isPast(s))return['full','Started'];
 const l=left(s),c=+s.cap||1;
 if(l<=0)return['full','Full'];
 if(l<=3||l/c<=.3)return['warn',`Filling fast · ${l} left`];
 return['ok',`Available · ${l} left`];
}
function rDT(){
 if(!gotSessions)return;
 $('#dtArea').closest('.card').querySelector('.sh h3').textContent=isDed(S.track)?'Request details':'Date & time';
 if(isDed(S.track))return rDed();
 $('#dtArea').dataset.form='';
 const e=elig(S.track);
 if(!e.ok){$('#dtArea').innerHTML=`<div class="lockmsg"><b>${esc(e.title)}</b><span>${esc(e.why)}</span></div>`;return}
 /* Only the dates that have open slots, in a grid that wraps: nothing to swipe sideways. */
 const open=[];for(let i=0;i<DAYS;i++){const k=addD(today(),i);const [c,n]=dayState(k,e.min);if(n&&c!=='full')open.push([k,c,n])}
 if(S.date&&!open.some(x=>x[0]===S.date))S.date=open.length?open[0][0]:null;
 const shown=S.moreDates?open:open.slice(0,10);
 let h='';for(const [k,c,n] of shown){const d=pd(k),i=Math.round((pd(k)-pd(today()))/864e5);
  h+=`<button class="day" data-d="${k}" aria-pressed="${k===S.date}" aria-label="${esc(fDate(k))}, ${n} sessions"><small>${i===0?'Today':d.toLocaleDateString('en-IN',{weekday:'short'})}</small><b>${d.getDate()}</b><small>${d.toLocaleDateString('en-IN',{month:'short'})}</small><i class="${c}"></i></button>`}
 const ss=S.date?forTD(S.track,S.date):[];
 const times=!S.date?`<div class="empty">No open dates for ${esc(T(S.track).name)} in the next ${DAYS} days. Check back soon.</div>`:ss.map(s=>{const [c,t]=status(s);const pct=s.cap?Math.round((s.cap-left(s))/s.cap*100):0;
  return `<button class="pill" data-s="${esc(s.id)}" aria-pressed="${s.id===S.sid}" ${c==='full'?'disabled':''}><b>${esc(range(s))}</b>${s.lang?`<span class="chip lang">${esc(s.lang)}</span>`:''}<span class="chip ${c}">${esc(t)}</span><span class="mbar"><i style="width:${pct}%"></i></span></button>`}).join('');
 const busyN=Array.from({length:DAYS},(_,i)=>addD(today(),i)).some(k=>busy(k));
 $('#dtArea').innerHTML=`${e.note?`<p class="minnote">${esc(e.note)}</p>`:''}${busyN?`<p class="minnote">Only one training can be booked per day, so dates when your company already has one aren't shown.</p>`:''}<div class="dh"><b>${esc(S.date?fDate(S.date):'Choose a date')}</b><span class="mut" style="font-size:13px">${open.length} date${open.length===1?'':'s'} available</span></div><div class="dgrid" id="dates" role="group" aria-label="Available dates">${h}</div>${open.length>10?`<button type="button" class="linkbtn" id="dMore">${S.moreDates?'Show fewer dates':'Show all '+open.length+' dates'}</button>`:''}<div class="times" id="times">${times}</div>`;
}

/* ---------- dedicated training request ---------- */
function rDed(){
 const t=T(S.track),st=trackState(S.track),p=me.profile||{},area=$('#dtArea');
 // Live updates redraw the page every few seconds: keep the request form (and what was typed) while it is open.
 if(st.k!=='req'&&area.dataset.form===S.track&&$('#rqPeople'))return;
 area.dataset.form=st.k==='req'?'':S.track;
 if(st.k==='req'){const r=st.item;
  $('#dtArea').innerHTML=`<div class="lockmsg"><b>Request under review</b><span>Your trainer will review it and confirm the date and time. You'll see it here as soon as it's confirmed.</span></div>
  <dl class="rv" style="margin-top:12px"><div><dt>Training</dt><dd>${esc(t.name)}</dd></div><div><dt>Attendees</dt><dd>${esc(r.people)} ${esc(t.who)}</dd></div><div><dt>Language</dt><dd>${esc(r.lang)}</dd></div>${r.pref?`<div><dt>Preferred</dt><dd>${esc(r.pref)}</dd></div>`:''}<div><dt>Sent</dt><dd>${esc(fWhen(r.at))}</dd></div><div><dt>Request ID</dt><dd>${esc(r.bid)}</dd></div></dl>`;return}
 $('#dtArea').innerHTML=`<p class="minnote">A private session only for your team. There's no slot to pick: send the request and your Leadrat trainer will review it and confirm the date and time.</p>
 <div class="rqf">
  <label class="f">Number of ${esc(t.who)} attending *<input type="number" id="rqPeople" min="${t.min}" max="500" step="1" value="${t.min}" required><small class="mut">Minimum ${t.min} ${esc(t.who)}</small></label>
  <label class="f">Training language *<span style="display:contents">${langSel('rqLang',S.lang||p.lang||'')}</span></label>
  <label class="f">Preferred dates or times (optional)<textarea id="rqPref" rows="2" maxlength="300" placeholder="For example: any weekday morning in the week of 11 Jan"></textarea></label>
  <p class="err" id="rqErr" role="alert"></p>
  <button type="button" class="btn pri" id="rqSend">Send request for review</button>
 </div>`;
}
async function sendRequest(){
 const t=T(S.track),btn=$('#rqSend'),err=$('#rqErr');
 const cl=client();if(!cl){location.href='/book/start';return}
 const people=Math.floor(+$('#rqPeople').value||0),lang=langVal('#rqLang'),pref=$('#rqPref').value.trim();
 if(people<t.min){err.textContent=`${t.name} needs at least ${t.min} ${t.who}.`;$('#rqPeople').focus();return}
 if(!lang){err.textContent='Choose the language for your training.';$('#rqLang').focus();return}
 if(!db){err.textContent='Requests need a connected view of this page.';return}
 const p=me.profile||{};btn.disabled=true;btn.textContent='Sending…';err.textContent='';
 try{const r=await db.book({track:S.track,people,pref,form:{company:p.company||'',contact:p.contact||'',subdomain:cl.subdomain,mobile:cl.mobile,email:cl.email,lang,trainees:'',focus:''}});
  if(!r||!r.ok)throw new Error(r&&r.msg||'Could not send the request. Please try again.');
  me.items={...me.items,[r.item.bid]:r.item};S.lang=lang;rAll()}
 catch(x){err.textContent=x.message;btn.disabled=false;btn.textContent='Send request for review'}
}

/* ---------- booking: seats ---------- */
function rGrid(){
 const s=curS();
 if(!s||s.date!==S.date){S.sid=null;S.sel=[];$('#grid').innerHTML='';$('#gridcard').classList.add('hide');rBar();return}
 $('#gridcard').classList.remove('hide');
 const tk=taken(s.id),l=left(s),maxC=Math.max(1,Math.min(T(s.track).max,l));
 if(S.count>maxC){S.count=maxC;S.sel=S.sel.slice(-S.count)}
 let g='';for(let n=1;n<=(+s.cap||0);n++){const b=tk.has(n),on=S.sel.includes(n);
  g+=`<button class="seat" data-n="${n}" aria-pressed="${on}" ${b?'disabled':''} aria-label="Seat ${lbl(n)} ${b?'booked':on?'selected':'available'}">${lbl(n)}${b?'<small>Booked</small>':on?'<small>Yours</small>':''}</button>`}
 $('#grid').innerHTML=`
 <div class="gc-h"><div><div class="sh" style="margin-bottom:8px"><i>3</i><h3>${esc(T(s.track).name)}</h3></div><p>${esc(fDate(s.date))} · ${esc(range(s))} IST${s.trainer?' · Trainer '+esc(s.trainer):''}</p></div>
 <div><div class="cl">Seats for your team</div><div class="stepper"><button id="cMinus" aria-label="Fewer seats" ${S.count<=1?'disabled':''}>−</button><output>${S.count} seat${S.count>1?'s':''}</output><button id="cPlus" aria-label="More seats" ${S.count>=maxC?'disabled':''}>+</button></div></div></div>
 ${toast?`<p class="toast" role="alert">${esc(toast)}</p>`:''}
 <div class="legend"><span><i class="sw"></i>Available</span><span><i class="sw s"></i>Selected</span><span><i class="sw b"></i>Booked / unavailable</span></div>
 <div class="stage"><div class="screen">Trainer</div><div class="seats">${g}</div></div>
 <div class="gc-f"><span><b>${l}</b> of ${esc(s.cap)} seats open · ${S.sel.length}/${S.count} picked</span><button class="linkbtn" id="autoPick">Auto-pick ${S.count} seat${S.count>1?'s':''} →</button></div>`;
 rBar();
}
function rBar(){
 const s=curS();
 $('#bar').classList.toggle('on',!!s&&!sheetOpen);
 if(!s)return;
 $('#bTrk').textContent=T(s.track).name;
 $('#bTime').textContent=`${fDateS(s.date)} · ${fTime(s.time)}`;
 const sel=[...S.sel].sort((a,b)=>a-b);
 $('#bSeats').textContent=sel.length?sel.map(lbl).join(', '):'None yet';
 const need=S.count-sel.length,c=$('#contBtn');c.disabled=need!==0;c.textContent=need>0?`Pick ${need} more seat${need>1?'s':''}`:'Continue →';
}
function rAll(){pickDefaultDate();rBoard();rTracks();rDT();rGrid();rCur();rDocs();rCertify();rCerts();if(adminOpen)rAdmin()}

/* ---------- Admin / User Training content filter ---------- */
function swLink(grp,what){const o=grp==='admin'?'user':'admin';return `<button type="button" class="linkbtn grpsw-btn" data-sw="${o}">Click here for ${PROG[o]} ${what} →</button>`}
function firstTrack(grp){return grp==='user'?'user':(['p1','p2','p3'].find(t=>{const k=trackState(t).k;return k!=='done'&&k!=='sch'})||'p3')}
function setGrp(grp){S.grp=grp;if(grpOf(S.track)!==grp){S.track=firstTrack(grp);S.sid=null;S.sel=[];toast=''}rAll()}
function rCur(){
 document.querySelectorAll('#curriculum [data-grp]').forEach(c=>c.classList.toggle('hide',!!S.grp&&c.dataset.grp!==S.grp));
 $('#curriculum .cur2').classList.toggle('single',!!S.grp);
 $('#curSw').innerHTML=S.grp?swLink(S.grp,'modules'):'';
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-sw]');if(!b)return;const inPanel=!!b.closest('#book');setGrp(b.dataset.sw);if(inPanel)requestAnimationFrame(toDates)});

/* ---------- training documents & links ---------- */
const DOCIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/></svg>';
const LINKIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
const fSize=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const docTag=t=>t==='both'?'Admin & User Training':PROG[t]||'';
const docMeta=d=>[d.kind==='link'?'Link':(d.name.split('.').pop()||'File').toUpperCase()+(d.size?' · '+fSize(d.size):''),docTag(d.track)].join(' · ');
function rDocs(){if(typeof rTabs==='function'&&$('#mtDocsN'))$('#mtDocsN').textContent=docs.length?String(docs.length):'';
 const ds=docs.filter(d=>!S.grp||d.track===S.grp||d.track==='both');
 $('#docList').innerHTML=ds.map(d=>{const inner=`<i class="dic">${d.kind==='link'?LINKIC:DOCIC}</i><div><b>${esc(d.title)}</b><span class="mut">${esc(docMeta(d))}</span></div><span class="dopen">Open ↗</span>`;
  return d.kind==='link'?`<a class="card doc" href="${esc(d.url)}" target="_blank" rel="noopener">${inner}</a>`:`<button type="button" class="card doc" data-doc="${esc(d.id)}">${inner}</button>`}).join('')||`<div class="card cempty" style="grid-column:1/-1"><div><b>No documents yet</b><span class="mut">${S.grp?'Your trainer hasn\'t shared '+esc(PROG[S.grp])+' documents yet.':'Your trainer\'s guides and links will appear here.'}</span></div></div>`;
 $('#docSw').innerHTML=S.grp?swLink(S.grp,'documents'):'';
}
$('#docList').addEventListener('click',async e=>{
 const b=e.target.closest('[data-doc]');if(!b||!db)return;
 const w=window.open('about:blank','_blank');const lb=b.querySelector('.dopen');lb.textContent='Opening…';
 try{const url=await db.openDoc(b.dataset.doc);if(w)w.location.href=url;else location.href=url;lb.textContent='Open ↗'}
 catch(err){if(w)w.close();lb.textContent=(err&&err.message)||'Could not open'}
});

/* Booking panel: hidden until a training is chosen, then shown inside that training's section of My progress. */
/* ---------- page tabs ----------
   Book training · My bookings · Curriculum · Documents · Certificates: one view at a time, so nothing needs long scrolling.
   The open view is kept in the address (#book, #mine, …) so a reload or a shared link opens the same tab. */
const VIEWS=['book','mine','cur','docs','cert','help'];
const HASHV={book:'book',mine:'mine',status:'mine',cur:'cur',curriculum:'cur',docs:'docs',cert:'cert',certify:'cert',certificates:'cert',help:'help'};
let view='book';
function showView(v,push=true){if(!VIEWS.includes(v))v='book';view=v;
 document.querySelectorAll('.mtabs [role=tab]').forEach(t=>{const on=t.dataset.v===v;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1});
 document.querySelectorAll('.view').forEach(x=>x.classList.toggle('hide',x.dataset.v!==v));
 if(push&&location.hash!=='#'+v)history.replaceState(null,'','#'+v);
 rBar();scrollTo({top:0})}
$('.mtabs').addEventListener('click',e=>{const t=e.target.closest('[role=tab]');if(t)showView(t.dataset.v)});
$('.mtabs').addEventListener('keydown',e=>{if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;const i=VIEWS.indexOf(view),n=VIEWS[(i+(e.key==='ArrowRight'?1:VIEWS.length-1))%VIEWS.length];showView(n);document.querySelector(`.mtabs [data-v=${n}]`).focus();e.preventDefault()});
/* In-page links such as "#certificates" open the matching tab. */
addEventListener('hashchange',()=>{const v=HASHV[location.hash.slice(1)];if(v&&v!==view)showView(v,false)});
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;const v=HASHV[a.getAttribute('href').slice(1)];if(v){e.preventDefault();showView(v)}});
showView(HASHV[location.hash.slice(1)]||'book',false);

/* Admin Training / User Training switch (shown in Book training and My bookings). */
const tabOf=()=>S.grp||grpOf(S.track);
const GHINT={admin:'3 parts for CRM admins · pick a training, a date and a time, then your seats',user:'45 minutes for every user · pick a training, a date and a time, then your seats'};
function rTabs(){const g=tabOf();
 document.querySelectorAll('.ptabs [role=tab]').forEach(t=>{const on=t.dataset.tab===g;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1});
 $('#pcAdmin').classList.toggle('hide',g!=='admin');$('#pcUser').classList.toggle('hide',g!=='user');$('#grpHint').textContent=GHINT[g];
 const act=myItems().filter(i=>['confirmed','requested'].includes(i.status)).length;$('#mtMineN').textContent=act?String(act):'';$('#mtDocsN').textContent=docs.length?String(docs.length):''}
document.addEventListener('click',e=>{const t=e.target.closest('.ptabs [role=tab]');if(t&&t.dataset.tab!==tabOf())setGrp(t.dataset.tab)});
document.addEventListener('keydown',e=>{const t=e.target.closest('.ptabs [role=tab]');if(!t||(e.key!=='ArrowRight'&&e.key!=='ArrowLeft'))return;const g=tabOf()==='admin'?'user':'admin';setGrp(g);t.parentElement.querySelector(`[data-tab=${g}]`).focus();e.preventDefault()});
/* On narrow screens the columns stack: after a training is chosen, bring the calendar into view. */
function toDates(){if(innerWidth>=1100)return;const c=$('#dtArea').closest('.card')||$('#dtArea');const top=c.getBoundingClientRect().top+scrollY-(($('.top')||{}).offsetHeight||0)-12;scrollTo({top,behavior:'smooth'})}
function goBook(tid){S.grp=grpOf(tid);S.track=tid;S.sid=null;S.sel=[];toast='';pickDefaultDate();showView('book');rAll();requestAnimationFrame(toDates)}
const LANGS=['English','Hindi','Marathi','Kannada'];
const langSel=(id,cur)=>`<select id="${id}" required><option value="">Select a language</option>${LANGS.map(l=>`<option ${cur===l?'selected':''}>${l}</option>`).join('')}</select>`;
const langVal=sel=>$(sel).value;
const CH={grp:null,lang:''};const cov=$('#cov');
const ADMIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>';
function chStep1(){
 $('#covStep').textContent='Step 1 of 2';$('#covT').textContent='Which training do you need?';
 $('#covB').innerHTML=`<div class="opts" role="radiogroup" aria-label="Training type"><button class="opt" role="radio" data-g="admin" aria-checked="${CH.grp==='admin'}"><i class="oi">${ADMIC}</i><b>Admin Training</b><span>For CRM admins · 3 parts: setup &amp; configuration, reports &amp; data analysis, advanced features</span></button><button class="opt" role="radio" data-g="user" aria-checked="${CH.grp==='user'}"><i class="oi">${USERIC}</i><b>User Training</b><span>For every user · 45 minutes · Mobile &amp; Web App basics, leads and follow-ups</span></button></div><div class="btns"><button class="btn pri" id="chNext" ${CH.grp?'':'disabled'}>Next →</button></div>`;
}
function chStep2(){
 const cur=CH.lang||me.profile?.lang||'';
 $('#covStep').textContent='Step 2 of 2';$('#covT').textContent='Preferred training language';
 $('#covB').innerHTML=`<div class="sum"><b>${esc(PROG[CH.grp])}</b><span class="mut">We'll match you with a trainer who speaks your language.</span></div><label class="f">Language<span style="display:contents">${langSel('chLang',cur)}</span></label><p class="err" id="chErr" role="alert"></p><div class="btns"><button class="btn pri" id="chGo">Continue to booking →</button><button class="btn" id="chBack">Back</button></div>`;
 $('#chLang').focus();
}
function openChooser(){chStep1();cov.classList.remove('hide');document.body.style.overflow='hidden'}
function closeChooser(){cov.classList.add('hide');if(ov.classList.contains('hide'))document.body.style.overflow=''}
$('#startBtn').onclick=openChooser;$('#covX').onclick=closeChooser;
cov.addEventListener('click',e=>{if(e.target===cov)return closeChooser();
 const o=e.target.closest('.opt');if(o){CH.grp=o.dataset.g;chStep1();return}
 if(e.target.closest('#chNext')&&CH.grp){chStep2();return}
 if(e.target.closest('#chBack')){chStep1();return}
 if(e.target.closest('#chGo')){const l=langVal('#chLang');if(!l){$('#chErr').textContent='Choose a language.';return}
  CH.lang=l;S.lang=l;closeChooser();
  const pick=firstTrack(CH.grp);
  goBook(pick)}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!cov.classList.contains('hide'))closeChooser()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-book]');if(b)goBook(b.dataset.book);const t=e.target.closest('[data-tk]');if(t){const it=me.items[t.dataset.tk];if(it){S.last=it;receipt(it,false)}}});
$('#tracks').addEventListener('click',e=>{const b=e.target.closest('.trk');if(!b)return;S.track=b.dataset.t;S.grp=grpOf(S.track);S.sid=null;S.sel=[];toast='';pickDefaultDate();rAll();requestAnimationFrame(toDates)});
$('#dtArea').addEventListener('click',e=>{
 if(e.target.closest('#dMore')){S.moreDates=!S.moreDates;rDT();return}
 if(e.target.closest('#rqSend')){sendRequest();return}
 const d=e.target.closest('.day');if(d&&!d.disabled){S.date=d.dataset.d;S.sid=null;S.sel=[];toast='';rDT();rGrid();return}
 const p=e.target.closest('.pill');if(p&&!p.disabled){S.sid=p.dataset.s;S.sel=[];toast='';rDT();rGrid();if(innerWidth<980)$('#gridcard').scrollIntoView({behavior:'smooth'})}
});
$('#dtArea').addEventListener('keydown',e=>{if(!e.target.closest('.day'))return;if(e.key==='ArrowRight'||e.key==='ArrowLeft'){const bs=[...document.querySelectorAll('.day:not(:disabled)')];const n=bs[bs.indexOf(document.activeElement)+(e.key==='ArrowRight'?1:-1)];if(n){n.focus();n.scrollIntoView({block:'nearest',inline:'nearest'});e.preventDefault()}}});
$('#grid').addEventListener('click',e=>{
 const s=curS();if(!s)return;
 if(e.target.closest('#cMinus')){S.count=Math.max(1,S.count-1);S.sel=S.sel.slice(-S.count);rGrid();return}
 if(e.target.closest('#cPlus')){S.count=Math.min(T(s.track).max,Math.max(1,left(s)),S.count+1);rGrid();return}
 if(e.target.closest('#autoPick')){const tk=taken(s.id);S.sel=[];for(let n=1;n<=s.cap&&S.sel.length<S.count;n++)if(!tk.has(n))S.sel.push(n);toast='';rGrid();return}
 const b=e.target.closest('.seat');if(!b||b.disabled)return;
 const n=+b.dataset.n;
 if(S.sel.includes(n))S.sel=S.sel.filter(x=>x!==n);else{S.sel.push(n);if(S.sel.length>S.count)S.sel.shift()}
 toast='';rGrid();
});

/* ---------- confirm flow ---------- */
const ov=$('#ov'),pov=$('#pov');
function openOv(){ov.classList.remove('hide');document.body.style.overflow='hidden';sheetOpen=true;rBar()}
function closeOv(){ov.classList.add('hide');pov.classList.add('hide');document.body.style.overflow='';sheetOpen=false;rBar()}
$('#ovX').onclick=closeOv;$('#povX').onclick=()=>pov.classList.add('hide');$('#polBack').onclick=()=>pov.classList.add('hide');
ov.addEventListener('click',e=>{if(e.target===ov)closeOv()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!pov.classList.contains('hide'))pov.classList.add('hide');else if(!ov.classList.contains('hide'))closeOv()}});
$('#contBtn').onclick=()=>{
 const s=curS();if(!s||S.sel.length!==S.count)return;
 const cl=client();if(!cl){location.href='/book/start';return}
 const lang=LANGS.includes(S.lang)?S.lang:LANGS.includes(me.profile?.lang)?me.profile.lang:'';
 const row=(k,v)=>`<div><dt>${k}</dt><dd>${v}</dd></div>`;
 $('#dlgT').textContent='Review your booking';
 $('#dlgB').innerHTML=`<form id="dForm" style="display:grid;gap:14px" novalidate>
  <dl class="rv">${row('Training',esc(T(s.track).name)+'<br><span class="mut">'+esc(subOf(s.track))+'</span>')}${row('Date',esc(fDate(s.date)))}${row('Time',esc(range(s))+' IST')}${s.lang?row('Language',esc(s.lang)):''}${row('Seats',esc([...S.sel].sort((a,b)=>a-b).map(lbl).join(', ')))}${row('Leadrat account',esc(cl.subdomain)+'.leadrat.com')}${row('Email',esc(cl.email))}${row('Mobile',esc(fPhone(cl.mobile)))}</dl>
  ${s.lang?'':`<label class="f">Training language *<span style="display:contents">${langSel('fLang',lang)}</span></label>`}
  <p class="err" id="fErr" role="alert"></p>
  <div class="btns"><button class="btn pri" type="submit">Proceed →</button><button class="btn" type="button" id="fBack">Change seats</button><a class="linkbtn" href="/book/start" style="align-self:center">Change account details</a></div>
 </form>`;
 openOv();(lang||s.lang?$('#dForm button[type=submit]'):$('#fLang')).focus();
};
$('#dlgB').addEventListener('click',e=>{if(e.target.closest('#fBack'))closeOv();if(e.target.closest('#again')){closeOv();S.sel=[];S.form=null;rGrid();showView('mine')}if(e.target.closest('#icsBtn'))ics(S.last);if(e.target.closest('#copyBtn'))copyRcpt(S.last)});
$('#dlgB').addEventListener('submit',e=>{
 e.preventDefault();
 const cl=client();if(!cl){location.href='/book/start';return}
 const fs=curS(),lang=fs&&fs.lang?fs.lang:langVal('#fLang');if(!lang){$('#fErr').textContent='Choose the language for your training.';$('#fLang').focus();return}
 const p=me.profile||{};
 // Company and contact come from earlier bookings if there are any; the server falls back to the subdomain.
 const f={company:p.company||'',contact:p.contact||'',subdomain:cl.subdomain,mobile:cl.mobile,email:cl.email,lang,trainees:'',focus:''};
 S.form=f;S.lang=f.lang;$('#agree').checked=false;$('#bookBtn').disabled=true;$('#polErr').textContent='';pov.classList.remove('hide');$('#agree').focus();
});
$('#agree').onchange=e=>{$('#bookBtn').disabled=!e.target.checked};

class Taken extends Error{constructor(n){super('taken');this.n=n}}
async function reserve(s,nums,bid){
 const refs=nums.map(n=>({n,ref:db.doc(`seats/${s.id}--${n}`)}));
 for(const {n,ref} of refs){const r=await ref.acquire({holder:bid,ttlMs:20000});if(!r.acquired)throw new Taken(n)}
 const fresh=await db.doc('sessions/'+s.id).get();const fs=fresh.exists?fresh.data():null;
 if(!fs||fs.status==='closed')throw new Error('This session is no longer open for booking.');
 for(const {n,ref} of refs){if(n>fs.cap)throw new Taken(n);const g=await ref.get();if(g.exists&&g.data()?.bid)throw new Taken(n)}
 const done=[];
 try{for(const {n,ref} of refs){await ref.set({sid:s.id,n,bid,uid,at:Date.now()});done.push(ref)}}
 catch(err){for(const r of done){try{await r.delete()}catch{}}throw err}
 return refs.map(x=>x.ref);
}
$('#bookBtn').onclick=async()=>{
 const s=curS(),btn=$('#bookBtn');if(!s)return;
 if(!db||!uid){$('#polErr').textContent='Booking needs a signed-in view of this page with booking access.';return}
 const e=elig(s.track);if(!e.ok||s.date<e.min){$('#polErr').textContent=e.ok?`This training can only be booked from ${fDate(e.min)}.`:e.title;return}
 if(busy(s.date)){$('#polErr').textContent='Your company already has a training on this date. Only one training can be booked per day.';return}
 if(clash(s.date,s.track)){$('#polErr').textContent='Your company already has '+(grpOf(s.track)==='admin'?'User':'Admin')+' Training on this date. Admin and User Training can\'t be on the same day.';return}
 btn.disabled=true;btn.textContent='Reserving seats…';$('#polErr').textContent='';
 const nums=[...S.sel].sort((a,b)=>a-b),bid=rid('LR-',6);
 try{
  const r=await db.book({sid:s.id,track:s.track,seats:nums,form:S.form});
  if(!r||!r.ok){if(r&&r.code==='taken')throw new Taken(r.n);throw new Error(r&&r.msg||'Could not complete the booking. Please try again.')}
  const item=r.item,bid=item.bid,profile={company:item.company,contact:item.contact,email:item.email,lang:item.lang};
  me.items={...me.items,[bid]:item};me.profile=profile;
  S.last=item;S.sel=[];S.form=null;
  pov.classList.add('hide');receipt(item,true);rAll();
 }catch(err){
  if(err instanceof Taken){
   pov.classList.add('hide');closeOv();S.sel=S.sel.filter(x=>x!==err.n);
   toast=`Seat ${lbl(err.n)} was just taken by another client. Pick a different seat — your other choices are kept.`;
   rGrid();$('#gridcard').scrollIntoView({behavior:'smooth'});
  }else $('#polErr').textContent=(err&&err.code==='invalid_argument')?'Your access to this page does not allow booking. Ask your Leadrat contact for access.':(err&&err.message&&!err.code?err.message:'Could not complete the booking. Please try again.');
 }finally{btn.textContent='Confirm & Book';btn.disabled=!$('#agree').checked}
};
function receipt(it,fresh){
 $('#dlgT').textContent='';
 $('#dlgB').innerHTML=`${fresh?`<div class="okhead"><i aria-hidden="true">✓</i><div><h2 style="font-size:26px">You're booked!</h2><span class="mut" style="font-size:14px">Seats are now locked for everyone else.</span></div></div>`:''}
 <div class="ticket"><div class="t1"><div><small>Booking ID</small><div class="bid">${esc(it.bid)}</div></div><i class="logo" role="img" aria-label="Leadrat"></i></div><div class="perf"></div>
 <dl><div><dt>Training</dt><dd>${esc(T(it.track).name)}<br><span class="mut" style="font-weight:500">${esc(subOf(it.track))}</span></dd></div><div><dt>Date</dt><dd>${esc(fDate(it.date))}</dd></div><div><dt>Time</dt><dd>${esc(fTime(it.time))} – ${esc(fTime(endT(it.time,it.dur)))} IST</dd></div><div><dt>Seats</dt><dd>${esc((it.seats||[]).map(lbl).join(', '))}</dd></div><div><dt>Language</dt><dd>${esc(it.lang||'—')}</dd></div>${it.trainer?`<div><dt>Trainer</dt><dd>${esc(it.trainer)}</dd></div>`:''}<div><dt>Company</dt><dd>${esc(it.company)}${it.subdomain&&it.company!==it.subdomain+'.leadrat.com'?`<br><span class="mut" style="font-weight:500">${esc(it.subdomain)}.leadrat.com</span>`:''}</dd></div><div><dt>Contact</dt><dd>${it.contact?esc(it.contact)+'<br>':''}<span class="mut" style="font-weight:500">${esc(it.email)}${it.mobile?' · '+esc(fPhone(it.mobile)):''}</span></dd></div></dl></div>
 ${it.link?`<a class="btn pri join" href="${esc(it.link)}" target="_blank" rel="noopener">Join Teams meeting</a>`:`<p class="mut" style="font-size:13px;margin:0">Your Teams meeting link will appear here once your trainer adds it.</p>`}
 <div class="bigdisc" style="padding:12px 14px"><p style="font-size:14px"><b style="font-size:15px">Please attend on time.</b> A missed session blocks rebooking for 7 days.</p></div>
 <div class="btns"><button class="btn pri" id="icsBtn">Download calendar (.ics)</button><button class="btn" id="copyBtn">Copy details</button>${fresh?'<button class="btn" id="again">Done</button>':''}</div><div id="icsOut"></div>`;
 openOv();
}
const icsDt=(date,t)=>{const [y,m,d]=date.split('-').map(Number);const [h,mi]=t.split(':').map(Number);return new Date(Date.UTC(y,m-1,d,h,mi)-330*60000).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'};
function icsText(it){
 const e=x=>String(x).replace(/[\\;,]/g,m=>'\\'+m).replace(/\n/g,'\\n');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Leadrat CRM//Training Booking//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
 `UID:${it.bid}@leadrat-training`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,'').slice(0,15)}Z`,
 `DTSTART:${icsDt(it.date,it.time)}`,`DTEND:${icsDt(it.date,endT(it.time,it.dur))}`,
 `SUMMARY:${e('Leadrat '+T(it.track).name)}`,
 `DESCRIPTION:${e(`${subOf(it.track)}\nBooking ID ${it.bid}\nSeats: ${(it.seats||[]).map(lbl).join(', ')}\nLanguage: ${it.lang||'-'}\nCompany: ${it.company}${it.trainer?'\nTrainer: '+it.trainer:''}${it.link?'\nJoin Microsoft Teams meeting: '+it.link:''}\nAttendance is mandatory. A missed session blocks rebooking for 7 days.`)}`,
 ...(it.link?['LOCATION:Microsoft Teams meeting',`URL:${it.link}`]:[]),
 'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:Leadrat training starts in 30 minutes','END:VALARM',
 'END:VEVENT','END:VCALENDAR'].join('\r\n');
}
async function save(filename,data,fallbackEl,fallbackText){
 if(dl){try{await dl.save({filename,data});return true}catch(err){if(err&&err.code==='declined')return false}}
 if(fallbackEl&&fallbackText!=null){fallbackEl.innerHTML=`<p class="mut" style="font-size:14px;margin:4px 0 6px">Downloads aren't available in this view. Copy this text into a file named <b>${esc(filename)}</b>:</p><pre class="ics"></pre><button class="btn sm" type="button">Copy text</button>`;fallbackEl.querySelector('pre').textContent=fallbackText;fallbackEl.querySelector('button').onclick=async ev=>{try{await navigator.clipboard.writeText(fallbackText);ev.target.textContent='Copied ✓'}catch{}}}
 return false;
}
function ics(it){if(it)save(`leadrat-training-${it.bid}.ics`,icsText(it),$('#icsOut'),icsText(it))}
async function copyRcpt(it){
 if(!it)return;const t=`Leadrat ${T(it.track).name} — Booking ID ${it.bid}\n${fDate(it.date)}, ${fTime(it.time)}–${fTime(endT(it.time,it.dur))} IST\nSeats: ${(it.seats||[]).map(lbl).join(', ')}\nCompany: ${it.company}${it.trainer?'\nTrainer: '+it.trainer:''}${it.link?'\nJoin Microsoft Teams meeting: '+it.link:''}`;
 try{await navigator.clipboard.writeText(t);$('#copyBtn').textContent='Copied ✓'}catch{$('#copyBtn').textContent='Copy not allowed'}
}

/* ---------- section 3: certification ---------- */
function rCertify(){
 const done=myItems().filter(i=>i.status==='attended');
 const url=typeof cfg.academyUrl==='string'&&cfg.academyUrl.startsWith('https://')?cfg.academyUrl:'';
 const box=$('#certBox');box.classList.toggle('locked',!done.length);
 const steps=`<div class="r"><b>How certification works</b><ol><li>Attend your live training</li><li>Open the Leadrat Academy Certification Program</li><li>Complete the program</li><li>Your status updates here and your certificate appears below</li></ol></div>`;
 if(!done.length){box.innerHTML=`<div class="l"><span class="badge b-pend">Locked</span><h3 style="margin-top:12px">Attend your training to unlock certification</h3><p class="mut">Once your trainer marks your live session complete, your Leadrat Academy Certification link appears right here.</p></div>${steps}`;return}
 const allCert=['admin','user'].every(p=>certState(p).k!=='cp');
 box.innerHTML=`<div class="l"><span class="badge ${allCert?'b-cd':'b-cp'}">${allCert?'Certification Completed':'Certification Pending'}</span><h3 style="margin-top:12px">Your live training session is complete!</h3><p>To strengthen your understanding of Leadrat CRM and validate your product knowledge, please complete the Leadrat Academy Certification Program.</p>${url?`<a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener">Start the Academy Certification →</a>`:'<span class="badge b-cp">Certification link coming soon — your trainer will add it here</span>'}</div>${steps}`;
}

/* ---------- section 4: certificates ---------- */
async function drawCert(c){
 const key=c.cid+'|'+c.name+'|'+c.company+'|'+c.issued+'|'+c.program;if(certImg.has(key))return certImg.get(key);
 try{await Promise.all(['700 80px Outfit','600 40px Outfit','500 26px "Plus Jakarta Sans"'].map(f=>document.fonts.load(f)))}catch{}
 const W=2000,H=1414,cv=document.createElement('canvas');cv.width=W;cv.height=H;const x=cv.getContext('2d');
 x.fillStyle='#ffffff';x.fillRect(0,0,W,H);
 x.fillStyle='#0e3b34';x.fillRect(0,0,W,22);x.fillRect(0,H-22,W,22);
 x.strokeStyle='#5dc5ae';x.lineWidth=4;x.strokeRect(60,60,W-120,H-120);
 x.strokeStyle='#dbe8e4';x.lineWidth=2;x.strokeRect(80,80,W-160,H-160);
 x.fillStyle='#5dc5ae';x.globalAlpha=.08;x.beginPath();x.arc(W-60,H-60,520,0,7);x.fill();x.beginPath();x.arc(60,60,340,0,7);x.fill();x.globalAlpha=1;
 const img=new Image();img.src=LOGO_SRC;try{await img.decode()}catch{}
 const lh=76,lw=lh*348/78;try{const t=document.createElement('canvas');t.width=Math.round(lw*2);t.height=lh*2;const tx=t.getContext('2d');tx.drawImage(img,0,0,t.width,t.height);tx.globalCompositeOperation='source-in';tx.fillStyle='#5dc5ae';tx.fillRect(0,0,t.width,t.height);x.drawImage(t,(W-lw)/2,150,lw,lh)}catch{}
 x.textAlign='center';x.textBaseline='alphabetic';
 x.fillStyle='#11806a';x.font='600 30px "Plus Jakarta Sans",sans-serif';x.fillText('LEADRAT ACADEMY CERTIFICATION PROGRAM',W/2,320);
 x.fillStyle='#0f2a25';x.font='700 92px Outfit,sans-serif';x.fillText('Certificate of Completion',W/2,450);
 x.fillStyle='#5b706b';x.font='500 32px "Plus Jakarta Sans",sans-serif';x.fillText('This is to certify that',W/2,550);
 let fs=104;x.font=`700 ${fs}px Outfit,sans-serif`;while(x.measureText(c.name).width>W-400&&fs>48){fs-=4;x.font=`700 ${fs}px Outfit,sans-serif`}
 x.fillStyle='#0e3b34';x.fillText(c.name,W/2,680);
 x.strokeStyle='#5dc5ae';x.lineWidth=3;x.beginPath();x.moveTo(W/2-420,715);x.lineTo(W/2+420,715);x.stroke();
 x.fillStyle='#0f2a25';x.font='600 40px Outfit,sans-serif';x.fillText(c.company||'',W/2,790);
 x.fillStyle='#3d524d';x.font='500 32px "Plus Jakarta Sans",sans-serif';
 x.fillText(`has successfully completed ${PROG[c.program]||'Training'} and the`,W/2,880);
 x.fillText('Leadrat Academy Certification Program for Leadrat CRM.',W/2,928);
 const col=(cx,top,bot)=>{x.strokeStyle='#0f2a25';x.lineWidth=2;x.beginPath();x.moveTo(cx-220,1110);x.lineTo(cx+220,1110);x.stroke();x.fillStyle='#0f2a25';x.font='600 34px Outfit,sans-serif';x.fillText(top,cx,1090);x.fillStyle='#5b706b';x.font='500 24px "Plus Jakarta Sans",sans-serif';x.fillText(bot,cx,1150)};
 col(520,fDate(c.issued),'Date of issue');col(W-520,'Leadrat Training Team','Authorised by');
 x.save();x.translate(W/2,1110);x.fillStyle='#5dc5ae';x.beginPath();for(let i=0;i<24;i++){const a=i*Math.PI/12,r=i%2?78:92;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fill();
 x.fillStyle='#0e3b34';x.beginPath();x.arc(0,0,62,0,7);x.fill();x.fillStyle='#fff';x.font='700 26px Outfit,sans-serif';x.fillText('CERTIFIED',0,10);x.restore();
 x.fillStyle='#5b706b';x.font='500 22px "Plus Jakarta Sans",sans-serif';x.fillText(`Certificate ID: ${c.cid}`,W/2,H-120);
 const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
 const out={blob,url:blob?URL.createObjectURL(blob):cv.toDataURL('image/png')};certImg.set(key,out);return out;
}
function liUrl(c){const d=pd(c.issued);return 'https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name='+encodeURIComponent(`Leadrat CRM – ${PROG[c.program]||'Training'} Certification`)+'&organizationName=Leadrat&issueYear='+d.getFullYear()+'&issueMonth='+(d.getMonth()+1)+'&certId='+encodeURIComponent(c.cid)}
function rCerts(){
 const cs=myCerts().sort((a,b)=>b.issued.localeCompare(a.issued));
 const pending=['admin','user'].filter(p=>certState(p).k==='cp');
 if(!cs.length){$('#certs').innerHTML=`<div class="card cempty">${MEDAL}<div><b>${pending.length?'Certification pending':'No certificates yet'}</b><span class="mut">${pending.length?'Finish the Leadrat Academy Certification Program — your certificate appears here automatically once it\'s recorded.':'Complete your training and the Academy program to earn your Leadrat CRM certificate.'}</span></div></div>`;return}
 const sig=cs.map(c=>c.cid+c.name+c.issued).join();if($('#certs').dataset.sig===sig)return;$('#certs').dataset.sig=sig;
 $('#certs').innerHTML=cs.map(c=>`<div class="card cc" data-c="${esc(c.cid)}"><div class="pv"><img alt="Certificate of Completion for ${esc(c.name)}" width="2000" height="1414"></div><div class="info"><span class="badge b-cd">Certification Completed</span><h3>${esc(PROG[c.program]||'Training')} certificate</h3><dl><dt>Awarded to</dt><dd>${esc(c.name)}</dd><dt>Company</dt><dd>${esc(c.company)}</dd><dt>Issued</dt><dd>${esc(fDate(c.issued))}</dd><dt>Certificate ID</dt><dd>${esc(c.cid)}</dd></dl><div class="btns"><button class="btn pri" data-dl>Download certificate (PNG)</button><a class="btn" href="${esc(liUrl(c))}" target="_blank" rel="noopener">Add to LinkedIn profile</a><button class="btn" data-sh>Copy share text</button></div><div data-fb></div></div></div>`).join('');
 for(const c of cs)drawCert(c).then(o=>{const el=document.querySelector(`.cc[data-c="${CSS.escape(c.cid)}"] img`);if(el)el.src=o.url});
}
$('#certs').addEventListener('click',async e=>{
 const card=e.target.closest('.cc');if(!card)return;const c=myCerts().find(x=>x.cid===card.dataset.c);if(!c)return;
 if(e.target.closest('[data-dl]')){const o=await drawCert(c);const ok=o.blob&&await save(`Leadrat-Certificate-${c.cid}.png`,o.blob,null,null);if(!ok&&!dl)card.querySelector('[data-fb]').innerHTML='<p class="mut" style="font-size:14px;margin:0">Downloads aren\'t available in this view — right-click (or long-press) the certificate and choose “Save image”.</p>'}
 if(e.target.closest('[data-sh]')){const t=`I've completed ${PROG[c.program]} and the Leadrat Academy Certification Program for Leadrat CRM! 🎓 Certificate ID: ${c.cid}`;try{await navigator.clipboard.writeText(t);e.target.textContent='Copied ✓'}catch{e.target.textContent='Copy not allowed'}}
});

/* ---------- admin ---------- */
$('#cTrack').innerHTML=[SLOT,...TRACKS].map(t=>`<option value="${t.id}">${esc(t.id==='admin'?'Admin Training slot (any part)':t.name)}</option>`).join('');
$('#cLang').innerHTML=LANGS.map(l=>`<option>${l}</option>`).join('');
$('#cDate').value=today();
$('#cTrack').onchange=()=>{const t=T($('#cTrack').value);$('#cDur').value=t.dur;$('#cDur').disabled=t.id==='user'||t.id==='admin';$('#cCap').value=t.id==='admin'||PARTS.includes(t.id)?10:20;$('#cLangW').classList.toggle('hide',!t.pool)};
$('#cTrack').onchange();
$('#adminBtn').onclick=()=>{adminOpen=!adminOpen;$('#admin').classList.toggle('hide',!adminOpen);$('#adminBtn').setAttribute('aria-pressed',String(adminOpen));if(adminOpen){rAdmin();$('#admin').scrollIntoView({behavior:'smooth'})}};
const sName=s=>s.track==='admin'?(s.part?T(s.part).name:'Admin Training · any part (set by first booking)'):T(s.track).name+(s.lang?' · '+s.lang:'');
const allBookings=()=>accounts.flatMap(a=>Object.values(a.items||{}).filter(b=>b&&b.bid).map(b=>({...b,uid:a.uid})));
const byBid=()=>{const m=new Map();for(const b of allBookings())m.set(b.bid,b);return m};
function rAdmin(){
 if(document.activeElement&&document.activeElement.matches('#admin input:not([type=search]),#admin form select'))return;
 const up=list().filter(s=>!isPast(s)),bk=allBookings();
 const seatsUp=up.reduce((a,s)=>a+(+s.cap||0),0),bookedUp=up.reduce((a,s)=>a+((+s.cap||0)-left(s)),0);
 const certN=accounts.reduce((a,x)=>a+Object.values(x.certs||{}).filter(c=>c&&c.status!=='revoked').length,0);
 $('#stats').innerHTML=[[accounts.length,'Client accounts'],[`${bookedUp} / ${seatsUp}`,'Upcoming seats booked'],[bk.filter(b=>b.status==='attended').length,'Sessions attended'],[bk.filter(b=>b.status==='noshow').length,'No-shows'],[certN,'Certificates issued']].map(([a,b],i)=>{const g=['accounts','seats','attended','noshow','cert'][i];return `<button type="button" class="stile" data-go="${g}" title="Open ${esc(b.toLowerCase())}"><b>${esc(a)}</b><span>${esc(b)} <i aria-hidden="true">→</i></span></button>`}).join('');
 if(!document.activeElement||!document.activeElement.closest('#repForm'))rRepPrev();
 if(document.activeElement!==$('#acUrl'))$('#acUrl').value=cfg.academyUrl||'';
 rAccounts();rADocs();rAReq();rAHelp();
 const rg=$('#sRange').value,ft=$('#sTrack').value,bm=byBid(),lim=rg==='7'?addD(today(),7):rg==='30'?addD(today(),30):'9999';
 const ss=list().filter(s=>(!ft||s.track===ft||(s.track==='admin'&&s.part===ft))&&(rg==='past'?isPast(s):!isPast(s)&&s.date<=lim)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
 let h='',cur='';
 for(const s of ss){
  if(s.date!==cur){cur=s.date;h+=`<div class="dhdr"><span>${esc(fDate(s.date))}</span>${rg==='past'?'':`<button class="btn sm" type="button" data-addday="${esc(s.date)}" aria-expanded="${addDay===s.date}">+ Add slot</button>`}</div>`;if(addDay===s.date)h+=addForm(s.date)}
  const tk=taken(s.id),n=(+s.cap||0)-left(s),pct=s.cap?Math.round(n/s.cap*100):0,open=openSeatsOf.has(s.id);
  h+=`<div class="srow" data-s="${esc(s.id)}"><div class="srow-h"><div><b>${esc(range(s))}</b> · ${esc(sName(s))}${s.status==='closed'?'<span class="closed">Closed</span>':''}<div class="mut" style="font-size:14px">${s.trainer?'Trainer '+esc(s.trainer):'No trainer set'}${s.link?' · <a href="'+esc(s.link)+'" target="_blank" rel="noopener">Teams link</a>':''} · <button class="linkbtn slotlnk" type="button" data-a="slot" aria-expanded="${slotEdit===s.id}">${s.trainer||s.link?'Change':'Set trainer &amp; Teams link'}</button></div></div>
  <div><span style="font-size:14px"><b>${n}</b> of ${esc(s.cap)} booked</span><div class="meter"><i style="width:${pct}%"></i></div></div>
  <div class="acts"><label class="mut" style="font-size:13px;font-weight:600">Cap <input type="number" min="1" max="60" value="${esc(s.cap)}" data-cap aria-label="Capacity"></label><button class="btn sm" data-a="seats" aria-expanded="${open}">${open?'Hide seats':'Seats'}</button><button class="btn sm" data-a="toggle">${s.status==='closed'?'Reopen':'Close'}</button>${tk.size?'':'<button class="btn sm" data-a="del">Delete</button>'}</div></div>`;
  if(slotEdit===s.id)h+=sessSlotForm(s);
  if(open){let d='';for(let k=1;k<=(+s.cap||0);k++){const st=tk.get(k),b=st&&bm.get(st.bid);
   d+=st?`<div class="sd bk"><b>${lbl(k)} · ${esc(b?b.company:'Booked')}</b><span class="mut">${b?esc(b.contact)+' · '+esc(b.email)+(b.lang?' · '+esc(b.lang):''):''}</span><span class="mut">${esc(st.bid)}</span><button class="btn sm" data-rel="${k}">Release seat</button></div>`:`<div class="sd"><b>${lbl(k)}</b><span class="mut">Available</span></div>`}
   h+=`<div class="sdet">${d}</div>`}
  h+='</div>';
 }
 $('#aSessions').innerHTML=h||'<div class="empty">No sessions in this range.</div>';
}
/* Extra slots: added from the seat map (per day) or the "Add extra training slots" form. */
let addDay=null,slotEdit=null;
const trainerOpts=cur=>'<option value="">Not assigned</option>'+[...new Set([...(team.trainers||[]),...(cur?[cur]:[])])].sort((x,y)=>x.localeCompare(y)).map(n=>`<option ${n===cur?'selected':''}>${esc(n)}</option>`).join('');
function addForm(d){
 return `<form class="xadd" data-xadd="${esc(d)}"><b class="xadd-h">Extra slot on ${esc(fDate(d))}</b><label class="f">Training<select name="track">${$('#cTrack').innerHTML}</select></label><label class="f">Start (IST)<input type="time" name="time" required></label><label class="f">Minutes<input type="number" name="dur" value="60" min="15" max="480" step="15" title="Admin and User Training slots use their standard length"></label><label class="f">Language (pool only)<select name="lang">${$('#cLang').innerHTML}</select></label><label class="f">Seats<input type="number" name="cap" value="10" min="1" max="60" required></label><label class="f">Trainer<select name="trainer">${trainerOpts('')}</select></label><label class="f xwide">Teams meeting link (optional)<input type="url" name="link" maxlength="1500" placeholder="https://teams.microsoft.com/l/meetup-join/…"></label><div class="acts"><button class="btn sm pri" type="submit">Add slot</button><button class="btn sm" type="button" data-addx>Cancel</button></div></form>`;
}
function sessSlotForm(s){
 return `<form class="slotf" data-sslot="${esc(s.id)}"><label class="f">Assign trainer<select name="trainer">${trainerOpts(s.trainer||'')}</select></label><label class="f">Teams meeting link<input name="link" type="url" maxlength="1500" placeholder="https://teams.microsoft.com/l/meetup-join/…" value="${esc(s.link||'')}"></label><div class="acts"><button class="btn sm pri" type="submit">Save</button><button class="btn sm" type="button" data-a="slotx">Close</button></div></form>`;
}
/** A new session id; a second slot at the same date, training and time gets a short suffix. */
function newSid(d,tr,t){const base=`${d}-${tr}-${t.replace(':','')}`;if(!sessions.has(base))return base;let id;do{id=base+'-x'+Math.random().toString(36).slice(2,6)}while(sessions.has(id));return id}
async function addSlot(d,tr,t,dur,cap,trainer,lang,link){
 const id=newSid(d,tr,t);await db.doc('sessions/'+id).set({track:tr,date:d,time:t,dur:tr==='user'||tr==='admin'?T(tr).dur:dur,cap,trainer,lang,link,status:'open',created:Date.now()});return id;
}
$('#aSessions').addEventListener('click',e=>{const b=e.target.closest('[data-addday]');if(b){addDay=addDay===b.dataset.addday?null:b.dataset.addday;rAdmin();const f=$('.xadd input[name=time]');if(f)f.focus();return}
 if(e.target.closest('[data-addx]')){addDay=null;rAdmin()}});
$('#aSessions').addEventListener('submit',async e=>{
 const xf=e.target.closest('[data-xadd]'),sf=e.target.closest('[data-sslot]');if(!xf&&!sf)return;e.preventDefault();if(!db)return;
 const d=Object.fromEntries(new FormData(e.target)),m=$('#cMsg');m.textContent='Saving…';
 try{
  if(xf){const tr=d.track,lang=isPool(tr)?(LANGS.includes(d.lang)?d.lang:'English'):'';
   await addSlot(xf.dataset.xadd,tr,d.time,+d.dur||60,Math.max(1,Math.min(60,+d.cap||1)),d.trainer||'',lang,d.link||'');
   document.activeElement?.blur();addDay=null;m.textContent=`Extra slot added: ${fDate(xf.dataset.xadd)} · ${fTime(d.time)} · ${T(tr).name}. Clients can book it now.`;rAdmin();return}
  const r=await db.admin('slotInfo',{sid:sf.dataset.sslot,trainer:d.trainer,link:d.link});document.activeElement?.blur();
  if(r&&r.error){m.textContent=r.error;return}slotEdit=null;m.textContent=`Saved${d.trainer?': trainer '+d.trainer:''}${d.link?', Teams link added':''}.${r&&r.shared>0?' Applied to '+r.shared+' booking'+(r.shared===1?'':'s')+' in this slot.':''}`;rAdmin();
 }catch(err){m.textContent=err?.message||'Could not save.'}
});
function rAccounts(){
 const q=$('#aSearch').value.trim().toLowerCase();
 $('#accFilt').innerHTML=accFilter?`<span class="fchip">Showing: ${esc(ACC_FILT[accFilter])} <button type="button" class="linkbtn" data-clearf aria-label="Clear filter">✕</button></span>`:'';
 const rows=accounts.filter(a=>{if(accFilter&&!accMatch(a))return false;if(!q)return true;const p=a.profile||{};return [p.company,p.subdomain,p.mobile,p.contact,p.email,p.lang,...Object.keys(a.items||{})].join(' ').toLowerCase().includes(q)}).sort((a,b)=>String(a.profile?.company||'').localeCompare(String(b.profile?.company||'')));
 $('#accounts').innerHTML=rows.map(a=>{const p=a.profile||{},its=Object.values(a.items||{}).filter(b=>b&&b.bid).sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time)),open=openAcc.has(a.uid);
  const badges=TRACKS.filter(t=>!t.pool&&(!t.ded||its.some(b=>b.track===t.id))).map(t=>{const st=trackState(t.id,its);return `<span class="badge ${{pend:'b-pend',sch:'b-sch',done:'b-done',miss:'b-miss',req:'b-cp'}[st.k]}" title="${esc(t.name)}: ${esc(st.label)}">${esc(t.short)}</span>`}).join('');
  const certs=Object.values(a.certs||{}).filter(c=>c&&c.cid&&c.status!=='revoked');
  const lk=a.tenant&&+a.tenant.lockUntil>Date.now()?`<span class="badge b-miss" title="7 days after their last booking. Use Reschedule to move a booking anyway.">Booking locked until ${esc(fWhen(a.tenant.lockUntil))}</span>`:'';
  return `<div class="acc" data-u="${esc(a.uid)}"><div class="acc-h"><div><b>${esc(p.company||'Unnamed client')}</b> ${lk}<div class="mut" style="font-size:14px">${p.subdomain&&p.company!==p.subdomain+'.leadrat.com'?esc(p.subdomain)+'.leadrat.com · ':''}${esc(p.contact||'')} · ${esc(p.email||'')}${p.mobile?' · '+esc(fPhone(p.mobile)):''}${p.lang?' · '+esc(p.lang):''}</div></div><div class="acts">${badges}${certs.length?`<span class="badge b-cd">${certs.length} cert${certs.length>1?'s':''}</span>`:''}<button class="btn sm" data-a="open" aria-expanded="${open}">${open?'Close':'Manage'}</button></div></div>
  ${open?`<div class="acc-b">${its.map(b=>`<div class="brow" data-b="${esc(b.bid)}"><div><b>${esc(T(b.track).name)}</b> · ${esc(b.bid)}<div class="mut">${b.date?esc(fDate(b.date))+' · '+esc(fTime(b.time)):'Dedicated request · '+esc(b.people)+' attendees · '+esc(b.status)} · Seats ${esc((b.seats||[]).map(lbl).join(', ')||'—')}${b.lang?' · Language: '+esc(b.lang):''}${b.trainees?' · '+esc(b.trainees):''}${b.trainer?' · Trainer: '+esc(b.trainer):''}</div>${(b.moves||[]).length?`<div class="mut" style="font-size:12px">Rescheduled ${b.moves.length}× · last: ${esc(MOVE_R[b.moves[b.moves.length-1].reason]?.replace(' (please specify)','')||'')}${b.moves[b.moves.length-1].note?' ('+esc(b.moves[b.moves.length-1].note)+')':''}</div>`:''}</div><div><span class="badge ${{confirmed:'b-sch',attended:'b-done',noshow:'b-miss',cancelled:'b-pend'}[b.status]||'b-pend'}">${esc({confirmed:'Scheduled',attended:'Attended',noshow:'No-show',cancelled:'Cancelled'}[b.status]||b.status)}</span></div><div class="acts">${b.status!=='attended'?'<button class="btn sm" data-a="att">Mark attended</button>':''}${b.status!=='noshow'?'<button class="btn sm" data-a="ns">Mark no-show</button>':''}${b.status==='confirmed'?`<button class="btn sm" data-a="move" aria-expanded="${moveOpen===b.bid}">Reschedule</button><button class="btn sm" data-a="cancel">Cancel</button>`:''}</div>${b.status==='confirmed'&&b.date?slotForm(b):''}${moveOpen===b.bid?moveForm(b):''}</div>`).join('')||'<span class="mut">No bookings.</span>'}
   ${certs.map(c=>`<div class="brow" data-c="${esc(c.cid)}"><div><b>${esc(PROG[c.program]||c.program)} certificate</b> · ${esc(c.cid)}<div class="mut">${esc(c.name)} · issued ${esc(fDate(c.issued))}</div></div><div><span class="badge b-cd">Issued</span></div><div class="acts"><button class="btn sm" data-a="revoke">Revoke</button></div></div>`).join('')}
   <form class="issue" data-issue><label class="f">Certificate for<select name="prog"><option value="admin">Admin Training</option><option value="user">User Training</option></select></label><label class="f">Name on certificate<input name="name" required maxlength="80" value="${esc(p.contact||'')}"></label><label class="f">Issue date<input name="date" type="date" required value="${today()}"></label><button class="btn pri" type="submit">Mark certified &amp; issue</button></form>
  </div>`:''}</div>`}).join('')||(accFilter||q?'<div class="empty">No client accounts match. <button type="button" class="linkbtn" data-clearf>Show all accounts</button></div>':'<div class="empty">No client accounts yet. They appear when a client makes their first booking.</div>');
}
/* Trainer and Teams meeting link for the booking's slot (shared by every company booked into that slot). */
function slotForm(b){
 const names=[...new Set([...(team.trainers||[]),...(b.trainer?[b.trainer]:[])])].sort((x,y)=>x.localeCompare(y));
 const opts='<option value="">Not assigned</option>'+names.map(n=>`<option ${n===b.trainer?'selected':''}>${esc(n)}</option>`).join('');
 return `<form class="slotf" data-slot="${esc(b.bid)}"><label class="f">Assign trainer<select name="trainer">${opts}</select></label><label class="f">Teams meeting link<input name="link" type="url" inputmode="url" maxlength="1500" placeholder="https://teams.microsoft.com/l/meetup-join/…" value="${esc(b.link||'')}"></label><div class="acts"><button class="btn sm pri" type="submit">Save</button>${b.link?`<a class="btn sm" href="${esc(b.link)}" target="_blank" rel="noopener">Open link</a>`:''}</div></form>`;
}
/* Trainer reschedule: any upcoming session of the same training with enough free seats; ignores the client booking rules. */
const MOVE_R={trainer:'By trainer',client:'By client',technical:'Technical issues',other:'Other (please specify)'};
function moveForm(b){
 const need=(b.seats||[]).length||1;
 const opts=list().filter(s=>fitsT(s,b.track)&&s.id!==b.sid&&!isPast(s)&&left(s)>=need).sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time)).slice(0,120)
  .map(s=>`<option value="${esc(s.id)}">${esc(fDate(s.date))} · ${esc(range(asT(s,b.track)))}${s.track==='admin'&&!s.part?' · empty Admin slot':''} · ${left(s)} free${s.status==='closed'?' · closed to clients':''}</option>`).join('');
 return `<form class="mv" data-mv="${esc(b.bid)}">${opts?`<label class="f">Move to<select name="sid" required>${opts}</select></label><label class="f mvr">Reason for reschedule<select name="reason" required><option value="">Choose a reason…</option>${Object.entries(MOVE_R).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select></label><label class="f mvn hide">Please specify<input name="note" maxlength="300" placeholder="What was the reason?"></label><button class="btn sm pri" type="submit">Move booking</button>`:'<span class="mut">No upcoming session of this training has enough free seats.</span>'}<button class="btn sm" type="button" data-a="movex">Close</button><span class="mut" style="font-size:13px;flex-basis:100%">Trainer override: the 7-day and same-day rules don't apply.</span></form>`;
}
/* Dedicated training requests: the trainer confirms a date and time, or declines. */
function rAReq(){
 const rq=allBookings().filter(b=>T(b.track).ded&&b.status==='requested').sort((a,b)=>a.at-b.at);
 // Keep a half-filled confirm form when the live refresh redraws the dashboard.
 const box=$('#aReq'),key=rq.map(b=>b.bid).join();
 if(box.dataset.k===key&&[...box.querySelectorAll('input')].some(i=>i.name!=='dur'&&i.value))return;
 box.dataset.k=key;
 $('#aReq').innerHTML=rq.map(b=>`<div class="brow rq" data-rq="${esc(b.bid)}"><div><b>${esc(T(b.track).name)}</b> · ${esc(b.bid)}<div class="mut">${esc(b.company)}${b.subdomain&&b.company!==b.subdomain+'.leadrat.com'?' · '+esc(b.subdomain)+'.leadrat.com':''} · ${esc(b.people)} attendees · ${esc(b.lang)}</div><div class="mut">${esc(b.email)} · ${esc(fPhone(b.mobile))} · sent ${esc(fWhen(b.at))}</div>${b.pref?`<div class="mut">Preferred: ${esc(b.pref)}</div>`:''}</div>
  <form class="rqok" data-rqok="${esc(b.bid)}"><label class="f">Date<input type="date" name="date" min="${today()}" required></label><label class="f">Start (IST)<input type="time" name="time" required></label><label class="f">Minutes<input type="number" name="dur" min="15" max="480" step="15" value="${esc(T(b.track).dur)}"></label><label class="f">Trainer<input name="trainer" maxlength="60" placeholder="Trainer name"></label><label class="f" style="grid-column:1/-1">Note to client (optional)<input name="note" maxlength="300"></label><div class="acts"><button class="btn sm pri" type="submit">Confirm</button><button class="btn sm" type="button" data-rqno>Decline</button></div></form></div>`).join('')||'<div class="empty">No dedicated training requests waiting.</div>';
}
$('#aReq').addEventListener('submit',async e=>{const fm=e.target.closest('[data-rqok]');if(!fm||!db)return;e.preventDefault();
 const d=Object.fromEntries(new FormData(fm)),m=$('#rqMsg');m.textContent='Confirming…';
 try{const r=await db.admin('confirmRequest',{bid:fm.dataset.rqok,...d});m.textContent=r&&r.error?r.error:'Confirmed: the client now sees the date and time on their dashboard.'}catch(x){m.textContent='Could not confirm: '+(x?.message||'error')}});
$('#aReq').addEventListener('click',async e=>{const b=e.target.closest('[data-rqno]');if(!b||!db)return;
 if(!arm(b,'Click again to decline'))return;
 const fm=b.closest('[data-rqok]'),m=$('#rqMsg');
 try{const r=await db.admin('declineRequest',{bid:fm.dataset.rqok,note:fm.note.value});m.textContent=r&&r.error?r.error:'Request declined.'}catch(x){m.textContent='Could not decline: '+(x?.message||'error')}});
/* ---------- Team & roles (Leadrat internal accounts) ---------- */
let team={me:null,staff:null,roles:null,perms:null},teamKey='';
const PERM_SHORT={view_dashboard:'View dashboard',manage_sessions:'Manage sessions',manage_bookings:'Manage bookings',manage_certificates:'Manage certificates',manage_content:'Manage content',manage_users:'Manage users'};
const meCan=p=>!!(team.me&&team.me.perms.includes(p));
const roleName=id=>((team.roles||[]).find(r=>r.id===id)||{}).name||'No role';
const sName2=s=>`${s.first} ${s.last}`.trim();
function applyPerms(){
 const me=team.me;if(!me)return;
 document.querySelectorAll('#admin [data-perm]').forEach(el=>el.classList.toggle('hide',!meCan(el.dataset.perm)));
 const adm=$('#admin');Object.keys(PERM_SHORT).forEach(p=>adm.classList.toggle('np-'+p,!meCan(p)));
 $('#trainerList').innerHTML=(team.trainers||[]).map(n=>`<option value="${esc(n)}"></option>`).join('');
 const w=$('#whoAmI');w.innerHTML=`<b>${esc(me.kind==='staff'?me.name:'Super Admin')}</b><small>${esc(me.kind==='staff'?me.role:'master password')}</small>`;w.classList.remove('hide');
}
function rTeam(){
 applyPerms();
 if(!meCan('manage_users')||!team.staff)return;
 // Don't redraw under an open role picker.
 const ae=document.activeElement;if(ae&&ae.closest('#tStaff')&&ae.matches('select'))return;
 const staff=team.staff,roles=team.roles,isSuper=team.me.roleId==='super';
 const roleOpts=(sel,lock)=>roles.filter(r=>r.id!=='super'||isSuper||r.id===sel).map(r=>`<option value="${esc(r.id)}" ${r.id===sel?'selected':''} ${lock&&r.id!==sel?'disabled':''}>${esc(r.name)}</option>`).join('');
 const rf=$('#tRoleF'),rv=rf.value;rf.innerHTML='<option value="">All roles</option>'+roles.map(r=>`<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('');rf.value=roles.some(r=>r.id===rv)?rv:'';
 const q=$('#tSearch').value.trim().toLowerCase();
 const mem=staff.filter(s=>(!rf.value||s.role===rf.value)&&(!q||[sName2(s),s.email,s.mobile].join(' ').toLowerCase().includes(q)));
 $('#tStaffN').textContent=staff.length||'';
 $('#tStaff').innerHTML=mem.map(s=>{const self=s.id===team.me.uid,lock=self||(s.role==='super'&&!isSuper);
  return `<div class="brow tm${s.status==='disabled'?' off':''}" data-st="${esc(s.id)}"><div><b>${esc(sName2(s))}</b>${self?' <span class="badge b-sch">You</span>':''}<div class="mut">${esc(s.email)} · ${esc(fPhone(s.mobile))}</div><div class="mut">${s.lastLogin?'Last sign-in '+esc(fWhen(+s.lastLogin)):'Never signed in'}${s.approvedBy?' · approved by '+esc(s.approvedBy):''}</div></div>
  <div class="tmr"><label class="f sm">Role<select data-role-set="${esc(s.id)}" ${lock?'disabled':''}>${roleOpts(s.role,lock)}</select></label><span class="badge ${s.status==='active'?'b-done':'b-miss'}">${s.status==='active'?'Active':'Disabled'}</span></div>
  <div class="acts">${lock?'<span class="mut" style="font-size:12px">'+(self?'Your own account':'Super Admin only')+'</span>':`<button class="btn sm" type="button" data-ta="${s.status==='active'?'disable':'enable'}">${s.status==='active'?'Disable':'Enable'}</button><button class="btn sm" type="button" data-ta="reset">Reset password</button><button class="btn sm" type="button" data-ta="remove">Remove</button>`}</div></div>`}).join('')||`<div class="empty">${staff.length?'No team members match.':'No team members yet. They appear here once they sign up.'}</div>`;
 const count=id=>staff.filter(s=>s.role===id).length;
 const canEditRole=r=>r.id!=='super'&&(isSuper||!r.perms.includes('manage_users'));
 $('#tRoles').innerHTML=`<table class="rmx"><thead><tr><th scope="col">Permission</th>${roles.map(r=>`<th scope="col"><span>${esc(r.name)}</span><small>${count(r.id)} member${count(r.id)===1?'':'s'}</small>${canEditRole(r)?`<button type="button" class="linkbtn rdel" data-rdel="${esc(r.id)}" aria-label="Delete role ${esc(r.name)}">Delete</button>`:''}</th>`).join('')}</tr></thead><tbody>${Object.keys(PERM_SHORT).map(p=>`<tr><th scope="row"><b>${esc(PERM_SHORT[p])}</b><small>${esc((team.perms||{})[p]||'')}</small></th>${roles.map(r=>{const on=r.perms.includes(p),fixed=!canEditRole(r)||p==='view_dashboard'||(p==='manage_users'&&!isSuper);return `<td><input type="checkbox" data-rp="${esc(r.id)}" value="${p}" ${on?'checked':''} ${fixed?'disabled':''} aria-label="${esc(r.name)}: ${esc(PERM_SHORT[p])}"></td>`}).join('')}</tr>`).join('')}</tbody></table>`;
}
async function teamAct(action,p,okMsg,box){const m=box||$('#tMsg');m.textContent='Saving…';
 try{const r=await db.admin(action,p);m.textContent=r&&r.error?r.error:(typeof okMsg==='function'?okMsg(r):okMsg);return r}catch(x){m.textContent=x?.message||'Something went wrong.';return null}}
$('#tSearch').addEventListener('input',rTeam);$('#tRoleF').addEventListener('change',rTeam);
$('#teamBlk').addEventListener('click',async e=>{const b=e.target.closest('[data-ta]');if(!b||!db)return;const id=b.closest('[data-st]').dataset.st,s=(team.staff||[]).find(x=>x.id===id);if(!s)return;const nm=sName2(s);
 const a=b.dataset.ta;
 if(a==='approve'){const role=$(`[data-role-for="${id}"]`).value;if(!role){$('#tMsg').textContent=`Choose a role for ${nm} first.`;$(`[data-role-for="${id}"]`).focus();return}
  return teamAct('staffApprove',{id,role},`${nm} is now ${roleName(role)} and can sign in.`)}
 if(a==='reject'){if(!arm(b,'Click again to remove'))return;return teamAct('staffReject',{id},`${nm}'s account removed.`)}
 if(a==='disable'){if(!arm(b,'Click again to disable'))return;return teamAct('staffUpdate',{id,status:'disabled'},`${nm} is disabled and signed out.`)}
 if(a==='enable')return teamAct('staffUpdate',{id,status:'active'},`${nm} can sign in again.`);
 if(a==='remove'){if(!arm(b,'Click again to remove'))return;return teamAct('staffRemove',{id},`${nm} removed from the team.`)}
 if(a==='reset'){if(!arm(b,'Click again to reset'))return;
  const r=await teamAct('staffReset',{id},'');if(r&&r.temp){$('#tMsg').innerHTML=`Temporary password for ${esc(nm)}: <code class="tmp">${esc(r.temp)}</code> Share it privately: it is shown only once.`}}
});
$('#teamBlk').addEventListener('change',e=>{const sel=e.target.closest('[data-role-set]');if(sel&&db){const s=(team.staff||[]).find(x=>x.id===sel.dataset.roleSet);teamAct('staffUpdate',{id:sel.dataset.roleSet,role:sel.value},`${s?sName2(s):'Team member'} is now ${roleName(sel.value)}.`);sel.blur();return}
 const cb=e.target.closest('[data-rp]');if(!cb||!db)return;const r=(team.roles||[]).find(x=>x.id===cb.dataset.rp);if(!r)return;
 const perms=[...document.querySelectorAll(`#tRoles [data-rp="${r.id}"]`)].filter(x=>x.checked).map(x=>x.value);
 teamAct('roleSave',{id:r.id,name:r.name,perms},`${r.name}: ${cb.checked?'can':'can no longer'} ${PERM_SHORT[cb.value].toLowerCase()}.`,$('#rMsg'));
});
$('#tRoles').addEventListener('click',async e=>{const b=e.target.closest('[data-rdel]');if(!b||!db)return;if(!arm(b,'Sure?'))return;teamAct('roleDelete',{id:b.dataset.rdel},'Role deleted.',$('#rMsg'))});
$('#roleForm').addEventListener('submit',async e=>{e.preventDefault();if(!db)return;const name=$('#rName').value.trim();if(!name){$('#rMsg').textContent='Give the role a name.';return}
 const r=await teamAct('roleSave',{name,perms:['view_dashboard']},`Role “${name}” added. Tick its permissions in the table.`,$('#rMsg'));if(r&&r.ok)$('#rName').value=''});
/* ---------- Reports (Excel .xlsx and PDF) ---------- */
const REP_TITLE={pool:'Pool training',reschedules:'Reschedules (each change)',reschedByCo:'Reschedules by company',bookings:'Bookings',attendance:'Attendance by company',sessions:'Sessions & seat utilisation',trainers:'Trainer workload',certs:'Certificates issued',dedicated:'Dedicated training requests'};
const ST_LABEL={confirmed:'Scheduled',attended:'Attended',noshow:'No-show',cancelled:'Cancelled',requested:'Requested',declined:'Declined'};
function repRange(){
 const q=$('#repQuick').value,t=today(),first=t.slice(0,8)+'01';
 const lastFirst=(()=>{const d=pd(first);d.setMonth(d.getMonth()-1);return ymd(d)})();
 const r={all:['',''],month:[first,addD((()=>{const d=pd(first);d.setMonth(d.getMonth()+1);return ymd(d)})(),-1)],last:[lastFirst,addD(first,-1)],'7p':[addD(t,-7),t],'30p':[addD(t,-30),t],'7n':[t,addD(t,7)],'30n':[t,addD(t,30)]}[q];
 if(r){$('#repFrom').value=r[0];$('#repTo').value=r[1]}
 return [$('#repFrom').value,$('#repTo').value];
}
const inR=(d,[f,t])=>!!d&&(!f||d>=f)&&(!t||d<=t);
const hrs=m=>Math.round((+m||0)/6)/10;
function buildReport(kind){
 const rg=repRange(),bk=allBookings(),when=b=>b.date||(b.at?ymd(new Date(+b.at)):'');
 const mvR=k=>(MOVE_R[k]||k||'').replace(' (please specify)','');
 if(kind==='pool'){const rows=bk.filter(b=>isPool(b.track)&&inR(b.date,rg)).sort((x,y)=>(x.date+x.time).localeCompare(y.date+y.time));
  return {cols:['Date','Start (IST)','End (IST)','Pool training','Language','Trainer','Company','Subdomain','Contact','Email','Mobile','Seats','No. of seats','Seats filled in session','Status','Booking ID'],
   rows:rows.map(b=>{const s=sessions.get(b.sid);return [b.date,fTime(b.time),fTime(endT(b.time,b.dur)),T(b.track).name,b.lang||(s&&s.lang)||'',b.trainer||'',b.company||'',b.subdomain?b.subdomain+'.leadrat.com':'',b.contact||'',b.email||'',b.mobile||'',(b.seats||[]).map(lbl).join(', '),(b.seats||[]).length,s?`${(+s.cap||0)-left(s)} / ${+s.cap||0}`:'',ST_LABEL[b.status]||b.status,b.bid]})}}
 if(kind==='reschedules'){const rows=[];for(const b of bk)for(const m of b.moves||[]){const d=ymd(new Date(+m.at));if(inR(d,rg))rows.push([d,fTime(new Date(+m.at).toTimeString().slice(0,5)),b.bid,b.company||'',b.subdomain?b.subdomain+'.leadrat.com':'',T(b.track).name,m.fromDate||'',m.fromTime?fTime(m.fromTime):'',m.toDate||'',m.toTime?fTime(m.toTime):'',mvR(m.reason),m.note||'',m.by||''])}
  return {cols:['Rescheduled on','At','Booking ID','Company','Subdomain','Training','From date','From time','To date','To time','Reason','Details','Rescheduled by'],rows:rows.sort((x,y)=>(x[0]+x[1]).localeCompare(y[0]+y[1]))}}
 if(kind==='reschedByCo'){const by=new Map();for(const b of bk)for(const m of b.moves||[]){if(!inR(ymd(new Date(+m.at)),rg))continue;const k=b.company||'Unnamed client';const r=by.get(k)||{sub:b.subdomain||'',n:0,bk:new Set(),trainer:0,client:0,technical:0,other:0};r.n++;r.bk.add(b.bid);r[m.reason]=(r[m.reason]||0)+1;by.set(k,r)}
  return {cols:['Company','Subdomain','Total reschedules','Bookings rescheduled','By trainer','By client','Technical issues','Other'],rows:[...by.entries()].sort((x,y)=>y[1].n-x[1].n).map(([k,r])=>[k,r.sub?r.sub+'.leadrat.com':'',r.n,r.bk.size,r.trainer,r.client,r.technical,r.other])}}
 if(kind==='bookings'){const rows=bk.filter(b=>!T(b.track).ded&&inR(b.date,rg)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return {cols:['Booking ID','Company','Subdomain','Contact','Email','Mobile','Training','Date','Start (IST)','Minutes','Seats','No. of seats','Language','Trainer','Teams link','Status','Times rescheduled','Booked on'],
   rows:rows.map(b=>[b.bid,b.company||'',b.subdomain?b.subdomain+'.leadrat.com':'',b.contact||'',b.email||'',b.mobile||'',T(b.track).name,b.date,fTime(b.time),+b.dur||0,(b.seats||[]).map(lbl).join(', '),(b.seats||[]).length,b.lang||'',b.trainer||'',b.link?'Yes':'No',ST_LABEL[b.status]||b.status,(b.moves||[]).length,b.at?ymd(new Date(+b.at)):''])}}
 if(kind==='attendance'){const by=new Map();
  for(const b of bk){if(!inR(when(b),rg))continue;const k=b.company||'Unnamed client';const r=by.get(k)||{sub:b.subdomain||'',n:0,att:0,ns:0,up:0,can:0,ded:0,mv:0};r.n++;r.mv+=(b.moves||[]).length;
   if(T(b.track).ded)r.ded++;else if(b.status==='attended')r.att++;else if(b.status==='noshow')r.ns++;else if(b.status==='cancelled')r.can++;else if(b.status==='confirmed')r.up++;by.set(k,r)}
  const certsBy=new Map();for(const a of accounts)for(const c of Object.values(a.certs||{}))if(c&&c.status!=='revoked'&&inR(c.issued,rg)){const k=a.profile?.company||'Unnamed client';certsBy.set(k,(certsBy.get(k)||0)+1)}
  return {cols:['Company','Subdomain','Bookings','Attended','No-shows','Scheduled','Cancelled','Dedicated requests','Reschedules','Attendance %','Certificates'],
   rows:[...by.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([k,r])=>{const done=r.att+r.ns;return [k,r.sub?r.sub+'.leadrat.com':'',r.n,r.att,r.ns,r.up,r.can,r.ded,r.mv,done?Math.round(r.att/done*100):'',certsBy.get(k)||0]})}}
 if(kind==='sessions'){const ss=list().filter(s=>inR(s.date,rg)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return {cols:['Date','Start (IST)','End (IST)','Training','Language','Trainer','Teams link','Capacity','Booked','Free','Fill %','Status'],
   rows:ss.map(s=>{const n=(+s.cap||0)-left(s);return [s.date,fTime(s.time),fTime(endT(s.time,s.dur)),sName(s),s.lang||'',s.trainer||'',s.link?'Yes':'No',+s.cap||0,n,left(s),s.cap?Math.round(n/s.cap*100):0,s.status==='closed'?'Closed':isPast(s)?'Finished':'Open']})}}
 if(kind==='trainers'){const by=new Map(),ss=list().filter(s=>inR(s.date,rg));
  for(const s of ss){const n=(+s.cap||0)-left(s);if(!n&&!s.trainer)continue;const k=s.trainer||'Not assigned';const r=by.get(k)||{s:0,seats:0,min:0,att:0,ns:0};r.s++;r.seats+=n;r.min+=+s.dur||0;by.set(k,r)}
  for(const b of bk){if(!b.date||!inR(b.date,rg))continue;const k=b.trainer||'Not assigned';const r=by.get(k)||{s:0,seats:0,min:0,att:0,ns:0};if(b.status==='attended')r.att++;if(b.status==='noshow')r.ns++;by.set(k,r)}
  return {cols:['Trainer','Sessions','Seats booked','Training hours','Bookings attended','No-shows'],rows:[...by.entries()].sort((a,b)=>b[1].s-a[1].s).map(([k,r])=>[k,r.s,r.seats,hrs(r.min),r.att,r.ns])}}
 if(kind==='certs'){const rows=[];for(const a of accounts)for(const c of Object.values(a.certs||{}))if(c&&c.cid&&inR(c.issued,rg))rows.push([c.cid,a.profile?.company||'',c.name||'',PROG[c.program]||c.program,c.issued,c.status==='revoked'?'Revoked':'Issued']);
  return {cols:['Certificate ID','Company','Name on certificate','Program','Issued on','Status'],rows:rows.sort((a,b)=>String(a[4]).localeCompare(String(b[4])))}}
 const rows=bk.filter(b=>T(b.track).ded&&inR(when(b),rg)).sort((a,b)=>(+a.at||0)-(+b.at||0));
 return {cols:['Booking ID','Company','Contact','Email','Mobile','Training','Attendees','Preferred time','Requested on','Status','Confirmed date','Start (IST)','Trainer','Note to client'],
  rows:rows.map(b=>[b.bid,b.company||'',b.contact||'',b.email||'',b.mobile||'',T(b.track).name,+b.people||0,b.pref||'',b.at?ymd(new Date(+b.at)):'',ST_LABEL[b.status]||b.status,b.date||'',b.time?fTime(b.time):'',b.trainer||'',b.reply||''])};
}
function repMeta(){const [f,t]=[$('#repFrom').value,$('#repTo').value],k=$('#repKind').value;
 const period=!f&&!t?'All time':`${f?fDate(f):'start'} – ${t?fDate(t):'today onwards'}`;
 return {k,title:REP_TITLE[k],period,file:`leadrat-${k}-report-${f||'all'}${t?'-to-'+t:''}`};}
function rRepPrev(){
 if(!$('#repPrev'))return;const {cols,rows}=buildReport($('#repKind').value),m=repMeta();
 $('#repPrev').innerHTML=`<div class="rep-h"><b>${esc(m.title)}</b> · ${esc(m.period)} · <span class="mut">${rows.length} row${rows.length===1?'':'s'}</span></div>`+(rows.length?`<div class="rep-wrap"><table class="rep"><thead><tr>${cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0,5).map(r=>`<tr>${r.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length>5?`<p class="mut" style="font-size:12px;margin:6px 0 0">Preview shows the first 5 rows. The download has all ${rows.length}.</p>`:''}`:'<div class="empty">No data for this report and period.</div>');
}
['repKind','repFrom','repTo'].forEach(id=>$('#'+id).addEventListener('change',()=>{if(id!=='repKind')$('#repQuick').value='custom';rRepPrev()}));
$('#repQuick').addEventListener('change',rRepPrev);
$('#repXlsx').onclick=async()=>{const {cols,rows}=buildReport($('#repKind').value),m=repMeta();
 if(!rows.length){$('#repMsg').textContent='No data for this report and period.';return}
 await save(m.file+'.xlsx',xlsxBlob(m.title,cols,rows));$('#repMsg').textContent=`Downloaded ${m.title} (${rows.length} rows) as Excel.`};
$('#repPdf').onclick=async()=>{const {cols,rows}=buildReport($('#repKind').value),m=repMeta(),btn=$('#repPdf');
 if(!rows.length){$('#repMsg').textContent='No data for this report and period.';return}
 btn.disabled=true;$('#repMsg').textContent='Preparing PDF…';
 try{const [{jsPDF},{autoTable}]=await Promise.all([import('jspdf'),import('jspdf-autotable')]);
  const doc=new jsPDF({orientation:cols.length>6?'landscape':'portrait',unit:'pt',format:'a4'}),W=doc.internal.pageSize.getWidth();
  doc.setFillColor(14,59,54);doc.rect(0,0,W,56,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(16);doc.text('Leadrat Training · '+m.title,32,35);
  doc.setTextColor(60,72,70);doc.setFont('helvetica','normal');doc.setFontSize(10);
  doc.text(`Period: ${m.period}   ·   ${rows.length} row${rows.length===1?'':'s'}   ·   Generated ${fWhen(Date.now())}${team.me?' by '+(team.me.kind==='staff'?team.me.name:'Super Admin'):''}`,32,76);
  const clean=v=>String(v??'').replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"').replace(/\u2026/g,'...').replace(/[^\x20-\x7E\u00A0-\u00FF]/g,'');
  autoTable(doc,{head:[cols.map(clean)],body:rows.map(r=>r.map(clean)),startY:88,margin:{left:32,right:32},styles:{fontSize:cols.length>12?6.5:cols.length>8?7.5:9,cellPadding:4,overflow:'linebreak'},headStyles:{fillColor:[93,197,174],textColor:[6,35,30],fontStyle:'bold'},alternateRowStyles:{fillColor:[240,248,246]},
   didDrawPage:d=>{doc.setFontSize(8);doc.setTextColor(120);doc.text('Page '+doc.internal.getNumberOfPages(),W-70,doc.internal.pageSize.getHeight()-16)}});
  await save(m.file+'.pdf',doc.output('blob'));$('#repMsg').textContent=`Downloaded ${m.title} (${rows.length} rows) as PDF.`}
 catch(x){$('#repMsg').textContent='Could not create the PDF: '+(x?.message||'error')}
 finally{btn.disabled=false}};
/* Stats tiles: each one opens the matching list. */
let accFilter='';
const ACC_FILT={attended:'Attended bookings',noshow:'No-shows',cert:'Certificates issued'};
$('#stats').addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const g=b.dataset.go;
 if(g==='seats'){$('#sRange').value='all';rAdmin();[...document.querySelectorAll('#admin h3')].find(h=>h.textContent.startsWith('Sessions'))?.scrollIntoView({behavior:'smooth',block:'start'});return}
 accFilter=g==='accounts'?'':g;$('#aSearch').value='';
 accounts.forEach(a=>{if(accFilter&&accMatch(a))openAcc.add(a.uid)});rAccounts();
 $('#accounts').previousElementSibling.previousElementSibling.scrollIntoView({behavior:'smooth',block:'start'})});
const accMatch=a=>accFilter==='cert'?Object.values(a.certs||{}).some(c=>c&&c.status!=='revoked'):Object.values(a.items||{}).some(b=>b&&b.status===accFilter);
$('#accFilt').addEventListener('click',e=>{if(e.target.closest('[data-clearf]')){accFilter='';rAccounts()}});
$('#accounts').addEventListener('click',e=>{if(e.target.closest('[data-clearf]')){accFilter='';$('#aSearch').value='';rAccounts()}});
/* ---------- Insta Help ---------- */
const HCATS=['Booking','Joining a session','Certificates','Leadrat CRM','Other'];
let hCat='';
const helpList=()=>Array.isArray(cfg.help)?cfg.help:[];
function rHelp(){
 const q=$('#hSearch').value.trim().toLowerCase(),all=helpList();
 const cats=HCATS.filter(c=>all.some(h=>h.cat===c));
 $('#hCats').innerHTML=['',...cats].map(c=>`<button type="button" class="hcat" data-hc="${esc(c)}" aria-pressed="${c===hCat}">${esc(c||'All topics')}</button>`).join('');
 const hs=all.filter(h=>(!hCat||h.cat===hCat)&&(!q||[h.title,h.cat,...(h.steps||[])].join(' ').toLowerCase().includes(q)));
 const open=new Set([...document.querySelectorAll('#hList details[open]')].map(d=>d.dataset.h));
 $('#hList').innerHTML=hs.map((h,i)=>`<details class="card hitem" data-h="${esc(h.id)}" ${open.has(h.id)||(q&&i<3)?'open':''}><summary><span class="hq">${esc(h.title)}</span><span class="hc">${esc(h.cat)}</span></summary><ol>${(h.steps||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ol></details>`).join('')
  ||`<div class="card cempty"><div><b>${all.length?'No matching help':'Help articles are on their way'}</b><span class="mut">${all.length?'Try other words, or pick All topics.':'Your Leadrat trainers will add troubleshooting steps here.'} Still stuck? Contact your Leadrat trainer.</span></div></div>`;
}
$('#hSearch').addEventListener('input',rHelp);
$('#hCats').addEventListener('click',e=>{const b=e.target.closest('[data-hc]');if(!b)return;hCat=b.dataset.hc;rHelp()});
let hEdit=null;
function rAHelp(){
 $('#aHelp').innerHTML=helpList().map(h=>`<div class="brow" data-hid="${esc(h.id)}"><div><b>${esc(h.title)}</b><div class="mut">${esc(h.cat)} · ${(h.steps||[]).length} step${(h.steps||[]).length===1?'':'s'}</div></div><div></div><div class="acts"><button class="btn sm" type="button" data-ha="edit">Edit</button><button class="btn sm" type="button" data-ha="del">Delete</button></div></div>`).join('')||'<div class="empty">No help articles yet.</div>';
}
function hReset(){hEdit=null;$('#hTitle').value='';$('#hSteps').value='';$('#hCat').value='Booking';$('#hSave').textContent='Add article';$('#hCancel').classList.add('hide')}
$('#hCancel').onclick=hReset;
$('#hForm').addEventListener('submit',async e=>{e.preventDefault();if(!db)return;const m=$('#hMsg');m.textContent='Saving…';
 try{const r=await db.admin('helpSave',{id:hEdit,title:$('#hTitle').value,cat:$('#hCat').value,steps:$('#hSteps').value});
  if(r&&r.error){m.textContent=r.error;return}m.textContent=hEdit?'Article updated.':'Article added. Clients see it in Insta Help now.';hReset()}
 catch(x){m.textContent='Could not save: '+(x?.message||'error')}});
$('#aHelp').addEventListener('click',async e=>{const b=e.target.closest('[data-ha]');if(!b||!db)return;const id=b.closest('[data-hid]').dataset.hid,h=helpList().find(x=>x.id===id);if(!h)return;
 if(b.dataset.ha==='edit'){hEdit=id;$('#hTitle').value=h.title;$('#hCat').value=h.cat;$('#hSteps').value=(h.steps||[]).join('\n');$('#hSave').textContent='Save changes';$('#hCancel').classList.remove('hide');$('#hTitle').focus();return}
 if(!arm(b,'Click again to delete'))return;
 try{const r=await db.admin('helpDelete',{id});$('#hMsg').textContent=r&&r.error?r.error:'Article deleted.';if(hEdit===id)hReset()}catch(x){$('#hMsg').textContent='Could not delete: '+(x?.message||'error')}});
function rADocs(){
 $('#aDocs').innerHTML=docs.map(d=>`<div class="brow" data-d="${esc(d.id)}"><div><b>${esc(d.title)}</b><div class="mut">${esc(docMeta(d))} · added ${esc(fWhen(d.at))}</div></div><div><span class="badge b-sch">${d.kind==='link'?'Link':'File'}</span></div><div class="acts">${d.kind==='link'?`<a class="btn sm" href="${esc(d.url)}" target="_blank" rel="noopener">Open</a>`:`<button class="btn sm" data-a="dopen">Open</button>`}<button class="btn sm" data-a="ddel">Delete</button></div></div>`).join('')||'<div class="empty">No documents yet. Add the first one above.</div>';
}
$('#dKind').onchange=()=>{const l=$('#dKind').value==='link';$('#dFileW').classList.toggle('hide',l);$('#dUrlW').classList.toggle('hide',!l)};
$('#docForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!db)return;
 const title=$('#dTitle').value.trim(),track=$('#dTrack').value,btn=$('#dSave'),m=$('#dMsg');
 try{
  btn.disabled=true;
  if($('#dKind').value==='link'){
   const url=$('#dUrl').value.trim();if(!title){m.textContent='Enter a title.';return}if(!/^https:\/\//.test(url)){m.textContent='Use a full https:// link.';return}
   await db.admin('docLink',{title,url,track});$('#dUrl').value='';
  }else{
   const file=$('#dFile').files[0];if(!file){m.textContent='Choose a file.';return}
   if(file.size>20*1048576){m.textContent='Files can be at most 20 MB. For bigger files, upload them to Google Drive and add a link.';return}
   m.textContent='Uploading… 0%';
   await db.uploadDoc(file,{title:title||file.name,track},p=>{m.textContent=`Uploading… ${Math.round(p*100)}%`});$('#dFile').value='';
  }
  $('#dTitle').value='';m.textContent='Added. Clients can see it now under “Training documents & links”.';
 }catch(err){m.textContent='Could not add: '+(err?.message||'error')}
 finally{btn.disabled=false}
});
$('#aDocs').addEventListener('click',async e=>{
 const row=e.target.closest('[data-d]'),ab=e.target.closest('[data-a]');if(!row||!ab)return;const id=row.dataset.d;
 try{
  if(ab.dataset.a==='dopen'){const w=window.open('about:blank','_blank');try{const url=await db.openDoc(id);if(w)w.location.href=url}catch(err){if(w)w.close();throw err}}
  if(ab.dataset.a==='ddel'){if(!arm(ab,'Confirm delete?'))return;await db.admin('docDelete',{id});$('#dMsg').textContent='Deleted.'}
 }catch(err){$('#dMsg').textContent='Could not do that: '+(err?.message||'error')}
});
$('#aSearch').oninput=rAccounts;$('#sRange').onchange=rAdmin;$('#sTrack').onchange=rAdmin;
$('#sTrack').innerHTML+=[SLOT,...TRACKS].map(t=>`<option value="${t.id}">${esc(t.name)}</option>`).join('');
const armed=new WeakSet();
function arm(btn,txt){if(armed.has(btn))return true;armed.add(btn);btn.textContent=txt;setTimeout(()=>armed.delete(btn),4000);return false}
const acc=u=>accounts.find(a=>a.uid===u);
async function setItem(u,bid,patch){const a=acc(u);const it=a&&a.items[bid];if(!it)return;await db.doc('bookings/'+u).update({items:{[bid]:{...it,...patch}}})}
async function freeSeats(b){for(const n of b.seats||[]){const st=taken(b.sid).get(n);if(st&&st.bid===b.bid)await db.doc(`seats/${b.sid}--${n}`).delete()}}
$('#accounts').addEventListener('click',async e=>{
 const box=e.target.closest('.acc');if(!box)return;const u=box.dataset.u,ab=e.target.closest('[data-a]'),a=ab?.dataset.a;if(!a)return;
 if(a==='open'){openAcc.has(u)?openAcc.delete(u):openAcc.add(u);rAccounts();return}
 try{
  const row=e.target.closest('.brow');
  if(row&&row.dataset.b){const b={...acc(u).items[row.dataset.b],uid:u};
   if(a==='att'){await setItem(u,b.bid,{status:'attended',marked:Date.now()});$('#bMsg').textContent=`${b.bid} marked attended — certification unlocked for ${b.company}.`}
   if(a==='ns'){if(!arm(ab,'Confirm no-show?'))return;await setItem(u,b.bid,{status:'noshow',marked:Date.now()});$('#bMsg').textContent=`${b.bid} marked no-show — rebooking locked until ${fDate(addD(b.date,7))}.`}
   if(a==='move'){moveOpen=moveOpen===b.bid?null:b.bid;rAccounts();return}
   if(a==='movex'){moveOpen=null;rAccounts();return}
   if(a==='cancel'){if(!arm(ab,'Confirm cancel?'))return;await freeSeats(b);await setItem(u,b.bid,{status:'cancelled'});$('#bMsg').textContent=`Cancelled ${b.bid} and released its seats.`}}
  if(row&&row.dataset.c&&a==='revoke'){if(!arm(ab,'Confirm revoke?'))return;const c=acc(u).certs[row.dataset.c];await db.doc('bookings/'+u).update({certs:{[c.cid]:{...c,status:'revoked'}}});$('#bMsg').textContent=`Revoked ${c.cid}.`}
 }catch(err){$('#bMsg').textContent='Could not save: '+(err?.message||'error')}
});
$('#accounts').addEventListener('change',e=>{const s=e.target.closest('.mv select[name=reason]');if(!s)return;const n=s.closest('.mv').querySelector('.mvn');n.classList.toggle('hide',s.value!=='other');if(s.value==='other')n.querySelector('input').focus()});
$('#accounts').addEventListener('submit',async e=>{
 const sf=e.target.closest('[data-slot]');
 if(sf){e.preventDefault();if(!db)return;const d=Object.fromEntries(new FormData(sf)),m=$('#bMsg');m.textContent='Saving…';
  try{const r=await db.admin('slotInfo',{bid:sf.dataset.slot,trainer:d.trainer,link:d.link});document.activeElement?.blur();
   m.textContent=r&&r.error?r.error:`Saved${d.trainer?': trainer '+d.trainer:''}${d.link?', Teams link added':''}.${r&&r.shared>1?' Applied to all '+r.shared+' bookings in this slot.':''} Clients see it on their ticket.`;rAccounts()}
  catch(x){m.textContent=x?.message||'Could not save.'}
  return}
 const mv=e.target.closest('[data-mv]');
 if(mv){e.preventDefault();const fd=new FormData(mv),sid=fd.get('sid'),reason=fd.get('reason'),note=String(fd.get('note')||'').trim();if(!sid)return;
  if(!reason){$('#bMsg').textContent='Pick a reason for the reschedule.';mv.reason.focus();return}
  if(reason==='other'&&!note){$('#bMsg').textContent='Please specify the reason.';mv.note.focus();return}
  try{const r=await db.admin('reschedule',{bid:mv.dataset.mv,sid,reason,note});moveOpen=null;const it=r&&r.item;$('#bMsg').textContent=it?`Moved ${it.bid} to ${fDate(it.date)} · ${fTime(it.time)} IST, seats ${(it.seats||[]).map(lbl).join(', ')}. Reason: ${MOVE_R[reason].replace(' (please specify)','')}${note?' ('+note+')':''}. The client's dashboard shows the new time.`:'Moved.';rAccounts()}
  catch(err){$('#bMsg').textContent='Could not move: '+(err?.message||'error')}
  return}
 const f=e.target.closest('[data-issue]');if(!f)return;e.preventDefault();
 const u=f.closest('.acc').dataset.u,a=acc(u),fd=new FormData(f);
 const name=String(fd.get('name')||'').trim(),program=fd.get('prog'),issued=fd.get('date');if(!name||!issued)return;
 const c={cid:rid('LRC-',8),name,company:a.profile?.company||'',program,issued,status:'issued',at:Date.now()};
 try{await db.doc('bookings/'+u).update({certs:{[c.cid]:c}});$('#bMsg').textContent=`Issued ${c.cid} to ${name}. It now shows on the client's dashboard.`}catch(err){$('#bMsg').textContent='Could not issue: '+(err?.message||'error')}
});
$('#csvBtn').onclick=async()=>{
 const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',bk=allBookings();
 const t=[['Booking ID','Company','Subdomain','Contact','Email','Mobile','Language','Training','Date','Time','Seats','Status','Attendees','Focus'].join(',')].concat(bk.map(b=>[b.bid,b.company,b.subdomain?b.subdomain+'.leadrat.com':'',b.contact,b.email,b.mobile,b.lang,T(b.track).name,b.date,b.time,(b.seats||[]).map(lbl).join(' '),b.status,b.trainees,b.focus].map(q).join(','))).join('\n');
 try{await navigator.clipboard.writeText(t);$('#bMsg').textContent=`Copied ${bk.length} bookings as CSV.`}catch{$('#bMsg').textContent='Clipboard not allowed in this view.'}
};
$('#setForm').addEventListener('submit',async e=>{
 e.preventDefault();const v=$('#acUrl').value.trim();
 if(!/^https:\/\//.test(v)){$('#sMsg').textContent='Use a full https:// link.';return}
 try{await db.doc('config/settings').set({...cfg,academyUrl:v});$('#sMsg').textContent='Saved. Clients with completed training now see this link.';$('#acUrl').blur()}catch(err){$('#sMsg').textContent='Could not save: '+(err?.message||'error')}
});
$('#aSessions').addEventListener('click',async e=>{
 const row=e.target.closest('.srow');if(!row)return;const s=sessions.get(row.dataset.s);if(!s)return;
 const ab=e.target.closest('[data-a]'),a=ab?.dataset.a,rel=e.target.closest('[data-rel]');
 try{
  if(a==='seats'){openSeatsOf.has(s.id)?openSeatsOf.delete(s.id):openSeatsOf.add(s.id);rAdmin()}
  if(a==='slot'){slotEdit=slotEdit===s.id?null:s.id;rAdmin()}
  if(a==='slotx'){slotEdit=null;rAdmin()}
  if(a==='toggle')await db.doc('sessions/'+s.id).update({status:s.status==='closed'?'open':'closed'});
  if(a==='del'){if(!arm(ab,'Confirm delete?'))return;await db.doc('sessions/'+s.id).delete()}
  if(rel){if(!arm(rel,'Confirm release?'))return;const n=+rel.dataset.rel,st=taken(s.id).get(n);
   await db.doc(`seats/${s.id}--${n}`).delete();
   const b=st&&byBid().get(st.bid);if(b){const ns=(b.seats||[]).filter(x=>x!==n);await setItem(b.uid,b.bid,{seats:ns,status:ns.length?b.status:'cancelled'})}
   $('#cMsg').textContent=`Released ${lbl(n)}.`}
 }catch(err){$('#cMsg').textContent='Could not save: '+(err?.message||'error')}
});
$('#aSessions').addEventListener('change',async e=>{
 if(!e.target.matches('[data-cap]'))return;const s=sessions.get(e.target.closest('.srow').dataset.s);if(!s)return;
 const v=Math.max(1,Math.min(60,Math.round(+e.target.value||1))),hi=Math.max(0,...taken(s.id).keys());
 if(v<hi){$('#cMsg').textContent=`Seat ${lbl(hi)} is booked — capacity can't go below ${hi}.`;e.target.value=s.cap;return}
 try{await db.doc('sessions/'+s.id).update({cap:v});$('#cMsg').textContent='Capacity updated.';e.target.blur()}catch{$('#cMsg').textContent='Could not save capacity.'}
});
$('#cForm').addEventListener('submit',async e=>{
 e.preventDefault();if(!db)return;
 const tr=$('#cTrack').value,d0=$('#cDate').value,t=$('#cTime').value,dur=tr==='user'||tr==='admin'?T(tr).dur:+$('#cDur').value,lang=isPool(tr)?$('#cLang').value:'',cap=+$('#cCap').value,trainer=$('#cTrainer').value.trim(),link=$('#cLink').value.trim(),rep=Math.max(1,Math.min(30,+$('#cRep').value||1)),wk=$('#cWk').checked;
 if(!d0||!t||!cap){$('#cMsg').textContent='Fill date, time and capacity.';return}
 let made=0,par=0,d=d0,i=0;$('#cMsg').textContent='Adding…';
 try{while(made<rep&&i<rep*3){const dw=pd(d).getDay();if(!(wk&&(dw===0||dw===6))){const id=await addSlot(d,tr,t,dur,cap,trainer,lang,link);if(id.includes('-x'))par++;made++}
   d=addD(d,1);i++}
  $('#cMsg').textContent=`Added ${made} slot${made===1?'':'s'}${par?` (${par} alongside an existing slot at the same time)`:''}. Clients can book ${made===1?'it':'them'} now.`;$('#cLink').value=''}
 catch(err){$('#cMsg').textContent='Could not add: '+(err?.message||'error')}
});

/* ---------- data ---------- */
function validateSel(){
 const s=sessions.get(S.sid);if(!s)return;const tk=taken(s.id);
 const lost=S.sel.filter(n=>tk.has(n)||n>s.cap);
 if(lost.length){S.sel=S.sel.filter(n=>!lost.includes(n));toast=`${lost.map(lbl).join(', ')} ${lost.length>1?'were':'was'} just booked by another client. Pick another seat.`}
}
function synced(){live(true,'Live · '+new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'}))}
(async()=>{
 const timer=setTimeout(()=>{if(!gotSessions){live(false,'Offline');$('#dtArea').innerHTML='<div class="empty">The booking database can\'t be reached yet. Keep this page open — it will update on its own.</div>'}},10000);
 db=await claude.use('db');
 if(!db){clearTimeout(timer);live(false,'Unavailable');$('#dtArea').innerHTML='<div class="empty">Live booking isn\'t available in this view. Open the shared link while signed in.</div>';return}
 db.collection('sessions').onSnapshot(snap=>{
  sessions.clear();for(const d of snap.docs){const x=d.data();if(x&&x.date&&x.time&&x.track)sessions.set(d.id,{...x,id:d.id})}
  gotSessions=true;if(!snap.metadata.fromCache){clearTimeout(timer);synced()}
  validateSel();rAll();
 },()=>{clearTimeout(timer);live(false,'Disconnected');$('#dtArea').innerHTML='<div class="empty">Lost connection to the booking database. Reload the page to reconnect.</div>'});
 db.collection('seats').onSnapshot(snap=>{
  seats.clear();for(const d of snap.docs){const x=d.data();if(x&&x.bid&&x.sid){if(!seats.has(x.sid))seats.set(x.sid,new Map());seats.get(x.sid).set(+x.n,x)}}
  if(!snap.metadata.fromCache)synced();validateSel();if(gotSessions){rDT();rGrid();if(adminOpen)rAdmin()}
 },()=>live(false,'Disconnected'));
 db.collection('documents').onSnapshot(snap=>{docs=snap.docs.map(d=>d.data()).filter(d=>d&&d.id);rDocs();if(adminOpen)rADocs()},()=>{});
 db.doc('config/settings').onSnapshot(snap=>{cfg=snap.exists?{...snap.data()}:{};rCertify();rHelp();if(adminOpen)rAdmin()},()=>{});
 user=await claude.use('user');
 uid=user?await user.id():null;
 isAdmin=user?!!(await user.canEdit()):false;
 canWrite=user?await user.can('data.write'):null;
 const adminView=document.documentElement.dataset.view==='admin';
 if(!adminView&&canWrite===false)notice('You can view this dashboard, but your access doesn\'t allow booking. Ask your Leadrat contact for access.');
 else if(!adminView&&!uid)notice('Sign in to book training and track your certification.');
 if(adminView&&isAdmin){$('#signOutBtn').classList.remove('hide');$('#signOutBtn').onclick=()=>user.signOut();
  $('.top .lockup span').textContent='Trainer Admin';
  adminOpen=true;$('#admin').classList.remove('hide');rAdmin();
  db.onTeam(t=>{const k=JSON.stringify(t);if(k===teamKey)return;teamKey=k;team=t;rTeam()});
  db.collection('bookings').onSnapshot(snap=>{accounts=snap.docs.map(d=>{const x=d.data()||{};return{uid:d.id,profile:x.profile||null,items:x.items||{},certs:x.certs||{},tenant:x.tenant||null}});if(adminOpen)rAdmin()},()=>{});
 }
 if(uid&&!adminView)db.doc('bookings/'+uid).onSnapshot(snap=>{const x=snap.exists?snap.data()||{}:{};me={profile:x.profile||null,items:{...(x.items||{})},certs:{...(x.certs||{})},tenant:x.tenant||null};if(gotSessions)rAll();else{rBoard();rCertify();rCerts()}},()=>{});
 dl=await claude.use('downloads');
})();
setInterval(()=>{if(gotSessions&&!sheetOpen)rAll()},60000);
rBoard();rTracks();rGrid();rCur();rDocs();rCertify();rCerts();
}
}
