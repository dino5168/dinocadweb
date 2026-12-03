import { Database, Box } from "lucide-react"
import { useApi, type Health, type Project, type DrawingItem } from "@/api"
import { useHashState } from "@/hooks/useHashState"
import { ProjectPicker } from "@/components/ProjectPicker"
import { DrawingList } from "@/components/DrawingList"
import { Viewer } from "@/components/Viewer"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export default function App() {
  const [sel, setSel] = useHashState()
  const health = useApi<Health>("/api/health")
  const projects = useApi<Project[]>("/api/projects")
  const drawings = useApi<DrawingItem[]>(sel.p ? `/api/projects/${sel.p}/drawings` : null)

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
        <Box className="size-5" />
        <h1 className="font-semibold">DinoCad Web</h1>
        <span className="text-sm text-muted-foreground">圖檔瀏覽（唯讀）</span>
        <div className="ml-auto">
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Database className={cn("size-4", health.data ? "text-emerald-600" : health.error ? "text-red-600" : "")} />
                {health.data ? `PostgreSQL ${health.data.server}` : health.error ? "資料庫未連線" : "連線中…"}
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {health.data ? `schema 版本 v${health.data.schema_version ?? "?"}` : health.error ?? "…"}
            </TooltipContent>
          </Tooltip>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-80 shrink-0 flex-col border-r">
          <ProjectPicker
            projects={projects.data}
            error={projects.error}
            value={sel.p}
            onChange={(p) => setSel({ p })}
          />
          <DrawingList
            state={drawings}
            hasProject={!!sel.p}
            selected={sel.d}
            onSelect={(d) => setSel({ p: sel.p, d })}
          />
        </aside>
        <main className="min-w-0 flex-1">
          <Viewer drawingId={sel.d} rev={sel.r} onRev={(r) => setSel({ ...sel, r })} />
        </main>
      </div>
    </div>
  )
}
