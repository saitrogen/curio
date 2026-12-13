const $=s=>document.querySelector(s), I=icons
const topics={'All':[],Science:['Atom','#63d6bc'],Math:['Calculator','#9cafff'],History:['Landmark','#ffbd75'],Space:['Orbit','#c59aff'],Technology:['Cpu','#6acdfb'],Economics:['ChartNoAxesCombined','#a5dc8a'],Humanities:['BookOpen','#fea5bc'],'Life skills':['Lightbulb','#e6d86e']}
const views={Discover:'Compass',Shorts:'Clapperboard',Saved:'Bookmark',History:'History'}
const featured=['nasa','hO1tzmi1V5g','8jPQjjsBbIc','udFxKZRyQt4'].map(id=>lessons.findIndex(l=>l.id===id))
lessons.push(...shorts)
const duration=l=>l.min==null?'YouTube':l.min<1?Math.round(l.min*60)+' sec':Math.ceil(l.min)+' min'
const isShort=l=>l.short||(l.min!=null&&l.min<=3)
function safe(text){
 return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
}
const state=JSON.parse(localStorage.getItem('curio1')||'{"saved":[],"history":[],"passed":[]}')
let page='Discover',topic='All',slide=0,lengthFilter='all',progress='all'
const write=()=>localStorage.setItem('curio1',JSON.stringify(state))
const find=id=>lessons.find(l=>l.id===id)
const search=$('input'), player=$('#player'), filters=$('#filters')
$('#glass').innerHTML=I.Search
$('#random').innerHTML=I.Shuffle+'<span>Surprise me</span>'
const src=l=>l.local?'clips/'+l.id+'.jpg':l.imported?'https://i.ytimg.com/vi/'+l.id+'/hqdefault.jpg':'img/' +l.img+(['curve','network','phage'].includes(l.img)?'.svg':'.jpg')
function bookmark(l,big=false){
 const saved=state.saved.includes(l.id),label=saved?'Remove from saved':'Save video'
 return `<button data-save="${l.id}" class="${big?'secondary':'save'} ${saved?'marked':''}" aria-label="${label}" title="${label}">${I.Bookmark}${big?(saved?'Saved':'Save'):''}</button>`
}
function hero(l){
 return `${l.img==='hole'?'<img class="sky" src="img/galaxy.jpg" alt="">':''}<img class="art ${l.img}" src="${src(l)}" alt=""><div class="shade"></div>
 <div class="copy"><div class="kicker">${I.Sparkles}Featured pick</div><h1>${safe(l.title)}</h1>
 <div class="meta">${safe(l.channel)} · <span>${I.Clock3} ${duration(l)}</span></div>
 <div class="actions"><button class="primary" data-play="${l.id}">${I.Play} Watch now</button>${bookmark(l,true)}</div></div>
 <div class="dots">${featured.map((_,i)=>`<button aria-label="Featured video ${i+1}" data-slide="${i}" class="${slide===i?'active':''}"></button>`).join('')}</div>
 <div class="arrows"><button aria-label="Previous pick" data-slide="${(slide+featured.length-1)%featured.length}">${I.ChevronLeft}</button><button aria-label="Next pick" data-slide="${(slide+1)%featured.length}">${I.ChevronRight}</button></div>`
}
function card(l){
 const [icon,color]=topics[l.topic]
 return `<article><button class="card" data-play="${l.id}"><div class="thumb"><img src="${src(l)}" alt="" loading="lazy"><span class="time">${duration(l)}</span></div>
 <div class="info" style="color:${color}">${I[icon]} ${safe(l.topic)} ${state.passed.includes(l.id)?' · Quiz passed':''}</div><h3>${safe(l.title)}</h3><div class="channel">${safe(l.channel)}</div></button>${bookmark(l)}</article>`
}
function listing(){
 const list=page==='Shorts'?lessons.filter(isShort):page==='Discover'?lessons:state[page.toLowerCase()].map(find).filter(Boolean)
 return list.filter(l=>(topic==='All'||l.topic===topic)&&[l.title,l.channel,l.topic,l.goal].join(' ').toLowerCase().includes(search.value.trim().toLowerCase())&&
 (lengthFilter==='all'||(lengthFilter==='short'?l.min!=null&&l.min<10:l.min>=10))&&
 ({all:true,new:!state.history.includes(l.id),passed:state.passed.includes(l.id),todo:!!l.choices&&!state.passed.includes(l.id)})[progress])
}
function render(){
 $('nav').innerHTML=Object.entries(views).map(([p,i])=>`<button class="${p===page?'active':''}" data-page="${p}">${I[i]}${p}</button>`).join('')
 const count=Number(lengthFilter!=='all')+Number(progress!=='all')
 const home=page==='Discover'&&!search.value&&!count&&topic==='All'
 $('#hero').innerHTML=home?hero(lessons[featured[slide]]):''
 $('h2').textContent=search.value?'Search results':({Discover:'Explore videos',Shorts:'Shorts',Saved:'Saved videos',History:'Watch history'})[page]
 $('#filter').innerHTML=I.SlidersHorizontal+'Filters'+(count?' ('+count+')':'')
 $('#topics').innerHTML=Object.entries(topics).map(([t,[i]])=>`<button data-topic="${safe(t)}" class="${topic===t?'active':''}">${I[i]||''}${safe(t)}</button>`).join('')
 $('#shortIntro').hidden=page!=='Shorts'
 document.body.classList.toggle('shorts',page==='Shorts')
 let results=listing()
 $('#random').disabled=!results.length
 $('#grid').innerHTML=results.filter(l=>!home||l!==lessons[featured[slide]]).map(card).join('')||`<div class="empty">${count||search.value||topic!=='All'?'No videos match these filters.':page==='Saved'?'Use the bookmark to save a video here.':'Videos you open will appear here.'}<button class="secondary" data-page="Discover">Explore all videos</button></div>`
}
function openLesson(id){
 const l=find(id)
 state.history=[id,...state.history.filter(v=>v!==id)]
 write()
 const order=[0,1,2]
 for(let i=2;i>0;i--){let j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 const sequence=page==='Shorts'?listing():[]
 const index=sequence.indexOf(l)
 const controls=index<0?'':`<div class="sequence"><button data-play="${sequence[index-1]?.id||''}" ${index===0?'disabled':''}>${I.ChevronLeft} Previous</button><span>${index+1} of ${sequence.length}</span><button data-play="${sequence[index+1]?.id||''}" ${index===sequence.length-1?'disabled':''}>Next ${I.ChevronRight}</button></div>`
 player.innerHTML=`<div class="row"><div class="kicker">${safe(l.topic)} · ${duration(l)}</div><button class="round" aria-label="Close lesson" data-close>${I.X}</button></div>
 ${l.local?`<video controls playsinline autoplay muted src="clips/${id}.webm"></video>`:id==='nasa' ? '<video controls playsinline autoplay muted src="black-hole.webm"><track kind="captions" src="disk.vtt" srclang="en" label="English" default></video>' : `<iframe title="${safe(l.title)}" src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`}
 ${controls}<h2>${safe(l.title)}</h2><p>${safe(l.channel)}</p><div class="row"><div id="saveSlot">${bookmark(l,true)}</div>${l.local?'':id==='nasa'?'<a href="https://svs.gsfc.nasa.gov/13326/" target="_blank" rel="noopener">NASA Goddard / Jeremy Schnittman ↗</a>':`<a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Open on YouTube ${I.ArrowUpRight}</a>`}</div>
 ${l.imported?'<div class="quiz"><h3>Think it through</h3><p>What is one idea you could explain to a friend? Give an example in your own words.</p></div>':`<p>${l.goal}</p><div class="quiz"><div class="info">${I.Lightbulb} Quick check ${state.passed.includes(id)?'· Passed':''}</div><h3>${l.q}</h3>${order.map(i=>`<button data-answer="${i}">${l.choices[i]}</button>`).join('')}<p aria-live="polite"></p></div>`}`
 player.dataset.id=id
 if(!player.open)player.showModal()
 player.scrollTop=0
}
player.onclose=()=>{player.innerHTML="";render()}
$('#filter').onclick=()=>{$('#length').value=lengthFilter;$('#progress').value=progress;filters.returnValue='close';filters.showModal()}
filters.onclose=()=>{
 if(filters.returnValue==='close')return
 lengthFilter=filters.returnValue==='reset'?'all':$('#length').value
 progress=filters.returnValue==='reset'?'all':$('#progress').value
 render()
}
$('#random').onclick=()=>{const list=listing();openLesson(list[Math.floor(Math.random()*list.length)].id)}
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 if(d.page){page=d.page;topic='All';search.value='';progress=lengthFilter='all';slide=0;window.scrollTo(0,0)}
 else if(d.topic)topic=d.topic
 else if(d.slide!=null)slide=Number(d.slide)
 else if(d.play)return openLesson(d.play)
 else if(d.close!=null)return player.close()
 else if(d.save){
  state.saved=state.saved.includes(d.save)?state.saved.filter(v=>v!==d.save):[d.save,...state.saved]
  write()
  if(player.open)$('#saveSlot').innerHTML=bookmark(find(d.save),true)
 }else if(d.answer!=null){
  const l=find(player.dataset.id),correct=d.answer==='0'
  b.className=correct?'correct':'wrong'
  $('.quiz p').textContent=correct?'Correct! '+l.why:'Try again. '+l.goal
  if(correct){
   if(!state.passed.includes(l.id))state.passed.push(l.id)
   write()
   document.querySelectorAll('.quiz button').forEach(btn=>btn.disabled=true)
  }
  $('.quiz p').scrollIntoView({block:'nearest'})
  return
 }else return
 render()
})
search.oninput=render
document.onkeydown=e=>{if(e.key==='/'&&!$('dialog[open]')&&document.activeElement!==search){e.preventDefault();search.focus()}}
render()

