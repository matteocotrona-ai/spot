import { useCallback, useEffect, useRef, useState } from 'react'

/** Scroll infinito: carica la pagina successiva quando la sentinella entra nello schermo */
export function useInfinite<T extends { id: string }>(fetchPage: (n: number) => Promise<T[]>, deps: unknown[], enabled: boolean) {
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const page = useRef(0)
  const busy = useRef(false)
  const empties = useRef(0)
  const seen = useRef(new Set<string>())
  const gen = useRef(0)

  const load = useCallback(async () => {
    if (busy.current || done) return
    busy.current = true
    setLoading(true)
    setError('')
    const g = gen.current
    try {
      const res = await fetchPage(page.current++)
      if (g !== gen.current) return
      const fresh = res.filter((x) => !seen.current.has(x.id))
      fresh.forEach((x) => seen.current.add(x.id))
      if (fresh.length === 0) {
        empties.current++
        if (empties.current >= 6) setDone(true)
      } else empties.current = 0
      setItems((prev) => [...prev, ...fresh])
    } catch (e) {
      if (g === gen.current) setError((e as Error).message)
    } finally {
      if (g === gen.current) {
        busy.current = false
        setLoading(false)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchPage, done])

  // reset quando cambiano tab o filtri
  useEffect(() => {
    gen.current++
    page.current = 0
    empties.current = 0
    seen.current = new Set()
    busy.current = false
    setItems([])
    setDone(false)
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const sentinel = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !enabled) return
    const io = new IntersectionObserver((e) => e[0].isIntersecting && !error && load(), { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  }, [load, enabled, error, items.length])

  return { items, loading, error, done, sentinel, retry: load }
}
