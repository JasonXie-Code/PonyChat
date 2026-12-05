(function (global) {
  'use strict';

  const STEP = 24;
  const PLAYER_RADIUS = 9;
  const ROUTE_RADIUS = PLAYER_RADIUS + 1;
  const OFFSETS = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1]
  ];

  class RouteQueue {
    constructor() {
      this.entries = [];
    }

    push(entry) {
      const entries = this.entries;
      let i = entries.length;
      entries.push(entry);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (entries[parent].priority <= entry.priority) break;
        entries[i] = entries[parent];
        i = parent;
      }
      entries[i] = entry;
    }

    pop() {
      const entries = this.entries;
      const first = entries[0];
      const tail = entries.pop();
      if (entries.length === 0) return first;
      let i = 0;
      while (i * 2 + 1 < entries.length) {
        let child = i * 2 + 1;
        if (child + 1 < entries.length && entries[child + 1].priority < entries[child].priority) child++;
        if (tail.priority <= entries[child].priority) break;
        entries[i] = entries[child];
        i = child;
      }
      entries[i] = tail;
      return first;
    }
  }

  class PonyvilleNavigator {
    constructor(world) {
      this.world = world;
      this.cols = Math.ceil(world.w / STEP);
      this.rows = Math.ceil(world.h / STEP);
      this.walkable = null;
      this.edges = null;
    }

    _point(col, row) {
      return { x: col * STEP + STEP / 2, y: row * STEP + STEP / 2 };
    }

    _hasClearance(x, y) {
      const world = this.world;
      // Allow characters to wade directly across rivers & brooks!
      return !world.isBlocked(x, y, ROUTE_RADIUS, true);
    }

    _isSegmentWalkable(from, to) {
      const dx = to.x - from.x, dy = to.y - from.y;
      // A one-pixel sample interval and clearance margin keep corner grazes off the route.
      const count = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
      for (let i = 1; i <= count; i++) {
        if (!this._hasClearance(from.x + dx * i / count, from.y + dy * i / count)) return false;
      }
      return true;
    }

    _bake() {
      this.walkable = new Uint8Array(this.cols * this.rows);
      // Each node caches 8 possible edges as two masks: tested and walkable.
      this.edges = new Uint16Array(this.walkable.length);
      for (let row = 0; row < this.rows; row++) {
        for (let col = 0; col < this.cols; col++) {
          const p = this._point(col, row);
          this.walkable[row * this.cols + col] = Number(this._hasClearance(p.x, p.y));
        }
      }
    }

    _nearestNode(p) {
      const col0 = Math.floor(p.x / STEP), row0 = Math.floor(p.y / STEP);
      let nearest = -1, best = Infinity;
      for (let row = Math.max(0, row0 - 2); row <= Math.min(this.rows - 1, row0 + 2); row++) {
        for (let col = Math.max(0, col0 - 2); col <= Math.min(this.cols - 1, col0 + 2); col++) {
          const id = row * this.cols + col;
          if (!this.walkable[id]) continue;
          const q = this._point(col, row);
          const d = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
          if (d >= best || !this._isSegmentWalkable(p, q)) continue;
          best = d;
          nearest = id;
        }
      }
      return nearest;
    }

    _isEdgeWalkable(id, i, col, row, nc, nr) {
      const mask = 1 << i;
      if ((this.edges[id] & mask) === 0) {
        this.edges[id] |= mask;
        const diagonalBlocked = i >= 4 && (!this.walkable[row * this.cols + nc] || !this.walkable[nr * this.cols + col]);
        if (!diagonalBlocked && this._isSegmentWalkable(this._point(col, row), this._point(nc, nr))) {
          this.edges[id] |= mask << 8;
        }
      }
      return (this.edges[id] & (mask << 8)) !== 0;
    }

    findRoute(from, to) {
      if (this.world.isBlocked(from.x, from.y, PLAYER_RADIUS, true) || this.world.isBlocked(to.x, to.y, PLAYER_RADIUS, true)) return null;
      if (this._isSegmentWalkable(from, to)) return [to];
      if (!this.walkable) this._bake();
      const start = this._nearestNode(from), goal = this._nearestNode(to);
      if (start < 0 || goal < 0) return null;

      const goalCol = goal % this.cols, goalRow = Math.floor(goal / this.cols);
      const queue = new RouteQueue();
      const costs = new Float64Array(this.walkable.length).fill(Infinity);
      const parents = new Int32Array(this.walkable.length).fill(-1);
      costs[start] = 0;
      queue.push({ id: start, cost: 0, priority: 0 });
      while (queue.entries.length > 0) {
        const { id, cost } = queue.pop();
        if (id === goal) return this._routePoints(from, to, parents, goal);
        if (cost !== costs[id]) continue;
        const col = id % this.cols, row = Math.floor(id / this.cols);
        for (let i = 0; i < OFFSETS.length; i++) {
          const nc = col + OFFSETS[i][0], nr = row + OFFSETS[i][1];
          if (nc < 0 || nc >= this.cols || nr < 0 || nr >= this.rows) continue;
          const next = nr * this.cols + nc;
          if (!this.walkable[next] || !this._isEdgeWalkable(id, i, col, row, nc, nr)) continue;
          const nextCost = cost + (i < 4 ? 1 : Math.SQRT2);
          if (nextCost >= costs[next]) continue;
          const dx = Math.abs(nc - goalCol), dy = Math.abs(nr - goalRow);
          const heuristic = Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
          costs[next] = nextCost;
          parents[next] = id;
          queue.push({ id: next, cost: nextCost, priority: nextCost + heuristic });
        }
      }
      return null;
    }

    _routePoints(from, to, parents, goal) {
      const points = [to];
      for (let id = goal; id >= 0; id = parents[id]) {
        points.push(this._point(id % this.cols, Math.floor(id / this.cols)));
      }
      points.push(from);
      points.reverse();

      // Keep clear straight stretches, including the exact requested endpoint.
      const route = [];
      for (let start = 0; start < points.length - 1;) {
        let end = start + 1;
        while (end + 1 < points.length && this._isSegmentWalkable(points[start], points[end + 1])) end++;
        route.push(points[end]);
        start = end;
      }
      return route;
    }
  }

  global.PonyvilleNavigator = PonyvilleNavigator;
})(window);