$('#grid').addEventListener('error',event=>{
 const img=event.target
 if(img.tagName==='IMG'&&img.src.startsWith('https://i.ytimg.com/'))img.src='img/study.jpg'
},true)
async function loadImports(){
 try{
  const response=await fetch('imports.json',{cache:'no-cache'})
  if(!response.ok)throw Error()
  const rows=await response.json()
  const seen=new Set(lessons.map(l=>l.id))
  for(const row of rows){
   if(!row||typeof row.id!=='string'||!/^[a-zA-Z0-9_-]{11}$/.test(row.id)||seen.has(row.id))continue
   if(typeof row.title!=='string'||typeof row.channel!=='string')continue
   let label=typeof row.topic==='string'?row.topic.trim():''
   if(!label||label==='All'||label in Object.prototype||label.length>80)label='Other'
   if(!Object.hasOwn(topics,label))topics[label]=['BookOpen','#ffc584']
   const min=Number.isInteger(row.seconds)&&row.seconds>0?row.seconds/60:null
   lessons.push({id:row.id,title:row.title,channel:row.channel,topic:label,min,short:row.short===true,imported:true,goal:''})
   seen.add(row.id)
  }
  if(rows.length)render()
 }catch{$('#notice').textContent='Could not load imported lessons. The built-in catalog is still available.'}
}
loadImports()
