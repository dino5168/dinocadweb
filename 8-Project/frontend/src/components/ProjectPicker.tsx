import { FolderOpen } from "lucide-react"
import { PROJECT_STATUS, type Project } from "@/api"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface Props {
  projects?: Project[]
  error?: string
  value?: number
  onChange: (id: number) => void
}

export function ProjectPicker({ projects, error, value, onChange }: Props) {
  const current = projects?.find((p) => p.id === value)
  return (
    <div className="space-y-1.5 border-b p-3">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <FolderOpen className="size-3.5" /> 專案
      </div>
      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <Select value={value ? String(value) : undefined} onValueChange={(v) => onChange(Number(v))}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder={projects ? `選擇專案（共 ${projects.length} 個）` : "載入中…"} />
          </SelectTrigger>
          <SelectContent>
            {projects?.map((p) => (
              <SelectItem key={p.id} value={String(p.id)}>
                <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
                <span>{p.name}</span>
                <span className="text-xs text-muted-foreground">
                  （{p.drawing_count}{p.status !== 1 ? `・${PROJECT_STATUS[p.status]}` : ""}）
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {current?.customer && <p className="text-xs text-muted-foreground">客戶：{current.customer}</p>}
    </div>
  )
}
