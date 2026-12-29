import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Minus,
  Maximize2,
  LayoutGrid,
  Trash2,
  Copy,
  MessageSquare,
  Lock,
  CheckCircle2,
  X,
  Map as MapIcon,
  GripHorizontal,
  Sparkles
} from 'lucide-react';

export const NODE_WIDTH = 276;

export function getNodeHeight(node) {
  if (node.type === 'list_menu' || node.type === 'meta_buttons') {
    const count = Math.max(1, (node.config?.items || []).length);
    return 100 + count * 36;
  }
  if (node.type === 'condition' || node.type === 'hours_check') {
    return 176;
  }
  return 118;
}

export function getInputHandlePos(node) {
  return {
    x: node.pos.x,
    y: node.pos.y + 38
  };
}

export function getOutputHandlePos(node, handleId = 'out') {
  const x = node.pos.x + NODE_WIDTH;
  if (node.type === 'list_menu' || node.type === 'meta_buttons') {
    const items = Array.isArray(node.config?.items) ? node.config.items : [];
    const match = String(handleId || '').match(/^opt-(\d+)$/);
    if (match) {
      const idx = Number(match[1]);
      if (idx >= 0 && idx < items.length) {
        // Header (62px) + subheader (38px) + row index * 36px + half row (18px)
        return { x, y: node.pos.y + 100 + idx * 36 + 18 };
      }
    }
    return { x, y: node.pos.y + 38 };
  }
  if (node.type === 'condition' || node.type === 'hours_check') {
    if (handleId === 'false') {
      return { x, y: node.pos.y + 154 };
    }
    return { x, y: node.pos.y + 118 };
  }
  return { x, y: node.pos.y + 38 };
}

export function buildBezierPath(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(56, Math.min(220, dx * 0.48));
  return `M ${x1} ${y1} C ${x1 + offset} ${y1}, ${x2 - offset} ${y2}, ${x2} ${y2}`;
}

export function getBezierMidpoint(x1, y1, x2, y2) {
  const dx = Math.abs(x2 - x1);
  const offset = Math.max(56, Math.min(220, dx * 0.48));
  const c1x = x1 + offset;
  const c1y = y1;
  const c2x = x2 - offset;
  const c2y = y2;
  // Cubic bezier at t = 0.5
  const mx = 0.125 * x1 + 0.375 * c1x + 0.375 * c2x + 0.125 * x2;
  const my = 0.125 * y1 + 0.375 * c1y + 0.375 * c2y + 0.125 * y2;
  return { x: mx, y: my };
}

