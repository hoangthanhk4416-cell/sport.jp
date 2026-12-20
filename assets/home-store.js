/* TEAMSPIRIT virtual store. Each wall references the live, public catalog.
   The numbers are the four crop edges (in %) on the original product photo. */
(() => {
  const racks = [
    ['football', 'FOOTBALL', 'rail', [
      ['jp39',23.7,22.1,75.4,71.6], ['jp32',24.1,25.1,73.1,72.1],
      ['jp36',23,21.2,75.1,71.6], ['jp41',23,22,74.5,71.5],
      ['jp46',19.8,18.5,71.9,72.6], ['jp37',23.1,22,75.5,72.7], ['jp48',22,16.8,75.5,72.7]
    ]],
    ['basketball', 'BASKETBALL', 'locker', [
      ['bb-01-marine-blue',19.6,22.5,52,75.6], ['bb-03-sakura-circuit',18.6,22.4,53.2,75],
      ['bb-06-crimson-phoenix',18.5,22.1,54,73.6], ['bb-08-ember-orange',18.5,22.1,52.9,75.6],
      ['bb-05-forest-pinstripe',18.6,22.1,53,74.8], ['bb-10-voltage-lime',19.5,21.7,53,74.8]
    ]],
    ['badminton', 'BADMINTON', 'rail', [
      ['bd-02-crimson-rally',6.5,21.5,59.4,74.3], ['bd-05-rose-touch',7.8,21.9,62.1,76],
      ['bd-06-coral-sweep',6.4,21.8,62.8,77], ['bd-07-gold-smash',5.3,21.1,60,76.1],
      ['bd-03-orange-crosscourt',5.5,22.7,61.6,77], ['bd-08-lilac-match',7.1,23.4,60.1,77.3],
      ['bd-10-volt-feather',5.3,21,59.9,76.1]
    ]],
    ['kids', 'JUNIOR', 'locker', [
      ['jr-04-berry-ombre',19.7,20.3,79.2,76.3], ['jr-03-lime-diagonal',18.6,19.7,80.2,75],
      ['jr-05-cyan-sunburst',16.4,16.6,83,77.6], ['jr-10-prism-futsal',19.3,18.1,80.1,76.1],
      ['jr-12-violet-rally',18.7,19,80.5,78.1], ['jr-15-tropical-splash',17.2,16.7,81.9,78]
    ]]
  ]
  const icon = name => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' + ({
    prev: 'm14 5-7 7 7 7', next: 'm10 5 7 7-7 7', close: 'M5 5l14 14M19 5 5 19',
    go: 'M4 12h16m-7-7 7 7-7 7',
    plus: 'M12 5v14M5 12h14', minus: 'M5 12h14'
  })[name] + '"/></svg>'
  const wrap = (n, length) => (n % length + length) % length
  const shortName = p => p.name.match(/[［\[]([^\]］]+)/)?.[1] || p.name
  const hanger = '<span class="ts-hanger"><i></i></span>'
  function uniform([code,l,t,r,b]) {
    const path = code.startsWith('jp') ? 'teamspirit-jp-products/teamspirit-jp-new' + code.slice(2) : 'multisport/teamspirit-' + code
    return '<span class="ts-cut" data-ts-model="' + code + '" style="aspect-ratio:' + (r-l)*.8 + '/' + (b-t) + '"><img data-photo="/uploads/' + path + '.webp" alt="" draggable="false" decoding="async" style="left:' + -100*l/(r-l) + '%;top:' + -100*t/(b-t) + '%;width:' + 10000/(r-l) + '%;height:' + 10000/(b-t) + '%"></span>'
  }
  window.mountHomeStore = function (root, visibleProducts) {
    if (!root || root.dataset.ready || !visibleProducts) return
    const stage = root.querySelector('.ts-store-stage')
    const tabs = [...stage.querySelectorAll('.ts-store-tabs a')]
    const lookup = new Map(visibleProducts.map(p => [p.id,p]))
    const shop = racks.map(([slug,title,type,items], wall) => {
      const pieces = items.filter(([code]) => lookup.has('teamspirit-'+code))
      return {slug,title,type,wall,pieces,selected: type==='rail' ? Math.floor(pieces.length/2) : Math.min(1,pieces.length-1)}
    })
    if (shop.some(rack=> !rack.pieces.length)) return
    root.dataset.ready = 'true'
    stage.insertAdjacentHTML('afterbegin',
      '<div class="ts-store-viewport"><div class="ts-store-world"><div class="ts-store-ground"></div><div class="ts-store-ceiling"></div></div></div>' +
      '<div class="ts-store-id"><span></span><b></b></div><button class="ts-store-zoom" type="button"></button>' +
      '<div class="ts-store-select"><button type="button" aria-label="前のウェア">' + icon('prev') + '</button><button type="button" aria-live="polite"></button><button type="button" aria-label="次のウェア">' + icon('next') + '</button></div>')
    const camera = stage.querySelector('.ts-store-viewport')
    const world = camera.firstElementChild
    const zoom = stage.querySelector('.ts-store-zoom')
    const controls = stage.querySelector('.ts-store-select')
    const [prev, name, next] = controls.children
    let turn = 0, active = shop[0], closer = false, dragging, blockClick = false, ignoreHover = 0
    const product = idx => lookup.get('teamspirit-' + active.pieces[idx][0])
    const url = p => '/products/' + encodeURIComponent(p.seoSlug || p.id) + '/'
    const load = rack => rack.el.querySelectorAll('[data-photo]').forEach(img => {
      img.src = img.dataset.photo
      img.removeAttribute('data-photo')
    })
    const setCamera = () => {
      const w = stage.clientWidth, h = stage.clientHeight
      const perspective = Math.max(h*.80, Math.min(w*.45, h*1.07))
      stage.style.setProperty('--ts-lens', (closer ? perspective*1.18 : perspective) + 'px')
      zoom.innerHTML = icon(closer ? 'minus' : 'plus') + (closer ? '全体を見る' : '近くで見る')
      zoom.setAttribute('aria-pressed', String(closer))
      arrange(active)
    }
    function arrange(rack) {
      const {buttons,selected,type} = rack
      const count = buttons.length
      const width = stage.clientWidth
      const spread = Math.min(91,Math.max(0,(width-680)*.36))
      const center = (count - 1) / 2
      buttons.forEach((btn,i) => {
        const index = i - selected, most = index === 0
        btn.classList.toggle('ts-pick', most)
        if (type==='rail') {
          const x = index * 121 + Math.sign(index)*98
          const offset = (selected - center)*spread
          btn.style.setProperty('--ts-x', (x + offset) + 'px')
          btn.style.setProperty('--ts-tilt', Math.sign(index) * -62 + 'deg')
        }
      })
      if (type==='locker') {
        const dx = (selected % 3 - 1) * -236
        rack.rail.style.setProperty('--ts-shift', (width<650 ? dx : 0)+'px')
      }
      if (active!==rack) return
      name.textContent = shortName(product(selected))
      name.insertAdjacentHTML('beforeend', icon('plus'))
      name.setAttribute('aria-label', product(selected).name+'の詳細を表示')
    }
    function choose(idx) {
      active.selected = wrap(idx, active.pieces.length)
      arrange(active)
    }
    function rotate(to) {
      turn = to
      active = shop[wrap(turn,shop.length)]
      ignoreHover = performance.now()+630
      load(active)
      stage.querySelector('.ts-store-id span').textContent = '0'+(active.wall+1)+' / 04'
      stage.querySelector('.ts-store-id b').textContent = active.title
      shop.forEach((rack,i) => {
        const current = active === rack
        rack.el.inert = !current
        rack.el.setAttribute('aria-hidden', String(!current))
        if (current) tabs[i].setAttribute('aria-current','true')
        else tabs[i].removeAttribute('aria-current')
      })
      world.style.setProperty('--ts-turn', turn*90+'deg')
      arrange(active)
    }
    shop.forEach(rack => {
      const {slug,wall,type,pieces} = rack
      const wallElement = document.createElement('div')
      wallElement.className = 'ts-wall ts-wall-' + slug
      wallElement.style.setProperty('--ts-face', -90*wall+'deg')
      wallElement.innerHTML =
        '<div class="ts-store-sign" aria-hidden="true"><i></i>TEAMSPIRIT</div><div class="ts-store-display ts-display-' + type + '"></div>'
      const display = wallElement.lastElementChild
      rack.rail = display
      rack.el = wallElement
      rack.buttons = pieces.map((piece,index) => {
        const p = lookup.get('teamspirit-' + piece[0])
        const button = document.createElement('a')
        button.className = 'ts-piece'
        button.href = url(p)
        button.draggable = false
        button.setAttribute('aria-label',p.name)
        button.setAttribute('aria-haspopup','dialog')
        button.innerHTML = '<span class="ts-garment">' + hanger + uniform(piece) + '</span>'
        button.addEventListener('pointerenter', event => {
          if (event.pointerType!=='mouse' || dragging || active!==rack || performance.now()<ignoreHover || stage.clientWidth<930) return
          choose(index)
        })
        button.addEventListener('focus',()=>{ if (active===rack && !dragging && button.matches(':focus-visible')) choose(index) })
        button.addEventListener('click',event => {
          if (event.metaKey||event.ctrlKey||event.altKey||event.shiftKey) return
          event.preventDefault()
          if (active!==rack||blockClick) return
          choose(index)
          inspect()
        })
        display.append(button)
        return button
      })
      world.append(wallElement)
      arrange(rack)
      tabs[wall].addEventListener('click',event=>{
        if (event.metaKey||event.ctrlKey||event.altKey||event.shiftKey) return
        event.preventDefault()
        const delta = wrap(wall-active.wall,4)
        rotate(turn + (delta===3 ? -1 : delta))
      })
    })
    zoom.addEventListener('click',()=>{closer=!closer; setCamera()})
    prev.addEventListener('click',()=>choose(active.selected-1))
    next.addEventListener('click',()=>choose(active.selected+1))
    name.addEventListener('click',inspect)
    stage.addEventListener('keydown',e => {
      if (e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return
      e.preventDefault()
      const d = e.key==='ArrowLeft' ? -1 : 1
      if (tabs.includes(e.target)) {
        rotate(turn+d)
        tabs[active.wall].focus({preventScroll:true})
      } else {
        choose(active.selected+d)
        if (e.target.closest('.ts-piece')) active.buttons[active.selected].focus({preventScroll:true})
      }
    })
    camera.addEventListener('pointerdown',e=>{
      if (e.button!==0 || !e.isPrimary) return
      blockClick=false
      dragging={x:e.clientX,y:e.clientY,id:e.pointerId,delta:0}
    })
    camera.addEventListener('pointermove',e=>{
      if (e.pointerId!==dragging?.id) return
      const dx = dragging.x-e.clientX
      if (!dragging.delta && (Math.abs(dx)<7 || Math.abs(e.clientY-dragging.y)>Math.abs(dx))) return
      if (!dragging.delta) {
        camera.setPointerCapture(e.pointerId)
        world.classList.add('ts-turning')
      }
      dragging.delta=Math.max(-1,Math.min(1,dx/Math.min(480,stage.clientWidth*.68)))
      load(shop[wrap(turn+Math.sign(dx),4)])
      world.style.setProperty('--ts-turn', (turn+dragging.delta)*90+'deg')
    })
    const finish = event=>{
      if (event.pointerId!==dragging?.id) return
      const {delta}=dragging
      dragging=null
      world.classList.remove('ts-turning')
      if (delta) {
        blockClick=true
        setTimeout(()=>{blockClick=false},180)
        rotate(turn+(Math.abs(delta)>.19 && event.type!=='pointercancel' ? Math.sign(delta) : 0))
      }
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture']) camera.addEventListener(type,finish)
    camera.addEventListener('pointerleave',event=>{if(!dragging?.delta) finish(event)})
    function inspect() {
      const p=product(active.selected)
      const detail=document.createElement('div')
      detail.className='ts-store-inspect ts-wall-' + active.slug
      detail.setAttribute('role','dialog')
      detail.setAttribute('aria-label',p.name)
      detail.innerHTML =
        '<button type="button" class="ts-inspect-close" aria-label="閉じる">'+icon('close')+'</button>'+
        '<div class="ts-inspect-display"><div class="ts-garment">'+hanger+uniform(active.pieces[active.selected])+'</div></div>'+
        '<div class="ts-inspect-info"><span>'+active.title+'</span><h3></h3><p></p><a></a></div>'
      const close = detail.firstElementChild
      const info = detail.lastElementChild
      const link = info.querySelector('a')
      info.querySelector('h3').textContent=p.name.replace(/^TEAMSPIRIT\s*/,'')
      info.querySelector('p').textContent=p.orderByInquiry?'価格はお問い合わせください':p.setPrice?'上下セット '+p.setPrice:p.price||''
      link.href=url(p)
      link.innerHTML='商品ページを見る'+icon('go')
      const exit = () => {
        detail.remove()
        for (const child of stage.children) child.inert=false
        name.focus({preventScroll:true})
      }
      if (!p.orderByInquiry && p.price && typeof window.openProductOptions==='function') {
        const add=document.createElement('button')
        add.type='button'
        add.textContent='サイズ・数量を選択'
        add.addEventListener('click',()=>{exit();window.openProductOptions(p.id)})
        info.append(add)
      }
      for (const child of stage.children) child.inert=true
      stage.append(detail)
      load({el:detail})
      close.focus({preventScroll:true})
      close.addEventListener('click',exit)
      detail.addEventListener('keydown',event=>{
        event.stopPropagation()
        if (event.key==='Escape') exit()
      })
    }
    setCamera()
    rotate(0)
    if (window.ResizeObserver) {
      const resize = new ResizeObserver(() => {
        if (!root.isConnected) resize.disconnect()
        else setCamera()
      })
      resize.observe(stage)
    }
  }
})()
