import { formatInches } from './format';
import type { Config, FixedConstants, Expr, LabelText, LayoutElement, BoundsCache } from './types';

export type EvalContext = Record<string, number | string | boolean>;

export function resolveExpr(expr: Expr, ctx: EvalContext, fixed: FixedConstants, config: Config, cache: BoundsCache): number {
  const r = (e: Expr) => resolveExpr(e, ctx, fixed, config, cache);
  if (expr === undefined || expr === null) return 0;
  if (typeof expr === 'number') return expr;
  if (typeof expr === 'boolean') return expr ? 1 : 0;
  if (typeof expr === 'string') {
    if (expr in ctx) {
      const val = ctx[expr];
      if (typeof val === 'number') return val;
      if (typeof val === 'string') {
        const num = parseFloat(val);
        if (!isNaN(num)) return num;
      }
    }
    return 0; // default for unresolved strings
  }
  if ('config'    in expr) return Number(config[expr.config]) || 0;
  if ('fixed'     in expr) return Number(fixed[expr.fixed]) || 0;
  if ('leftEdge'  in expr) return cache.get(expr.leftEdge)?.leftEdge ?? 0;
  if ('rightEdge' in expr) return cache.get(expr.rightEdge)?.rightEdge ?? 0;
  if ('top'       in expr) return cache.get(expr.top)?.top ?? 0;
  if ('bottom'    in expr) return cache.get(expr.bottom)?.bottom ?? 0;
  if ('add'   in expr) return r(expr.add[0])   + r(expr.add[1]);
  if ('sub'   in expr) return r(expr.sub[0])   - r(expr.sub[1]);
  if ('mul'   in expr) return r(expr.mul[0])   * r(expr.mul[1]);
  if ('div'   in expr) return r(expr.div[0])   / r(expr.div[1]);
  if ('max'   in expr) return Math.max(r(expr.max[0]), r(expr.max[1]));
  if ('min'   in expr) return Math.min(r(expr.min[0]), r(expr.min[1]));
  if ('mid'   in expr) return (r(expr.mid[0]) + r(expr.mid[1])) / 2;
  if ('round' in expr) return Math.round(r(expr.round));
  if ('floor' in expr) return Math.floor(r(expr.floor));
  if ('ceil'  in expr) return Math.ceil(r(expr.ceil));
  if ('neg'   in expr) return -r(expr.neg);
  if ('abs'   in expr) return Math.abs(r(expr.abs));
  if ('if'    in expr) return r(expr.if[0]) ? r(expr.if[1]) : r(expr.if[2]);
  if ('stairTopAt' in expr || 'stairBottomAt' in expr) {
    const [id, xExpr] = 'stairTopAt' in expr ? expr.stairTopAt : expr.stairBottomAt;
    const geo = cache.getFlightGeo?.(id);
    if (!geo) throw new Error(`stairTopAt/stairBottomAt: no stair flight found with id "${id}"`);
    const x = r(xExpr);
    const { leftAnchorX, rightAnchorX, startY, actualRiser, actualTread, dir } = geo;
    const xFromLow = dir === 1 ? x - leftAnchorX : rightAnchorX - x;
    const noseIndex = actualTread > 0.001 ? Math.ceil(xFromLow / actualTread) : 0;
    const noseY = startY + noseIndex * actualRiser;
    if ('stairTopAt' in expr) return noseY;
    const substrate = fixed.stairSubstrateThick ?? 12; // fallback constant
    return noseY - substrate;
  }
  throw new Error('Unknown expression: ' + JSON.stringify(expr));
}

export function resolveValue(expr: Expr, ctx: EvalContext, fixed: FixedConstants, config: Config, cache: BoundsCache): number | string | boolean {
  if (typeof expr === 'string' && expr in ctx) return ctx[expr];
  return resolveExpr(expr, ctx, fixed, config, cache);
}

export function resolveText(text: LabelText, ctx: EvalContext, fixed: FixedConstants, config: Config, cache: BoundsCache): string {
  const r = (e: Expr) => resolveExpr(e, ctx, fixed, config, cache);
  if (typeof text === 'string') return text;
  if ('parts' in text) return text.parts.map(p => {
    if (typeof p === 'string') return p;
    if ('fmt' in p) return formatInches(r(p.fmt));
    return r(p.dec[0]).toFixed(p.dec[1]);
  }).join('');
  if (text.expr === undefined) return text.prefix;
  return text.prefix + formatInches(r(text.expr));
}

export function checkWhen(el: LayoutElement, ctx: EvalContext, fixed: FixedConstants, config: Config, cache: BoundsCache): boolean {
  if (!el.when) return true;
  return Boolean(resolveValue(el.when, ctx, fixed, config, cache));
}

export function evaluateDerived(
  derived: readonly [string, Expr][],
  seed: EvalContext,
  fixed: FixedConstants,
  config: Config,
  cache: BoundsCache,
): EvalContext {
  const ctx: EvalContext = { ...seed };
  for (const [name, expr] of derived) {
    ctx[name] = resolveExpr(expr, ctx, fixed, config, cache);
  }
  return ctx;
}
