import { lazy, Suspense } from "react"
import { Download, FileQuestion, Loader2 } from "lucide-react"
import { contentUrl, downloadUrl, dxfUrl, thumbnailUrl, useApi, viewerKind, type DrawingDetail } from "@/api"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { formatBytes, formatTime } from "@/lib/utils"

// 檢視器很大（three.js / dxf-viewer），用到時才載入。
const DxfView = lazy(() => import("./DxfView"))
const GlbView = lazy(() => import("./GlbView"))

interface Props {
  drawingId?: number
  rev?: number
  onRev: (rev: number) => void
}

export function Viewer({ drawingId, rev, onRev }: Props) {
  const { data: d, error } = useApi<DrawingDetail>(drawingId ? `/api/drawings/${drawingId}` : null)

  if (!drawingId) return <Center>從左側選擇圖檔</Center>
  if (error) return <Center className="text-red-600">{error}</Center>
  if (!d || d.id !== drawingId) return <Center><Loader2 className="size-5 animate-spin" /></Center>

  const r = d.revisions.find((x) => x.rev === (rev ?? d.current_rev)) ?? d.revisions[0]
  if (!r) return <Center>此圖檔沒有內容</Center>
  const kind = viewerKind(d)
  const url = contentUrl(d.id, r.rev)

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
        <span className="truncate font-medium">{d.name}</span>
        <Badge variant="outline" className="uppercase">{d.file_type}</Badge>
        {d.drawing_no && <span className="text-sm text-muted-foreground">{d.drawing_no}</span>}
        <span className="ml-auto text-xs text-muted-foreground">
          {r.created_by}・{formatTime(r.created_at)}・{formatBytes(r.size_raw)}
        </span>
        <Select value={String(r.rev)} onValueChange={(v) => onRev(Number(v))}>
          <SelectTrigger size="sm" className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent>
            {d.revisions.map((x) => (
              <SelectItem key={x.rev} value={String(x.rev)}>
                v{x.rev}{x.rev === d.current_rev ? "（目前）" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button size="sm" variant="outline" asChild>
          <a href={downloadUrl(d.id, r.rev)}><Download /> 下載</a>
        </Button>
      </div>
      <div className="relative min-h-0 flex-1">
        <Suspense fallback={<Center><Loader2 className="size-5 animate-spin" /></Center>}>
          {kind === "dxf" && <DxfView key={url} url={url} />}
          {kind === "dinocad" && <DxfView key={`j${url}`} url={dxfUrl(d.id, r.rev)} />}
          {kind === "gltf" && <GlbView key={url} url={url} />}
          {kind === "other" && (
            <Center className="flex-col gap-3">
              {r.has_thumbnail ? (
                <img src={thumbnailUrl(d.id, r.rev)} alt="" className="max-h-[60%] rounded border bg-white" />
              ) : (
                <FileQuestion className="size-10" />
              )}
              <span>此檔案類型（{d.file_type}）尚無線上檢視器，請下載。</span>
            </Center>
          )}
        </Suspense>
      </div>
      {d.note && <div className="border-t px-4 py-2 text-sm text-muted-foreground">{d.note}</div>}
    </div>
  )
}

export function Center({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`flex h-full items-center justify-center text-sm text-muted-foreground ${className}`}>
      {children}
    </div>
  )
}
