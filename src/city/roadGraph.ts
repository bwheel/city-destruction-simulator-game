// Road graph: nodes at intersections, undirected edges carrying one lane each way. Pure.

export interface RoadNode {
  id: number;
  x: number;
  z: number;
  edges: number[];
  /** stub ends: cars turn around here, and replacement cars enter here */
  deadEnd: boolean;
}

export interface RoadEdge {
  id: number;
  a: number;
  b: number;
  length: number;
}

export interface RoadGraph {
  nodes: RoadNode[];
  edges: RoadEdge[];
}

export function addNode(g: RoadGraph, x: number, z: number, deadEnd = false): number {
  const id = g.nodes.length;
  g.nodes.push({ id, x, z, edges: [], deadEnd });
  return id;
}

export function addEdge(g: RoadGraph, a: number, b: number): number {
  const na = g.nodes[a]!;
  const nb = g.nodes[b]!;
  const id = g.edges.length;
  g.edges.push({ id, a, b, length: Math.hypot(nb.x - na.x, nb.z - na.z) });
  na.edges.push(id);
  nb.edges.push(id);
  return id;
}

export function otherEnd(g: RoadGraph, edgeId: number, node: number): number {
  const e = g.edges[edgeId]!;
  return e.a === node ? e.b : e.a;
}

/** Is every node with at least one edge reachable from the first such node? */
export function isConnected(g: RoadGraph): boolean {
  const live = g.nodes.filter((n) => n.edges.length > 0);
  if (live.length === 0) return true;
  const seen = new Set<number>([live[0]!.id]);
  const stack = [live[0]!.id];
  while (stack.length) {
    const n = stack.pop()!;
    for (const e of g.nodes[n]!.edges) {
      const o = otherEnd(g, e, n);
      if (!seen.has(o)) {
        seen.add(o);
        stack.push(o);
      }
    }
  }
  return live.every((n) => seen.has(n.id));
}

/** Nearest point on any edge centreline. */
export function nearestOnRoads(g: RoadGraph, x: number, z: number): { edge: number; t: number; x: number; z: number; dist: number } | null {
  let best: { edge: number; t: number; x: number; z: number; dist: number } | null = null;
  for (const e of g.edges) {
    const a = g.nodes[e.a]!;
    const b = g.nodes[e.b]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.dist) best = { edge: e.id, t, x: px, z: pz, dist: d };
  }
  return best;
}
