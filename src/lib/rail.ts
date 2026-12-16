import { useEffect, useRef } from 'react'

/**
 * Cinta continua que avanza sola y que también se puede arrastrar con el mouse o deslizar con el dedo.
 * El riel debe tener dos grupos idénticos (el segundo con aria-hidden) para que el bucle no tenga cortes.
 * - `secondsPerItem`: cuánto tarda en pasar cada tarjeta (más bajo = más rápido).
 * - Se pausa al pasar el cursor o con el foco del teclado; arrastrar no dispara clics.
 * - Con "reducir movimiento" no avanza sola, pero se puede arrastrar.
 */
export function useAutoRail<T extends HTMLElement = HTMLDivElement, R extends HTMLElement = HTMLDivElement>(items: number, secondsPerItem: number, enabled = true) {
  const track = useRef<T>(null)
  const rail = useRef<R>(null)

  useEffect(() => {
    const tr = track.current, rl = rail.current
    if (!enabled || !tr || !rl) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let x = 0, w = 0, last = performance.now(), raf = 0
    let hover = false, focus = false, down = false, dragged = false
    let startX = 0, startY = 0, startOff = 0, pid = -1, vel = 0, lastMove = 0, lastPx = 0, decided = false, horiz = false

    const measure = () => { w = rl.scrollWidth / 2 }
    const wrap = () => { if (w > 0) { while (x <= -w) x += w; while (x > 0) x -= w } }
    const paint = () => { rl.style.transform = `translate3d(${x}px,0,0)` }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      if (!down) {
        if (Math.abs(vel) > 5) { x += vel * dt; vel *= Math.pow(0.04, dt) } // inercia al soltar
        else if (!reduce && !hover && !focus && w > 0) { vel = 0; x -= (w / Math.max(1, items * secondsPerItem)) * dt }
      }
      wrap(); paint()
      raf = requestAnimationFrame(tick)
    }

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      down = true; dragged = false; decided = e.pointerType === 'mouse'; horiz = decided
      startX = lastPx = e.clientX; startY = e.clientY; startOff = x; pid = e.pointerId; vel = 0; lastMove = performance.now()
    }
    const onMove = (e: PointerEvent) => {
      if (!down || e.pointerId !== pid) return
      const dx = e.clientX - startX, dy = e.clientY - startY
      if (!decided && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) { decided = true; horiz = Math.abs(dx) > Math.abs(dy) }
      if (decided && !horiz) { down = false; return } // gesto vertical: dejar que la página haga scroll
      if (!dragged && Math.abs(dx) > 5) { dragged = true; tr.classList.add('is-dragging'); try { tr.setPointerCapture(pid) } catch { /* sin captura */ } }
      if (!dragged) return
      const now = performance.now(), dtm = Math.max(1, now - lastMove)
      vel = 0.8 * vel + 0.2 * ((e.clientX - lastPx) / dtm) * 1000
      lastPx = e.clientX; lastMove = now
      x = startOff + dx; wrap(); paint()
    }
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pid) return
      if (performance.now() - lastMove > 120) vel = 0
      vel = Math.max(-2400, Math.min(2400, vel))
      down = false; tr.classList.remove('is-dragging')
      try { tr.releasePointerCapture(pid) } catch { /* sin captura */ }
    }
    // Un arrastre no debe abrir "Saber más" ni voltear la tarjeta.
    const onClick = (e: MouseEvent) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false } }
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault(); vel = 0; x -= e.deltaX; wrap(); paint()
    }
    const onEnter = (e: PointerEvent) => { if (e.pointerType === 'mouse') hover = true }
    const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') hover = false }
    const onFocusIn = () => { focus = true }
    const onFocusOut = (e: FocusEvent) => { if (!tr.contains(e.relatedTarget as Node)) focus = false }
    const noDrag = (e: DragEvent) => e.preventDefault()

    measure()
    const ro = new ResizeObserver(measure); ro.observe(rl)
    tr.addEventListener('pointerdown', onDown)
    tr.addEventListener('pointermove', onMove)
    tr.addEventListener('pointerup', onUp)
    tr.addEventListener('pointercancel', onUp)
    tr.addEventListener('click', onClick, true)
    tr.addEventListener('wheel', onWheel, { passive: false })
    tr.addEventListener('pointerenter', onEnter)
    tr.addEventListener('pointerleave', onLeave)
    tr.addEventListener('focusin', onFocusIn)
    tr.addEventListener('focusout', onFocusOut)
    tr.addEventListener('dragstart', noDrag)
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect()
      tr.removeEventListener('pointerdown', onDown)
      tr.removeEventListener('pointermove', onMove)
      tr.removeEventListener('pointerup', onUp)
      tr.removeEventListener('pointercancel', onUp)
      tr.removeEventListener('click', onClick, true)
      tr.removeEventListener('wheel', onWheel)
      tr.removeEventListener('pointerenter', onEnter)
      tr.removeEventListener('pointerleave', onLeave)
      tr.removeEventListener('focusin', onFocusIn)
      tr.removeEventListener('focusout', onFocusOut)
      tr.removeEventListener('dragstart', noDrag)
      rl.style.transform = ''
    }
  }, [items, secondsPerItem, enabled])

  return { track, rail }
}
