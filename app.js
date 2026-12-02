const $=id=>document.getElementById(id);
const norm=s=>String(s).toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/’/g,"'").replace(/[.,!?؟،]/g,'').replace(/\s+/g,' ').trim();
let DB,W=[],IDX={en:new Map(),ar:new Map()},from='en',run=0,urls=[];
let cache={};try{cache=JSON.parse(localStorage.getItem('cache'))||{}}catch{}
const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('tarjim',1);
 r.onupgradeneeded=()=>{r.result.createObjectStore('words',{keyPath:'id',autoIncrement:true});r.result.createObjectStore('lessons',{keyPath:'id',autoIncrement:true})};
 r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const all=s=>new Promise((res,rej)=>{const r=DB.transaction(s).objectStore(s).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const write=(s,fn)=>new Promise((res,rej)=>{const t=DB.transaction(s,'readwrite');fn(t.objectStore(s));t.oncomplete=res;t.onerror=t.onabort=()=>rej(t.error)});
const addWords=rows=>write('words',s=>rows.forEach(r=>s.add({cat:r[3]||'',en:r[0],ar:r[1],pr:r[2]||''})));

async function loadWords(){
 W=(await all('words')).reverse();
 IDX={en:new Map(),ar:new Map()};
 for(const w of W){w.k=norm(w.en)+' '+norm(w.ar)+' '+norm(w.pr||'');
  if(!IDX.en.has(norm(w.en)))IDX.en.set(norm(w.en),w);
  if(!IDX.ar.has(norm(w.ar)))IDX.ar.set(norm(w.ar),w)}
 buildPron();const cats=[...new Set(W.map(w=>w.cat).filter(Boolean))].sort();
 $('lc').replaceChildren(...['All categories',...cats].map((c,i)=>{const o=document.createElement('option');o.value=i?c:'';o.textContent=c;return o}));
 renderLib();storage();chips();
}
const fmt=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GB':(n/1048576).toFixed(n>=104857600?0:1)+' MB';
async function storage(){
 let txt=W.length+' words saved';
 try{const e=await navigator.storage.estimate();txt+=', '+fmt(e.usage)+' used';
  $('mbar').style.width=Math.min(100,e.usage/e.quota*100)+'%';
  const per=navigator.storage.persisted?await navigator.storage.persisted():false;
  $('mtxt').textContent=fmt(e.usage)+' used of about '+fmt(e.quota)+' that this browser lets the app use on this device. '+(per?'Your data is protected from automatic clean-up.':'Your browser may clear this data if the device runs low on space.')}
 catch{$('mtxt').textContent='This browser does not report storage space.'}
 $('store').textContent=txt}

function offline(text){
 const m=IDX[from],t=norm(text),hit=m.get(t),to=from==='en'?'ar':'en';
 if(hit)return{text:hit[to],note:'Offline match. '+(hit.pr?'Say: '+hit.pr:''),exact:true};
 const w=t.split(' '),res=[];let found=0;
 for(let a=0;a<w.length;){let b=w.length,e;
  for(;b>a;b--){e=m.get(w.slice(a,b).join(' '));if(e)break}
  if(e){res.push(e[to]);found++;a=b}else res.push('['+w[a++]+']')}
 return found?{text:res.join(' '),note:'Rough word-by-word result. Grammar may be wrong; [brackets] were not found.'}:{text:'',note:'Not in your library. Connect to the internet to translate it.'};
}
const show=r=>{$('out').textContent=r.text;$('note').textContent=r.note};
async function viaClaude(text,to){
 const s=window.claude&&await claude.use('sample');if(!s)throw Error('none');
 const r=await s('Translate the text between the markers from '+(to==='ar'?'English into Modern Standard Arabic':'Arabic into English')+'. Reply with exactly two lines and nothing else. Line 1: the translation only, with no quotation marks. Line 2: a simple English-letter pronunciation guide for the Arabic words ('+(to==='ar'?'of your translation':'of the original text')+'), with hyphens like al-hisab.\n<<<\n'+text+'\n>>>');
 const L=(r.text||'').split('\n').map(x=>x.trim()).filter(Boolean);
 if(!L[0])throw Error('empty');return{text:L[0],pr:L[1]||''}}
let PD=new Map();
function buildPron(){PD=new Map();for(const w of W){if(!w.pr)continue;const x=norm(w.ar).split(' '),y=w.pr.split(' ');if(x.length===y.length)x.forEach((t,i)=>{if(!PD.has(t))PD.set(t,y[i])})}}
const LT={'ب':'b','ت':'t','ث':'th','ج':'j','ح':'h','خ':'kh','د':'d','ذ':'dh','ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':"'",'غ':'gh','ف':'f','ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','ء':"'",'ؤ':"'",'ئ':"'"};
const SUN='تثدذرزسشصضطظلن';
function translit1(w){
 w=w.replace(/[\u064B-\u065F\u0670\u0640]/g,'');if(!w)return'';
 let pre='';
 if(w.length>3&&w.startsWith('ال')){const c=w[2];pre=SUN.includes(c)?'a'+LT[c]+'-':'al-';w=w.slice(2)}
 else if(w.length>2&&w[0]==='و'&&!'اويى'.includes(w[1])){pre='wa-';w=w.slice(1)}
 const cs=[...w];let out='',ins=false;
 for(let i=0;i<cs.length;i++){const c=cs[i],n=cs[i+1],last=i===cs.length-1;
  if(c==='آ'){out+='aa';ins=false}
  else if(c==='ا'||c==='أ'){out+='a';ins=false}
  else if(c==='إ'){out+='i';ins=false}
  else if(c==='ى'){out+='a';ins=false}
  else if(c==='ة'){out+=last?'a':'at';ins=false}
  else if(c==='و'){out+=(i===0||n==='ا')?'w':'oo';ins=false}
  else if(c==='ي'){out+=(i===0||n==='ا'||n==='و')?'y':'ee';ins=false}
  else if(LT[c]!==undefined){out+=LT[c];
   if(n&&LT[n]!==undefined&&!ins){out+='a';ins=true}else ins=false}
  else{out+=c;ins=false}}
 return pre+out}
function pronounce(t){return String(t).split(/\s+/).map(tok=>{const c=tok.replace(/[.,!?؟،:;"()]/g,'');if(!c)return'';return PD.get(norm(c))||translit1(c)}).filter(Boolean).join(' ')}
const AR=/[\u0600-\u06FF]/;
const good=(text,out,to)=>!!out&&!/MYMEMORY|WARNING|QUERY LENGTH|INVALID/i.test(out)&&norm(out)!==norm(text)&&(to==='ar'?AR.test(out):/[A-Za-z]/.test(out)&&!AR.test(out));
async function backfill(){
 const need=W.filter(w=>!w.pr&&AR.test(w.ar)&&(w.cat==='Searched'||w.cat==='Saved'||!w.cat));
 if(!need.length)return;
 await write('words',s=>need.forEach(w=>{const{k,...r}=w;r.pr=pronounce(w.ar);s.put(r)}));
 await loadWords()}
async function autoAdd(text,out,pr){
 if(!AUTO||text.length>300||IDX[from].has(norm(text)))return false;
 try{await addWords(from==='en'?[[text,out,pr||'','Searched']]:[[out,text,pr||'','Searched']]);await loadWords();return true}catch{return false}}
async function translate(){
 const text=$('q').value.trim(),id=++run;if(!text)return;
 const key=from+':'+norm(text),local=offline(text);
 if(local.exact)return show(local);
 if(cache[key]){const pr=pronounce(from==='en'?cache[key]:text),ad=await autoAdd(text,cache[key],pr);return show({text:cache[key],note:'Saved online translation. Say (approximate): '+pr+'.'+(ad?' Added to your library.':'')})}
 if(navigator.onLine){
  show({text:'…',note:'Translating online'});
  try{
   const to=from==='en'?'ar':'en';let out,cpr='',note='Online machine translation (MyMemory).';
   try{
    if(new TextEncoder().encode(text).length>500)throw Error('long');
    const j=await(await fetch('https://api.mymemory.translated.net/get?q='+encodeURIComponent(text)+'&langpair='+from+'|'+to)).json();
    if(Number(j.responseStatus)!==200)throw Error('service');
    out=j.responseData.translatedText;if(!good(text,out,to))throw Error('service');
   }catch(e1){
    try{const r=await viaClaude(text,to);out=r.text;cpr=r.pr;if(!good(text,out,to))throw 0;note='Translated by Claude.'}catch{throw e1}
   }
   if(id!==run)return;
   cache[key]=out;try{localStorage.setItem('cache',JSON.stringify(cache))}catch{}
   const pr=cpr||pronounce(to==='ar'?out:text),ad=await autoAdd(text,out,pr);
   return show({text:out,note:note+(pr?' Say'+(cpr?'':' (approximate)')+': '+pr+'.':'')+(ad?' Added to your library.':'')});
  }catch(e){if(id!==run)return;
   return show({text:local.text,note:(e.message==='long'?'Too long for online translation; shorten it. ':'Online translation failed. ')+local.note})}
 }
 show(local);
}

function renderLib(){
 const q=norm($('lq').value),c=$('lc').value;
 const m=W.filter(w=>(!c||w.cat===c)&&(!q||w.k.includes(q)));
 $('lcount').textContent=m.length+' of '+W.length+' entries'+(m.length>100?' (showing 100)':'');
 $('llist').replaceChildren(...m.slice(0,100).map(w=>{
  const d=document.createElement('div');d.className='item';
  const r=document.createElement('div');r.className='w';
  const t=document.createElement('div');t.className='entry';const e1=document.createElement('span');e1.textContent=w.en;const e2=document.createElement('span');e2.className='ar';e2.dir='auto';e2.textContent=w.ar;t.append(e1,e2);if(w.pr){const pr=document.createElement('small');pr.textContent=w.pr;t.append(pr)}
  const b=document.createElement('button');b.textContent='Delete';
  b.onclick=async()=>{await write('words',s=>s.delete(w.id));loadWords()};
  r.append(t,b);d.append(r);
  const hr=document.createElement('div');hr.className='hear';
  for(const[lab,txt,lg]of[['English',w.en,'en'],['Arabic',w.ar,'ar']]){const hb=document.createElement('button');hb.textContent='▶ '+lab;hb.setAttribute('aria-label','Listen in '+lab);hb.onclick=()=>speak(txt,lg);hr.append(hb)}
  d.append(hr);return d}));
}
function csv(text){
 const rows=[];let r=[],f='',q=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(q){if(c=='"'&&text[i+1]=='"'){f+='"';i++}else if(c=='"')q=false;else f+=c}
  else if(c=='"')q=true;else if(c==','){r.push(f);f=''}
  else if(c=='\n'||c=='\r'){if(c=='\r'&&text[i+1]=='\n')i++;r.push(f);f='';rows.push(r);r=[]}
  else f+=c}
 if(f||r.length){r.push(f);rows.push(r)}
 return rows.map(r=>r.map(s=>s.trim())).filter(r=>r[0]&&r[1]);
}
const esc=s=>'"'+String(s).replace(/"/g,'""')+'"';

function ytParse(u){
 try{u=new URL(u.trim());const h=u.hostname.replace(/^(www|m)\./,'');let id='';
  if(h==='youtu.be')id=u.pathname.slice(1).split('/')[0];
  else if(h==='youtube.com'||h==='youtube-nocookie.com'){
   if(u.pathname==='/watch')id=u.searchParams.get('v')||'';
   else{const m=u.pathname.match(/^\/(embed|shorts|live|v)\/([^/]+)/);if(m)id=m[2]}}
  if(!/^[\w-]{11}$/.test(id))return null;
  const t=u.searchParams.get('t')||u.searchParams.get('start')||'';
  const s=/^\d+$/.test(t)?+t:(t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)||[]).slice(1).reduce((n,v,i)=>n+(+v||0)*[3600,60,1][i],0);
  return{id,start:s||0}}catch{return null}}
let yts=[];

function card(l){
 const d=document.createElement('div');d.className='item';
 const h=document.createElement('div');h.className='w';
 const t=document.createElement('div');const ts=document.createElement('strong');ts.textContent=l.title;const kb=document.createElement('span');kb.className='badge';kb.textContent=l.kind;t.append(ts,kb);
 const b=document.createElement('button');b.textContent='Delete';
 b.onclick=async()=>{if(confirm('Delete this item?')){await write('lessons',s=>s.delete(l.id));renderLessons();storage()}};
 h.append(t,b);d.append(h);return d}
function playYT(i){
 if(!navigator.onLine){$('ymsg').textContent='YouTube videos need an internet connection.';return}
 const l=yts[i],y=l.yt,rest=$('ynext').checked?yts.slice(i+1,i+50).map(x=>x.yt.id):[];
 const f=document.createElement('iframe');
 f.src='https://www.youtube-nocookie.com/embed/'+y.id+'?autoplay=1&rel=0&playsinline=1'+(y.start?'&start='+y.start:'')+(rest.length?'&playlist='+rest.join(','):'');
 f.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.title=l.title;
 $('yplayer').replaceChildren(f);$('ynow').textContent='Now playing: '+l.title+(rest.length?' (then '+rest.length+' more)':'');$('ymsg').textContent='If the player shows an error, use "Open on YouTube" on that video.';
}
async function renderLessons(){
 urls.forEach(URL.revokeObjectURL);urls=[];
 const ls=(await all('lessons')).reverse(),conv=ls.filter(l=>!l.yt);yts=ls.filter(l=>l.yt);
 $('lessons').replaceChildren(...conv.map(l=>{const d=card(l);
  if(l.video||l.audio){const sm=document.createElement('small');sm.textContent='Stored on this device: '+fmt((l.video?l.video.size:0)+(l.audio?l.audio.size:0));d.append(sm)}
  if(l.video){const v=document.createElement('video');const u=URL.createObjectURL(l.video);urls.push(u);v.src=u;v.controls=true;v.preload='metadata';v.playsInline=true;d.append(v)}
  if(l.audio){const au=document.createElement('audio');const u=URL.createObjectURL(l.audio);urls.push(u);au.src=u;au.controls=true;au.preload='metadata';d.append(au)}
  for(const line of (l.text||'').split('\n').filter(x=>x.trim())){
   const p=document.createElement('p');p.className='ln';
   const s=document.createElement('span');s.dir='auto';s.textContent=line;
   const bx=document.createElement('span');bx.className='hear';
   for(const part of line.split('|').map(x=>x.trim()).filter(Boolean)){const ar=/[\u0600-\u06FF]/.test(part);const sb=document.createElement('button');sb.textContent=ar?'Arabic':'English';sb.setAttribute('aria-label','Listen in '+sb.textContent);sb.onclick=()=>speak(part,ar?'ar':'en');bx.append(sb)}
   p.append(s,bx);d.append(p)}
  return d}));
 $('lessons').className=conv.length?'':'empty';
 if(!conv.length)$('lessons').textContent='No conversations yet. Add one below.';
 $('ylist').replaceChildren(...yts.map((l,i)=>{const d=card(l);
  const r=document.createElement('div');r.className='row';
  const p=document.createElement('button');p.className='go';p.textContent='▶ Play';p.onclick=()=>playYT(i);
  const a=document.createElement('a');a.href='https://www.youtube.com/watch?v='+l.yt.id+(l.yt.start?'&t='+l.yt.start:'');a.target='_blank';a.rel='noopener';a.textContent='Open on YouTube';
  r.append(p,a);d.append(r);
  for(const line of (l.text||'').split('\n').filter(x=>x.trim())){const q=document.createElement('p');q.dir='auto';q.textContent=line;d.append(q)}
  return d}));
 $('ylist').className=yts.length?'':'empty';
 if(!yts.length)$('ylist').textContent='No YouTube videos yet. Add a link below.';
}

document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));
 document.querySelectorAll('section').forEach(s=>s.classList.toggle('show',s.id===b.dataset.t))});
function dirUI(){const e=from==='en';$('fromL').textContent=e?'English':'Arabic';$('toL').textContent=e?'Arabic':'English';$('q').placeholder=e?'Type English text':'اكتب النص العربي هنا';chips()}
function chips(){const k=['hello','thank you','how much is this','where is the airport','i need help','water'];
 $('chips').replaceChildren(...k.map(x=>IDX.en.get(x)).filter(Boolean).map(w=>{const b=document.createElement('button');b.textContent=from==='en'?w.en:w.ar;b.onclick=()=>{$('q').value=b.textContent;translate()};return b}))}
$('swap').onclick=()=>{run++;from=from==='en'?'ar':'en';$('q').value=$('out').textContent;show({text:'',note:''});dirUI()};
$('clr').onclick=()=>{run++;$('q').value='';show({text:'',note:''});$('q').focus()};
$('q').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();translate()}};
$('go').onclick=translate;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('out').textContent);$('note').textContent='Copied.'}catch{$('note').textContent='Could not copy. Select the text and copy it manually.'}};
$('say').onclick=()=>speak($('out').textContent.trim(),from==='en'?'ar':'en');
$('sayin').onclick=()=>speak($('q').value.trim(),from);
$('save').onclick=async()=>{const a=$('q').value.trim(),b=$('out').textContent.trim();if(!a||!b||b==='…')return;
 await addWords([from==='en'?[a,b,pronounce(b),'Saved']:[b,a,pronounce(a),'Saved']]);await loadWords();$('note').textContent='Saved to your library.'};
