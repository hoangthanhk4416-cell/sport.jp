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
    // Prepare the room in idle time, or sooner if the visitor jumps to it.
    let observer, resize, idle
    const cancelPending = () => {
      observer?.disconnect()
      if (idle != null) window.cancelIdleCallback(idle)
      root.removeEventListener('focusin', start)
    }
    const start = () => {
      cancelPending()
      if (!root.isConnected || root.dataset.ready) return
      root.dataset.ready = 'true'
      delete root.dataset.pending
      resize = buildStore(stage, tabs, lookup, shop)
    }
    if (window.IntersectionObserver) {
      root.dataset.pending = 'true'
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) start()
      }, {rootMargin: '1000px 0px'})
      observer.observe(root)
      if (window.requestIdleCallback) idle = window.requestIdleCallback(start)
      root.addEventListener('focusin', start, {once: true})
    } else start()
    return () => {
      cancelPending()
      resize?.disconnect()
    }
  }
  function buildStore(stage, tabs, lookup, shop) {
    let width = stage.clientWidth, height = stage.clientHeight
    stage.insertAdjacentHTML('afterbegin',
      '<div class="ts-store-viewport"><div class="ts-store-world"><div class="ts-store-ground"></div><div class="ts-store-ceiling"></div></div></div>' +
      '<div class="ts-store-id"><span></span><b></b></div><button class="ts-store-zoom" type="button"></button>' +
      '<div class="ts-store-select"><button type="button" aria-label="前のウェア">' + icon('prev') + '</button><button type="button" aria-live="polite"></button><button type="button" aria-label="次のウェア">' + icon('next') + '</button></div>')
    const world = stage.querySelector('.ts-store-world')
    const zoom = stage.querySelector('.ts-store-zoom')
    const controls = stage.querySelector('.ts-store-select')
    const [prev, name, next] = controls.children
    let turn = 0, active = shop[0], closer = false, ignoreHover = 0
    let dragging = null, blockClick = false, viewer
    const reduced = matchMedia('(prefers-reduced-motion:reduce)')
    const product = idx => lookup.get('teamspirit-' + active.pieces[idx][0])
    const url = p => '/products/' + encodeURIComponent(p.seoSlug || p.id) + '/'
    const load = rack => rack.el.querySelectorAll('[data-photo]').forEach(img => {
      if (rack === shop[0]) img.loading = 'lazy'
      img.src = img.dataset.photo
      img.removeAttribute('data-photo')
    })
    const setCamera = () => {
      const w = width, h = height
      if (!w || !h) return
      const perspective = Math.max(h*.80, Math.min(w*.45, h*1.07))
      stage.style.setProperty('--ts-lens', (closer ? perspective*1.18 : perspective) + 'px')
      // Fit all three columns between the edges of the unzoomed viewport.
      // Compress the gaps first, then scale the cabinet on narrow phones.
      const available = (w - 12) * 730 / perspective
      const cabinet = closer ? 746 : Math.max(642, Math.min(746, available))
      stage.style.setProperty('--ts-locker-width', cabinet + 'px')
      stage.style.setProperty('--ts-locker-scale', closer ? 1 : Math.min(1, available / cabinet))
      zoom.innerHTML = icon(closer ? 'minus' : 'plus') + (closer ? '全体を見る' : '近くで見る')
      zoom.setAttribute('aria-pressed', String(closer))
      arrange(active)
    }
    function arrange(rack) {
      const {buttons,selected,type} = rack
      const count = buttons.length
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
        rack.rail.style.setProperty('--ts-shift', (closer && width<650 ? dx : 0)+'px')
      }
      if (active!==rack) return
      name.textContent = shortName(product(selected))
      name.insertAdjacentHTML('beforeend', icon('plus'))
      name.setAttribute('aria-label', product(selected).name+'の詳細を表示')
    }
    function choose(idx) {
      const next = wrap(idx, active.pieces.length)
      if (next === active.selected) return
      active.selected = next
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
          if (event.pointerType!=='mouse' || dragging || active!==rack || performance.now()<ignoreHover || width<930) return
          choose(index)
        })
        button.addEventListener('focus',()=>{ if (active===rack && !dragging && button.matches(':focus-visible')) choose(index) })
        button.addEventListener('click',event => {
          if (event.metaKey||event.ctrlKey||event.altKey||event.shiftKey) return
          event.preventDefault()
          if (active!==rack) return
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
    // The entire stage accepts a swipe, including the links and the control bar.
    // Keep ordinary taps on their original targets until movement is horizontal.
    stage.addEventListener('dragstart', event => event.preventDefault())
    stage.addEventListener('click', event => {
      if (!blockClick || event.detail === 0) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }, true)
    stage.addEventListener('pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return
      blockClick = false
      dragging = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        distance: viewer ? viewer.display.clientWidth * viewer.travel : Math.min(480, stage.clientWidth * .68),
        detail: viewer
      }
    })
    stage.addEventListener('pointermove', event => {
      if (event.pointerId !== dragging?.id) return
      const dx = dragging.x - event.clientX
      if (!blockClick) {
        const dy = dragging.y - event.clientY
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return
        if (Math.abs(dy) >= Math.abs(dx)) {
          dragging = null
          return
        }
        stage.setPointerCapture(event.pointerId)
        blockClick = true
        if (!dragging.detail) world.classList.add('ts-turning')
      }
      if (reduced.matches) return
      const progress = Math.max(-1, Math.min(1, dx / dragging.distance))
      if (dragging.detail) return dragging.detail.preview(progress)
      const direction = Math.sign(progress)
      if (direction && dragging.direction !== direction) load(shop[wrap(turn + direction, shop.length)])
      dragging.direction = direction
      world.style.setProperty('--ts-turn', (turn + progress) * 90 + 'deg')
    })
    function finish(event) {
      if (event.pointerId !== dragging?.id) return
      // Transferring implicit touch capture from the shirt fires a bubbling
      // lostpointercapture on that child. Only the stage can end this drag.
      if (event.type === 'lostpointercapture' && event.target !== stage) return
      const {x, detail, distance} = dragging
      dragging = null
      if (!blockClick) return
      world.classList.remove('ts-turning')
      const dx = x - event.clientX
      const threshold = Math.min(48, Math.max(28, distance * .12))
      const step = event.type === 'pointerup' && Math.abs(dx) >= threshold ? Math.sign(dx) : 0
      if (detail) {
        if (detail === viewer) detail.move(step)
      } else {
        rotate(turn + step)
      }
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type, finish)
    stage.addEventListener('pointerleave', event => {
      if (!blockClick && event.pointerType === 'mouse') finish(event)
    })
    function inspect() {
      const detail=document.createElement('div')
      detail.className='ts-store-inspect ts-wall-' + active.slug
      detail.setAttribute('role','dialog')
      detail.innerHTML =
        '<button type="button" class="ts-inspect-close" aria-label="閉じる">'+icon('close')+'</button>'+
        '<div class="ts-inspect-display"><div class="ts-garment"></div>'+
        '<button type="button" class="ts-inspect-prev" aria-label="前のウェア">'+icon('prev')+'</button>'+
        '<button type="button" class="ts-inspect-next" aria-label="次のウェア">'+icon('next')+'</button></div>'+
        '<div class="ts-inspect-info"><span>'+active.title+'</span><h3 aria-live="polite"></h3><p></p><a></a></div>'
      const close = detail.firstElementChild
      const info = detail.lastElementChild
      const link = info.querySelector('a')
      link.innerHTML='商品ページを見る'+icon('go')
      const exit = () => {
        viewer = null
        detail.remove()
        for (const child of stage.children) child.inert=false
        name.focus({preventScroll:true})
      }
      const add = document.createElement('button')
      add.type = 'button'
      add.textContent = 'サイズ・数量を選択'
      add.addEventListener('click', () => {
        exit()
        window.openProductOptions(product(active.selected).id)
      })
      info.append(add)
      // Slide a second hanger into the same space during the gesture.
      const display = detail.querySelector('.ts-inspect-display')
      const travel = width < 650 ? .55 : .76
      let shirt = display.querySelector('.ts-garment'), neighbor, side
      function place(el, offset, animate = false, remove = false) {
        const start = {transform:el.style.transform, opacity:el.style.opacity}
        const away = Math.min(1,Math.abs(offset))
        el.style.transform = 'translateX(' + offset*travel*100 + '%) scale(' + (1 - away*.35) + ')'
        el.style.opacity = 1 - away*away
        if (animate && el.animate && !reduced.matches) {
          const motion = el.animate([start,{transform:el.style.transform,opacity:el.style.opacity}],
            {duration:320,easing:'cubic-bezier(.22,.8,.24,1)'})
          if (remove) motion.onfinish = () => el.remove()
        } else if (remove) el.remove()
      }
      function prepare(dir) {
        if (!dir || dir === side) return
        side = dir
        neighbor?.remove()
        neighbor = shirt.cloneNode(false)
        neighbor.innerHTML = hanger + uniform(active.pieces[wrap(active.selected + dir,active.pieces.length)])
        load({el:neighbor})
        place(neighbor,dir)
        display.prepend(neighbor)
      }
      function preview(progress) {
        prepare(Math.sign(progress))
        place(shirt,-progress)
        if (neighbor) place(neighbor,side-progress)
      }
      function showItem() {
        const p = product(active.selected)
        detail.setAttribute('aria-label', p.name)
        info.querySelector('h3').textContent = p.name.replace(/^TEAMSPIRIT\s*/, '')
        info.querySelector('p').textContent = p.orderByInquiry ? '価格はお問い合わせください' : p.setPrice ? '上下セット ' + p.setPrice : p.price || ''
        link.href = url(p)
        add.hidden = p.orderByInquiry || !p.price || typeof window.openProductOptions !== 'function'
        load({el:detail})
      }
      function move(step) {
        if (step) {
          prepare(step)
          place(shirt,-step,true,true)
          shirt = neighbor
          choose(active.selected + step)
          showItem()
        } else if (neighbor) place(neighbor,side,true,true)
        place(shirt,0,true)
        side = neighbor = null
      }
      viewer = {display,travel,preview,move}
      shirt.innerHTML = hanger + uniform(active.pieces[active.selected])
      place(shirt,0)
      detail.querySelector('.ts-inspect-prev').addEventListener('click', () => move(-1))
      detail.querySelector('.ts-inspect-next').addEventListener('click', () => move(1))
      showItem()
      for (const child of stage.children) child.inert=true
      stage.append(detail)
      close.focus({preventScroll:true})
      close.addEventListener('click',exit)
      detail.addEventListener('keydown',event=>{
        event.stopPropagation()
        if (event.key==='Escape') exit()
        if (event.key==='ArrowLeft' || event.key==='ArrowRight') {
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }
      })
    }
    setCamera()
    rotate(0)
    if (window.ResizeObserver) {
      const resize = new ResizeObserver(() => {
        const w = stage.clientWidth, h = stage.clientHeight
        if (width === w && height === h) return
        width = w
        height = h
        setCamera()
      })
      resize.observe(stage)
      return resize
    }
  }
})()
