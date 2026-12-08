import { useId, useLayoutEffect, useRef, useState } from 'react'

export type AgentMapEdge = {
  key: string
  from: { attr: 'data-agent-map-node' | 'data-agent-map-area'; id: string }
  to: { attr: 'data-agent-map-node' | 'data-agent-map-area'; id: string }
  /** The child is still running, so the link is drawn as live. */
  live: boolean
  /** Skip the link when the target sits further below than this, so it never cuts through other areas. */
  maxDrop?: number
}

type Box = { left: number; top: number; right: number; bottom: number }
type DrawnEdge = { key: string; d: string; live: boolean }

function edgePath(a: Box, b: Box): string | null {
  const ax = (a.left + a.right) / 2
  const bx = (b.left + b.right) / 2
  if (b.top >= a.bottom - 2) {
    // Turn just under the source so the run crosses as little of the map as it can.
    const turn = Math.round(a.bottom + Math.min(10, (b.top - a.bottom) / 2))
    return `M ${ax} ${a.bottom} V ${turn} H ${bx} V ${b.top - 1}`
  }
  const ay = (a.top + a.bottom) / 2
  const by = (b.top + b.bottom) / 2
  if (b.left >= a.right) {
    const mid = Math.round((a.right + b.left) / 2)
    return `M ${a.right} ${ay} H ${mid} V ${by} H ${b.left - 1}`
  }
  if (b.right <= a.left) {
    const mid = Math.round((a.left + b.right) / 2)
    return `M ${a.left} ${ay} H ${mid} V ${by} H ${b.right + 1}`
  }
  return null
}

function measureEdges(container: HTMLElement, edges: readonly AgentMapEdge[]): DrawnEdge[] {
  const origin = container.getBoundingClientRect()
  const box = (end: AgentMapEdge['from']): Box | null => {
    const element = container.querySelector(`[${end.attr}="${CSS.escape(end.id)}"]`)
    if (!element) {
      return null
    }
    const rect = element.getBoundingClientRect()
    return {
      left: Math.round(rect.left - origin.left),
      top: Math.round(rect.top - origin.top),
      right: Math.round(rect.right - origin.left),
      bottom: Math.round(rect.bottom - origin.top)
    }
  }
  return edges.flatMap((edge) => {
    const a = box(edge.from)
    const b = box(edge.to)
    const tooFar = a && b && edge.maxDrop !== undefined && b.top - a.bottom > edge.maxDrop
    const d = a && b && !tooFar ? edgePath(a, b) : null
    return d ? [{ key: edge.key, d, live: edge.live }] : []
  })
}

/** Spawn links drawn over the laid-out map (the svg's parent); positions come from the DOM so layout stays plain flexbox. */
export function AgentMapConnectors({
  edges
}: {
  edges: readonly AgentMapEdge[]
}): React.JSX.Element {
  const svgRef = useRef<SVGSVGElement>(null)
  const markerId = `agent-map-arrow-${useId().replace(/[^\w-]/g, '')}`
  const [drawn, setDrawn] = useState<DrawnEdge[]>([])

  useLayoutEffect(() => {
    // A parent's ref is attached after this child's layout effect, so read the container off the svg.
    const container = svgRef.current?.parentElement
    if (!container) {
      return
    }
    let signature = ''
    const measure = (): void => {
      const next = measureEdges(container, edges)
      const nextSignature = next.map((edge) => `${edge.key}:${edge.d}:${edge.live}`).join('|')
      if (nextSignature !== signature) {
        signature = nextSignature
        setDrawn(next)
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    for (const child of container.querySelectorAll('[data-agent-map-area]')) {
      observer.observe(child)
    }
    return () => observer.disconnect()
  }, [edges])

  return (
    <svg
      ref={svgRef}
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full overflow-visible text-muted-foreground/50"
    >
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 8 4 L 0 8 z" fill="currentColor" />
        </marker>
      </defs>
      {drawn.map((edge) => (
        <path
          key={edge.key}
          d={edge.d}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.25}
          strokeDasharray={edge.live ? '3 4' : undefined}
          markerEnd={`url(#${markerId})`}
        />
      ))}
    </svg>
  )
}
