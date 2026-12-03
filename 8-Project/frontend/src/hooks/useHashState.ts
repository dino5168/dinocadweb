import { useCallback, useEffect, useState } from "react"

/** 選取狀態放在網址 hash：#p=1&d=5&r=2（重新整理、分享連結都保留）。 */
export interface Selection { p?: number; d?: number; r?: number }

function parse(): Selection {
  const q = new URLSearchParams(location.hash.slice(1))
  const num = (k: string) => (q.get(k) ? Number(q.get(k)) : undefined)
  return { p: num("p"), d: num("d"), r: num("r") }
}

export function useHashState() {
  const [sel, setSel] = useState<Selection>(parse)
  useEffect(() => {
    const on = () => setSel(parse())
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  const update = useCallback((next: Selection) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(next)) if (v != null) q.set(k, String(v))
    location.hash = q.toString()
  }, [])
  return [sel, update] as const
}