export default function N8nCanvas({
  triggerNode,
  steps,
  edges,
  blockMap,
  products,
  isPro,
  selectedNodeId,
  selectedEdgeId,
  activeExecNodes = new Set(),
  activeExecEdges = new Set(),
  viewport,
  onViewportChange,
  onSelectNode,
  onSelectEdge,
  onMoveNode,
  onConnect,
  onDeleteEdge,
  onDeleteNode,
  onDuplicateNode,
  onOpenAddFromPort,
  onDropPaletteBlock,
  onTidyLayout,
  summarizeStep
}) {
  const containerRef = useRef(null);
  const [pan, setPan] = useState(viewport?.pan || { x: 64, y: 80 });
  const [zoom, setZoom] = useState(viewport?.zoom || 0.92);
  const [showMinimap, setShowMinimap] = useState(true);
  const [hoveredEdgeId, setHoveredEdgeId] = useState(null);
  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);

  // Sync external viewport resets
  const lastViewportRef = useRef(viewport);
  useEffect(() => {
    if (viewport && viewport !== lastViewportRef.current) {
      lastViewportRef.current = viewport;
      if (viewport.pan) setPan(viewport.pan);
      if (typeof viewport.zoom === 'number') setZoom(viewport.zoom);
    }
  }, [viewport]);

  // Persist viewport changes back up gently
  const emitViewport = useCallback(
    (nextPan, nextZoom) => {
      if (onViewportChange) {
        onViewportChange({ pan: nextPan, zoom: nextZoom });
      }
    },
    [onViewportChange]
  );

  // Build unified nodes map (trigger + steps)
  const allNodes = useMemo(() => {
    const list = [triggerNode, ...(steps || [])];
    return list;
  }, [triggerNode, steps]);

  const nodeMap = useMemo(() => {
    const m = {};
    allNodes.forEach((n) => {
      m[n.id] = n;
    });
    return m;
  }, [allNodes]);

  // Interaction refs & state (refs prevent stale closures & avoid re-binding window listeners mid-drag!)
  const [isPanning, setIsPanning] = useState(false);
  const panDragRef = useRef(null);

  const [draggingNodeId, setDraggingNodeId] = useState(null);
  const nodeDragRef = useRef(null);

  const [connecting, setConnecting] = useState(null); // { mode: 'from_out'|'from_in', sourceId, sourceHandle, x1, y1, x2, y2, moved }
  const connectingRef = useRef(null);
  const [hoverTargetNodeId, setHoverTargetNodeId] = useState(null);
  const hoverTargetRef = useRef(null);

  // Latest-value refs so global pointer listeners stay rock-solid across 60fps renders
  const panRef = useRef(pan);
  panRef.current = pan;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const allNodesRef = useRef(allNodes);
  allNodesRef.current = allNodes;
  const callbacksRef = useRef({
    onMoveNode,
    onConnect,
    onSelectNode,
    onSelectEdge,
    emitViewport
  });
  callbacksRef.current = {
    onMoveNode,
    onConnect,
    onSelectNode,
    onSelectEdge,
    emitViewport
  };

  // Convert client pointer coordinates -> canvas world coordinates using fresh refs
  const clientToWorld = useCallback((clientX, clientY) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - panRef.current.x) / zoomRef.current,
      y: (clientY - rect.top - panRef.current.y) / zoomRef.current
    };
  }, []);

  // Hit-test valid target node (or specific output handle when dragging from an input port)
  const findSnapTarget = useCallback((worldPt, conn) => {
    if (!conn) return null;
    const nodes = allNodesRef.current;
    const snapRadius = Math.max(36, 44 / Math.max(0.4, zoomRef.current));

    if (conn.mode === 'from_out') {
      let best = null;
      let bestDist = Infinity;
      for (const n of nodes) {
        if (n.id === 'trigger' || n.id === conn.sourceId) continue;
        const inp = getInputHandlePos(n);
        const d = Math.hypot(worldPt.x - inp.x, worldPt.y - inp.y);
        const h = getNodeHeight(n);
        const inCard =
          worldPt.x >= n.pos.x - 36 &&
          worldPt.x <= n.pos.x + NODE_WIDTH + 16 &&
          worldPt.y >= n.pos.y - 20 &&
          worldPt.y <= n.pos.y + h + 20;
        if (d < snapRadius || inCard) {
          if (d < bestDist) {
            bestDist = d;
            best = { nodeId: n.id, snapX: inp.x, snapY: inp.y };
          }
        }
      }
      return best;
    }

    // Reverse drag: started from a node's left input port -> find an output port on another node!
    let best = null;
    let bestDist = Infinity;
    for (const n of nodes) {
      if (n.id === conn.targetId) continue;
      let handles = ['out'];
      if (n.type === 'list_menu' || n.type === 'meta_buttons') {
        handles = (n.config?.items || []).map((_, idx) => `opt-${idx}`);
      } else if (n.type === 'condition' || n.type === 'hours_check') {
        handles = ['true', 'false'];
      }
      for (const hId of handles) {
        const outP = getOutputHandlePos(n, hId);
        const d = Math.hypot(worldPt.x - outP.x, worldPt.y - outP.y);
        if (d < snapRadius && d < bestDist) {
          bestDist = d;
          best = { nodeId: n.id, sourceHandle: hId, snapX: outP.x, snapY: outP.y };
        }
      }
    }
    return best;
  }, []);

  // Fit all nodes cleanly in view
  const handleFitView = useCallback(() => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || allNodes.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    allNodes.forEach((n) => {
      const h = n.type === 'list_menu' ? 140 + (n.config?.items?.length || 2) * 34 : n.type === 'condition' ? 180 : 120;
      minX = Math.min(minX, n.pos.x);
      minY = Math.min(minY, n.pos.y);
      maxX = Math.max(maxX, n.pos.x + NODE_WIDTH);
      maxY = Math.max(maxY, n.pos.y + h);
    });
    const pad = 72;
    const bw = Math.max(300, maxX - minX + pad * 2);
    const bh = Math.max(240, maxY - minY + pad * 2);
    const nextZoom = Math.max(0.45, Math.min(1.05, Math.min(rect.width / bw, rect.height / bh)));
    const nextPan = {
      x: Math.round((rect.width - (maxX - minX) * nextZoom) / 2 - minX * nextZoom),
      y: Math.round((rect.height - (maxY - minY) * nextZoom) / 2 - minY * nextZoom)
    };
    setZoom(nextZoom);
    setPan(nextPan);
    emitViewport(nextPan, nextZoom);
  }, [allNodes, emitViewport]);

  const applyZoom = useCallback(
    (delta, anchorClient = null) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const nextZoom = Math.max(0.35, Math.min(1.6, Number((zoom + delta).toFixed(2))));
      if (nextZoom === zoom) return;
      if (rect) {
        const cx = anchorClient ? anchorClient.x - rect.left : rect.width / 2;
        const cy = anchorClient ? anchorClient.y - rect.top : rect.height / 2;
        const worldX = (cx - pan.x) / zoom;
        const worldY = (cy - pan.y) / zoom;
        const nextPan = {
          x: Math.round(cx - worldX * nextZoom),
          y: Math.round(cy - worldY * nextZoom)
        };
        setPan(nextPan);
        setZoom(nextZoom);
        emitViewport(nextPan, nextZoom);
      } else {
        setZoom(nextZoom);
        emitViewport(pan, nextZoom);
      }
    },
    [pan, zoom, emitViewport]
  );

  // Mouse wheel zoom (smooth like n8n)
  const handleWheel = useCallback(
    (e) => {
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
        // Pan on trackpad two-finger scroll if horizontal or small delta without ctrl?
        // Actually in n8n: Ctrl/Cmd+wheel zooms, or regular wheel zooms when not scrolling a child.
        // Let's make Ctrl/Meta+wheel zoom, and regular wheel pan smoothly unless zoom-focused!
        // Wait: most desktop users with mouse expect wheel to zoom on an n8n canvas. Let's zoom on wheel when ctrlKey OR deltaX === 0 with big wheel steps, and pan when 2-finger scrolling!
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
          const factor = e.deltaY < 0 ? 0.08 : -0.08;
          applyZoom(factor, { x: e.clientX, y: e.clientY });
        } else if (Math.abs(e.deltaX) > 2) {
          // Trackpad 2D pan
          const nextPan = { x: pan.x - e.deltaX, y: pan.y - e.deltaY };
          setPan(nextPan);
          emitViewport(nextPan, zoom);
        } else {
          // Standard mouse wheel zoom around cursor
          const factor = e.deltaY < 0 ? 0.08 : -0.08;
          applyZoom(factor, { x: e.clientX, y: e.clientY });
        }
      }
    },
    [applyZoom, pan, zoom, emitViewport]
  );

  // Attach non-passive wheel listener so preventDefault works cleanly
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // Single stable global pointermove / pointerup listener (zero teardown/re-bind flicker!)
  useEffect(() => {
    const onPointerMove = (e) => {
      if (panDragRef.current) {
        const dx = e.clientX - panDragRef.current.startX;
        const dy = e.clientY - panDragRef.current.startY;
        const nextPan = {
          x: panDragRef.current.origX + dx,
          y: panDragRef.current.origY + dy
        };
        panRef.current = nextPan;
        setPan(nextPan);
        return;
      }

      if (nodeDragRef.current) {
        const d = nodeDragRef.current;
        const z = zoomRef.current;
        const dx = (e.clientX - d.startX) / z;
        const dy = (e.clientY - d.startY) / z;
        if (Math.abs(e.clientX - d.startX) > 3 || Math.abs(e.clientY - d.startY) > 3) {
          d.moved = true;
        }
        const snappedX = Math.round((d.origX + dx) / 8) * 8;
        const snappedY = Math.round((d.origY + dy) / 8) * 8;
        callbacksRef.current.onMoveNode(d.nodeId, snappedX, snappedY);
        return;
      }

      if (connectingRef.current) {
        const conn = connectingRef.current;
        if (
          Math.abs(e.clientX - conn.startClientX) > 5 ||
          Math.abs(e.clientY - conn.startClientY) > 5
        ) {
          conn.moved = true;
        }
        const pt = clientToWorld(e.clientX, e.clientY);
        const snap = findSnapTarget(pt, conn);
        const x2 = snap ? snap.snapX : pt.x;
        const y2 = snap ? snap.snapY : pt.y;
        const nextConn = { ...conn, x2, y2 };
        connectingRef.current = nextConn;
        hoverTargetRef.current = snap;
        setConnecting(nextConn);
        setHoverTargetNodeId(snap ? snap.nodeId : null);
      }
    };

    const onPointerUp = (e) => {
      if (panDragRef.current) {
        const dx = e.clientX - panDragRef.current.startX;
        const dy = e.clientY - panDragRef.current.startY;
        const finalPan = {
          x: panDragRef.current.origX + dx,
          y: panDragRef.current.origY + dy
        };
        if (Math.abs(dx) < 4 && Math.abs(dy) < 4) {
          callbacksRef.current.onSelectNode(null);
          callbacksRef.current.onSelectEdge(null);
        }
        panDragRef.current = null;
        setIsPanning(false);
        callbacksRef.current.emitViewport(finalPan, zoomRef.current);
      }

      if (nodeDragRef.current) {
        const d = nodeDragRef.current;
        if (!d.moved) {
          callbacksRef.current.onSelectNode(d.nodeId);
          callbacksRef.current.onSelectEdge(null);
        }
        nodeDragRef.current = null;
        setDraggingNodeId(null);
      }

      if (connectingRef.current) {
        const conn = connectingRef.current;
        const pt = clientToWorld(e.clientX, e.clientY);
        const snap = findSnapTarget(pt, conn) || hoverTargetRef.current;

        if (snap) {
          if (conn.mode === 'from_out' && snap.nodeId !== conn.sourceId) {
            callbacksRef.current.onConnect(conn.sourceId, conn.sourceHandle, snap.nodeId);
          } else if (conn.mode === 'from_in' && snap.nodeId !== conn.targetId) {
            callbacksRef.current.onConnect(snap.nodeId, snap.sourceHandle || 'out', conn.targetId);
          }
          connectingRef.current = null;
          hoverTargetRef.current = null;
          setConnecting(null);
          setHoverTargetNodeId(null);
        } else if (!conn.moved && !conn.clickArmed) {
          // User clicked an output port without dragging -> keep wire armed so they can click ANY target node to connect!
          const armed = { ...conn, clickArmed: true };
          connectingRef.current = armed;
          setConnecting(armed);
        } else {
          connectingRef.current = null;
          hoverTargetRef.current = null;
          setConnecting(null);
          setHoverTargetNodeId(null);
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [clientToWorld, findSnapTarget]);

  // Keyboard shortcuts (Escape cancels wire, Delete / Backspace removes selected node or edge)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && connectingRef.current) {
        connectingRef.current = null;
        hoverTargetRef.current = null;
        setConnecting(null);
        setHoverTargetNodeId(null);
        return;
      }
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedEdgeId) {
          e.preventDefault();
          onDeleteEdge(selectedEdgeId);
        } else if (selectedNodeId && selectedNodeId !== 'trigger') {
          e.preventDefault();
          onDeleteNode(selectedNodeId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNodeId, selectedEdgeId, onDeleteEdge, onDeleteNode]);

  // Start panning when clicking canvas background
  const handleCanvasPointerDown = (e) => {
    if (e.button !== 0 && e.button !== 1) return;
    if (connectingRef.current) {
      connectingRef.current = null;
      hoverTargetRef.current = null;
      setConnecting(null);
      setHoverTargetNodeId(null);
      return;
    }
    setIsPanning(true);
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: panRef.current.x,
      origY: panRef.current.y
    };
  };

  // Start dragging a node (or complete click-to-connect if a wire is armed!)
  const handleNodePointerDown = (e, node) => {
    if (e.button !== 0) return;
    if (e.target.closest('[data-port]') || e.target.closest('button')) return;
    e.stopPropagation();

    if (connectingRef.current) {
      const conn = connectingRef.current;
      if (conn.mode === 'from_out' && node.id !== 'trigger' && node.id !== conn.sourceId) {
        callbacksRef.current.onConnect(conn.sourceId, conn.sourceHandle, node.id);
      }
      connectingRef.current = null;
      hoverTargetRef.current = null;
      setConnecting(null);
      setHoverTargetNodeId(null);
      return;
    }

    setDraggingNodeId(node.id);
    onSelectNode(node.id);
    onSelectEdge(null);
    nodeDragRef.current = {
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.pos.x,
      origY: node.pos.y,
      moved: false
    };
  };

  // Start dragging or click-arming a connection wire from an OUTPUT port
  const handleStartConnect = (e, node, sourceHandle = 'out') => {
    e.stopPropagation();
    e.preventDefault();
    if (connectingRef.current && connectingRef.current.mode === 'from_in' && connectingRef.current.targetId !== node.id) {
      callbacksRef.current.onConnect(node.id, sourceHandle, connectingRef.current.targetId);
      connectingRef.current = null;
      hoverTargetRef.current = null;
      setConnecting(null);
      setHoverTargetNodeId(null);
      return;
    }
    const start = getOutputHandlePos(node, sourceHandle);
    const pt = clientToWorld(e.clientX, e.clientY);
    const next = {
      mode: 'from_out',
      sourceId: node.id,
      sourceHandle,
      x1: start.x,
      y1: start.y,
      x2: pt.x,
      y2: pt.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      clickArmed: false
    };
    connectingRef.current = next;
    setConnecting(next);
  };

  // Start dragging or completing a connection wire from an INPUT port (bidirectional!)
  const handleStartConnectFromInput = (e, node) => {
    e.stopPropagation();
    e.preventDefault();
    if (connectingRef.current && connectingRef.current.mode === 'from_out' && connectingRef.current.sourceId !== node.id) {
      callbacksRef.current.onConnect(connectingRef.current.sourceId, connectingRef.current.sourceHandle, node.id);
      connectingRef.current = null;
      hoverTargetRef.current = null;
      setConnecting(null);
      setHoverTargetNodeId(null);
      return;
    }
    const start = getInputHandlePos(node);
    const pt = clientToWorld(e.clientX, e.clientY);
    const next = {
      mode: 'from_in',
      targetId: node.id,
      x1: start.x,
      y1: start.y,
      x2: pt.x,
      y2: pt.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
      clickArmed: false
    };
    connectingRef.current = next;
    setConnecting(next);
  };

  // Minimap bounds
  const minimapData = useMemo(() => {
    if (allNodes.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    allNodes.forEach((n) => {
      minX = Math.min(minX, n.pos.x - 40);
      minY = Math.min(minY, n.pos.y - 40);
      maxX = Math.max(maxX, n.pos.x + NODE_WIDTH + 40);
      maxY = Math.max(maxY, n.pos.y + 180);
    });
    const w = Math.max(600, maxX - minX);
    const h = Math.max(400, maxY - minY);
    return { minX, minY, w, h };
  }, [allNodes]);

  // Grid size scaled with zoom
  const gridStep = Math.max(12, 22 * zoom);

  return (
    <div
      ref={containerRef}
      onPointerDown={handleCanvasPointerDown}
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOverCanvas) setIsDragOverCanvas(true);
      }}
      onDragLeave={() => setIsDragOverCanvas(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOverCanvas(false);
        const type = e.dataTransfer.getData('application/whape-node') || e.dataTransfer.getData('text/plain');
        if (type && onDropPaletteBlock) {
          const worldPt = clientToWorld(e.clientX, e.clientY);
          onDropPaletteBlock(type, {
            x: Math.round((worldPt.x - NODE_WIDTH / 2) / 8) * 8,
            y: Math.round((worldPt.y - 42) / 8) * 8
          });
        }
      }}
      className={`relative w-full h-full overflow-hidden select-none n8n-dot-grid transition-shadow ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      } ${isDragOverCanvas ? 'ring-2 ring-inset ring-[#128C4A]' : ''}`}
      style={{
        backgroundSize: `${gridStep}px ${gridStep}px`,
        backgroundPosition: `${pan.x}px ${pan.y}px`
      }}
    >
      {/* WORLD LAYER (Panned & Zoomed) */}
      <div
        className="absolute inset-0 origin-top-left"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
        }}
      >
        {/* SVG EDGES LAYER */}
        <svg
          className="absolute top-0 left-0 overflow-visible pointer-events-none"
          width="1"
          height="1"
        >
          <defs>
            <marker
              id="n8n-arrow"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="4"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#9E9A8E" />
            </marker>
            <marker
              id="n8n-arrow-active"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="4"
              orient="auto"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill="#128C4A" />
            </marker>
          </defs>

          {(edges || []).map((edge) => {
            const src = nodeMap[edge.source];
            const tgt = nodeMap[edge.target];
            if (!src || !tgt) return null;
            const p1 = getOutputHandlePos(src, edge.sourceHandle || 'out');
            const p2 = getInputHandlePos(tgt);
            const pathD = buildBezierPath(p1.x, p1.y, p2.x, p2.y);
            const mid = getBezierMidpoint(p1.x, p1.y, p2.x, p2.y);
            const isActive = activeExecEdges.has(edge.id);
            const isSel = selectedEdgeId === edge.id;
            const isHover = hoveredEdgeId === edge.id;

            // Optional label for branched edges (1, 2, 3, 4 or Yes/No or Open/Closed)
            let edgeBadge = '';
            if ((src.type === 'list_menu' || src.type === 'meta_buttons') && edge.sourceHandle?.startsWith('opt-')) {
              const idx = Number(edge.sourceHandle.replace('opt-', ''));
              edgeBadge = `${idx + 1}`;
            } else if (src.type === 'condition') {
              edgeBadge = edge.sourceHandle === 'false' ? 'No' : 'Yes';
            } else if (src.type === 'hours_check') {
              edgeBadge = edge.sourceHandle === 'false' ? 'Off' : 'Open';
            }

            return (
              <g
                key={edge.id}
                className="pointer-events-auto cursor-pointer"
                onMouseEnter={() => setHoveredEdgeId(edge.id)}
                onMouseLeave={() => setHoveredEdgeId(null)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSelectEdge(edge.id);
                  onSelectNode(null);
                }}
              >
                {/* Wide invisible hit target */}
                <path d={pathD} fill="none" stroke="transparent" strokeWidth={18} />

                {/* Base smooth bezier curve */}
                <path
                  d={pathD}
                  fill="none"
                  stroke={isActive ? '#128C4A' : isSel || isHover ? '#171614' : '#B5B1A6'}
                  strokeWidth={isActive || isSel || isHover ? 2.6 : 2}
                  markerEnd={isActive ? 'url(#n8n-arrow-active)' : 'url(#n8n-arrow)'}
                />

                {/* Animated glowing flow dash when executing */}
                {isActive && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke="#25D366"
                    strokeWidth={3}
                    className="n8n-edge-active"
                  />
                )}

                {/* Branch pill or delete X button at midpoint */}
                {(isHover || isSel) ? (
                  <g
                    transform={`translate(${mid.x}, ${mid.y})`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      onDeleteEdge(edge.id);
                    }}
                  >
                    <circle r="11" fill="#171614" stroke="#FFFFFF" strokeWidth="2" />
                    <path
                      d="M -3.5 -3.5 L 3.5 3.5 M 3.5 -3.5 L -3.5 3.5"
                      stroke="#FFFFFF"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </g>
                ) : edgeBadge ? (
                  <g transform={`translate(${mid.x}, ${mid.y})`}>
                    <rect
                      x="-12"
                      y="-10"
                      width="24"
                      height="20"
                      rx="6"
                      fill="#FFFFFF"
                      stroke={isActive ? '#128C4A' : '#D5D1C6'}
                      strokeWidth="1.4"
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="monospace"
                      fill={isActive ? '#128C4A' : '#55524B'}
                    >
                      {edgeBadge}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}

          {/* LIVE WIRE PREVIEW WHILE DRAGGING OR CLICK-ARMED */}
          {connecting && (
            <path
              d={
                connecting.mode === 'from_in'
                  ? buildBezierPath(connecting.x2, connecting.y2, connecting.x1, connecting.y1)
                  : buildBezierPath(connecting.x1, connecting.y1, connecting.x2, connecting.y2)
              }
              fill="none"
              stroke="#128C4A"
              strokeWidth={3}
              strokeDasharray={hoverTargetNodeId ? undefined : '7 5'}
            />
          )}
        </svg>

        {/* NODES LAYER */}
        {allNodes.map((node) => {
          const isTrigger = node.id === 'trigger';
          const def = isTrigger ? null : blockMap[node.type] || blockMap.reply;
          const Icon = isTrigger ? MessageSquare : def.icon;
          const isSelected = selectedNodeId === node.id;
          const isExecuted = activeExecNodes.has(node.id);
          const isDropTarget = hoverTargetNodeId === node.id;
          const isProNode = def?.plan === 'pro';
          const isProLocked = !isPro && isProNode;
          const isBranchNode = node.type === 'condition' || node.type === 'hours_check';
          const isOptionListNode = node.type === 'list_menu' || node.type === 'meta_buttons';
          const listItems = isOptionListNode ? node.config?.items || [] : [];

          // Check if standard output port already has an outgoing edge
          const hasStdOutEdge = (edges || []).some(
            (e) => e.source === node.id && (!e.sourceHandle || e.sourceHandle === 'out')
          );

          return (
            <div
              key={node.id}
              onPointerDown={(e) => handleNodePointerDown(e, node)}
              style={{
                left: node.pos.x,
                top: node.pos.y,
                width: NODE_WIDTH
              }}
              className={`group absolute rounded-2xl bg-white transition-shadow ${
                draggingNodeId === node.id ? 'z-30 shadow-xl cursor-grabbing' : isSelected ? 'z-20 shadow-lg cursor-grab' : 'z-10 shadow-sm hover:shadow-md cursor-grab'
              } border-2 ${
                isDropTarget
                  ? 'border-[#128C4A] ring-4 ring-[#128C4A]/15'
                  : isSelected
                    ? 'border-[#171614]'
                    : isExecuted
                      ? 'border-[#25D366] ring-4 ring-[#25D366]/15'
                      : 'border-[#E3E0D7] hover:border-[#C7C3B8]'
              }`}
            >
              {/* Floating n8n Hover Action Bar (Duplicate / Delete) */}
              {!isTrigger && (
                <div className="absolute -top-9 right-1 hidden group-hover:flex items-center gap-1 bg-white border border-[#E3E0D7] rounded-lg px-1.5 py-1 shadow-sm z-30">
                  <button
                    type="button"
                    title="Duplicate node"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateNode(node.id);
                    }}
                    className="p-1 rounded hover:bg-[#FAF9F6] text-[#66635B] hover:text-[#171614] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete node"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteNode(node.id);
                    }}
                    className="p-1 rounded hover:bg-red-50 text-[#66635B] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* LEFT INPUT PORT (all non-trigger nodes — generous hit target + bidirectional wiring) */}
              {!isTrigger && (
                <div
                  data-port="in"
                  onPointerDown={(e) => handleStartConnectFromInput(e, node)}
                  title="Drop wire here or drag to an output port"
                  style={{ top: 20 }}
                  className="absolute -left-[18px] w-9 h-9 flex items-center justify-center cursor-crosshair z-20"
                >
                  <span
                    className={`w-4 h-4 rounded-full border-2 border-white transition-transform shadow-xs ${
                      isDropTarget
                        ? 'bg-[#128C4A] scale-150 ring-4 ring-[#128C4A]/25'
                        : isExecuted
                          ? 'bg-[#25D366]'
                          : 'bg-[#8E8A80] hover:bg-[#128C4A] hover:scale-125'
                    }`}
                  />
                </div>
              )}

              {/* NODE HEADER (exact 62px height for deterministic wire ports) */}
              <div className="h-[62px] px-3.5 flex items-center justify-between gap-2 border-b border-[#F2F0EA]">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                      isTrigger
                        ? 'bg-[#EDF9F2] border-[#CBEFD9] text-[#128C4A]'
                        : def.accent
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-nowrap overflow-hidden">
                      <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#9A968C] whitespace-nowrap truncate">
                        {isTrigger ? 'Trigger' : def.category || 'Action'}
                      </span>
                      {isProNode && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#171614] text-white text-[8.5px] font-mono font-bold tracking-wider whitespace-nowrap shrink-0 leading-none">
                          {isProLocked && <Lock className="w-2.5 h-2.5" />}
                          PRO
                        </span>
                      )}
                      {node.type === 'list_menu' && (
                        <span className="px-1.5 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A] text-[8.5px] font-mono font-semibold whitespace-nowrap shrink-0 leading-none">
                          1-2-3-4
                        </span>
                      )}
                    </div>
                    <div className="text-[12.5px] font-semibold text-[#171614] truncate leading-snug mt-0.5">
                      {node.title || (isTrigger ? 'WhatsApp Trigger' : def.label)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isExecuted && <CheckCircle2 className="w-4 h-4 text-[#128C4A]" />}
                  <GripHorizontal className="w-3.5 h-3.5 text-[#CFCBC0]" />
                </div>
              </div>

              {/* NODE BODY */}
              {isTrigger ? (
                <div className="p-3 space-y-2">
                  {node.config?.triggerType === 'welcome' ? (
                    <div className="text-[11.5px] text-[#55524B] px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1]">
                      Runs on first message from a new contact
                    </div>
                  ) : node.config?.triggerType === 'any' ? (
                    <div className="text-[11.5px] text-[#55524B] px-2.5 py-1.5 rounded-lg bg-[#FAF9F6] border border-[#EAE8E1]">
                      Runs on any incoming WhatsApp message
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {(node.config?.keywords || []).slice(0, 6).map((kw) => (
                        <span
                          key={kw}
                          className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-[#FAF9F6] border border-[#EAE8E1] text-[#171614]"
                        >
                          {kw}
                        </span>
                      ))}
                      {(node.config?.keywords || []).length > 6 && (
                        <span className="text-[10.5px] font-mono text-[#7D7A72] px-1 py-0.5">
                          +{node.config.keywords.length - 6}
                        </span>
                      )}
                      {(node.config?.keywords || []).length === 0 && (
                        <span className="text-[11px] text-[#B42318]">Click to add trigger words</span>
                      )}
                    </div>
                  )}
                  {node.config?.description && (
                    <p className="text-[11px] text-[#7D7A72] line-clamp-2 leading-snug">
                      {node.config.description}
                    </p>
                  )}
                </div>
              ) : isOptionListNode ? (
                <div>
                  <div className="px-3 text-[11.5px] text-[#55524B] truncate h-[38px] flex items-center bg-[#FCFBF9]">
                    {node.type === 'meta_buttons' ? (node.config?.text || 'Tap a button:') : (node.config?.header || 'Choose an option:')}
                  </div>
                  <div className="divide-y divide-[#F4F2EC] border-t border-[#F2F0EA]">
                    {listItems.map((item, idx) => {
                      const handleId = `opt-${idx}`;
                      const hasOut = (edges || []).some(
                        (e) => e.source === node.id && e.sourceHandle === handleId
                      );
                      return (
                        <div
                          key={item.id || idx}
                          className="relative h-[36px] px-3 flex items-center justify-between gap-2 text-xs hover:bg-[#FAF9F6]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-md bg-[#171614] text-white font-mono text-[10.5px] font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="text-[12px] font-medium text-[#171614] truncate">
                              {item.label || `Option ${idx + 1}`}
                            </span>
                          </div>
                          {item.reply && !hasOut && (
                            <span className="text-[9.5px] font-mono text-[#128C4A] shrink-0 mr-2">
                              reply
                            </span>
                          )}

                          {/* Per-option output port (large invisible hit target for easy grabbing at any zoom) */}
                          <div
                            data-port="out"
                            onPointerDown={(e) => handleStartConnect(e, node, handleId)}
                            title={`Drag or click to connect option ${idx + 1}`}
                            className="absolute -right-[16px] top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center cursor-crosshair z-20"
                          >
                            <span
                              className={`w-4 h-4 rounded-full border-2 border-white transition-transform hover:scale-125 shadow-xs ${
                                hasOut ? 'bg-[#128C4A]' : 'bg-[#171614]'
                              }`}
                            />
                          </div>
                          {!hasOut && (
                            <button
                              type="button"
                              data-port="add"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenAddFromPort(node.id, handleId, `${idx + 1}. ${item.label || `Option ${idx + 1}`}`);
                              }}
                              title={`Add action for option ${idx + 1}: ${item.label || `Option ${idx + 1}`}`}
                              className="absolute -right-[34px] top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg bg-white hover:bg-[#128C4A] border border-[#D4D1C8] hover:border-[#128C4A] text-[#55524B] hover:text-white flex items-center justify-center shadow-xs transition-all cursor-pointer z-20"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : isBranchNode ? (
                <div>
                  <div className="px-3 text-[11.5px] text-[#55524B] truncate h-[38px] flex items-center bg-[#FCFBF9]">
                    {summarizeStep(node, products)}
                  </div>
                  <div className="divide-y divide-[#F4F2EC] border-t border-[#F2F0EA]">
                    {(node.type === 'hours_check'
                      ? [
                          { handle: 'true', label: 'Open Hours', color: 'bg-[#128C4A]', text: 'text-[#128C4A]' },
                          { handle: 'false', label: 'Closed / After Hours', color: 'bg-[#9A968C]', text: 'text-[#7D7A72]' }
                        ]
                      : [
                          { handle: 'true', label: 'Match (True)', color: 'bg-[#128C4A]', text: 'text-[#128C4A]' },
                          { handle: 'false', label: 'Else (False)', color: 'bg-[#9A968C]', text: 'text-[#7D7A72]' }
                        ]
                    ).map((branch) => {
                      const hasOut = (edges || []).some(
                        (e) => e.source === node.id && e.sourceHandle === branch.handle
                      );
                      return (
                        <div
                          key={branch.handle}
                          className="relative h-[36px] px-3 flex items-center justify-between text-xs"
                        >
                          <span className={`font-medium text-[11.5px] ${branch.text}`}>{branch.label}</span>
                          <div
                            data-port="out"
                            onPointerDown={(e) => handleStartConnect(e, node, branch.handle)}
                            title={`Drag or click to connect ${branch.label}`}
                            className="absolute -right-[16px] top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center cursor-crosshair z-20"
                          >
                            <span
                              className={`w-4 h-4 rounded-full border-2 border-white hover:scale-125 transition-transform shadow-xs ${branch.color}`}
                            />
                          </div>
                          {!hasOut && (
                            <button
                              type="button"
                              data-port="add"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenAddFromPort(node.id, branch.handle, branch.label);
                              }}
                              title={`Add node on ${branch.label}`}
                              className="absolute -right-[34px] top-1/2 -translate-y-1/2 w-6 h-6 rounded-lg bg-white hover:bg-[#128C4A] border border-[#D4D1C8] hover:border-[#128C4A] text-[#55524B] hover:text-white flex items-center justify-center shadow-xs transition-all cursor-pointer z-20"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-3">
                  <div
                    className={`px-2.5 py-2 rounded-xl border text-[11.5px] line-clamp-2 leading-snug ${
                      isProLocked
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : 'bg-[#FAF9F6] border-[#F0EFEA] text-[#55524B]'
                    }`}
                  >
                    {isProLocked ? (
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Lock className="w-3 h-3 shrink-0" />
                        <span>Pro plan required for AI Reply</span>
                      </span>
                    ) : (
                      summarizeStep(node, products)
                    )}
                  </div>
                </div>
              )}

              {/* STANDARD SINGLE RIGHT OUTPUT PORT (large hit target + drag or click-to-connect) */}
              {!isOptionListNode && !isBranchNode && (
                <>
                  <div
                    data-port="out"
                    onPointerDown={(e) => handleStartConnect(e, node, 'out')}
                    title="Drag or click to connect to another node"
                    style={{ top: 20 }}
                    className="absolute -right-[18px] w-9 h-9 flex items-center justify-center cursor-crosshair z-20"
                  >
                    <span
                      className={`w-4 h-4 rounded-full border-2 border-white transition-transform hover:scale-125 shadow-xs ${
                        isExecuted || hasStdOutEdge ? 'bg-[#128C4A]' : 'bg-[#171614]'
                      }`}
                    />
                  </div>
                  {!hasStdOutEdge && (
                    <button
                      type="button"
                      data-port="add"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenAddFromPort(node.id, 'out', node.title || (isTrigger ? 'Trigger' : def.label));
                      }}
                      title="Add next node"
                      style={{ top: 27 }}
                      className="absolute -right-[36px] w-6 h-6 rounded-lg bg-white hover:bg-[#128C4A] border border-[#D4D1C8] hover:border-[#128C4A] text-[#55524B] hover:text-white flex items-center justify-center shadow-xs transition-all cursor-pointer z-20"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* FLOATING BOTTOM-LEFT N8N CANVAS CONTROLS */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-3.5 left-3.5 z-30 flex items-center gap-1 bg-white/95 backdrop-blur border border-[#E3E0D7] rounded-xl p-1 shadow-md"
      >
        <button
          type="button"
          onClick={() => applyZoom(-0.12)}
          title="Zoom out"
          className="p-1.5 rounded-lg hover:bg-[#FAF9F6] text-[#55524B] hover:text-[#171614] cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <span className="px-1.5 text-[11px] font-mono font-semibold text-[#171614] w-11 text-center tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => applyZoom(0.12)}
          title="Zoom in"
          className="p-1.5 rounded-lg hover:bg-[#FAF9F6] text-[#55524B] hover:text-[#171614] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <div className="w-px h-4 bg-[#EAE8E1] mx-0.5" />
        <button
          type="button"
          onClick={handleFitView}
          title="Fit workflow to screen"
          className="p-1.5 rounded-lg hover:bg-[#FAF9F6] text-[#55524B] hover:text-[#171614] cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (onTidyLayout) onTidyLayout();
            setTimeout(handleFitView, 30);
          }}
          title="Tidy / auto-arrange nodes"
          className="px-2 py-1.5 rounded-lg hover:bg-[#FAF9F6] text-[#55524B] hover:text-[#171614] inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Tidy</span>
        </button>
        <button
          type="button"
          onClick={() => setShowMinimap((v) => !v)}
          title="Toggle minimap"
          className={`p-1.5 rounded-lg cursor-pointer ${
            showMinimap ? 'bg-[#EDF9F2] text-[#128C4A]' : 'hover:bg-[#FAF9F6] text-[#55524B]'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* FLOATING TOP-LEFT HINT OR ACTIVE WIRING BANNER */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute top-3 left-3 z-20 flex items-center gap-2 px-3 py-1.5 rounded-lg backdrop-blur border text-[11px] pointer-events-none transition-colors ${
          connecting
            ? 'bg-[#128C4A] border-[#0F763E] text-white font-medium shadow-md'
            : 'hidden md:flex bg-white/85 border-[#E6E3DB] text-[#7D7A72]'
        }`}
      >
        <Sparkles className={`w-3 h-3 ${connecting ? 'text-white' : 'text-[#128C4A]'}`} />
        <span>
          {connecting
            ? 'Drop or click any target node to connect · Press Esc to cancel'
            : 'Drag nodes freely · Drag or click dots to wire · Scroll to zoom · Drag canvas to pan'}
        </span>
      </div>

      {/* FLOATING BOTTOM-RIGHT MINIMAP */}
      {showMinimap && minimapData && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3.5 right-3.5 z-20 hidden sm:block w-40 h-24 rounded-xl bg-white/95 backdrop-blur border border-[#E3E0D7] shadow-md overflow-hidden p-1.5"
        >
          <svg
            className="w-full h-full"
            viewBox={`${minimapData.minX} ${minimapData.minY} ${minimapData.w} ${minimapData.h}`}
            preserveAspectRatio="xMidYMid meet"
          >
            {(edges || []).map((e) => {
              const s = nodeMap[e.source];
              const t = nodeMap[e.target];
              if (!s || !t) return null;
              return (
                <line
                  key={e.id}
                  x1={s.pos.x + NODE_WIDTH}
                  y1={s.pos.y + 42}
                  x2={t.pos.x}
                  y2={t.pos.y + 42}
                  stroke="#C7C3B8"
                  strokeWidth="8"
                />
              );
            })}
            {allNodes.map((n) => (
              <rect
                key={n.id}
                x={n.pos.x}
                y={n.pos.y}
                width={NODE_WIDTH}
                height={n.type === 'list_menu' ? 160 : 88}
                rx="18"
                fill={
                  selectedNodeId === n.id
                    ? '#171614'
                    : n.id === 'trigger'
                      ? '#128C4A'
                      : n.type === 'ai_reply'
                        ? '#F59E0B'
                        : '#8E8A80'
                }
              />
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}