$('lq').oninput=renderLib;$('lc').onchange=renderLib;
$('add').onclick=async()=>{const e=$('ae').value.trim(),a=$('aa').value.trim();if(!e||!a)return;
 await addWords([[e,a,$('ap').value.trim()||pronounce(a),$('ac').value.trim()]]);['ae','aa','ap','ac'].forEach(i=>$(i).value='');loadWords()};
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 const rows=csv((await f.text()).replace(/^\uFEFF/,'')).filter(r=>norm(r[0])!=='english');
 try{await addWords(rows.map(r=>[r[0],r[1],r[2]||pronounce(r[1]),r[3]]));$('lmsg').textContent=rows.length+' entries imported.'}catch{$('lmsg').textContent='Import failed: storage may be full.'}
 e.target.value='';loadWords()};
async function saveFile(name,data){
 try{const c=window.claude&&await claude.use('downloads');
  if(c){await c.save({filename:name,data});return 'saved'}}
 catch(e){return e&&e.code==='declined'?'declined':'failed'}
 try{const a=document.createElement('a');a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return 'saved'}catch{return 'failed'}}
const report=(st,what)=>{$('lmsg').textContent=st==='saved'?what+' saved.':st==='declined'?'Download cancelled.':'Could not save the file here. Open the app in a browser to download.'};
function appSource(){
 const el=$('srcdata');if(!el)return null;
 try{const p=el.textContent.trim(),T=new TextDecoder().decode(Uint8Array.from(atob(p),c=>c.charCodeAt(0)));
  return T.replace('@@'+'PAYLOAD'+'@@',()=>p)}catch{return null}}
