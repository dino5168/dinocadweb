import { Component, Suspense, type ReactNode } from "react"
import { Canvas } from "@react-three/fiber"
import { Bounds, Center, GizmoHelper, GizmoViewport, Grid, Html, OrbitControls, useGLTF } from "@react-three/drei"

/** glTF / GLB 3D 檢視（DinoCad 輸出：Y 朝上、單位公尺）。 */
export default function GlbView({ url }: { url: string }) {
  return (
    <ErrorBoundary>
      <Canvas camera={{ position: [3, 2, 3], fov: 45, near: 0.001, far: 10000 }} className="bg-neutral-100">
        <hemisphereLight args={["#ffffff", "#888888", 1.2]} />
        <directionalLight position={[5, 10, 7]} intensity={1.5} />
        <directionalLight position={[-5, -3, -5]} intensity={0.4} />
        <Suspense fallback={<Html center className="text-sm text-neutral-500">載入中…</Html>}>
          <Bounds fit clip observe margin={1.2}>
            <Center>
              <Model url={url} />
            </Center>
          </Bounds>
        </Suspense>
        <Grid infiniteGrid cellSize={0.1} sectionSize={1} fadeDistance={50} cellColor="#cccccc" sectionColor="#999999" />
        <OrbitControls makeDefault />
        <GizmoHelper alignment="bottom-right" margin={[70, 70]}>
          <GizmoViewport />
        </GizmoHelper>
      </Canvas>
    </ErrorBoundary>
  )
}

function Model({ url }: { url: string }) {
  // 第二個參數 false：不使用 Draco（避免從 CDN 下載解碼器；DinoCad 的 GLB 沒有 Draco 壓縮）。
  const { scene } = useGLTF(url, false)
  return <primitive object={scene} />
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error?: string }> {
  state: { error?: string } = {}
  static getDerivedStateFromError(e: Error) {
    return { error: e.message }
  }
  render() {
    if (this.state.error)
      return <div className="flex h-full items-center justify-center text-sm text-red-600">無法載入 3D 模型：{this.state.error}</div>
    return this.props.children
  }
}
