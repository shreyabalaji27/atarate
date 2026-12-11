// Classification rules shared by the browser (offline mode) and the server. Everything here is plain
// pattern matching, not AI. Jev (server/jev.js) replaces only the category/type/urgency decisions.
(function(root){
'use strict';
// Atarate prototype taxonomy: the classes come from the app's own data; these are their subcategories.
// It is not ISIC, UNSPSC, HS or any other published standard.
const SUBS={
 'C-1':[['Lighting','led lamp light lighting bulb luminaire'],['Cables & wiring','cable wiring wire socket'],['Electrical equipment','electrical switchgear breaker distribution generator']],
 'C-2':[['Air filters','filter'],['Air conditioning & ventilation','conditioning ventilation duct aircon hvac'],['Heating & hot water','heating boiler calorifier radiator hot-water']],
 'C-3':[['Racking & shelving','racking shelving shelf'],['Forklifts & batteries','forklift battery charger'],['Pallets & packaging','pallet packaging film wrap']],
 'C-4':[['Fire safety','fire extinguisher alarm'],['Protective equipment (PPE)','helmet ppe glove vest goggle boot hi-vis'],['Signage','sign signage']],
 'C-5':[['Pipework & leaks','pipe leak burst stopcock'],['Taps, sinks & fixtures','tap sink toilet basin'],['Drainage','drain drainage blockage']]};
const TYPES={goods:'Physical items, parts, materials or equipment to be supplied',service:'Work performed, such as servicing, repair, inspection or maintenance',works:'Installation, construction, replacement or retrofit that changes a building or site'};
const THRESHOLD=0.7;

function taxonomy(classes){
 return classes.map(c=>({id:c.id,name:c.name,keywords:c.kw.split(' '),
  children:(SUBS[c.id]||[]).map(([name,kw],i)=>({id:c.id+'.'+(i+1),name,keywords:kw.split(' ')}))}));
}
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/-/g,'[- ]');
const hits=(text,words)=>words.filter(w=>new RegExp('\\b'+reEsc(w)+'(?:e?s)?\\b','i').test(text));

const first=(t,re)=>{const m=re.exec(t);return m?(m[1]||m[0]).trim():null};
const ATTRS=[
 ['Quantity',/(?<![\w,.$£€-])(\d{1,6})\s*(?:x\b|×|units?\b|pcs\b|pieces\b)/i],
 ['Quantity',/(?<![\w,.$£€-])(\d{1,6})\s+(?!(?:days?|weeks?|months?|hours?|years?)\b)(?:[a-z-]+\s+){0,2}?[a-z-]{2,}s\b/i],
 ['Quantity',/\((\d{1,6})\)/],
 ['Power rating',/\b(\d+(?:\.\d+)?\s?k?W)\b/],
 ['Voltage',/\b(\d+(?:\.\d+)?\s?V)\b/],
 ['Capacity',/\b(\d+(?:\.\d+)?[\s-]?(?:litres?|liters?|L|kg|tonnes?|Ah))\b/i],
 ['Dimensions',/\b(\d+(?:\.\d+)?\s?[x×]\s?\d+(?:\.\d+)?(?:\s?[x×]\s?\d+(?:\.\d+)?)?\s?(?:mm|cm|m)?)\b/i],
 ['Ingress protection',/\b(IP\d{2})\b/i],
 ['Standard',/\b((?:BS|EN|ISO|IEC)(?:\s?EN)?\s?\d{2,6}(?:-\d+)?)\b/],
 ['Budget',/((?:[$£€]|USD\s?)\s?\d[\d,]*(?:\.\d+)?k?)/i],
 ['Needed by',/\b(?:by|before|no later than|needed on|due)\s+(\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:\s+\d{4})?|(?:next\s+)?(?:monday|tuesday|wednesday|thursday|friday|week|month)|end of (?:the )?(?:week|month|quarter)|tomorrow|today)\b/i],
 ['Location',/\b(?:in|at|to|under|for)\s+(?:the\s+|our\s+)?((?:[\w'-]+\s){0,3}?(?:warehouse|office|canteen|plant room|site|depot|building|floor|block\s\w+|store|workshop|kitchen|car park)(?:\s(?!by\b)[A-Z]\b)?(?:\s+plant room)?)/i]];

function extract(text){
 const out=[];
 ATTRS.forEach(([name,re])=>{if(out.some(a=>a.name===name))return;const v=first(text,re);if(v)out.push({name,value:v,source:'rules'})});
 return out;
}
function title(text){
 const line=text.split('\n').map(s=>s.trim()).map(s=>s.replace(/^(?:hi|hello|hey|dear)\b[^,.:!]{0,20}[,:!]\s*/i,'')).filter(s=>s&&!/^(hi|hello|hey|dear|thanks|thank you|regards)\b[^.]{0,30}$/i.test(s))[0]||text.trim();
 return line.length>80?line.slice(0,77).trim()+'…':line;
}
// Keyword decision. It has no probability model, so confidence is null rather than an invented number.
function keywordDecision(text,tax){
 const scored=tax.map(c=>{const subs=c.children.map(s=>({s,n:hits(text,s.keywords).length})).sort((a,b)=>b.n-a.n);
  const found=new Set([...hits(text,c.keywords),...c.children.flatMap(s=>hits(text,s.keywords))]);
  return {c,n:found.size,sub:subs[0]&&subs[0].n?subs[0].s:null}}).sort((a,b)=>b.n-a.n);
 const best=scored[0];
 const type=/\b(install|replace|replacement|retrofit|fit|construct)/i.test(text)?'works':/\b(service|servicing|repair|inspect|maintenance|fix|leak|burst)/i.test(text)?'service':'goods';
 return {categoryId:best&&best.n?best.c.id:null,subcategoryId:best&&best.n&&best.sub?best.sub.id:null,requestType:type,
  categoryConfidence:null,subcategoryConfidence:null,typeConfidence:null,
  urgent:/\b(urgent|asap|immediately|emergency|burst|today)\b/i.test(text)?1:0,probabilities:{}};
}
const node=(tax,id)=>{for(const c of tax){if(c.id===id)return c;const s=c.children.find(x=>x.id===id);if(s)return s}return null};
function tags(text,tax,d){
 const c=node(tax,d.categoryId),s=node(tax,d.subcategoryId);
 return [...new Set([...(c?hits(text,c.keywords):[]),...(s?hits(text,s.keywords):[]),d.requestType,...(d.urgent>=.5?['urgent']:[])].filter(Boolean).map(x=>x.toLowerCase()))];
}
const NEEDS={'C-1.1':[['Power rating','What wattage or light output is needed?']],'C-2.1':[['Dimensions','What filter size is needed?']],
 'C-3.2':[['Voltage','What battery voltage is the equipment?']],'C-2.3':[['Capacity','What capacity is needed?']]};
function missing(d,attributes){
 const have=new Set(attributes.filter(a=>a.value).map(a=>a.name.toLowerCase())),out=[];
 const need=(field,question)=>{if(!have.has(field.toLowerCase()))out.push({field,question})};
 if(!d.categoryId)out.push({field:'Category','question':'Which kind of item or service is this? Add item names, or choose a category.'});
 if(d.requestType==='goods')need('Quantity','How many are needed?');
 need('Location','Where should it be delivered or carried out?');
 need('Needed by','By what date is it needed?');
 (NEEDS[d.subcategoryId]||[]).forEach(([f,q])=>need(f,q));
 return out;
}
function explain(text,tax,d,provider){
 const c=node(tax,d.categoryId),s=node(tax,d.subcategoryId),out=[];
 const words=[...new Set([...(c?hits(text,c.keywords):[]),...(s?hits(text,s.keywords):[])])];
 const pct=n=>Math.round(n*100)+'%';
 if(!c)out.push(provider==='jev'?'Jev judged that none of the available categories fits.':'No category keywords were found in the text.');
 else if(provider==='jev'){
  out.push(`Jev chose "${c.name}" with ${pct(d.categoryConfidence)} confidence.`);
  const next=Object.entries(d.probabilities.category||{}).filter(([n])=>n!==c.name).sort((a,b)=>b[1]-a[1])[0];
  if(next&&next[1]>=.01)out.push(`Closest alternative: "${next[0]}" (probability ${pct(next[1])}).`);
 }else out.push(`"${c.name}" matched the most keywords. This is a word match, so it has no confidence score.`);
 if(words.length)out.push('Words in your text linked to this category: '+words.join(', ')+'.');
 return out;
}
const statusFor=d=>d.categoryId&&d.categoryConfidence!=null&&d.categoryConfidence>=THRESHOLD?'classified':'needs_review';

const api={taxonomy,extract,title,keywordDecision,tags,missing,explain,statusFor,node,TYPES,THRESHOLD};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AtaRules=api;
})(this);