$('exp').onclick=async()=>{const t='\uFEFFenglish,arabic,pronunciation,category\n'+W.map(w=>[w.en,w.ar,w.pr,w.cat].map(esc).join(',')).join('\n');report(await saveFile('tarjim-library.csv',t),'Library')};
$('bk').onclick=async()=>{
 const ls=(await all('lessons')).map(l=>({title:l.title,kind:l.kind,text:l.text||'',yt:l.yt||null,added:l.added}));
 report(await saveFile('tarjim-backup.json',JSON.stringify({app:'tarjim',version:1,words:W.map(w=>[w.en,w.ar,w.pr||'',w.cat||'']),lessons:ls})),'Backup')};
$('rst').onchange=async e=>{const f=e.target.files[0];if(!f)return;
 try{const d=JSON.parse(await f.text());if(d.app!=='tarjim')throw 0;
  const have=new Set(W.map(w=>norm(w.en)+'|'+norm(w.ar)));
  const nw=(d.words||[]).filter(r=>r[0]&&r[1]&&!have.has(norm(r[0])+'|'+norm(r[1])));
  await addWords(nw);
  const hv=new Set((await all('lessons')).map(l=>l.title+'|'+l.added)),nl=(d.lessons||[]).filter(l=>!hv.has(l.title+'|'+l.added));
  await write('lessons',s=>nl.forEach(l=>s.add({title:l.title,kind:l.kind,text:l.text,video:null,yt:l.yt||null,added:l.added})));
  $('lmsg').textContent='Restored '+nw.length+' words and '+nl.length+' lessons.'}
 catch{$('lmsg').textContent='That is not a Tarjim backup file.'}
 e.target.value='';loadWords();renderLessons()};
