(function(){
'use strict';
const D=window.D, $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const ld=(k,d)=>{try{const v=localStorage.getItem('atarate.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const sv=(k,v)=>{if(srv&&SYNC.includes(k))return push(k,v);try{localStorage.setItem('atarate.'+k,JSON.stringify(v))}catch(e){}};
// Server mode: when served by server/server.js, data lives in the database and writes need a signed-in account.
// Opened as a plain file (or any static server) the app keeps working offline from localStorage.
let srv=false,me=null,companies=[],mailMode='dev';const SYNC=['reqs','orders','appr','grn','exc','stars','done'];
function api(p,b,m){return fetch('/api/'+p,{method:m||(b?'POST':'GET'),headers:b?{'Content-Type':'application/json'}:{},body:b?JSON.stringify(b):undefined,credentials:'same-origin'})
 .then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Request failed ('+r.status+')'),{status:r.status});return j})}
function load(){return api('state').then(s=>{srv=true;me=s.user;companies=s.companies;mailMode=s.mail;Object.assign(D,s.data);['reqs','orders','appr','grn','exc'].forEach(k=>st[k]=s.data[k]);
 st.stars=s.mine.stars;st.done=s.mine.done;const a=D.quotes.find(q=>q.status==='Awarded'||q.status==='Accepted');st.awd=a?a.supplier:null})}
function push(k,v){api('data/'+k,{items:v},'PUT').catch(e=>{toast(e.message,'bad');if(e.status===401)me=null;load().then(go)})}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'$'+Number(n).toLocaleString('en-US');

const STYLES=[
 {id:'swiss',name:'Swiss Modernist',d:'Strict grid, crisp type, one red accent.'},
 {id:'cinematic',name:'Dark Cinematic',d:'Charcoal depth, light serif display, indigo glow.'},
 {id:'editorial',name:'Editorial Minimalism',d:'Big italic headings, whitespace, hairline rules.'},
 {id:'soft',name:'Soft and Friendly',d:'Rounded, pill controls, approachable blues.'},
 {id:'brutal',name:'Restrained Neo-Brutalism',d:'Heavy outlines, hard shadows, yellow accent.'},
 {id:'industrial',name:'Industrial / Technical',d:'Monospace, dense tables, spec-sheet labels.'}];
const qs=new URLSearchParams(location.search);
const forced=STYLES.some(s=>s.id===qs.get('style'))?qs.get('style'):null;
const st={style:forced||ld('style','swiss'),mode:ld('mode',matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'),
 col:ld('col',false),reqs:ld('reqs',D.reqs),orders:ld('orders',D.orders),appr:ld('appr',D.appr),awd:ld('awd',null),
 stars:ld('stars',[]),grn:ld('grn',D.grn),exc:ld('exc',D.exc),done:ld('done',[]),banner:ld('banner',true),prefill:'',
 pv:{style:'swiss',screen:'dashboard'},route:'dashboard'};

function apply(){const h=document.documentElement;h.dataset.style=st.style;h.dataset.mode=st.mode;
 $$('[data-act=style]').forEach(s=>s.value=st.style);const m=$('[data-act=mode]');if(m){m.innerHTML=ic(st.mode==='dark'?'sun':'moon');m.setAttribute('aria-label',st.mode==='dark'?'Switch to light mode':'Switch to dark mode')}}

const P={home:'M3 11l9-8 9 8M5 10v10h14V10',plus:'M12 5v14M5 12h14',scale:'M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z',check:'M5 12l5 5 9-10',box:'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',file:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',list:'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',pal:'M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 003-3c0-6-4-11-8-11z',menu:'M4 6h16M4 12h16M4 18h16',sun:'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',moon:'M20 14A8 8 0 0110 4a8 8 0 1010 10z',bell:'M6 16v-5a6 6 0 1112 0v5l2 2H4zM10 21h4',logo:'M5 20L12 5l7 15M8.5 14h7',cal:'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',star:'M12 3l2.8 5.9 6.2.8-4.6 4.3 1.2 6.2L12 17.3 6.4 20.2l1.2-6.2L3 9.7l6.2-.8z',chat:'M4 5h16v11H9l-5 4z',shield:'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',alert:'M12 3l10 18H2zM12 10v5M12 18h.01',wallet:'M3 7h16a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 7l12-3v3',folder:'M3 6h6l2 2h10v11H3z',layers:'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',store:'M3 9l2-5h14l2 5M4 9v11h16V9M9 20v-6h6v6',user:'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0',route:'M5 5a2 2 0 100 4 2 2 0 000-4zM19 15a2 2 0 100 4 2 2 0 000-4zM7 7h6a4 4 0 010 8h-2a4 4 0 000 4',link:'M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1',chart:'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',pulse:'M3 12h4l3-8 4 16 3-8h4',book:'M6 3h12v18l-6-4-6 4z',gear:'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',panel:'M4 4h16v16H4zM9 4v16',swap:'M4 8h14l-3-3M20 16H6l3 3'};
function ic(n){return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[n]}"/></svg>`}

const NAV=[['',[['dashboard','Today','cal'],['board','Board','list']]],
 ['Yours',[['raised','Raised by us','file'],['quoted','Quoted','chat'],['quotes','Quote comparison','scale'],['starred','Starred','star']]],
 ['Money',[['approvals','Approvals','shield'],['orders','Orders','box'],['goods','Goods receipt','box'],['invoices','Invoices','file'],['exceptions','Exceptions','alert'],['commitments','Commitments','wallet'],['programmes','Programmes','folder'],['groups','Buying groups','layers']]],
 ['Market',[['supply','Supply','store'],['suppliers','Suppliers','user'],['route','Route it','route'],['chains','Chains','link'],['classes','Classes','chart']]]];
const FOOT=[['record','Your record','pulse'],['how','How it works','book'],['settings','Settings','gear'],['gallery','Design gallery','pal']];
const TITLE={new:'New requirement',requirements:'Requirements'};NAV.concat([['',FOOT]]).forEach(g=>g[1].forEach(i=>TITLE[i[0]]=i[1]));
const waiting=()=>D.waiting.filter(w=>!st.done.includes(w.id));
const CNT={dashboard:()=>waiting().length,raised:()=>st.reqs.filter(r=>r.by==='You').length,approvals:()=>pending(),goods:()=>st.grn.filter(g=>g.status==='Awaiting').length,invoices:()=>D.inv.filter(i=>i.status!=='Paid').length,exceptions:()=>st.exc.filter(e=>e.status==='Open').length};
const HOT={dashboard:1,exceptions:1};

const badge=s=>{const m={Awaiting:'warn',Received:'ok',Resolved:'ok',Active:'ok',Available:'ok','Low stock':'warn',Planning:'info',Closed:'',Open:'info',Quoting:'warn',Pending:'warn',Due:'warn',Processing:'info','In transit':'info',Awarded:'ok',Approved:'ok',Delivered:'ok',Paid:'ok',Rejected:'bad',Overdue:'bad',Accepted:'ok',Declined:'bad',Cancelled:'bad'};return `<span class="bdg ${m[s]||''}">${esc(s)}</span>`};
const pending=()=>st.appr.filter(a=>a.state==='Pending').length;

function top(){return `<header class="top"><h2 class="crumb">${TITLE[st.route]||''}<small>${srv&&me?`${esc(me.company)} · ${esc(me.name)} · ${me.role==='buyer'?'Buyer':'Seller'}`:srv?'Not signed in':'Northwind Facilities · You · Requester'} · demo data</small></h2>
<input type="search" data-act="gs" placeholder="Search requirements…" aria-label="Search requirements">
<select data-act="style" aria-label="Design style">${STYLES.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select>
<button class="btn" data-act="mode"></button>
<a class="btn" href="#/approvals" aria-label="${pending()} approvals pending">${ic('bell')}${pending()}</a></header>`}

const nav1=([id,l,i],act)=>{const c=CNT[id]?CNT[id]():0;return `<a href="#/${id}" class="nv${id===act?' on':''}"${id===act?' aria-current="page"':''} title="${l}">${ic(i)}<span class="lbl">${l}</span>${c?`<span class="bn lbl${HOT[id]?' hot':''}">${c}</span>`:''}</a>`};
function usr(){if(!srv)return `<div class="usr"><span class="av">Y</span><span class="lbl"><b>You</b><small>Requester · Northwind Facilities</small></span></div>`;
 if(!me)return `<div class="usr"><button class="btn pri" data-act="login">${ic('user')}<span class="lbl">Sign in</span></button></div>`;
 return `<div class="usr"><span class="av">${esc(me.name[0].toUpperCase())}</span><span class="lbl"><b>${esc(me.name)}</b><small>${me.role==='buyer'?'Buyer':'Seller'} · ${esc(me.company)}</small></span><button class="nv cb" data-act="logout" title="Sign out" aria-label="Sign out" style="width:auto;margin-left:auto">${ic('swap')}</button></div>`}
function shell(content,active,bare){return `<div class="shell${st.col?' col':''}"><nav class="side" aria-label="Main"><div class="brand">${ic('logo')}<span class="lbl">Atarate</span><button class="nv cb" data-act="col" aria-label="Collapse sidebar">${ic('panel')}</button></div>
<a class="btn pri" href="#/new" title="New requirement (C)">${ic('plus')}<span class="lbl">New requirement</span><kbd>C</kbd></a>
<button class="btn" data-act="fs" style="margin:6px 0 8px">${ic('search')}<span class="lbl">Search</span><kbd>Ctrl K</kbd></button>
${NAV.map(([g,it])=>`<div class="grp">${g?`<div class="gl lbl">${g}</div>`:''}${it.map(i=>nav1(i,active)).join('')}</div>`).join('')}
<div class="grp" style="margin-top:auto">${FOOT.map(i=>nav1(i,active)).join('')}</div>
${usr()}</nav>
<div class="main">${bare?'':top()}<div class="page" tabindex="-1">${content}</div></div></div>`}

const tbl=(cols,rows,sort)=>rows.length?`<div class="tw"><table><thead><tr>${cols.map(c=>`<th scope="col">${sort&&c[3]!==0&&c[0]!=='x'?`<button class="th" data-act="sort" data-k="${c[0]}">${c[1]}${sort.k===c[0]?(sort.d>0?' ↑':' ↓'):''}</button>`:c[1]}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${c[2]?c[2](r):esc(r[c[0]])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
 :`<div class="empty"><strong>Nothing matches</strong><span>Try clearing the search or filter.</span></div>`;
const stat=r=>badge(r.status), amt=k=>r=>money(r[k]);

const star=r=>`<button class="th" data-act="star" data-id="${r.id}" aria-label="Star ${r.id}">${st.stars.includes(r.id)?'★':'☆'}</button>`;
const RC=[['id','ID'],['title','Requirement'],['dept','Dept'],['budget','Budget',amt('budget')],['due','Needed by'],['status','Status',stat],['x','',star,0]];
const bar=(a,b)=>`<div class="bar2" title="${Math.round(a/b*100)}%"><i style="width:${Math.min(100,a/b*100)}%"></i></div>`;
const LS={
 requirements:{cols:RC,rows:()=>st.reqs},
 raised:{cols:RC,rows:()=>st.reqs.filter(r=>r.by==='You')},
 quoted:{cols:RC,rows:()=>st.reqs.filter(r=>['Quoting','Awarded'].includes(r.status))},
 starred:{cols:RC,rows:()=>st.reqs.filter(r=>st.stars.includes(r.id))},
 orders:{cols:[['id','Order'],['supplier','Supplier'],['item','Item'],['amount','Amount',amt('amount')],['eta','ETA'],['status','Status',stat]],rows:()=>st.orders},
 invoices:{cols:[['id','Invoice'],['supplier','Supplier'],['order','Order'],['amount','Amount',amt('amount')],['due','Due'],['status','Status',stat]],rows:()=>D.inv},
 goods:{cols:[['id','Receipt'],['po','Order'],['item','Item'],['supplier','Supplier'],['due','Due'],['status','Status',stat],['x','',r=>r.status==='Awaiting'?`<button class="btn sm pri" data-act="grn" data-id="${r.id}">Confirm receipt</button>`:'',0]],rows:()=>st.grn},
 exceptions:{cols:[['id','ID'],['title','Exception'],['ref','Ref'],['owner','Owner'],['opened','Opened'],['status','Status',stat],['x','',r=>r.status==='Open'?`<button class="btn sm" data-act="exc" data-id="${r.id}">Resolve</button>`:'',0]],rows:()=>st.exc},
 commitments:{cols:[['id','ID'],['name','Commitment'],['supplier','Supplier'],['amount','Value',amt('amount')],['used','Used',r=>money(r.used)+' '+bar(r.used,r.amount)],['ends','Ends'],['status','Status',stat]],rows:()=>D.commits},
 programmes:{cols:[['id','ID'],['name','Programme'],['lead','Lead'],['budget','Budget',amt('budget')],['spent','Spent',r=>money(r.spent)+' '+bar(r.spent,r.budget)],['status','Status',stat]],rows:()=>D.progs},
 groups:{cols:[['id','ID'],['name','Group'],['members','Members'],['saving','Est. saving'],['status','Status',stat]],rows:()=>D.groups},
 supply:{cols:[['id','ID'],['item','Item'],['supplier','Supplier'],['price','Price',r=>money(r.price)+' '+esc(r.unit)],['status','Status',stat]],rows:()=>D.supply},
 suppliers:{cols:[['id','ID'],['name','Supplier'],['cls','Class'],['rating','Rating',r=>'★ '+r.rating],['status','Status',stat]],rows:()=>D.suppliers},
 chains:{cols:[['id','ID'],['name','Spend band'],['steps','Approval chain'],['status','Status',stat]],rows:()=>D.chains},
 classes:{cols:[['id','ID'],['name','Class'],['kw','Matches words'],['status','Status',stat]],rows:()=>D.classes}};
const lst={};Object.keys(LS).forEach(k=>lst[k]={q:'',f:'All',k:'id',d:-1});
function listRows(key){const s=lst[key];let r=LS[key].rows().filter(x=>(s.f==='All'||x.status===s.f)&&(!s.q||Object.values(x).join(' ').toLowerCase().includes(s.q.toLowerCase())));
 return r.sort((a,b)=>(a[s.k]>b[s.k]?1:a[s.k]<b[s.k]?-1:0)*s.d)}
function list(key){const s=lst[key],sts=['All',...new Set(LS[key].rows().map(r=>r.status))];
 return `<div class="hd"><h1>${TITLE[key]}</h1>${key==='requirements'||key==='raised'?`<a class="btn pri" href="#/new">${ic('plus')}New requirement</a>`:key==='quoted'?`<a class="btn pri" href="#/quotes">Compare quotes</a>`:''}</div>
<div class="bar"><input type="search" data-act="lq" data-l="${key}" value="${esc(s.q)}" placeholder="Search ${TITLE[key].toLowerCase()}…" aria-label="Search"><select data-act="lf" data-l="${key}" aria-label="Filter by status">${sts.map(x=>`<option${x===s.f?' selected':''}>${x}</option>`).join('')}</select></div>
<div class="card" id="lt">${tbl(LS[key].cols,listRows(key),s)}</div>`}

function dashboard(){
 const w=waiting(),due=D.inv.filter(i=>i.status!=='Paid').reduce((a,i)=>a+i.amount,0);
 return `<div class="hd"><div><h1>Today</h1><p class="sub">What changed since you looked, and what is waiting on you.</p></div><a class="btn pri" href="#/new">${ic('plus')}New requirement</a></div>
${st.banner?`<section class="card hero"><div style="display:flex;justify-content:space-between"><span class="k">New here</span><button class="th" data-act="nobanner" aria-label="Dismiss">✕</button></div><h3>Buy anything, with every figure traceable</h3>
<div class="steps"><div><b><span>1</span>Say what you need</b><p>Paste an email, message or spreadsheet, or type it. It is classified and priced.</p></div><div><b><span>2</span>Suppliers quote</b><p>Compare quotes side by side; urgency never changes who may approve.</p></div><div><b><span>3</span>Authorise and award</b><p>Approvals run in order, and every step is recorded.</p></div></div>
<a class="btn pri" href="#/route">Paste a requirement</a> <a class="btn" href="#/board">Explore the board</a></section>`:''}
<div class="kpis"><div class="kpi"><b>${st.reqs.filter(r=>r.status!=='Awarded').length}</b><span>Open requirements</span></div><div class="kpi"><b>${D.quotes.length}</b><span>Quotes to review</span></div><div class="kpi"><b>${pending()}</b><span>Awaiting approval</span></div><div class="kpi"><b>${money(due)}</b><span>Invoices outstanding</span></div></div>
<div class="cols"><div class="stack"><section class="card"><h3>Waiting on you <span class="bdg">${w.length}</span></h3>${w.length?`<ul class="wl">${w.map(x=>`<li><div><span class="k">${x.k}</span><b>${esc(x.t)}</b><p>${esc(x.d)}</p></div>${x.to==='answer'?`<button class="btn sm" data-act="answer" data-id="${x.id}">${x.a}</button>`:`<a class="btn sm" href="${x.to}">${x.a}</a>`}</li>`).join('')}</ul>`:'<div class="empty"><strong>All clear</strong><span>Nothing is waiting on you.</span></div>'}</section>
<section class="card"><h3>Quote comparison · REQ-1042</h3>${quoteTable(true)}<p><a class="btn sm" href="#/quotes">Compare quotes</a></p></section></div>
<div class="stack"><section class="card"><h3>Market pulse</h3><div class="ps">Taking quotes<div class="big">45</div></div><div class="ps">First quote, median<div class="big">9 h</div></div><div class="ps" style="border:0">Quotes per requirement<div class="big">3.2</div></div></section>
<section class="card"><h3>Recent activity</h3><ul class="act">${D.activity.map(a=>`<li>${esc(a)}</li>`).join('')}</ul></section></div></div>`}

function offerActs(q){const s=q.status||'Open',mine=me&&me.role==='seller'&&me.company===q.supplier,
 b=(v,l,p)=>`<button class="btn sm${p?' pri':''}" data-act="offer" data-id="${esc(q.id)}" data-v="${v}">${l}</button>`;
 if(s==='Awarded'&&mine)return badge(s)+' '+b('accept','Accept',1)+' '+b('decline','Decline');
 if(s==='Open'&&!st.awd&&(!me||me.role==='buyer'))return b('award','Award',1)+' '+b('reject','Reject');
 return s==='Open'?'':badge(s)}
function quoteTable(mini){
 const lo=Math.min(...D.quotes.map(q=>q.price)),fast=Math.min(...D.quotes.map(q=>q.lead));
 const cols=[['supplier','Supplier'],['price','Price',q=>money(q.price)+(q.price===lo?' <span class="bdg ok">Lowest</span>':'')],['lead','Lead time',q=>q.lead+' d'+(q.lead===fast?' <span class="bdg info">Fastest</span>':'')],['rating','Rating',q=>'★ '+q.rating],['terms','Terms']];
 if(!mini&&srv)cols.push(['x','',offerActs]);else if(!mini)cols.push(['x','',q=>st.awd?(st.awd===q.supplier?badge('Awarded'):''):`<button class="btn sm pri" data-act="award" data-s="${esc(q.supplier)}">Award</button>`]);
 return tbl(cols,D.quotes)}
const quotes=()=>`<div class="hd"><div><h1>Quote comparison</h1><p class="sub">REQ-1042 · Warehouse LED retrofit · budget ${money(48000)}</p></div></div><div class="card">${quoteTable(false)}</div>`;

function approvals(){return `<div class="hd"><h1>Approvals</h1></div><div class="card">${tbl([['id','ID'],['item','Item'],['by','Requested by'],['amount','Amount',amt('amount')],['state','State',r=>badge(r.state)],['x','',r=>r.state==='Pending'?`<button class="btn sm pri" data-act="appr" data-id="${r.id}" data-v="Approved">Approve</button> <button class="btn sm" data-act="appr" data-id="${r.id}" data-v="Rejected">Reject</button>`:''] ],st.appr)}</div>`}

const fld=(k,l,inner,h)=>`<div class="fld"><label for="f-${k}">${l}</label>${inner}${h?`<span class="hint">${h}</span>`:''}<span class="err" id="e-${k}" role="alert"></span></div>`;
const newReq=()=>`<div class="hd"><div><h1>New requirement</h1><p class="sub">Describe what you need. Suppliers will quote against it.</p></div></div>
<form class="card form" data-act="newreq" novalidate>${fld('title','What do you need?',`<input id="f-title" name="title" value="${esc(st.prefill)}" placeholder="e.g. 50 safety helmets">`,'A short, specific title helps suppliers respond faster.')}
<div class="row2">${fld('cat','Category','<select id="f-cat" name="cat"><option>Facilities</option><option>Operations</option><option>IT</option><option>Admin</option></select>')}${fld('budget','Budget (USD)','<input id="f-budget" name="budget" type="number" min="0">')}</div>
${fld('due','Needed by','<input id="f-due" name="due" type="date">')}${fld('spec','Specification (optional)','<textarea id="f-spec" name="spec" rows="4" placeholder="Size, standards, delivery location…"></textarea>')}
<button class="btn pri" type="submit">Submit requirement</button></form>`;

function card(s){return `<div class="card" data-style="${s.id}" data-mode="${st.mode}" style="background:var(--sf);color:var(--tx)"><h3>${s.name}</h3><p class="sub">${s.d}</p>
<div class="sw">${['--bg','--sf','--ac','--tx'].map(v=>`<i style="background:var(${v})"></i>`).join('')}</div>
<p><span class="btn pri sm">Primary</span> <span class="bdg ok">Approved</span> <span class="bdg warn">Pending</span></p>
<button class="btn sm" data-act="pvs" data-v="${s.id}">Preview</button> <button class="btn sm" data-act="full" data-v="${s.id}">Full screen</button></div>`}
function gallery(){const p=st.pv,pages={dashboard,new:newReq,quotes};
 return `<div class="hd"><div><h1>Design gallery</h1><p class="sub">Same app, same data, six styles. Mode is independent of style.</p></div></div>
<div class="gal">${STYLES.map(card).join('')}</div>
<div class="cmp"><div class="tabs" role="tablist" aria-label="Style">${STYLES.map(s=>`<button class="tab" role="tab" aria-selected="${s.id===p.style}" data-act="pvs" data-v="${s.id}">${s.name}</button>`).join('')}</div></div>
<div class="cmp"><div class="tabs" role="tablist" aria-label="Screen">${[['dashboard','Dashboard'],['new','Requirement'],['quotes','Quotes']].map(([k,l])=>`<button class="tab" role="tab" aria-selected="${k===p.screen}" data-act="pvp" data-v="${k}">${l}</button>`).join('')}</div>
<button class="btn" data-act="mode2">Toggle light/dark</button><button class="btn" data-act="full" data-v="${p.style}">Full screen</button><button class="btn pri" data-act="setdef">Set “${STYLES.find(s=>s.id===p.style).name}” as default</button></div>
<div class="pv" data-style="${p.style}" data-mode="${st.mode}">${shell(pages[p.screen](),p.screen==='new'?'new':p.screen,true)}</div>`}

function board(){return `<div class="hd"><h1>Board</h1></div><div class="board">${['Draft','Open','Quoting','Awarded'].map(c=>`<section class="card"><h3>${c} ${badge(String(st.reqs.filter(r=>r.status===c).length))}</h3>${st.reqs.filter(r=>r.status===c).map(r=>`<div class="it"><b>${esc(r.id)}</b> ${star(r)}<br>${esc(r.title)}<br><span class="sub">${money(r.budget)} · by ${esc(r.due)}</span></div>`).join('')||'<span class="sub">Nothing here</span>'}</section>`).join('')}</div>`}
const routeIt=()=>`<div class="hd"><div><h1>Route it</h1><p class="sub">Paste a requirement. It is matched to a class and suggested suppliers (local keyword demo, no AI service).</p></div></div><div class="card form"><div class="fld"><label for="r-text">Requirement text</label><textarea id="r-text" rows="5" placeholder="Paste an email or message…"></textarea></div><button class="btn pri" data-act="route">Classify</button><div id="r-out" aria-live="polite" style="margin-top:14px"></div></div>`;
const how=()=>`<div class="hd"><h1>How it works</h1></div><div class="card"><div class="steps"><div><b><span>1</span>Say what you need</b><p>Create or paste a requirement; Route it classifies it.</p></div><div><b><span>2</span>Suppliers quote</b><p>Compare price, lead time and terms side by side.</p></div><div><b><span>3</span>Approve, receive, pay</b><p>Approvals follow the chain; goods receipt then invoices close the loop.</p></div></div></div>`;
const record=()=>`<div class="hd"><h1>Your record</h1></div><div class="kpis"><div class="kpi"><b>${st.reqs.filter(r=>r.by==='You').length}</b><span>Requirements raised</span></div><div class="kpi"><b>${st.stars.length}</b><span>Starred</span></div><div class="kpi"><b>${st.done.length}</b><span>Items cleared</span></div><div class="kpi"><b>${st.appr.filter(a=>a.state!=='Pending').length}</b><span>Decisions made</span></div></div><div class="card"><h3>Recent activity</h3><ul class="act">${D.activity.map(a=>`<li>${esc(a)}</li>`).join('')}</ul></div>${srv&&me?myData():''}`;
function myData(){setTimeout(()=>api('me/data').then(r=>{const e=$('#mydata');if(!e)return;const u=r.user,dt=s=>esc(s.slice(0,16).replace('T',' '));
 e.innerHTML=`<h3>Your data</h3><p class="sub">What Atarate stores about you and what it has been used for.</p>
<div class="tw"><table><tbody>${[['Name',u.name],['Email',u.email],['Role',u.role],['Company',u.company],['Password',u.password],['Email confirmed',u.verified?'Yes':'No'],['Agreed to data use',u.consentAt.slice(0,10)],['Account created',u.createdAt.slice(0,10)]].map(([k,v])=>`<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>
<h3 style="margin-top:var(--gap)">Emails sent to you</h3>${tbl([['at','When',x=>dt(x.at)],['subject','Subject'],['status','Delivery',x=>x.status==='dev'?'<span class="bdg warn">Dev mode, not sent</span>':x.status==='sent'?badge('Delivered'):'<span class="bdg bad">Failed</span>']],r.emails)}
<h3 style="margin-top:var(--gap)">Your actions</h3>${tbl([['at','When',x=>dt(x.at)],['action','Action'],['target','Record',x=>esc(x.target||'')]],r.actions)}`}).catch(e=>{const x=$('#mydata');if(x)x.innerHTML=`<span class="err">${esc(e.message)}</span>`}),0);
 return `<section class="card" id="mydata" style="margin-top:var(--gap)"><h3>Your data</h3><p class="sub">Loading…</p></section>`}
const settings=()=>`<div class="hd"><h1>Settings</h1></div><div class="card form"><div class="fld"><label for="s-style">Design style</label><select id="s-style" data-act="style">${STYLES.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select></div><div class="fld"><label>Mode</label><div class="tabs"><button class="tab" data-act="setm" data-v="light" aria-selected="${st.mode==='light'}">Light</button><button class="tab" data-act="setm" data-v="dark" aria-selected="${st.mode==='dark'}">Dark</button></div></div><button class="btn" data-act="reset">Reset demo data</button></div>`;
const PAGES=Object.assign({dashboard,new:newReq,quotes,approvals,gallery,board,route:routeIt,how,record,settings},Object.fromEntries(Object.keys(LS).map(k=>[k,()=>list(k)])));

function go(){const r=location.hash.slice(2)||'dashboard',k=PAGES[r]?r:'dashboard';st.route=k;
 $('#app').innerHTML=shell('<div class="skel" style="width:40%"></div><div class="skel"></div><div class="skel" style="width:80%"></div>',k);apply();
 setTimeout(()=>{if(st.route!==k)return;const p=$('.page');p.innerHTML=PAGES[k]();if(k==='new')st.prefill='';p.focus({preventScroll:true})},140);document.title='Atarate · '+TITLE[k]}
function rerender(){const p=$('#app .page');if(p)p.innerHTML=PAGES[st.route]();$('#app .top')&&($('#app .top').outerHTML=top());apply()}
function toast(m,t){const e=document.createElement('div');e.className='toast '+(t||'');e.textContent=m;$('#toasts').append(e);setTimeout(()=>e.remove(),3200)}
function ask(title,msg,label,fn){const d=document.createElement('dialog');d.innerHTML=`<form method="dialog"><h3>${title}</h3><p>${msg}</p><div class="acts"><button class="btn" value="x">Cancel</button><button class="btn pri" value="ok">${label}</button></div></form>`;document.body.append(d);d.addEventListener('close',()=>{if(d.returnValue==='ok')fn();d.remove()});d.showModal()}
function auth(why){const d=document.createElement('dialog');let mode='in';document.body.append(d);
 const f=(k,l,inp,h)=>`<div class="fld"><label for="a-${k}">${l}</label>${inp}${h?`<span class="hint">${h}</span>`:''}</div>`;
 const co=r=>r==='seller'?`<select id="a-company" name="company">${companies.map(c=>`<option>${esc(c)}</option>`).join('')}</select>`:'<input id="a-company" name="company" value="Northwind Facilities" autocomplete="organization">';
 const view=()=>{d.innerHTML=`<form novalidate><h3>${mode==='in'?'Sign in':'Create account'}</h3>${why?`<p class="sub">${esc(why)}</p>`:''}
<div class="tabs" role="tablist" style="margin:12px 0"><button type="button" class="tab" role="tab" aria-selected="${mode==='in'}" data-m="in">Sign in</button><button type="button" class="tab" role="tab" aria-selected="${mode==='up'}" data-m="up">Create account</button></div>
${mode==='up'?f('name','Full name','<input id="a-name" name="name" autocomplete="name">'):''}${f('email','Email','<input id="a-email" name="email" type="email" autocomplete="email">')}
${f('password','Password',`<input id="a-password" name="password" type="password" autocomplete="${mode==='in'?'current':'new'}-password">`,mode==='up'?'At least 10 characters.':'')}
${mode==='up'?`<div class="row2">${f('role','I am a','<select id="a-role" name="role"><option value="buyer">Buyer</option><option value="seller">Seller</option></select>')}<div id="a-co">${f('company','Company',co('buyer'))}</div></div>
<label class="hint" style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" name="consent" style="margin-top:3px"> I agree that Atarate stores my name, email, role, company and a hashed password to sign me in and to email me codes and confirmations of my decisions.</label>`:''}
<p class="err" role="alert"></p><div class="acts"><button type="button" class="btn" data-x>Cancel</button><button class="btn pri">${mode==='in'?'Continue':'Create account'}</button></div></form>`;const i=$('input',d);i&&i.focus()};
 const code=r=>{d.innerHTML=`<form novalidate><h3>Check your email</h3><p>We sent a 6-digit code to <b>${esc(r.to)}</b>. It expires in 10 minutes.</p>
${r.mail==='dev'?'<p class="hint"><span class="bdg warn">Dev mode</span> No email service is configured yet, so the code is printed in the server console instead of being emailed.</p>':''}
${f('code','Code','<input id="a-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}">')}
<p class="err" role="alert"></p><div class="acts"><button type="button" class="btn" data-back>Back</button><button class="btn pri">Verify</button></div></form>`;d.dataset.ch=r.challenge;$('#a-code',d).focus()};
 d.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;if(t.dataset.m){mode=t.dataset.m;view()}else if('x' in t.dataset)d.close();else if('back' in t.dataset){delete d.dataset.ch;view()}});
 d.addEventListener('change',e=>{if(e.target.id==='a-role')$('#a-co',d).innerHTML=f('company','Company',co(e.target.value))});
 d.addEventListener('submit',e=>{e.preventDefault();const fm=e.target,v=Object.fromEntries(new FormData(fm)),er=$('.err',fm),btn=$('.btn.pri',fm);er.textContent='';btn.disabled=true;
  const p=d.dataset.ch?api('auth/confirm',{challenge:d.dataset.ch,code:v.code}).then(x=>{me=x.user;d.close();toast('Signed in as '+me.name);return load().then(go)})
   :api(mode==='in'?'auth/login':'auth/register',{...v,consent:v.consent==='on'}).then(code);
  p.catch(x=>{er.textContent=x.message;btn.disabled=false})});
 d.addEventListener('close',()=>d.remove());view();d.showModal()}
const signout=()=>api('auth/logout',{}).then(()=>{me=null;toast('Signed out');return load()}).then(go).catch(e=>toast(e.message,'bad'));
const setMode=m=>{st.mode=m;sv('mode',m);apply();if(st.route==='gallery'){const v=$('.pv');if(v)v.dataset.mode=m;$$('.gal .card').forEach(c=>c.dataset.mode=m)}};

// In server mode, actions that change data ask for sign-in first (capture phase, before the handlers below run).
const GATED=['star','grn','exc','answer','appr','offer'],BUYER=['grn','exc','appr'],
 gate=(e,seller)=>{e.preventDefault();e.stopImmediatePropagation();seller?toast('Only buyer accounts can do this.','bad'):auth('Sign in to make changes. Your decisions are confirmed by email.')};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!srv||!b)return;const a=b.dataset.act;
 if(!me&&GATED.includes(a))gate(e);else if(me&&me.role==='seller'&&BUYER.includes(a))gate(e,1)},true);
document.addEventListener('submit',e=>{if(srv&&e.target.closest('[data-act=newreq]')&&(!me||me.role==='seller'))gate(e,!!me)},true);
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,v=b.dataset.v;
 if(a==='mode')setMode(st.mode==='dark'?'light':'dark');
 else if(a==='mode2')setMode(st.mode==='dark'?'light':'dark');
 else if(a==='star'){const i=st.stars.indexOf(b.dataset.id);i<0?st.stars.push(b.dataset.id):st.stars.splice(i,1);sv('stars',st.stars);rerender()}
 else if(a==='nobanner'){st.banner=false;sv('banner',false);rerender()}
 else if(a==='fs'){const q=$('[data-act=gs]');q&&q.focus()}
 else if(a==='setm'){setMode(v);rerender()}
 else if(a==='reset')ask('Reset demo data?',srv?'This clears display settings saved in this browser. Data in the database is not changed.':'This clears your saved changes and reloads the demo.','Reset',()=>{try{Object.keys(localStorage).filter(k=>k.startsWith('atarate.')&&k!=='atarate.seen').forEach(k=>localStorage.removeItem(k))}catch(e){}location.reload()});
 else if(a==='grn'){const x=st.grn.find(r=>r.id===b.dataset.id);ask('Confirm receipt?',`Confirm ${esc(x.item)} was received in full?`,'Confirm',()=>{x.status='Received';sv('grn',st.grn);toast(x.id+' received');rerender()})}
 else if(a==='exc'){const x=st.exc.find(r=>r.id===b.dataset.id);ask('Resolve exception?',esc(x.title),'Resolve',()=>{x.status='Resolved';sv('exc',st.exc);toast(x.id+' resolved');rerender()})}
 else if(a==='answer')ask('Answer supplier question','<textarea id="ans" rows="4" style="width:100%" aria-label="Your answer"></textarea>','Send answer',()=>{st.done.push(b.dataset.id);sv('done',st.done);toast('Answer published');rerender()});
 else if(a==='route'){const t=($('#r-text').value||'').toLowerCase(),o=$('#r-out');if(t.trim().length<4){o.innerHTML='<span class="err">Paste at least a few words.</span>';return}
  const sc=D.classes.map(c=>[c,c.kw.split(' ').filter(w=>t.includes(w)).length]).sort((x,y)=>y[1]-x[1])[0];
  if(!sc[1]){o.innerHTML='<div class="empty"><strong>No class matched</strong><span>Add more detail, e.g. item names.</span></div>';return}
  const sup=D.suppliers.filter(x=>x.cls===sc[0].name);o.innerHTML=`<p><b>Class:</b> ${esc(sc[0].name)}</p><p><b>Suggested suppliers:</b> ${sup.map(x=>esc(x.name)).join(', ')||'none yet'}</p><button class="btn pri" data-act="useit" data-v="${esc(t.slice(0,80))}">Create requirement</button>`}
 else if(a==='useit'){st.prefill=v;location.hash='#/new'}
 else if(a==='login')auth();
 else if(a==='logout')signout();
 else if(a==='offer'){const q=D.quotes.find(x=>x.id===b.dataset.id),L={award:'Award',reject:'Reject',accept:'Accept',decline:'Decline'}[v];
  ask(L+' this offer?',`${L} ${esc(q.supplier)}’s quote of ${money(q.price)} for ${esc(q.req)}? A confirmation email goes to your registered address.`,L,()=>
   api('offers/'+encodeURIComponent(q.id)+'/'+v,{}).then(load).then(()=>{toast('Offer '+v.replace(/e?$/,'ed'));rerender()}).catch(e=>{toast(e.message,'bad');if(e.status===401){me=null;auth('Your session ended. Sign in again.')}}))}
 else if(a==='col'){st.col=!st.col;sv('col',st.col);$('.shell').classList.toggle('col',st.col)}
 else if(a==='sort'){const s=lst[st.route];s.d=s.k===b.dataset.k?-s.d:1;s.k=b.dataset.k;$('#lt').innerHTML=tbl(LS[st.route].cols,listRows(st.route),s)}
 else if(a==='pvs'){st.pv.style=v;$('.page').innerHTML=gallery()}
 else if(a==='pvp'){st.pv.screen=v;$('.page').innerHTML=gallery()}
 else if(a==='full')window.open(location.pathname+'?style='+v+'#/dashboard','_blank');
 else if(a==='setdef'){st.style=st.pv.style;sv('style',st.style);apply();toast('Default style saved: '+STYLES.find(s=>s.id===st.style).name)}
 else if(a==='award')ask('Award this order?',`Award REQ-1042 to <b>${esc(b.dataset.s)}</b>? This creates a purchase order and an approval request.`,'Award',()=>{
  const q=D.quotes.find(x=>x.supplier===b.dataset.s);st.awd=q.supplier;sv('awd',st.awd);
  st.reqs.find(r=>r.id==='REQ-1042').status='Awarded';sv('reqs',st.reqs);
  st.orders=[{id:'PO-'+(2200+st.orders.length+1),supplier:q.supplier,item:'Warehouse LED retrofit',amount:q.price,eta:'+'+q.lead+' days',status:'Processing'},...st.orders];sv('orders',st.orders);
  st.appr=[{id:'AP-'+(310+st.appr.length+1),item:'LED retrofit PO',amount:q.price,by:'You',state:'Pending'},...st.appr];sv('appr',st.appr);toast('Awarded to '+q.supplier);rerender()});
 else if(a==='appr'){const x=st.appr.find(r=>r.id===b.dataset.id);ask(v+' spend?',`${v==='Approved'?'Approve':'Reject'} ${money(x.amount)} for ${esc(x.item)}?`,v==='Approved'?'Approve':'Reject',()=>{x.state=v;sv('appr',st.appr);toast(x.id+' '+v.toLowerCase());rerender()})}});
document.addEventListener('input',e=>{const t=e.target,a=t.dataset.act;if(a==='lq'){lst[t.dataset.l].q=t.value;$('#lt').innerHTML=tbl(LS[t.dataset.l].cols,listRows(t.dataset.l),lst[t.dataset.l])}});
document.addEventListener('change',e=>{const t=e.target,a=t.dataset.act;
 if(a==='lf'){lst[t.dataset.l].f=t.value;$('#lt').innerHTML=tbl(LS[t.dataset.l].cols,listRows(t.dataset.l),lst[t.dataset.l])}
 if(a==='style'){st.style=t.value;sv('style',st.style);apply()}});
document.addEventListener('keydown',e=>{const tg=e.target.tagName;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();const q=$('[data-act=gs]');q&&q.focus();return}if(e.key.toLowerCase()==='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!['INPUT','TEXTAREA','SELECT'].includes(tg)&&!document.querySelector('dialog[open]')){location.hash='#/new';return}if(e.key==='Enter'&&e.target.dataset.act==='gs'){lst.requirements.q=e.target.value;lst.requirements.f='All';location.hash==='#/requirements'?go():location.hash='#/requirements'}});
document.addEventListener('submit',e=>{const f=e.target.closest('[data-act=newreq]');if(!f)return;e.preventDefault();
 const v=Object.fromEntries(new FormData(f)),er={};
 if((v.title||'').trim().length<4)er.title='Enter at least 4 characters.';if(!(+v.budget>0))er.budget='Enter a budget above 0.';if(!v.due)er.due='Choose a date.';
 $$('.err',f).forEach(x=>x.textContent='');$$('[aria-invalid]',f).forEach(x=>x.removeAttribute('aria-invalid'));
 const ks=Object.keys(er);ks.forEach(k=>{$('#e-'+k,f).textContent=er[k];$('#f-'+k,f).setAttribute('aria-invalid','true')});
 if(ks.length){toast('Please fix the highlighted fields.','bad');$('#f-'+ks[0],f).focus();return}
 const btn=$('[type=submit]',f);btn.disabled=true;btn.textContent='Submitting…';
 setTimeout(()=>{const n=Math.max(...st.reqs.map(r=>+r.id.slice(4)))+1;st.reqs=[{id:'REQ-'+n,title:v.title.trim(),dept:v.cat,budget:+v.budget,due:v.due,status:'Open'},...st.reqs];sv('reqs',st.reqs);toast('REQ-'+n+' submitted');
  if(f.closest('.pv')){rerender()}else location.hash='#/requirements'},450)});
addEventListener('hashchange',go);

// Intro: first visit only, ~0.9s, skippable, skipped for reduced motion. Add ?intro=1 to replay.
const intro=$('#intro'),done=()=>{if(!intro.hidden){intro.hidden=true;sv('seen',true)}};
if((!ld('seen',false)||qs.get('intro'))&&!matchMedia('(prefers-reduced-motion:reduce)').matches){intro.hidden=false;apply();setTimeout(done,900);$('#skip').onclick=done;addEventListener('keydown',done,{once:true})}
apply();(location.protocol.startsWith('http')?load().catch(()=>{}):Promise.resolve()).then(go);
if(forced)toast('Previewing '+STYLES.find(s=>s.id===forced).name+' (not saved)');
})();
