import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * The scrolling region inside a card. Fades its bottom edge while there is
 * still content below, so a clipped card does not look like a finished one.
 */
export default function ScrollArea({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [hasMore, setHasMore] = useState(false)

  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    setHasMore(el.scrollHeight - el.scrollTop - el.clientHeight > 8)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    return () => observer.disconnect()
  }, [update])

  return (
    <div className={`scroll-area ${hasMore ? 'has-more' : ''}`}>
      <div className="card-body" ref={ref} onScroll={update}>
        {children}
      </div>
    </div>
  )
}
