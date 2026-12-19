import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  ArrowRight,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  Maximize2,
  Minus,
  Plus,
  Star,
  Workflow,
} from 'lucide-react';
import { useApp } from '../store';
import type { ChoiceEvent, Project, Stage, StageEvent } from '../types';
import { getAsset } from '../lib/compiler';
import { resolveAssetUrl } from '../lib/exporter';
import { IconButton, Select } from './common';

const NODE_W = 238;
const NODE_H = 136;
const BRANCH_COLORS = ['#ffc66d', '#ff8a9b', '#7dd3fc', '#b59cff', '#7ee0b0', '#ff9d7a'];

interface Edge {
  id: string;
  from: Stage;
  to: Stage;
  kind: 'next' | 'choice';
  label: string;
  color: string;
  condition?: string;
  eventId?: string;
  optionId?: string;
  order: number;
}

function truncateLabel(s: string, max = 15): string {
  const t = (s || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function cubicPoint(p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number], t: number): [number, number] {
  const u = 1 - t;
  const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
  const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
  return [x, y];
}

function collectEdges(project: Project): Edge[] {
  const edges: Edge[] = [];
  const pairCount = new Map<string, number>();
  let order = 0;
  for (const s of project.stages) {
    if (s.nextStageId) {
      const to = project.stages.find((x) => x.id === s.nextStageId);
      if (to) {
        const key = `${s.id}->${to.id}`;
        const idx = pairCount.get(key) ?? 0;
        pairCount.set(key, idx + 1);
        edges.push({ id: `next-${s.id}`, from: s, to, kind: 'next', label: '默认后继', color: '#8d99b8', order: idx });
        order++;
      }
    }
  }
  let colorIdx = 0;
  for (const s of project.stages) {
    const choices = s.events.filter((e): e is ChoiceEvent => e.type === 'choice').sort((a, b) => a.start - b.start);
    for (const c of choices) {
      for (const o of c.options) {
        const to = project.stages.find((x) => x.id === o.targetStageId);
        if (!to) continue;
        const key = `${s.id}->${to.id}`;
        const idx = pairCount.get(key) ?? 0;
        pairCount.set(key, idx + 1);
        edges.push({
          id: `choice-${s.id}-${c.id}-${o.id}`,
          from: s,
          to,
          kind: 'choice',
          label: o.text || '选项',
          color: BRANCH_COLORS[colorIdx % BRANCH_COLORS.length],
          condition: o.condition,
          eventId: c.id,
          optionId: o.id,
          order: idx,
        });
        colorIdx++;
        order++;
      }
    }
  }
  void order;
  return edges;
}

function edgeGeometry(edge: Edge) {
  const [sx, sy] = [edge.from.graph.x + NODE_W, edge.from.graph.y + NODE_H / 2];
  const [tx, ty] = [edge.to.graph.x, edge.to.graph.y + NODE_H / 2];
  const same = edge.from.id === edge.to.id;
  const dx = same ? 130 : Math.max(70, Math.abs(tx - sx) * 0.46);
  const bend = (edge.order % 3 - 1) * 20;
  let c1: [number, number];
  let c2: [number, number];
  let end: [number, number];
  if (same) {
    c1 = [sx + 130, sy - 100];
    c2 = [tx - 40, ty - 110];
    end = [sx, sy - 14];
  } else {
    const dir = tx >= sx ? 1 : -1;
    c1 = [sx + dx * dir, sy + bend];
    c2 = [tx - dx * dir, ty + bend];
    end = [tx, ty];
  }
  const p0: [number, number] = [sx, sy];
  const p3 = end;
  const d = `M ${sx} ${sy} C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p3[0]} ${p3[1]}`;
  // 同一对节点之间的多条边（默认后继 / 多个选项）把标签错开在曲线不同位置，避免重叠
  const labelOffsets = [0, -0.17, 0.17, -0.27, 0.27];
  const labelT = Math.min(0.82, Math.max(0.18, 0.5 + labelOffsets[edge.order % labelOffsets.length]));
  const mid = cubicPoint(p0, c1, c2, p3, labelT);
  return { d, mid, start: p0, end: p3, c1, c2 };
}

export function RouteGraph() {
  const project = useApp((s) => s.project);
  const selectedStageId = useApp((s) => s.selectedStageId);
  const selectStage = useApp((s) => s.selectStage);
  const openStageFromGraph = useApp((s) => s.openStageFromGraph);
  const addStage = useApp((s) => s.addStage);
  const connectStages = useApp((s) => s.connectStages);
  const setStartStage = useApp((s) => s.setStartStage);
  const updateEvent = useApp((s) => s.updateEvent);
  const checkpoint = useApp((s) => s.checkpoint);
  const patchStageTransient = useApp((s) => s.patchStageTransient);
  const commitTransient = useApp((s) => s.commitTransient);
  const mutate = useApp((s) => s.mutate);
  const selectEvent = useApp((s) => s.selectEvent);
  const setActiveTab = useApp((s) => s.setActiveTab);
  const askConfirm = useApp((s) => s.askConfirm);
  const showToast = useApp((s) => s.showToast);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [view, setView] = useState({ x: 40, y: 28, k: 0.92 });
  const [panning, setPanning] = useState(false);
  const [connecting, setConnecting] = useState<{ fromId: string; x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);

  const edges = useMemo(() => collectEdges(project), [project]);
  const selectedStage = project.stages.find((s) => s.id === selectedStageId) ?? null;

  const fitView = useCallback(() => {
    const el = canvasRef.current;
    if (!el || project.stages.length === 0) return;
    const nodes = project.stages;
    const minX = Math.min(...nodes.map((s) => s.graph.x));
    const minY = Math.min(...nodes.map((s) => s.graph.y));
    const maxX = Math.max(...nodes.map((s) => s.graph.x + NODE_W));
    const maxY = Math.max(...nodes.map((s) => s.graph.y + NODE_H));
    const bw = Math.max(200, maxX - minX);
    const bh = Math.max(160, maxY - minY);
    const w = el.clientWidth;
    const h = el.clientHeight;
    const k = Math.max(0.35, Math.min(1.15, Math.min((w - 120) / bw, (h - 110) / bh)));
    setView({
      k,
      x: (w - bw * k) / 2 - minX * k,
      y: (h - bh * k) / 2 - minY * k + 8,
    });
  }, [project.stages]);

  useLayoutEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => fitView());
    ro.observe(el);
    fitView();
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => fitView(), 30);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.stages.length]);

  // 原生 wheel 监听，支持以光标为中心缩放
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      setView((prev) => {
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        const k = Math.max(0.35, Math.min(1.9, prev.k * factor));
        const wx = (mx - prev.x) / prev.k;
        const wy = (my - prev.y) / prev.k;
        return { k, x: mx - wx * k, y: my - wy * k };
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const clientToWorld = (clientX: number, clientY: number, v = view): { x: number; y: number } => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: (clientX - rect.left - v.x) / v.k, y: (clientY - rect.top - v.y) / v.k };
  };

  const hitTestNode = (worldX: number, worldY: number): Stage | undefined => {
    return project.stages.find(
      (s) => worldX >= s.graph.x - 6 && worldX <= s.graph.x + NODE_W + 6 && worldY >= s.graph.y - 6 && worldY <= s.graph.y + NODE_H + 6,
    );
  };

  const startPan = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('.graph-node') || (e.target as HTMLElement).closest('.graph-zoom')) return;
    e.preventDefault();
    setPanning(true);
    const sx = e.clientX;
    const sy = e.clientY;
    const v0 = view;
    const onMove = (ev: PointerEvent) => {
      setView({ ...v0, x: v0.x + (ev.clientX - sx), y: v0.y + (ev.clientY - sy) });
    };
    const onUp = () => {
      setPanning(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startNodeDrag = (e: React.PointerEvent, stage: Stage) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('.node-port')) return;
    e.stopPropagation();
    selectStage(stage.id);
    const sx = e.clientX;
    const sy = e.clientY;
    const ox = stage.graph.x;
    const oy = stage.graph.y;
    let started = false;
    let lastGraph = stage.graph;
    const onMove = (ev: PointerEvent) => {
      if (!started && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return;
      if (!started) {
        started = true;
        checkpoint();
      }
      const dx = (ev.clientX - sx) / view.k;
      const dy = (ev.clientY - sy) / view.k;
      lastGraph = { x: Math.round(ox + dx), y: Math.round(oy + dy) };
      patchStageTransient(stage.id, { graph: lastGraph });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (started) commitTransient();
      void lastGraph;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startConnect = (e: React.PointerEvent, stage: Stage) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const portWorld = { x: stage.graph.x + NODE_W, y: stage.graph.y + NODE_H / 2 };
    const move = (ev: PointerEvent) => {
      const w = clientToWorld(ev.clientX, ev.clientY);
      setConnecting({ fromId: stage.id, x1: portWorld.x, y1: portWorld.y, x2: w.x, y2: w.y });
      const hit = hitTestNode(w.x, w.y);
      setHoverTarget(hit && hit.id !== stage.id ? hit.id : null);
    };
    const initW = clientToWorld(e.clientX, e.clientY);
    setConnecting({ fromId: stage.id, x1: portWorld.x, y1: portWorld.y, x2: initW.x, y2: initW.y });
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setHoverTarget(null);
      setConnecting(null);
      const w = clientToWorld(ev.clientX, ev.clientY);
      const hit = hitTestNode(w.x, w.y);
      if (hit && hit.id !== stage.id) {
        connectStages(stage.id, hit.id);
      } else if (hit && hit.id === stage.id) {
        showToast('不能把默认后继连接到自身', 'error');
      } else {
        showToast('未命中舞台节点：把连线拖到另一个节点卡片上即可建立默认后继', 'info');
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const autoLayout = () => {
    if (!project.stages.length) return;
    const ids = new Set(project.stages.map((s) => s.id));
    const adj = new Map<string, string[]>();
    for (const s of project.stages) {
      const list: string[] = [];
      if (s.nextStageId && ids.has(s.nextStageId)) list.push(s.nextStageId);
      for (const e of s.events) {
        if (e.type === 'choice') {
          for (const o of e.options) if (o.targetStageId && ids.has(o.targetStageId)) list.push(o.targetStageId);
        }
      }
      adj.set(s.id, Array.from(new Set(list)));
    }
    const startId = project.startStageId && ids.has(project.startStageId) ? project.startStageId : project.stages[0].id;
    const level = new Map<string, number>();
    const queue: string[] = [startId];
    level.set(startId, 0);
    while (queue.length) {
      const id = queue.shift()!;
      const lv = level.get(id)!;
      for (const nb of adj.get(id) || []) {
        if (!level.has(nb)) {
          level.set(nb, lv + 1);
          queue.push(nb);
        }
      }
    }
    let maxLevel = 0;
    for (const lv of level.values()) maxLevel = Math.max(maxLevel, lv);
    let extraCol = maxLevel + 1;
    for (const s of project.stages) {
      if (!level.has(s.id)) {
        level.set(s.id, extraCol);
        extraCol++;
      }
    }
    const groups = new Map<number, Stage[]>();
    for (const s of project.stages) {
      const lv = level.get(s.id)!;
      if (!groups.has(lv)) groups.set(lv, []);
      groups.get(lv)!.push(s);
    }
    const positions = new Map<string, { x: number; y: number }>();
    for (const [lv, list] of groups) {
      list.sort((a, b) => project.stages.indexOf(a) - project.stages.indexOf(b));
      const gap = 196;
      const totalH = (list.length - 1) * gap;
      const baseY = 220 - totalH / 2;
      list.forEach((s, i) => {
        positions.set(s.id, { x: 60 + lv * 330, y: Math.round(baseY + i * gap) });
      });
    }
    mutate((d) => {
      for (const s of d.stages) {
        const pos = positions.get(s.id);
        if (pos) s.graph = pos;
      }
    });
    window.setTimeout(() => fitView(), 40);
    showToast('已按路线层级重新自动排布', 'success');
  };

  const updateOptionTarget = (eventId: string, optionId: string, targetStageId: string) => {
    const ev = project.stages.flatMap((s) => s.events).find((e) => e.id === eventId);
    if (!ev || ev.type !== 'choice') return;
    const options = ev.options.map((o) => (o.id === optionId ? { ...o, targetStageId: targetStageId || null } : o));
    updateEvent(eventId, { options }, { mergeKey: `graph:opt:${eventId}:${optionId}` });
  };

  const selectedChoices = selectedStage
    ? selectedStage.events.filter((e): e is ChoiceEvent => e.type === 'choice').sort((a, b) => a.start - b.start)
    : [];
  const selectedBg = selectedStage ? getAsset(project, selectedStage.backgroundAssetId) : undefined;
  const selectedEdges = selectedStage ? edges.filter((e) => e.from.id === selectedStage.id) : [];
  const incoming = selectedStage ? edges.filter((e) => e.to.id === selectedStage.id) : [];

  const zoomBy = (factor: number) => {
    const el = canvasRef.current;
    if (!el) return;
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    setView((prev) => {
      const k = Math.max(0.35, Math.min(1.9, prev.k * factor));
      const wx = (cx - prev.x) / prev.k;
      const wy = (cy - prev.y) / prev.k;
      return { k, x: cx - wx * k, y: cy - wy * k };
    });
  };

  // 当前选择态下节点高亮
  const selectedIncoming = new Set(incoming.map((e) => e.from.id));

  return (
    <div className="route-view">
      <div className="route-main panel-surface">
        <div className="graph-topbar">
          <div className="view-heading">
            <div className="view-heading-icon"><Workflow size={18} /></div>
            <div>
              <div className="view-heading-title">路线连线器</div>
              <div className="view-heading-sub">拖出节点右侧端口连接默认后继；分支选项的 jump 连线以彩色显示。</div>
            </div>
          </div>
          <div className="graph-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              title="创建一个新的空白舞台节点，并自动放到路线图中"
              onClick={() => {
                const id = addStage({ open: false });
                selectStage(id);
                showToast('已新建舞台并放置在路线图中；双击节点可进入舞台编辑', 'success');
              }}
            >
              <Plus size={14} /> 新建舞台
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={autoLayout} title="根据默认后继与选项跳转计算层级">
              <LayoutGrid size={14} /> 自动布局
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={fitView} title="缩放到显示全部舞台">
              <Maximize2 size={14} /> 适应画布
            </button>
            <div className="graph-zoom">
              <IconButton title="缩小" onClick={() => zoomBy(0.88)}><Minus size={14} /></IconButton>
              <span>{Math.round(view.k * 100)}%</span>
              <IconButton title="放大" onClick={() => zoomBy(1.14)}><Plus size={14} /></IconButton>
            </div>
          </div>
        </div>

        <div
          className={clsx('graph-canvas', panning && 'is-panning')}
          ref={canvasRef}
          onPointerDown={startPan}
          style={{
            backgroundSize: `${24 * view.k}px ${24 * view.k}px`,
            backgroundPosition: `${view.x}px ${view.y}px`,
          }}
        >
          <div className="graph-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
            <svg className="graph-edges" width={5000} height={4000} aria-hidden="true">
              <defs>
                <filter id="edgeGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {edges.map((edge) => {
                const geo = edgeGeometry(edge);
                const active = selectedStage && (edge.from.id === selectedStage.id || edge.to.id === selectedStage.id);
                const label = edge.kind === 'choice' ? truncateLabel(edge.label, 16) : '默认后继';
                const labelW = Math.min(146, label.length * 11 + 22);
                return (
                  <g key={edge.id} className={clsx('graph-edge', `is-${edge.kind}`, active && 'is-active')}>
                    <path d={geo.d} fill="none" stroke="transparent" strokeWidth={14} />
                    <path
                      d={geo.d}
                      fill="none"
                      stroke={edge.color}
                      strokeWidth={active ? 2.8 : 2}
                      strokeOpacity={active ? 1 : 0.72}
                      strokeDasharray={edge.kind === 'choice' ? '7 5' : undefined}
                      strokeLinecap="round"
                      filter={active ? 'url(#edgeGlow)' : undefined}
                    />
                    <circle cx={geo.start[0]} cy={geo.start[1]} r={4} fill={edge.color} />
                    <circle cx={geo.end[0]} cy={geo.end[1]} r={4} fill={edge.color} />
                    <g transform={`translate(${geo.mid[0]}, ${geo.mid[1]})`}>
                      <rect
                        x={-labelW / 2}
                        y={-11}
                        width={labelW}
                        height={22}
                        rx={11}
                        fill="#0d111b"
                        stroke={edge.color}
                        strokeOpacity={edge.kind === 'choice' ? 0.75 : 0.35}
                        strokeWidth={1}
                      />
                      <text textAnchor="middle" y={4} fill={edge.kind === 'choice' ? '#f2e8df' : '#aeb9d2'} fontSize={11} fontFamily="var(--font-ui)">
                        {label}
                      </text>
                    </g>
                  </g>
                );
              })}
              {connecting && (
                <g>
                  <path
                    d={`M ${connecting.x1} ${connecting.y1} C ${connecting.x1 + 110} ${connecting.y1}, ${connecting.x2 - 110} ${connecting.y2}, ${connecting.x2} ${connecting.y2}`}
                    fill="none"
                    stroke="#ffb46b"
                    strokeWidth={2.4}
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                  />
                  <circle cx={connecting.x2} cy={connecting.y2} r={5} fill="#ffb46b" />
                </g>
              )}
            </svg>

            {project.stages.map((stage, idx) => {
              const bg = getAsset(project, stage.backgroundAssetId);
              const isStart = stage.id === project.startStageId;
              const isSelected = stage.id === selectedStageId;
              const isHover = hoverTarget === stage.id;
              const hasChoice = stage.events.some((e) => e.type === 'choice');
              const nvl = stage.events.filter((e) => e.type === 'nvl').length;
              const outEdges = edges.filter((e) => e.from.id === stage.id);
              return (
                <div
                  key={stage.id}
                  className={clsx('graph-node', isSelected && 'is-selected', isStart && 'is-start', isHover && 'is-drop-target')}
                  style={{ left: stage.graph.x, top: stage.graph.y, width: NODE_W, height: NODE_H }}
                  title={`舞台「${stage.name}」\n拖拽移动节点 · 双击进入舞台编辑\nlabel ${stage.label}`}
                  onPointerDown={(e) => startNodeDrag(e, stage)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    openStageFromGraph(stage.id);
                  }}
                >
                  {bg ? (
                    <img className="graph-node-bg" src={resolveAssetUrl(bg.url)} alt="" draggable={false} />
                  ) : (
                    <div className="graph-node-bg is-empty" />
                  )}
                  <div className="graph-node-shade" />
                  <div className="graph-node-content">
                    <div className="graph-node-top">
                      <span className="graph-node-index">{String(idx + 1).padStart(2, '0')}</span>
                      {isStart && (
                        <span className="graph-node-start">
                          <Star size={9} fill="currentColor" /> START
                        </span>
                      )}
                      {stage.id === selectedStageId && <span className="graph-node-current">当前选中</span>}
                    </div>
                    <div className="graph-node-name">{stage.name}</div>
                    <div className="graph-node-label">{stage.label}</div>
                    <div className="graph-node-meta">
                      <span>{stage.events.length} 事件</span>
                      {nvl > 0 && <span>NVL ×{nvl}</span>}
                      {hasChoice && <span className="is-branch">分支</span>}
                    </div>
                  </div>
                  <div className="node-port in" title="默认后继入口（从别的节点右侧端口拖到这里）" />
                  <div
                    className="node-port out"
                    title="按住拖动到另一个舞台，建立默认后继连接"
                    onPointerDown={(e) => startConnect(e, stage)}
                  >
                    <ArrowRight size={11} />
                  </div>
                  {outEdges.length > 0 && <span className="node-out-count">{outEdges.length}</span>}
                </div>
              );
            })}
          </div>

          <div className="graph-legend">
            <div className="legend-item"><span className="legend-line solid" /> 默认后继（nextStage）</div>
            <div className="legend-item"><span className="legend-line dashed amber" /> 选项分支（menu → jump）</div>
            <div className="legend-item"><span className="legend-node" /> 双击进入舞台</div>
          </div>
          <div className="graph-hint">
            拖动空白处平移 · 滚轮缩放 · 从节点右侧 <span className="hint-port">→</span> 拖出连线
          </div>
        </div>
      </div>

      <aside className="graph-side panel-surface">
        {selectedStage ? (
          <>
            <div className="graph-side-head">
              <div className="graph-side-head-text">
                <div className="graph-side-eyebrow">SELECTED STAGE</div>
                <div className="graph-side-title">{selectedStage.name}</div>
                <code className="graph-side-label">{selectedStage.label}</code>
              </div>
              {selectedStage.id === project.startStageId && (
                <span className="start-pill"><Star size={10} fill="currentColor" /> 起始</span>
              )}
            </div>
            <div className="graph-side-thumb">
              {selectedBg ? <img src={resolveAssetUrl(selectedBg.url)} alt="" /> : <div className="graph-side-thumb-empty">无背景</div>}
              <div className="graph-side-thumb-stats">
                <span><b>{selectedStage.events.length}</b> 事件</span>
                <span><b>{selectedEdges.length}</b> 出边</span>
                <span><b>{incoming.length}</b> 入边</span>
              </div>
            </div>
            {selectedStage.description && <p className="graph-side-desc">{selectedStage.description}</p>}
            <div className="graph-side-actions">
                  <button type="button" className="btn btn-primary btn-block" onClick={() => openStageFromGraph(selectedStage.id)} title="打开这个舞台的时间轴与预览，编辑其中的对白、NVL、立绘与特效">
                <ExternalLink size={14} /> 在舞台编辑器中打开
              </button>
              {selectedStage.id !== project.startStageId && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStartStage(selectedStage.id)} title="把该舞台设为起始舞台：label start 将跳转到这里">
                  <Star size={13} /> 设为起始舞台
                </button>
              )}
            </div>

            <div className="graph-side-block">
              <div className="graph-side-block-title">默认后继 <span className="count-pill">{selectedStage.nextStageId ? 1 : 0}</span></div>
              <Select
                value={selectedStage.nextStageId ?? ''}
                onChange={(v) => connectStages(selectedStage.id, v || null)}
                ariaLabel="默认后继舞台"
              >
                <option value="">（无 · 舞台结束时 return）</option>
                {project.stages.filter((s) => s.id !== selectedStage.id).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
              <div className="field-hint">也可以在画布上从节点右侧端口拖到目标节点来修改。</div>
            </div>

            <div className="graph-side-block">
              <div className="graph-side-block-title">
                分支选择 <span className="count-pill">{selectedChoices.length}</span>
              </div>
              {selectedChoices.length === 0 && (
                <div className="graph-side-empty">
                  该舞台还没有 menu 选择事件。可在舞台时间轴上点击「分支」插入，再回到这里查看连线。
                </div>
              )}
              {selectedChoices.map((ce) => (
                <div key={ce.id} className="graph-choice-card">
                  <div className="graph-choice-title">
                    <GitBranch size={13} />
                    <span>{ce.prompt || '（无提示语）'}</span>
                      <button
                        type="button"
                        className="link-btn"
                        title="在舞台编辑器中打开这个选择事件，编辑选项、条件与变量操作"
                      onClick={() => {
                        openStageFromGraph(selectedStage.id);
                        selectEvent(ce.id);
                        setActiveTab('stage');
                      }}
                    >
                      编辑
                    </button>
                  </div>
                  {ce.options.map((o, i) => {
                    const color = BRANCH_COLORS[i % BRANCH_COLORS.length];
                    const target = project.stages.find((s) => s.id === o.targetStageId);
                    return (
                      <div key={o.id} className="graph-choice-opt">
                        <div className="graph-choice-opt-head">
                          <span className="branch-dot" style={{ background: color }} />
                          <span className="graph-choice-opt-text">{o.text}</span>
                          {o.condition?.trim() && <span className="graph-cond" title={`if ${o.condition}`}>if</span>}
                        </div>
                        <Select
                          value={o.targetStageId ?? ''}
                          onChange={(v) => updateOptionTarget(ce.id, o.id, v)}
                          ariaLabel={`选项 ${o.text} 的目标舞台`}
                        >
                          <option value="">（不跳转）</option>
                          {project.stages.map((s) => (
                            <option key={s.id} value={s.id}>{s.name}</option>
                          ))}
                        </Select>
                        {target && (
                          <div className="graph-choice-jump">
                            <span>jump</span> <code>{target.label}</code>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {incoming.length > 0 && (
              <div className="graph-side-block">
                <div className="graph-side-block-title">谁通向这里 <span className="count-pill">{incoming.length}</span></div>
                <div className="graph-incoming-list">
                  {incoming.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className="graph-incoming-item"
                      onClick={() => selectStage(e.from.id)}
                    >
                      <span className="branch-dot" style={{ background: e.color }} />
                      <span className="graph-incoming-from">{e.from.name}</span>
                      <span className="graph-incoming-label">{e.kind === 'choice' ? truncateLabel(e.label, 12) : '默认后继'}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="graph-side-tip">
              <b>小贴士：</b>路线图只改变「默认后继」与分支目标，不会改变舞台内事件的时间与顺序。删除舞台时相关连线会自动清空。
            </div>
          </>
        ) : (
          <div className="graph-side-empty">点击任意舞台节点查看详情与路线。</div>
        )}
      </aside>
    </div>
  );
}
