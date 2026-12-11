// "Route it" classification screen and "System overview". app.js passes in its state and helpers.
window.AtaRoute=function(app){
'use strict';
const {D,st,$,$$,esc,api}=app, R=window.AtaRules;
const cl={text:'',item:null,busy:false,error:'',history:null,editing:false,run:0};
const tax=()=>R.taxonomy(D.classes);
const live=()=>app.srv()&&!!app.me();
const pct=n=>Math.round(n*100)+'%';
const when=s=>esc(String(s).slice(0,16).replace('T',' '));
const bdg=(t,k)=>`<span class="bdg ${k||''}">${esc(t)}</span>`;
const STATUS={classified:['Classified','ok'],needs_review:['Needs review','warn'],corrected:['Confirmed by you','info']};
const EXAMPLES=[['LED lights','Hi team, we need 240 LED high-bay lights 150W for the main warehouse by 5 November. Budget $48,000.'],
 ['Burst pipe','Urgent: burst pipe under the staff canteen sink, water is off at the stopcock.'],
 ['Calorifier','Replace the 300-litre hot-water calorifier in the Block B plant room.']];
const rows=(head,body)=>body.length?`<div class="tw"><table><thead><tr>${head.map(h=>`<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${body.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'<p class="sub">Nothing yet.</p>';
const json=(label,v)=>`<details><summary>${esc(label)}</summary><pre class="code">${esc(JSON.stringify(v,null,2))}</pre></details>`;
const meter=(c,provider)=>c==null?`<span class="sub">${provider==='jev'?'Set by you':'No score (keyword match)'}</span>`:`<span class="meter"><span class="bar2" role="img" aria-label="Confidence ${pct(c)}"><i style="width:${c*100}%"></i></span> ${pct(c)}</span>`;

// Offline or signed out: the keyword rules run in the browser and nothing is saved.
function local(text){
 const t=tax(),d=R.keywordDecision(text,t),attributes=R.extract(text),n=id=>id?{id,name:R.node(t,id).name,confidence:null}:null,c=n(d.categoryId);
 return {id:null,input:text,title:R.title(text),category:c,subcategory:n(d.subcategoryId),requestType:{value:d.requestType,confidence:null},urgency:d.urgent,
  status:'needs_review',provider:'keyword-rules',model:null,attributes,tags:R.tags(text,t,d),explanation:R.explain(text,t,d,'keyword-rules'),probabilities:{},
  missing:R.missing(d,attributes),suppliers:c?D.suppliers.filter(s=>s.cls===c.name):[],history:[]};
}

function draw(){const o=$('#app #cl-out');if(o)o.innerHTML=result();const h=$('#app #cl-history');if(h)h.innerHTML=historyList();
 $$('#app [data-act=cl-run]').forEach(b=>{b.disabled=cl.busy;b.textContent=cl.busy?'Classifying…':'Classify'})}
function fail(e){cl.busy=false;cl.error=e.message;if(e.status===401){app.signedOut();app.auth('Your session ended. Sign in again.')}draw()}
function loadHistory(){if(!live())return;api('classifications').then(r=>{cl.history=r.items;draw()}).catch(fail)}

function send(path,body,done){
 const run=++cl.run;cl.busy=true;cl.error='';draw();
 api(path,body).then(r=>{if(run!==cl.run)return;cl.busy=false;cl.item=r.classification;cl.editing=false;cl.text=cl.item.input;draw();loadHistory();done&&app.toast(done)}).catch(e=>{if(run===cl.run)fail(e)});
}

function page(){
 setTimeout(()=>{draw();loadHistory()},0);
 const note=!app.srv()?'Offline: a keyword match runs in this browser and nothing is saved.':!app.me()?'Not signed in: a keyword match runs in this browser. Sign in to use Jev and save results.':
  'Saved to the database. When Jev is configured, the text you submit is sent to TypeSafe (the maker of Jev).';
 return `<div class="hd"><div><h1>Route it</h1><p class="sub">Paste a requirement. Atarate classifies it, pulls out the specifications and suggests suppliers.</p></div>${app.srv()&&!app.me()?'<button class="btn" data-act="login">Sign in</button>':''}</div>
<div class="cols"><div class="stack"><section class="card"><div class="fld"><label for="r-text">What do you need?</label><textarea id="r-text" rows="5" maxlength="4000" placeholder="Paste an email or message…">${esc(cl.text)}</textarea><span class="hint">${note}</span></div>
<div class="chips"><span class="sub">Try:</span>${EXAMPLES.map((x,i)=>`<button class="btn sm" data-act="cl-ex" data-v="${i}">${x[0]}</button>`).join('')}<span class="grow"></span><button class="btn pri" data-act="cl-run">Classify</button></div></section>
<div id="cl-out" aria-live="polite"></div></div>
<div class="stack"><section class="card"><h3>Saved classifications</h3><div id="cl-history"></div></section>
<section class="card"><h3>Categories</h3><p class="sub">Atarate prototype taxonomy, not a published standard.</p>${tree(cl.item)}</section></div></div>`}

function tree(c){const cat=c&&c.category&&c.category.id,sub=c&&c.subcategory&&c.subcategory.id;
 return tax().map(t=>`<details class="tree"${t.id===cat?' open':''}><summary${t.id===cat?' class="on"':''}>${esc(t.name)}</summary><ul>${t.children.map(s=>`<li${s.id===sub?' class="on"':''}>${esc(s.name)}</li>`).join('')}</ul></details>`).join('')}

function historyList(){
 if(!live())return '<p class="sub">Sign in (with the server running) to save and reopen results.</p>';
 if(!cl.history)return '<div class="skel"></div>';
 if(!cl.history.length)return '<p class="sub">None yet.</p>';
 return `<ul class="act">${cl.history.map(h=>`<li><button class="th" data-act="cl-open" data-v="${h.id}"><b>${esc(h.title)}</b></button><br><span class="sub">${esc(h.category||'No category')} · ${when(h.updated_at)}</span> ${bdg(...STATUS[h.status])}</li>`).join('')}</ul>`}

function result(){
 if(cl.busy)return `<section class="card" aria-busy="true"><h3>Classifying…</h3><div class="skel" style="width:60%"></div><div class="skel"></div><div class="skel" style="width:75%"></div></section>`;
 const err=cl.error?`<section class="card" role="alert"><span class="err">${esc(cl.error)}</span></section>`:'';
 const c=cl.item;if(!c)return err;
 if(cl.editing)return err+editor(c);
 const last=c.history.find(h=>h.kind!=='correct'),jev=c.provider==='jev';
 return err+`<section class="card"><div class="chips">${bdg(...STATUS[c.status])}${jev?bdg('Jev '+c.model,'info'):bdg('Keyword rules, not AI')}${c.urgency>=.5?bdg('Urgent','bad'):''}${c.id?`<span class="sub">Saved as #${c.id}</span>`:bdg('Not saved')}</div>
${last&&last.error?`<p class="err">${esc(last.error)} The keyword rules answered instead.</p>`:''}
<h3 style="margin-top:12px">${esc(c.title)}</h3>
${rows(['Field','Result','Confidence'],[['Category',`<b>${esc(c.category?c.category.name:'No match')}</b>`,c.category?meter(c.category.confidence,c.provider):''],
 ['Subcategory',esc(c.subcategory?c.subcategory.name:'Not determined'),c.subcategory?meter(c.subcategory.confidence,c.provider):''],
 ['Type',esc(c.requestType.value),meter(c.requestType.confidence,c.provider)]])}
<h3 class="gap">Why</h3><ul>${c.explanation.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>
<h3 class="gap">Specifications <span class="sub">read from your text by pattern rules</span></h3>${rows(['Name','Value','Source'],c.attributes.map(a=>[esc(a.name),esc(a.value),a.source==='user'?'You':'Rules']))}
<div class="chips gap">${c.tags.map(t=>bdg(t)).join('')}</div>
${c.missing.length?`<h3 class="gap">Missing information</h3><ul>${c.missing.map(m=>`<li><b>${esc(m.field)}:</b> ${esc(m.question)}</li>`).join('')}</ul>`:''}
<h3 class="gap">Suggested suppliers <span class="sub">demo data</span></h3><p>${c.suppliers.map(s=>`${esc(s.name)} (★ ${esc(s.rating)})`).join(' · ')||'None listed for this category.'}</p>
<div class="chips gap"><button class="btn pri" data-act="cl-use">Create requirement</button>${c.id?`<button class="btn" data-act="cl-edit">${c.status==='corrected'?'Edit':'Review and correct'}</button><button class="btn" data-act="cl-redo">Reprocess</button>`:''}</div>
${json('Machine-readable result (JSON)',{...c,history:undefined})}
${c.history.length?`<details><summary>History (${c.history.length})</summary>${rows(['When','Action','By','Note'],c.history.map(h=>[when(h.at),esc(h.kind),h.kind==='correct'?'You':esc(h.provider),esc(h.kind==='correct'?`${h.detail.before.category||'No category'} → ${h.detail.after.category}${h.detail.note?': '+h.detail.note:''}`:h.error||'')]))}</details>`:''}</section>`}

const opt=(v,l,s)=>`<option value="${esc(v)}"${v===s?' selected':''}>${esc(l)}</option>`;
const subOpts=(cat,sel)=>opt('','Not determined',sel)+((tax().find(t=>t.id===cat)||{children:[]}).children.map(s=>opt(s.id,s.name,sel)).join(''));
const attrRow=a=>`<div class="attr"><input aria-label="Specification name" value="${esc(a.name)}" maxlength="60" placeholder="Name"><input aria-label="Specification value" value="${esc(a.value)}" maxlength="200" placeholder="Value"><button type="button" class="btn sm" data-act="cl-del" aria-label="Remove">✕</button></div>`;
function editor(c){const cat=c.category?c.category.id:tax()[0].id;
 // One blank row per missing field, so answering a question is just typing the value.
 const blanks=c.missing.filter(m=>m.field!=='Category').map(m=>({name:m.field,value:''}));
 return `<section class="card"><h3>Review and correct</h3><p class="sub">Your changes are saved with the previous values kept in history.</p>
<div class="row2"><div class="fld"><label for="e-cat">Category</label><select id="e-cat" data-act="cl-cat">${tax().map(t=>opt(t.id,t.name,cat)).join('')}</select></div>
<div class="fld"><label for="e-sub">Subcategory</label><select id="e-sub">${subOpts(cat,c.subcategory&&c.subcategory.id)}</select></div></div>
<div class="fld"><label for="e-type">Type</label><select id="e-type">${Object.keys(R.TYPES).map(t=>opt(t,t,c.requestType.value)).join('')}</select></div>
<div class="fld"><label>Specifications</label><div id="e-attrs">${[...c.attributes,...blanks].map(attrRow).join('')}</div><span class="hint">Rows left without a value are ignored.</span><div><button type="button" class="btn sm" data-act="cl-add">Add specification</button></div></div>
<div class="fld"><label for="e-tags">Tags (comma separated)</label><input id="e-tags" value="${esc(c.tags.join(', '))}"></div>
<div class="fld"><label for="e-note">Note (optional)</label><input id="e-note" maxlength="300" placeholder="What was wrong?"></div>
<div class="chips"><button class="btn pri" data-act="cl-save">Save correction</button><button class="btn" data-act="cl-cancel">Cancel</button></div></section>`}

function act(a,b){
 if(a==='cl-ex'){cl.text=EXAMPLES[b.dataset.v][1];$('#r-text').value=cl.text}
 else if(a==='cl-run'){cl.text=$('#r-text').value;cl.editing=false;
  if(cl.text.trim().length<4){cl.error='Paste at least a few words.';cl.item=null;return draw()}
  cl.error='';if(live()){cl.item=null;send('classify',{text:cl.text},'Classification saved')}else{cl.item=local(cl.text.trim());rerenderPage()}}
 else if(a==='cl-open'){cl.error='';send('classifications/'+b.dataset.v,undefined)}
 else if(a==='cl-redo'){const text=$('#r-text').value,id=cl.item.id,go=()=>send('classifications/'+id+'/reprocess',{text},'Reprocessed');
  cl.item.status==='corrected'?app.ask('Reprocess?','This replaces your corrections with a new result. They stay in history.','Reprocess',go):go()}
 else if(a==='cl-edit'){cl.editing=true;draw()}
 else if(a==='cl-cancel'){cl.editing=false;cl.error='';draw()}
 else if(a==='cl-add')$('#e-attrs').insertAdjacentHTML('beforeend',attrRow({name:'',value:''}));
 else if(a==='cl-del')b.closest('.attr').remove();
 else if(a==='cl-save'){
  const body={categoryId:$('#e-cat').value,subcategoryId:$('#e-sub').value||null,requestType:$('#e-type').value,note:$('#e-note').value,
   attributes:$$('#e-attrs .attr').map(r=>{const [n,v]=$$('input',r);return {name:n.value.trim(),value:v.value.trim()}}).filter(x=>x.value),
   tags:$('#e-tags').value.split(',').map(s=>s.trim()).filter(Boolean)};
  b.disabled=true;api('classifications/'+cl.item.id+'/correct',body).then(r=>{cl.item=r.classification;cl.editing=false;cl.error='';draw();loadHistory();app.toast('Correction saved')})
   .catch(e=>{b.disabled=false;app.toast(e.message,'bad')})}
 else if(a==='cl-use'){st.prefill=cl.item.title.replace(/…$/,'').slice(0,80);st.prefillCls=cl.item.category?cl.item.category.name:'';location.hash='#/new'}
}
// The category tree beside the result highlights the current choice, so redraw the whole page.
function rerenderPage(){const p=$('#app .page');if(p)p.innerHTML=page()}
document.addEventListener('change',e=>{if(e.target.dataset.act==='cl-cat')$('#e-sub').innerHTML=subOpts(e.target.value,'')});
document.addEventListener('input',e=>{if(e.target.id==='r-text')cl.text=e.target.value});

// ---------- System overview ----------
const API=[['POST /api/classify','Classify text and save it'],['GET /api/classifications','List your saved results'],['GET /api/classifications/:id','One result with its history'],
 ['POST /api/classifications/:id/correct','Save your corrections'],['POST /api/classifications/:id/reprocess','Run again, keeping history'],['GET /api/system','The live data on this page'],
 ['GET /api/state','Shared app data'],['PUT /api/data/:collection','Save requirements, approvals and so on'],['POST /api/offers/:id/(award|reject|accept|decline)','Offer decisions'],
 ['POST /api/auth/(register|login|confirm|logout)','Accounts with emailed codes'],['GET /api/me/data','What is stored about you']];
const PARTS=[['Browser','Plain JavaScript: index.html, js/route.js'],['API','Node http server: server/server.js'],['Classifier','server/classifications.js, server/jev.js, js/classify.js'],['Database','SQLite (node:sqlite): server/data/atarate.db']];
const FLOW=['Your text','API: sign-in, rate limit, input check','Jev picks category, type, urgency','Answer validated','Rules extract specifications','Saved to SQLite','Read back and shown'];
const SECURITY=['Classification endpoints require a signed-in account (password plus emailed code).','Each user can read and change only their own classifications; the server enforces this (SQLite has no row-level security).',
 'The Jev API key is read from .env on the server and never sent to the browser.','SQL uses bound parameters; request bodies are size-limited and validated; cross-site writes are refused.',
 'Classification is limited to 30 runs per user per 15 minutes.','This page never shows rows from the users, sessions, codes or emails tables.'];
const ERRORS=['Text must be 4 to 4,000 characters.','Jev calls time out after 15 seconds and are retried twice on timeouts, network errors, 429 and 5xx.',
 'A Jev answer outside the offered options, or with a malformed score, is rejected.','If Jev fails, the keyword rules answer and the record shows the error.'];
const list=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
const staticCards=()=>`<section class="card"><h3>Components</h3>${rows(['Layer','Implementation'],PARTS.map(p=>[`<b>${p[0]}</b>`,esc(p[1])]))}</section>
<section class="card"><h3>Classification pipeline</h3><ol class="flow">${FLOW.map(f=>`<li>${esc(f)}</li>`).join('')}</ol></section>`;

function liveSystem(s){
 const run=s.events.find(e=>e.kind!=='correct'),j=s.jev;
 return `<div class="kpis"><div class="kpi"><b>${j.configured?'Key set':'No key'}</b><span>Jev (${esc(j.model)})</span></div>
<div class="kpi"><b>${j.lastSuccess?when(j.lastSuccess.at).slice(5):'None'}</b><span>Your last successful Jev run</span></div>
<div class="kpi"><b>${s.tables.find(t=>t.name==='classifications').rows}</b><span>Classifications stored</span></div>
<div class="kpi"><b>${s.tables.find(t=>t.name==='classification_events').rows}</b><span>Pipeline events stored</span></div></div>
<section class="card"><h3>Jev integration</h3><p>Endpoint <code>${esc(j.endpoint)}</code>, timeout ${j.timeoutMs/1000} s, review threshold ${pct(s.threshold)}.</p>
<p>${j.configured?(j.lastSuccess?'A successful Jev response is recorded below.':'A key is set, but you have no successful Jev run yet, so the connection is unproven.'):'Add TYPESAFE_API_KEY to .env and restart to turn Jev on. Until then results come from keyword rules.'}</p>
${j.lastFailure?`<p class="err">Your last error (${when(j.lastFailure.at)}): ${esc(j.lastFailure.error)}</p>`:''}</section>
<section class="card"><h3>Your latest run</h3>${run?`<p class="sub">Classification #${run.classification_id} · ${when(run.at)} · ${esc(run.provider)} · ${run.latency_ms} ms</p>${rows(['Step','Result','Time','Detail'],run.detail.steps.map(x=>[esc(x.name),x.ok?bdg('Done','ok'):bdg('Not run / failed','warn'),x.ms+' ms',esc(x.note||'')]))}
${run.detail.request?json('Request sent to Jev (API key not included)',run.detail.request):'<p class="sub">No request was sent to Jev for this run.</p>'}${run.detail.response?json('Response from Jev',run.detail.response):''}`:'<p class="sub">Classify something in Route it to see a real run here.</p>'}</section>
<section class="card"><h3>Your pipeline activity</h3>${rows(['When','Record','Action','Provider','Status','Time'],s.events.map(e=>[when(e.at),'#'+e.classification_id,esc(e.kind),esc(e.provider||'you'),bdg(e.status,e.status==='ok'?'ok':'warn'),e.latency_ms==null?'':e.latency_ms+' ms']))}</section>
<section class="card"><h3>Database explorer</h3><p class="sub">Read from SQLite just now. Sample rows are limited to shared data and your own records.</p>${s.tables.map(t=>`<details><summary><b>${esc(t.name)}</b> <span class="sub">${t.rows} rows</span></summary><p class="sub">Columns: ${esc(t.columns.join(', '))}${t.links.length?`<br>Relationships: ${esc(t.links.join('; '))}`:''}</p>
${t.sample===null?'<p class="sub">Rows hidden: this table holds account data.</p>':t.sample.length?rows(Object.keys(t.sample[0]),t.sample.map(r=>Object.values(r).map(v=>{const x=String(v==null?'':v);return esc(x.length>60?x.slice(0,57)+'…':x)}))):'<p class="sub">No rows you can see.</p>'}</details>`).join('')}</section>`}

function system(){
 if(live())setTimeout(()=>api('system').then(s=>{const e=$('#app #sys');if(e)e.innerHTML=liveSystem(s)}).catch(x=>{const e=$('#app #sys');if(e)e.innerHTML=`<section class="card"><span class="err">${esc(x.message)}</span></section>`}),0);
 const wait=!app.srv()?'<section class="card"><p>Live status and database views need the server: run <code>npm start</code>.</p></section>':
  !app.me()?'<section class="card"><p>Sign in to see live status, your runs and the database.</p><button class="btn pri" data-act="login">Sign in</button></section>':'<section class="card"><div class="skel"></div><div class="skel" style="width:70%"></div></section>';
 return `<div class="hd"><div><h1>System overview</h1><p class="sub">How classification works, with live evidence from this installation.</p></div><a class="btn pri" href="#/route">Try a classification</a></div>
<div class="stack">${staticCards()}<div id="sys" class="stack">${wait}</div>
<section class="card"><h3>API endpoints</h3>${rows(['Endpoint','Purpose'],API.map(a=>[`<code>${esc(a[0])}</code>`,esc(a[1])]))}</section>
<div class="row2"><section class="card"><h3>Validation and errors</h3>${list(ERRORS)}</section><section class="card"><h3>Security</h3>${list(SECURITY)}</section></div></div>`}

return {page,system,act,reset(){cl.item=null;cl.history=null;cl.text='';cl.error='';cl.editing=false;cl.busy=false;cl.run++}};
};
