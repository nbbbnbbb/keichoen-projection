'use strict';
const $=s=>document.querySelector(s), defaults={bg:'#080d13',fg:'#dfe8e9',accent:'#a3d2ce',speed:.45,size:1,density:26,depth:.7,font:'serif',mode:'mixed',connections:true,writing:'vertical',motion:'fall-depth',depthMin:.05,depthMax:.95,focus:.42,dof:.55,blur:8};
let cfg={...defaults},data,nodes=[],activeTopic=null,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,projection=false,last=0,W=innerWidth,H=innerHeight,mouse={x:0,y:0},drift={x:0,y:0},opened=false,hovered=null,pool=[],nextID=0;
try{cfg={...defaults,...validate(JSON.parse(localStorage.getItem('keichoen-projection')||'{}'))}}catch{}
const presets={night:{bg:'#080d13',fg:'#dfe8e9',accent:'#a3d2ce'},paper:{bg:'#f2f2ed',fg:'#232c32',accent:'#476c6b'},gold:{bg:'#0e0d0b',fg:'#e3ddd1',accent:'#c8ae75'}};
function validate(v){if(!v||typeof v!=='object')return {};const out={};for(const k of ['bg','fg','accent'])if(/^#[\da-f]{6}$/i.test(v[k]))out[k]=v[k];for(const [k,a,b] of [['speed',0,2],['size',.6,1.8],['density',10,42],['depth',0,1],['depthMin',0,1],['depthMax',0,1],['focus',0,1],['dof',0,1],['blur',0,24]])if(Number.isFinite(+v[k]))out[k]=Math.max(a,Math.min(b,+v[k]));if(['serif','sans'].includes(v.font))out.font=v.font;if(['mixed','keywords','quotes'].includes(v.mode))out.mode=v.mode;if(['vertical','horizontal'].includes(v.writing))out.writing=v.writing;if(['fall','fall-depth','floor-rise','floor-fall'].includes(v.motion))out.motion=v.motion;if(typeof v.connections==='boolean')out.connections=v.connections;return out}
function apply(){document.body.dataset.writing=cfg.writing;for(const k of ['bg','fg','accent'])document.documentElement.style.setProperty('--'+k,cfg[k]);document.documentElement.style.setProperty('--font',cfg.font==='serif'?"'Yu Mincho','Hiragino Mincho ProN','Noto Serif CJK JP',serif":"system-ui,sans-serif");for(const k of Object.keys(defaults)){const e=$('#'+k);if(!e)continue;if(e.type==='checkbox')e.checked=cfg[k];else e.value=cfg[k];const o=$('#'+k+'Val');if(o)o.textContent=k==='density'?Math.round(cfg[k])+' 個':Number(cfg[k]).toFixed(2)}try{localStorage.setItem('keichoen-projection',JSON.stringify(cfg))}catch{}document.querySelector('meta[name=theme-color]').content=cfg.bg;}
function time(s){return String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')}
function toast(t){$('#toast').textContent=t;$('#toast').style.opacity=1;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').style.opacity=0,2200)}
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function openDialog(id){document.querySelectorAll('dialog[open]').forEach(d=>d.close());$(id).showModal();$(id).scrollTop=0;opened=true;}
for(const d of document.querySelectorAll('dialog')){d.querySelector('.close').onclick=()=>d.close();d.addEventListener('close',()=>{opened=!!document.querySelector('dialog[open]')});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}})}
function meta(s){return (s.part===1?'前編':'後編')+' '+time(s.start)+' · '+s.speaker+'（推定）'}
function marked(tag,text,term,cls){const e=el(tag,undefined,cls);let rest=text;if(!term||!text.includes(term)){e.textContent=text;return e}while(rest.includes(term)){const i=rest.indexOf(term);e.append(document.createTextNode(rest.slice(0,i)),el('mark',term));rest=rest.slice(i+term.length)}e.append(document.createTextNode(rest));return e}
function makeContext(s,highlight=false,term=''){const e=el('div',undefined,'context'+(highlight?' highlight':''));e.append(el('div',meta(s),'meta'),marked('p',s.text,highlight?term:''));if(s.uncertain)e.append(el('span','文字起こしに要確認箇所を含みます','muted'));return e}
function keywordExcerpt(text,term){const at=text.indexOf(term),start=Math.max(0,at-38),end=Math.min(text.length,at+term.length+75);return (start?'…':'')+text.slice(start,end)+(end<text.length?'…':'')}
function openKeyword(item){const s=data.segments.find(s=>s.id===item.id);if(!s||!item.anchor||!s.text.includes(item.anchor)){toast('該当箇所を確認できませんでした');return}showQuote({...item,text:keywordExcerpt(s.text,item.anchor),keyword:item.text})}
function topicTags(container,ids){const box=el('div',undefined,'related');for(const id of ids){const t=data.topics.find(t=>t.id===id);if(!t)continue;const b=el('button',t.label);b.onclick=()=>openTopic(id);box.append(b)}container.append(box)}
function showQuote(item){const i=data.segments.findIndex(s=>s.id===item.id);if(i<0)return;const s=data.segments[i],b=$('#detailBody');b.replaceChildren(el('div','FROM THE CONVERSATION','eyebrow'),el('span',item.keyword?'キーワード「'+item.keyword+'」の出典':'発言の抜粋','tag'),marked('div',item.text,item.anchor||item.text,'excerpt'),el('div',meta(s),'meta'));if(item.keyword&&item.keyword!==item.anchor)b.append(el('p','展示用キーワードに対応する原文：'+item.anchor,'muted'));topicTags(b,s.topics);b.append(el('h3','前後の対話'));for(let k=Math.max(0,i-1);k<=Math.min(data.segments.length-1,i+1);k++)if(data.segments[k].part===s.part)b.append(makeContext(data.segments[k],k===i,item.anchor||item.text));b.append(el('p','記録ID '+s.id+' · 自動文字起こし初稿','muted'));const a=el('a','配信ページを開く');a.href=s.part===1?'https://podcasters.spotify.com/pod/show/keichoen/episodes/18-e2kuk4a':'https://podcasters.spotify.com/pod/show/keichoen/episodes/18-e2kuk4m';a.target='_blank';a.rel='noopener';b.append(a);openDialog('#detail')}
function openTopic(id,word){const t=data.topics.find(x=>x.id===id);if(!t)return;const b=$('#detailBody');b.replaceChildren(el('div','A THREAD OF THOUGHT','eyebrow'),el('span','編集したキーワード／トピック','tag'),el('h2',word||t.label));const ss=data.segments.filter(s=>s.topics.includes(id)&&s.text.length>35);b.append(el('p',t.label+'に関連する '+ss.length+' 件の発言。発言を選ぶと前後の文脈が開きます。','muted'));const filter=el('button','このトピックを空間に映す');filter.onclick=()=>{setTopic(id);$('#detail').close()};b.append(filter);for(const s of ss){const btn=el('button',undefined,'listitem');btn.append(el('span',meta(s),'meta'),el('p',s.text.length>115?s.text.slice(0,115)+'…':s.text));btn.onclick=()=>showQuote({id:s.id,text:s.text});b.append(btn)}openDialog('#detail')}
function makePool(){const ts=activeTopic?data.topics.filter(t=>t.id===activeTopic):data.topics;const keys=data.keywords.filter(k=>ts.some(t=>t.id===k.topic));let quotes=data.quotes.filter(q=>!activeTopic||q.topics.includes(activeTopic)).map(q=>({...q,type:'quote'}));pool=cfg.mode==='keywords'?keys:cfg.mode==='quotes'?quotes:keys.concat(quotes);if(!pool.length)pool=keys;}
function setTopic(id){activeTopic=id;document.querySelectorAll('#topics button').forEach(b=>{b.classList.toggle('active',b.dataset.id===(id||''));b.setAttribute('aria-pressed',b.classList.contains('active'))});makePool();resetField();$('#status').textContent=id?data.topics.find(t=>t.id===id).label+' · 言葉を選んでひらく':'前編・後編 81分07秒 · 言葉を選んでひらく'}
function pick(except){const used=new Set(nodes.filter(n=>n!==except).map(n=>n.item.text));const choices=pool.filter(p=>!used.has(p.text));return (choices.length?choices:pool)[Math.floor(Math.random()*(choices.length||pool.length))]}
function renderWord(n){
 n.el.replaceChildren();n.el.className='word '+n.item.type;
 const wrap=el('span',undefined,'word-text');
 if(cfg.writing==='vertical'){
  const chars=Array.from(n.item.text),limit=W<700?15:19;
  for(let i=0;i<chars.length;){let end=Math.min(chars.length,i+limit);while(end<chars.length&&'、。，．！？）」』】ー'.includes(chars[end]))end++;wrap.append(el('span',chars.slice(i,end).join(''),'word-column'));i=end;}
 }else wrap.textContent=n.item.text;
 n.el.append(wrap);n.el.setAttribute('aria-label',(n.item.type==='quote'?'発言：':'キーワード：')+n.item.text);
 n.el.style.fontSize=((n.item.type==='keyword'?28:19)*cfg.size*(W<700?.78:1))+'px';
 n.el.onfocus=()=>{if(n.el.matches(':focus-visible'))hovered=n};n.el.onblur=()=>{if(hovered===n)hovered=null};n.el.onpointerenter=()=>{hovered=n};n.el.onpointerleave=()=>{if(hovered===n)hovered=null};n.el.onclick=()=>n.item.type==='quote'?showQuote(n.item):openKeyword(n.item);
 n.w=n.el.offsetWidth;n.h=n.el.offsetHeight;
}
function seedNode(n,initial=false){n.progress=initial?Math.random():0;n.x=(Math.random()-.5)*1.85;n.y=(Math.random()-.5)*1.7;n.depthBase=Math.random();n.direction=Math.random()<.5?-1:1;n.duration=35+Math.random()*30;}
function spawn(){const item=pick();if(!item)return;const n={el:el('button'),item,alpha:0};seedNode(n,true);$('#field').append(n.el);nodes.push(n);renderWord(n)}
function resetField(){hovered=null;nodes.forEach(n=>n.el.remove());nodes=[];for(let i=0;i<Math.min(cfg.density,pool.length);i++)spawn()}
function refreshWords(){nodes.forEach(renderWord)}
const canvas=$('#lines'),ctx=canvas.getContext('2d');
function resize(){W=innerWidth;H=innerHeight;const d=Math.min(devicePixelRatio,2);canvas.width=W*d;canvas.height=H*d;canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(d,0,0,d,0,0);refreshWords()}
resize();addEventListener('resize',resize);addEventListener('pointermove',e=>{mouse.x=e.clientX/W-.5;mouse.y=e.clientY/H-.5});
function frame(t){
 requestAnimationFrame(frame);const dt=Math.min((t-(last||t))/1000,.05);last=t;if(!data)return;
 const moving=!paused&&!opened&&!hovered&&!document.hidden;const pts=[],boxes=[];
 if(moving){drift.x+=(mouse.x-drift.x)*.035;drift.y+=(mouse.y-drift.y)*.035;}
 for(const n of nodes){
  if(moving)n.progress+=dt*cfg.speed/n.duration;
  if(n.progress>=1){seedNode(n);n.item=pick(n)||n.item;renderWord(n);n.alpha=0;}
  n.pose=wordPose(n,cfg,W,H,projection);
 }
 for(const n of [...nodes].sort((a,b)=>a.pose.z-b.pose.z)){
  const q=n.pose,x=q.x+drift.x*18*(1-q.z)*cfg.depth,y=q.y+drift.y*14*(1-q.z)*cfg.depth;
  const w=n.w*q.scale,h=n.h*q.scale,box={x:x-w/2,y:y-h/2,w,h};
  let alpha=q.opacity*edgeFade(box,W,H,projection?0:86,projection?H:H-150);
  if(!projection&&box.x<330&&box.x+box.w>25&&box.y<255&&box.y+box.h>100)alpha*=.12;
  const overlapped=boxes.some(b=>box.x<b.x+b.w+12&&box.x+box.w>b.x-12&&box.y<b.y+b.h+10&&box.y+box.h>b.y-10);
  if(overlapped)alpha=0;else if(alpha>.02)boxes.push(box);
  n.alpha+=(alpha-n.alpha)*Math.min(1,dt*7);
  n.el.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%) scale(${q.scale})`;
  n.el.style.zIndex=String(Math.round((1-q.z)*1000));n.el.style.opacity=n.alpha;n.el.style.filter=`blur(${q.blur}px)`;
  const selectable=!overlapped&&n.alpha>.1&&alpha>.02; n.el.style.pointerEvents=selectable?'auto':'none';n.el.tabIndex=selectable?0:-1;n.el.setAttribute('aria-hidden',String(!selectable));
  n.el.style.visibility=n.alpha<.008?'hidden':'visible';
  if(n.alpha>.15)pts.push({x,y,alpha:n.alpha,topic:n.item.topic||n.item.topics[0]});
 }
 ctx.clearRect(0,0,W,H);
 if(cfg.connections){ctx.strokeStyle=cfg.accent;ctx.lineWidth=.6;for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const a=pts[i],b=pts[j],d=Math.hypot(a.x-b.x,a.y-b.y);if(a.topic===b.topic&&d<320&&d>60){ctx.globalAlpha=.12*Math.min(a.alpha,b.alpha)*(1-d/400);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}ctx.globalAlpha=1}
}
function pause(){paused=!paused;$('#pauseBtn').textContent=paused?'▷ 再生':'Ⅱ 一時停止';$('#pauseBtn').setAttribute('aria-label',paused?'流れを再開':'流れを止める')}
function project(){projection=!projection;document.body.classList.toggle('projection',projection);document.querySelectorAll('.ui').forEach(e=>e.inert=projection);$('#restore').hidden=!projection;if(projection)toast('投影モード · P または右下で操作を表示')}
async function fullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else toast('このブラウザでは全画面表示に対応していません')}catch{toast('全画面表示を開始できませんでした')}}
$('#pauseBtn').onclick=pause;$('#projectBtn').onclick=project;$('#restore').onclick=project;$('#fullBtn').onclick=fullscreen;$('#aboutBtn').onclick=()=>openDialog('#about');$('#settingsBtn').onclick=()=>openDialog('#settings');
addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)||e.ctrlKey||e.metaKey)return;if(e.key==='Escape'){if(!opened&&projection)project();return}if(opened)return;if(e.code==='Space'){e.preventDefault();pause()}if(e.key.toLowerCase()==='p')project();if(e.key.toLowerCase()==='f')fullscreen()});
for(const k of Object.keys(defaults)){const e=$('#'+k);if(e)e.addEventListener('input',()=>{cfg[k]=e.type==='checkbox'?e.checked:e.type==='range'?+e.value:e.value;apply();if(k==='depthMin'&&cfg.depthMin>cfg.depthMax){cfg.depthMax=cfg.depthMin;apply()}if(k==='depthMax'&&cfg.depthMax<cfg.depthMin){cfg.depthMin=cfg.depthMax;apply()}if(k==='writing'||k==='size'||k==='font')refreshWords();if(k==='mode'||k==='density'||k==='motion'){makePool();resetField()}})}
for(const b of document.querySelectorAll('[data-preset]'))b.onclick=()=>{Object.assign(cfg,presets[b.dataset.preset]);apply()};$('#resetBtn').onclick=()=>{cfg={...defaults};apply();makePool();resetField()};$('#exportBtn').onclick=()=>{const a=el('a');const u=URL.createObjectURL(new Blob([JSON.stringify({version:2,...cfg},null,2)],{type:'application/json'}));a.href=u;a.download='keichoen-projection-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};$('#importFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const v=JSON.parse(await f.text());const clean=validate(v);if(!Object.keys(clean).length)throw Error();cfg={...cfg,...clean};apply();makePool();resetField();toast('設定を読み込みました')}catch{toast('有効な設定JSONを選んでください')}e.target.value=''};
apply();fetch('data.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{data=d;const all=el('button','すべて');all.dataset.id='';all.onclick=()=>setTopic(null);$('#topics').append(all);for(const t of data.topics){const b=el('button',t.label);b.dataset.id=t.id;b.onclick=()=>setTopic(t.id);$('#topics').append(b)}setTopic(null);if(paused)$('#pauseBtn').textContent='▷ 再生';requestAnimationFrame(frame)}).catch(()=>{$('#field').append(el('p','データを読み込めませんでした。ページを再読み込みしてください。','error'));$('#status').textContent='読み込みエラー'});
