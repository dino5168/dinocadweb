// dxf-viewer 在 Web Worker 中解析 DXF 與字型，避免大檔卡住畫面。
import { DxfViewer } from "dxf-viewer"

DxfViewer.SetupWorker()
