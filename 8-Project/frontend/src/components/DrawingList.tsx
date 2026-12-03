import { Box, File, PenTool } from "lucide-react"
import { thumbnailUrl, viewerKind, type DrawingItem, type ViewerKind } from "@/api"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { cn, formatBytes } from "@/lib/utils"

const ICON: Record<ViewerKind, typeof File> = { dxf: PenTool, dinocad: PenTool, gltf: Box, other: File }

interface Props {
  state: { data?: DrawingItem[]; error?: string; loading: boolean }
  hasProject: boolean
  selected?: number
  onSelect: (id: number) => void
}

export function DrawingList({ state, hasProject, selected, onSelect }: Props) {
  if (!hasProject) return <p className="p-4 text-sm text-muted-foreground">請先選擇專案</p>
  if (state.error) return <p className="p-4 text-sm text-red-600">{state.error}</p>
  if (state.loading && !state.data)
    return (
      <div className="space-y-2 p-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
      </div>
    )
  const list = state.data ?? []
  if (!list.length) return <p className="p-4 text-sm text-muted-foreground">此專案沒有圖檔</p>

  return (
    <ScrollArea className="min-h-0 flex-1">
      <ul className="space-y-1 p-2">
        {list.map((d) => {
          const Icon = ICON[viewerKind(d)]
          return (
            <li key={d.id}>
              <button
                onClick={() => onSelect(d.id)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md p-2 text-left hover:bg-accent",
                  selected === d.id && "bg-accent",
                )}
              >
                <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded border bg-white">
                  {d.has_thumbnail ? (
                    <img src={thumbnailUrl(d.id, d.current_rev)} alt="" className="size-full object-contain" loading="lazy" />
                  ) : (
                    <Icon className="size-6 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{d.name}</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px] uppercase">{d.file_type}</Badge>
                    <span>v{d.current_rev}</span>
                    <span>{formatBytes(d.size_raw)}</span>
                  </div>
                  {d.drawing_no && <div className="truncate text-xs text-muted-foreground">{d.drawing_no}</div>}
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </ScrollArea>
  )
}
