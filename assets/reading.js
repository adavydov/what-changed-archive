(()=>{
 const $=(s,root=document)=>root.querySelector(s)
 const all=(s,root=document)=>Array.from(root.querySelectorAll(s))
 const norm=x=>String(x).toLocaleLowerCase('ru').replaceAll('ё','е')
 const words=q=>norm(q).trim().split(/\s+/).filter(Boolean)
 const match=(s,q)=>q.every(w=>norm(s).includes(w))
 function node(tag,text,cls,url){
   const el=document.createElement(tag);el.textContent=text
   if(cls)el.className=cls
   if(url)el.href=url
   return el
 }
 const cards=all('.summary-card')
 if(location.protocol!=='file:'&&cards.length){
   const key='wc-return:'+location.pathname
   document.addEventListener('click',e=>{
     const link=e.target.closest('a.proof-link,.summary-card a')
     if(!link)return
     try{sessionStorage.setItem(key,JSON.stringify({href:link.getAttribute('href'),top:scrollY,q:$('#week-filter')?.value,opened:cards.filter(c=>!c.classList.contains('compact')).map(c=>c.id),proofs:all('.proofs details').map(d=>d.open)}))}catch{}
   })
   addEventListener('pageshow',e=>{
     if(e.persisted||performance.getEntriesByType('navigation')[0]?.type!=='back_forward')return
     try{
       const state=JSON.parse(sessionStorage.getItem(key));if(!state)return
       const input=$('#week-filter')
       if(input){input.value=state.q||'';input.dispatchEvent(new Event('input'))}
       cards.forEach(c=>expand(c,state.opened.includes(c.id)))
       all('.proofs details').forEach((d,i)=>d.open=state.proofs[i])
       requestAnimationFrame(()=>scrollTo(0,state.top))
     }catch{}
   })
 }
 function expand(card,on){
   const btn=$('.toggle',card)
   if(!btn)return
   btn.setAttribute('aria-expanded',on)
   btn.textContent=on?'Свернуть':'Коротко о материале'
   card.classList.toggle('compact',!on)
 }
 for(const card of cards){
   const btn=node('button','','toggle');btn.type='button'
   const parts=all(':scope > p,:scope > ul',card)
   parts.forEach((v,i)=>v.id=card.id+'-p'+i)
   btn.setAttribute('aria-controls',parts.map(v=>v.id).join(' '))
   btn.onclick=()=>expand(card,card.classList.contains('compact'))
   $('h3',card).after(btn);expand(card,false)
 }
 const toggle=$('#all-cards')
 if(toggle){
    toggle.hidden=false
    toggle.onclick=()=>{
      const on=cards.some(c=>c.classList.contains('compact'))
      cards.forEach(c=>expand(c,on))
      toggle.textContent=on?'Свернуть все карточки':'Раскрыть все карточки'
    }
 }
 function reveal(){
    const dest=document.getElementById(location.hash.slice(1));if(!dest)return
    if(dest.matches('.summary-card')){
       const box=$('#week-filter')
       if(box&&dest.hidden){box.value='';box.dispatchEvent(new Event('input'))}
       expand(dest,true)
    }
    const detail=dest.closest('details');if(detail)detail.open=true
 }
 addEventListener('hashchange',reveal);reveal()
 for(const box of all('[data-list-filter]')){
    box.oninput=()=>{
       const q=words(box.value);let n=0
       for(const entry of all('[data-search]')){
          entry.hidden=!match(entry.dataset.search,q)
          if(!entry.hidden)n++
       }
       for(const group of all('section[id^="topic-"]'))group.hidden=!$('.summary-card:not([hidden])',group)
       const s=$('#list-status')
       if(s)s.textContent=q.length?'Найдено материалов — '+n:''
       const more=$('#more-weeks')
       if(more&&location.protocol!=='file:')more.href='/what-changed-archive/?q='+encodeURIComponent(box.value.trim())+'#archive-search'
    }
 }
 const input=$('#archive-search');if(!input)return
 const results=$('#search-results'),normal=$('#normal-index')
 let serial=0,timer,limit=15
 const cache=new Map()
 function load(name){
    if(!cache.has(name))cache.set(name,fetch('/what-changed-archive/'+name+'.json').then(r=>{
      if(!r.ok)throw Error('load')
      return r.json()
    }).catch(e=>{cache.delete(name);throw e}))
    return cache.get(name)
 }
 function render(rows,q,loading){
    results.replaceChildren()
    const heading=node('p',loading?'Ищем в полных текстах…':rows.length?'Найдено — '+rows.length:'Ничего не найдено. Попробуйте другое название.','count')
    heading.setAttribute('role','status');results.append(heading)
    let lastGroup=''
    for(const r of rows.slice(0,limit)){
       const group=r.url.includes('/texts/')?'Материалы':'Обзоры и выпуски'
       if(group!==lastGroup){results.append(node('h2',group));lastGroup=group}
       const el=node('article','','card')
       el.append(node('div',r.date+' · '+r.source,'meta'),node('a',r.title,'entry-title',r.url+(r.anchor?'#'+r.anchor:'')))
       if(r.snippet){
         const pos=Math.max(...q.map(w=>norm(r.snippet).indexOf(w)))
         const start=Math.max(0,pos-60)
         el.append(node('p',(start?'…':'')+r.snippet.slice(start,start+195)+(r.snippet.length>start+195?'…':'')))
       }
       if(r.anchor)el.append(node('a','К разделу «'+r.heading+'»','go',r.url+'#'+r.anchor))
       for(const l of r.originals||[])el.append(node('a','Оригинал · '+l.title+' ↗','original-link',l.url))
       results.append(el)
    }
    if(rows.length>limit){
      const more=node('button','Показать ещё')
      more.onclick=()=>{limit+=15;render(rows,q,loading)}
      results.append(more)
    }
 }
 function rank(rows,q,full){
   const list=[]
   for(const r of rows){
      const meta=[r.title,r.author,r.source,r.date,r.keywords].join(' ')
      const body=full?.[r.url]||[]
      const rem=q.filter(w=>!norm(meta).includes(w))
      const passage=body.find(s=>match(s.text,rem.length?rem:q))
      if(rem.length&&!passage&&!match(body.map(x=>x.text).join(' '),rem))continue
      const segment=passage||body.find(x=>rem.some(w=>norm(x.text).includes(w)))
      const score=(r.url.includes('/texts/')?100:0)+(match(r.title,q)?50:match(r.source+' '+r.author,q)?35:segment?25:10)
      list.push({...r,score,anchor:segment?.anchor,heading:segment?.heading,snippet:segment?.text||(match(r.keywords,q)?r.keywords:'')})
   }
   return list.sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date))
 }
 input.oninput=()=>{
    const id=++serial,q=words(input.value)
    clearTimeout(timer);limit=15;results.replaceChildren();normal.hidden=!!q.length;results.hidden=!q.length
    if(!q.length)return
    timer=setTimeout(async()=>{
      let rows
      try{
        rows=await load('search');if(id!==serial)return
        render(rank(rows,q),q,true)
        const full=await load('passages');if(id!==serial)return
        render(rank(rows,q,full),q,false)
      }catch{
        if(id!==serial)return
        if(rows)render(rank(rows,q),q,false)
        results.prepend(node('p','Часть поиска недоступна. Повторите запрос.'))
        normal.hidden=false
      }
    },120)
 }
 const q=new URLSearchParams(location.search).get('q')
 if(q){input.value=q;input.dispatchEvent(new Event('input'))}
})()
