import { useEffect, useRef, useState } from "react"
import { Color } from "three"
import { DxfViewer, type LayerInfo } from "dxf-viewer"
import { Eye, EyeOff, Layers, Maximize } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

/** 文字用的字型（依序找字元）。檔案放 public/fonts/，見 scripts/copy-fonts.ps1；不存在的會略過。
 *  不可用標楷體/細明體：靠 hinting 組字，opentype.js 繪出來筆畫錯位。 */
const FONT_CANDIDATES = ["/fonts/NotoSansTC-Regular.ttf", "/fonts/NotoSansTC-VF.ttf"]
let fontsPromise: Promise<string[]> | null = null
function availableFonts() {
  fontsPromise ??= Promise.all(
    FONT_CANDIDATES.map(async (f) => {
      const r = await fetch(f, { method: "HEAD" }).catch(() => null)
      const ok = r?.ok && !r.headers.get("content-type")?.includes("text/html")
      return ok ? new URL(f, location.href).href : null
    }),
  ).then((l) => l.filter((x): x is string => !!x))
  return fontsPromise
}

const PHASE: Record<string, string> = { font: "載入字型", fetch: "下載", parse: "解析", prepare: "準備繪製" }

/** DXF 2D 檢視（dxf-viewer，WebGL）。 */
export default function DxfView({ url }: { url: string }) {
  const box = useRef<HTMLDivElement>(null)
  const viewer = useRef<DxfViewer | null>(null)
  const [progress, setProgress] = useState<string | null>("載入中…")
  const [error, setError] = useState<string | null>(null)
  const [layers, setLayers] = useState<LayerInfo[]>([])
  const [showLayers, setShowLayers] = useState(false)

  useEffect(() => {
    let disposed = false
    const v = new DxfViewer(box.current!, {
      autoResize: true,
      clearColor: new Color("#ffffff"),
      colorCorrection: true,
    })
    viewer.current = v
    ;(async () => {
      try {
        const fonts = await availableFonts()
        await v.Load({
          url: new URL(url, location.href).href,
          fonts,
          progressCbk: (phase, done, total) => {
            if (disposed) return
            const pct = total ? `${Math.min(100, Math.round((done / total) * 100))}%` : ""
            setProgress(`${PHASE[phase] ?? phase}… ${pct}`)
          },
          workerFactory: () => new Worker(new URL("./dxfWorker.ts", import.meta.url), { type: "module" }),
        })
        if (disposed) return
        setLayers([...v.GetLayers(true)])
        setProgress(null)
      } catch (e) {
        if (!disposed) {
          setError(e instanceof Error ? e.message : String(e))
          setProgress(null)
        }
      }
    })()
    return () => {
      disposed = true
      viewer.current = null
      v.Destroy()
    }
  }, [url])

  const toggle = (name: string) => {
    setLayers((ls) =>
      ls.map((l) => {
        if (l.name !== name) return l
        viewer.current?.ShowLayer(name, !l.visible)
        return { ...l, visible: !l.visible }
      }),
    )
  }

  const fit = () => {
    const v = viewer.current
    const b = v?.GetBounds()
    const o = v?.GetOrigin()
    if (!v || !b || !o) return
    v.FitView(b.minX - o.x, b.maxX - o.x, b.minY - o.y, b.maxY - o.y)
  }

  return (
    <div className="absolute inset-0">
      <div ref={box} className="absolute inset-0" />
      {progress && <Overlay>{progress}</Overlay>}
      {error && <Overlay className="text-red-600">無法載入 DXF：{error}</Overlay>}
      {!progress && !error && (
        <div className="absolute right-3 top-3 flex flex-col items-end gap-2">
          <div className="flex gap-1">
            <Button size="icon" variant="outline" className="bg-white" onClick={fit} title="全部顯示">
              <Maximize />
            </Button>
            <Button
              size="icon"
              variant={showLayers ? "default" : "outline"}
              className={cn(!showLayers && "bg-white")}
              onClick={() => setShowLayers((s) => !s)}
              title="圖層"
            >
              <Layers />
            </Button>
          </div>
          {showLayers && (
            <div className="w-56 rounded-md border bg-white shadow-sm">
              <div className="border-b px-3 py-2 text-xs font-medium">圖層（{layers.length}）</div>
              <ScrollArea className="max-h-80">
                <ul className="p-1">
                  {layers.map((l) => (
                    <li key={l.name}>
                      <button
                        onClick={() => toggle(l.name)}
                        className="flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-accent"
                      >
                        <span className="size-3 shrink-0 rounded-sm border" style={{ background: `#${l.color.toString(16).padStart(6, "0")}` }} />
                        <span className={cn("flex-1 truncate", !l.visible && "text-muted-foreground line-through")}>{l.displayName}</span>
                        {l.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5 text-muted-foreground" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </ScrollArea>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Overlay({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("absolute inset-0 flex items-center justify-center bg-white/70 text-sm text-muted-foreground", className)}>
      {children}
    </div>
  )
}
