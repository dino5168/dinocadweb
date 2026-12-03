// 後端 REST API（backend/src/api.rs）的型別與呼叫。
import { useEffect, useState } from "react"

export interface Health { ok: boolean; server: string; schema_version: number | null }

export interface Project {
  id: number; code: string; name: string; customer: string | null; description: string | null
  status: number; updated_at: string; drawing_count: number
}

export interface DrawingItem {
  id: number; project_id: number; name: string; drawing_no: string | null; note: string | null
  file_type: string; current_rev: number; updated_at: string; updated_by: string
  size_raw: number | null; has_thumbnail: boolean
}

export interface Revision {
  rev: number; encoding: number; size_raw: number; size_stored: number; sha256: string
  created_at: string; created_by: string; has_thumbnail: boolean
}

export interface DrawingDetail extends DrawingItem { revisions: Revision[] }

export const PROJECT_STATUS: Record<number, string> = { 1: "進行中", 2: "已結案", 9: "已封存" }

export const contentUrl = (id: number, rev: number) => `/api/drawings/${id}/revs/${rev}/content`
export const downloadUrl = (id: number, rev: number) => `${contentUrl(id, rev)}?download=1`
/** DinoCad 原生 .json 由後端轉成的 DXF。 */
export const dxfUrl = (id: number, rev: number) => `/api/drawings/${id}/revs/${rev}/dxf`
export const thumbnailUrl = (id: number, rev: number) => `/api/drawings/${id}/revs/${rev}/thumbnail`

export type ViewerKind = "dxf" | "dinocad" | "gltf" | "other"

/** 依檔案類型（v3 前上傳的 .glb 會是 other，所以也看副檔名）決定用哪個檢視器。dinocad = 後端轉 DXF 後用 DXF 檢視器。 */
export function viewerKind(d: Pick<DrawingItem, "file_type" | "name">): ViewerKind {
  const n = d.name.toLowerCase()
  if (d.file_type === "dxf" || n.endsWith(".dxf")) return "dxf"
  if (d.file_type === "dinocad" || d.file_type === "dwt") return "dinocad"
  if (d.file_type === "gltf" || n.endsWith(".glb") || n.endsWith(".gltf")) return "gltf"
  return "other"
}

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) {
    const body = await r.json().catch(() => null)
    throw new Error(body?.error ?? `${r.status} ${r.statusText}`)
  }
  return r.json()
}

/** 簡單的 GET hook；url 為 null 時不抓。 */
export function useApi<T>(url: string | null) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: !!url })
  useEffect(() => {
    if (!url) { setState({ loading: false }); return }
    let alive = true
    setState((s) => ({ data: s.data, loading: true }))
    getJson<T>(url).then(
      (data) => alive && setState({ data, loading: false }),
      (e: Error) => alive && setState({ error: e.message, loading: false }),
    )
    return () => { alive = false }
  }, [url])
  return state
}