$('dlapp').onclick=async()=>{const s=appSource();if(!s){$('lmsg').textContent='The app file is not available from this copy.';return}report(await saveFile('tarjim.html',s),'App')};
if(!$('srcdata'))$('dlapp').classList.add('hide');
async function shareText(text){
 try{if(navigator.share){await navigator.share({title:'Tarjim',text});return 'shared'}}catch(e){if(e&&e.name==='AbortError')return 'shared'}
 try{await navigator.clipboard.writeText(text);return 'copied'}catch{return ''}}
$('sharetr').onclick=async()=>{const x=$('q').value.trim(),y=$('out').textContent.trim();if(!x||!y||y==='…')return;
 const r=await shareText(x+' = '+y);$('note').textContent=r==='copied'?'Copied, ready to paste.':r?'':'Could not share. Use Copy instead.'};
$('shareapp').onclick=async()=>{const url=location.href;
 try{if(navigator.share){await navigator.share({title:'Tarjim',text:'English and Arabic translator that works offline',url});return}}catch(e){if(e&&e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(url);$('store').textContent='Link copied'}catch{}};
if(window.claude||!/^https?:/.test(location.href))$('shareapp').classList.add('hide');
$('lsave').onclick=async()=>{const t=$('lt').value.trim();if(!t){$('lsmsg').textContent='Please enter a title.';return}
 const need=(($('lv').files[0]||{}).size||0)+((rblob||{}).size||0);
 if(need){try{const e=await navigator.storage.estimate(),free=Math.max(0,e.quota-e.usage);
  if(need>free*0.9){$('lsmsg').textContent='Not enough space: this needs '+fmt(need)+' but only about '+fmt(free)+' is available. Delete other items or free up phone storage.';return}}catch{}}
 try{await write('lessons',s=>s.add({title:t,kind:$('lk').value,text:$('ltx').value,video:$('lv').files[0]||null,audio:rblob||null,yt:null,added:Date.now()}));
  $('lt').value='';$('ltx').value='';$('lv').value='';$('la').value='';rset(null);$('rbtn').textContent='● Record your voice';$('lsmsg').textContent='Saved.';renderLessons();storage()}
 catch{$('lsmsg').textContent='Could not save: your device storage may be full.'}};
let rec=null,rchunks=[],rblob=null,rstream=null,rtimer=null,rurl=null;
function rset(b){rblob=b;if(rurl){URL.revokeObjectURL(rurl);rurl=null}
 if(b){rurl=URL.createObjectURL(b);$('rprev').src=rurl;$('rprev').classList.remove('hide')}
 else{$('rprev').removeAttribute('src');$('rprev').classList.add('hide')}}
$('rbtn').onclick=async()=>{
 if(rec&&rec.state==='recording'){rec.stop();return}
 if(!navigator.mediaDevices||!window.MediaRecorder){$('lsmsg').textContent='Recording is not supported here. Choose an audio file instead.';return}
 try{rstream=await navigator.mediaDevices.getUserMedia({audio:true})}
 catch{$('lsmsg').textContent='Microphone access was blocked. Allow it in your browser settings, or choose an audio file instead.';return}
 const mt=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(x=>MediaRecorder.isTypeSupported(x))||'';
 rec=new MediaRecorder(rstream,mt?{mimeType:mt}:undefined);rchunks=[];
 rec.ondataavailable=e=>{if(e.data.size)rchunks.push(e.data)};
 rec.onstop=()=>{clearInterval(rtimer);rstream.getTracks().forEach(x=>x.stop());
  rset(new Blob(rchunks,{type:rec.mimeType||mt||'audio/webm'}));
  $('rbtn').textContent='● Record again';$('rbtn').classList.remove('live');$('rtime').textContent=''};
 rec.start();let sec=0;$('lsmsg').textContent='';$('rbtn').textContent='■ Stop recording';$('rbtn').classList.add('live');$('rtime').textContent='0:00';
 rtimer=setInterval(()=>{sec++;$('rtime').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')},1000)};
$('la').onchange=e=>{const f=e.target.files[0];if(f)rset(f)};
$('ysave').onclick=async()=>{const yt=ytParse($('ylink').value);
 if(!yt){$('ysmsg').textContent='That does not look like a YouTube link. Copy it from the Share button in YouTube.';return}
 try{await write('lessons',s=>s.add({title:$('ytitle').value.trim()||'YouTube video',kind:'YouTube',text:$('ynote').value,video:null,yt,added:Date.now()}));
  $('ytitle').value='';$('ylink').value='';$('ynote').value='';$('ysmsg').textContent='Saved.';renderLessons()}
 catch{$('ysmsg').textContent='Could not save the video.'}};
$('yall').onclick=()=>{if(yts.length)playYT(0);else $('ymsg').textContent='Add a YouTube video first.'};
document.querySelectorAll('.sub button').forEach(b=>b.onclick=()=>{
 document.querySelectorAll('.sub button').forEach(x=>x.classList.toggle('on',x===b));
 $('convp').classList.toggle('hide',b.dataset.s!=='conv');$('ytp').classList.toggle('hide',b.dataset.s!=='yt')});
let VS={g:'female',rate:0.9,ve:'',va:''};
try{Object.assign(VS,JSON.parse(localStorage.getItem('voice'))||{})}catch{}
const vsave=()=>{try{localStorage.setItem('voice',JSON.stringify(VS))}catch{}};
const FEM=/\b(?:female|woman|zira|hazel|susan|samantha|victoria|karen|moira|tessa|fiona|serena|kate|allison|ava|joanna|salli|kendra|kimberly|ivy|amy|emma|nicole|hoda|salma|zariyah|fatima|mariam|laila|amina|sara|noura|libby|sonia|aria|jenny|natasha|clara|google us english)\b/i;
const MAL=/\b(?:male|david|mark|george|james|daniel|alex|fred|tom|richard|oliver|arthur|guy|ryan|brian|matthew|naayf|hamed|shakir|hamdan|ali|ismael|maged|tarik|rishi|thomas|eric|christopher)\b/i;
const gen=v=>/female/i.test(v.name)?'female':/\bmale\b/i.test(v.name)?'male':FEM.test(v.name)?'female':MAL.test(v.name)?'male':'';
const vlist=lg=>(window.speechSynthesis?speechSynthesis.getVoices():[]).filter(v=>v.lang.toLowerCase().replace('_','-').startsWith(lg));
function pick(lg,g){
 const vs=vlist(lg),sel=lg==='ar'?VS.va:VS.ve,chosen=sel&&vs.find(v=>v.voiceURI===sel);
 if(chosen)return{v:chosen,exact:true};
 const m=vs.filter(v=>gen(v)===g);
 if(m.length)return{v:m.find(v=>v.localService)||m[0],exact:true};
 const other=g==='female'?'male':'female',un=vs.filter(v=>gen(v)!==other);
 return{v:un.find(v=>v.default)||un[0]||vs[0]||null,exact:false}}
function speak(text,lg){
 const out=m=>{$('vmsg').textContent=m};
 if(!text)return;
 if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){out('This window cannot play voices. Open the app in Chrome or Safari, not inside a preview.');return}
 lg=lg||(/[\u0600-\u06FF]/.test(text)?'ar':'en');
 const{v,exact}=pick(lg,VS.g),name=lg==='ar'?'Arabic':'English',dl=lg==='ar'?'ar-SA':'en-GB';
 let started=false,tried=0;
 const go=useVoice=>{
  const u=new SpeechSynthesisUtterance(text);
  if(useVoice&&v){try{u.voice=v;u.lang=v.lang}catch{u.lang=dl}}else u.lang=dl;
  u.rate=VS.rate;u.volume=1;u.pitch=exact&&useVoice?1:(VS.g==='female'?1.3:0.7);
  u.onstart=()=>{started=true;out(!v?'No '+name+' voice found, so the default voice is used.':(!exact?(vlist(lg).some(x=>gen(x))?'This device has no '+VS.g+' '+name+' voice, so the pitch of the available voice is changed.':'This device does not label male and female voices, so the switch changes the pitch instead.'):''))};
  u.onerror=e=>{if(e.error==='canceled'||e.error==='interrupted')return;
   if(useVoice&&v&&!tried++){go(false);return}
   out('Could not play '+name+' speech ('+(e.error||'error')+'). Check the phone volume and that a text-to-speech engine with '+name+' is installed.')};
  try{speechSynthesis.cancel()}catch{}
  setTimeout(()=>{try{speechSynthesis.speak(u)}catch{out('Could not start the voice on this device.')}},60)};
 out('Speaking…');go(true);
 setTimeout(()=>{if(!started&&$('vmsg').textContent==='Speaking…')out('No sound started. Check the media volume, then install or turn on an '+name+' voice in the phone text-to-speech settings. If this page is inside a preview, open it in Chrome or Safari.')},3500)}
function fillVoices(){
 for(const[id,lg,key]of[['vedit','en','ve'],['vadit','ar','va']]){
  const vs=vlist(lg),auto=document.createElement('option');auto.value='';auto.textContent=vs.length?'Automatic':'No voice found';
  $(id).replaceChildren(auto,...vs.map(v=>{const o=document.createElement('option');o.value=v.voiceURI;o.textContent=v.name+' ('+v.lang+')'+(gen(v)?', '+gen(v):'');return o}));
  $(id).value=VS[key];if($(id).value!==VS[key])$(id).value=''}}
document.querySelectorAll('.seg button').forEach(b=>b.onclick=()=>{VS.g=b.dataset.g;vsave();document.querySelectorAll('.seg button').forEach(x=>x.classList.toggle('on',x===b))});
document.querySelectorAll('.seg button').forEach(x=>x.classList.toggle('on',x.dataset.g===VS.g));
$('vrate').value=VS.rate;$('vrate').oninput=e=>{VS.rate=+e.target.value;vsave()};
$('vedit').onchange=e=>{VS.ve=e.target.value;vsave()};$('vadit').onchange=e=>{VS.va=e.target.value;vsave()};
$('vten').onclick=()=>speak('Hello, how are you today?','en');
$('vtar').onclick=()=>speak('مرحبا، كيف حالك اليوم؟','ar');
if(window.speechSynthesis){speechSynthesis.onvoiceschanged=fillVoices;fillVoices();setTimeout(fillVoices,1500)}
let AUTO=true;try{AUTO=localStorage.getItem('auto')!=='0'}catch{}
$('auto').checked=AUTO;$('auto').onchange=e=>{AUTO=e.target.checked;try{localStorage.setItem('auto',AUTO?'1':'0')}catch{}};
$('persist').onclick=async()=>{try{const ok=await navigator.storage.persist();$('pmsg').textContent=ok?'Done. Your browser will not clear this data automatically.':'Your browser did not allow it. Adding the app to your home screen often helps.';storage()}catch{$('pmsg').textContent='This browser does not support it.'}};
$('lv').onchange=e=>{const f=e.target.files[0];$('lsmsg').textContent=f?f.name+', '+fmt(f.size):''};
const net=()=>{const on=navigator.onLine;$('status').textContent=on?'Online':'Offline';$('status').className='pill'+(on?'':' off')};
addEventListener('online',net);addEventListener('offline',net);net();
dirUI();
(async()=>{
 try{DB=await open()}catch{$('status').textContent='Storage is unavailable in this browser mode (private browsing?).';return}
 try{navigator.storage.persist&&navigator.storage.persist()}catch{}

 const SV=2;let sv=0;try{sv=+localStorage.getItem('seedv')||0}catch{}
 if(sv<SV){
  const bad=new Set(['Basics','Travel','Home','Shopping','Daily life','Leisure and sport','Health','Nature and weather','Celebrations']);
  const old=await all('words');
  await write('words',s=>old.forEach(w=>{if(bad.has(w.en))s.delete(w.id)}));
  const have=new Set((await all('words')).map(w=>norm(w.en)+'|'+norm(w.ar)));
  await addWords(SEED.filter(r=>!have.has(norm(r[0])+'|'+norm(r[1]))));
  try{localStorage.setItem('seedv',SV)}catch{}
 }
 await loadWords();await backfill();renderLessons();
})();
if('serviceWorker'in navigator&&location.protocol.startsWith('http')&&!window.claude)navigator.serviceWorker.register('sw.js').catch(()=>{});
