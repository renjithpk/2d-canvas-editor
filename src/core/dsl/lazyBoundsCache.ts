import type { LayoutElement, Expr, ResolvedBounds, BoundsCache, Config, FixedConstants } from './types';
import { resolveStairFlight, resolveStairBox } from './stairFlightGeometry';
import type { StairFlightGeometry } from './stairFlightGeometry';
import type { EvalContext } from './resolveProps';
import { resolveExpr } from './resolveProps';

interface Registered {
  el: LayoutElement;
  parentId: string | null;
}

export function createLazyBoundsCache(
  elements: LayoutElement[],
  ctx: EvalContext | { current: EvalContext },
  fixed: FixedConstants,
  config: Config,
): BoundsCache {
  const inner = new Map<string, ResolvedBounds>();
  const flightGeos = new Map<string, StairFlightGeometry>();
  const computing = new Set<string>();
  const registry = new Map<string, Registered>();

  const getCtx = (): EvalContext => {
    if (ctx && typeof ctx === 'object' && 'current' in ctx) {
      return (ctx as { current: EvalContext }).current;
    }
    return ctx as EvalContext;
  };

  function register(els: LayoutElement[], parentId: string | null) {
    for (const el of els) {
      registry.set(el.id, { el, parentId });
      if (el.type === 'Group') register(el.children, el.id);
    }
  }
  register(elements, null);

  function r(expr: Expr): number {
    return resolveExpr(expr, getCtx(), fixed, config, proxyCache);
  }

  function getGroupOffset(parentId: string | null): { x: number; y: number } {
    if (!parentId) return { x: 0, y: 0 };
    const reg = registry.get(parentId)!;
    if (reg.el.type !== 'Group') return { x: 0, y: 0 };
    const parentOff = getGroupOffset(reg.parentId);
    return { x: r(reg.el.origin.x) + parentOff.x, y: r(reg.el.origin.y) + parentOff.y };
  }

  function computeBounds(id: string): void {
    if (inner.has(id)) return;
    if (computing.has(id)) throw new Error(`Circular geometry dependency on element "${id}"`);
    computing.add(id);
    try {
      const reg = registry.get(id);
      if (!reg) return;
      const { el, parentId } = reg;
      const off = getGroupOffset(parentId);
      let bounds: ResolvedBounds;

      switch (el.type) {
        case 'Wall': {
          const x = r(el.xLeft) + off.x;
          const thickness = el.thickness !== undefined ? r(el.thickness) : (fixed.extWallThick ?? 6);
          const yBottom = r(el.yBottom) + off.y;
          const yTop = r(el.yTop) + off.y;
          bounds = { leftEdge: x, rightEdge: x + thickness, top: yTop, bottom: yBottom };
          break;
        }
        case 'Slab': {
          const xLeft = r(el.xLeft) + off.x;
          const xRight = r(el.xRight) + off.x;
          const yBottom = r(el.yBottom) + off.y;
          const yTop = r(el.yTop) + off.y;
          bounds = { leftEdge: xLeft, rightEdge: xRight, top: yTop, bottom: yBottom };
          break;
        }
        case 'StairFlightToRight':
        case 'StairFlightToLeft': {
          const geo = resolveStairFlight({
            id: el.id,
            xLeft:  el.xLeft  !== undefined ? r(el.xLeft)  + off.x : undefined,
            xRight: el.xRight !== undefined ? r(el.xRight) + off.x : undefined,
            startY: r(el.startY) + off.y,
            totalHeight: el.totalHeight !== undefined ? r(el.totalHeight) : undefined,
            targetRiser: r(el.targetRiser),
            targetTread: r(el.targetTread),
            dir: el.type === 'StairFlightToRight' ? 1 : -1,
          });
          flightGeos.set(el.id, geo);
          bounds = {
            leftEdge: geo.leftAnchorX,
            rightEdge: geo.rightAnchorX,
            top: geo.startY + geo.steps * geo.actualRiser,
            bottom: geo.startY,
          };
          break;
        }
        case 'Car': {
          const cx = r(el.cx) + off.x;
          const carLength = r(el.carLength);
          const carHeight = r(el.carHeight);
          const flipped = Boolean(resolveValue(el.flipped, getCtx(), fixed, config, proxyCache));
          const plinthH = r(el.plinthH);
          bounds = {
            leftEdge:  flipped ? cx - carLength : cx,
            rightEdge: flipped ? cx : cx + carLength,
            top: plinthH + carHeight,
            bottom: plinthH,
          };
          break;
        }
        case 'StairBox': {
          const xLeft = r(el.xLeft) + off.x;
          const xRight = r(el.xRight) + off.x;
          const yBottom = r(el.yBottom) + off.y;
          const zFront = el.zFront !== undefined ? r(el.zFront) : undefined;
          const zBack  = el.zBack  !== undefined ? r(el.zBack)  : undefined;
          const totalH = el.totalHeight !== undefined ? r(el.totalHeight) : undefined;
          const runner = r(el.runner);
          const riser  = r(el.riser);
          const geo = resolveStairBox({ zFront, zBack, totalHeight: totalH, runner, riser });
          bounds = { leftEdge: xLeft, rightEdge: xRight, bottom: yBottom, top: yBottom + geo.totalHeight };
          break;
        }
        default:
          bounds = { leftEdge: 0, rightEdge: 0, top: 0, bottom: 0 };
      }

      inner.set(id, bounds);
    } finally {
      computing.delete(id);
    }
  }

  // Resolve dynamic values like flipped logic
  function resolveValue(expr: Expr, context: EvalContext, fix: FixedConstants, cfg: Config, cache: BoundsCache): any {
    if (typeof expr === 'string' && expr in context) return context[expr];
    return resolveExpr(expr, context, fix, cfg, cache);
  }

  const proxyCache = {
    get(id: string): ResolvedBounds | undefined {
      if (!inner.has(id)) computeBounds(id);
      return inner.get(id);
    },
    getFlightGeo(id: string): StairFlightGeometry | undefined {
      if (!inner.has(id)) computeBounds(id);
      return flightGeos.get(id);
    },
    set(id: string, bounds: ResolvedBounds): typeof proxyCache {
      inner.set(id, bounds);
      return proxyCache;
    },
    has(id: string): boolean { return inner.has(id); },
    delete(id: string): boolean { return inner.delete(id); },
    clear(): void { inner.clear(); },
    get size(): number { return inner.size; },
    forEach: inner.forEach.bind(inner),
    entries: inner.entries.bind(inner),
    keys: inner.keys.bind(inner),
    values: inner.values.bind(inner),
    [Symbol.iterator]: inner[Symbol.iterator].bind(inner),
    [Symbol.toStringTag]: inner[Symbol.toStringTag],
  } as unknown as BoundsCache;

  return proxyCache;
}
