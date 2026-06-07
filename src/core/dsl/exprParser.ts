import type { Expr } from './types';

// ==========================================
// SERIALIZATION (Expr -> String)
// ==========================================

export function exprToString(expr: Expr): string {
  if (expr === undefined || expr === null) return '';
  if (typeof expr === 'number') return expr.toString();
  if (typeof expr === 'string') return expr;

  if (typeof expr === 'object') {
    if ('config' in expr) return `config.${expr.config}`;
    if ('fixed' in expr) return `fixed.${expr.fixed}`;
    if ('leftEdge' in expr) return `${expr.leftEdge}.leftEdge`;
    if ('rightEdge' in expr) return `${expr.rightEdge}.rightEdge`;
    if ('top' in expr) return `${expr.top}.top`;
    if ('bottom' in expr) return `${expr.bottom}.bottom`;

    if ('add' in expr) return `(${exprToString(expr.add[0])} + ${exprToString(expr.add[1])})`;
    if ('sub' in expr) return `(${exprToString(expr.sub[0])} - ${exprToString(expr.sub[1])})`;
    if ('mul' in expr) return `(${exprToString(expr.mul[0])} * ${exprToString(expr.mul[1])})`;
    if ('div' in expr) return `(${exprToString(expr.div[0])} / ${exprToString(expr.div[1])})`;

    if ('max' in expr) return `max(${exprToString(expr.max[0])}, ${exprToString(expr.max[1])})`;
    if ('min' in expr) return `min(${exprToString(expr.min[0])}, ${exprToString(expr.min[1])})`;
    if ('mid' in expr) return `mid(${exprToString(expr.mid[0])}, ${exprToString(expr.mid[1])})`;
    
    if ('round' in expr) return `round(${exprToString(expr.round)})`;
    if ('floor' in expr) return `floor(${exprToString(expr.floor)})`;
    if ('ceil' in expr) return `ceil(${exprToString(expr.ceil)})`;
    if ('neg' in expr) return `-${exprToString(expr.neg)}`;
    if ('abs' in expr) return `abs(${exprToString(expr.abs)})`;

    if ('if' in expr) return `if(${exprToString(expr.if[0])}, ${exprToString(expr.if[1])}, ${exprToString(expr.if[2])})`;
    if ('stairTopAt' in expr) return `stairTopAt(${exprToString(expr.stairTopAt[0])}, ${exprToString(expr.stairTopAt[1])})`;
    if ('stairBottomAt' in expr) return `stairBottomAt(${exprToString(expr.stairBottomAt[0])}, ${exprToString(expr.stairBottomAt[1])})`;
  }

  // Fallback for complex structures not handled
  return JSON.stringify(expr);
}

// Clean up unnecessary outermost parentheses for readability
export function formatExprForDisplay(expr: Expr): string {
  let str = exprToString(expr);
  if (str.startsWith('(') && str.endsWith(')')) {
    // Quick heuristic: if there's no mismatched parens if we strip the outer ones
    let openCount = 0;
    let safeToStrip = true;
    for (let i = 1; i < str.length - 1; i++) {
      if (str[i] === '(') openCount++;
      if (str[i] === ')') openCount--;
      if (openCount < 0) { safeToStrip = false; break; }
    }
    if (safeToStrip && openCount === 0) {
      str = str.slice(1, -1);
    }
  }
  return str;
}

// Extract dependent element IDs from an expression
export function extractDependentIds(expr: Expr): string[] {
  if (!expr || typeof expr === 'number') return [];
  if (typeof expr === 'string') return []; // Strings are usually derived/context variables

  const ids = new Set<string>();

  function traverse(e: any) {
    if (!e || typeof e !== 'object') return;
    
    if ('leftEdge' in e) ids.add(e.leftEdge);
    else if ('rightEdge' in e) ids.add(e.rightEdge);
    else if ('top' in e) ids.add(e.top);
    else if ('bottom' in e) ids.add(e.bottom);
    else {
      // Traverse all keys
      for (const key in e) {
        if (Array.isArray(e[key])) {
          e[key].forEach(traverse);
        } else if (typeof e[key] === 'object') {
          traverse(e[key]);
        }
      }
    }
  }

  traverse(expr);
  return Array.from(ids);
}

// ==========================================
// DESERIALIZATION (String -> Expr)
// ==========================================

export function parseExpr(input: string): Expr {
  const trimmed = input.trim();
  if (!trimmed) return undefined as any;

  // Lexer
  const tokens: string[] = [];
  let current = 0;
  while (current < trimmed.length) {
    let char = trimmed[current];
    if (/\s/.test(char)) {
      current++;
      continue;
    }
    if (/[()+,*/-]/.test(char)) {
      tokens.push(char);
      current++;
      continue;
    }
    if (/[a-zA-Z0-9_\.]/.test(char)) {
      let val = '';
      while (current < trimmed.length && /[a-zA-Z0-9_\.]/.test(trimmed[current])) {
        val += trimmed[current];
        current++;
      }
      tokens.push(val);
      continue;
    }
    // Unknown character, skip or throw
    current++;
  }

  let pos = 0;

  function peek(): string | null {
    return pos < tokens.length ? tokens[pos] : null;
  }

  function consume(): string {
    return tokens[pos++];
  }

  function parseExpression(): Expr {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? { add: [left, right] } : { sub: [left, right] };
    }
    return left;
  }

  function parseTerm(): Expr {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      left = op === '*' ? { mul: [left, right] } : { div: [left, right] };
    }
    return left;
  }

  function parseFactor(): Expr {
    const token = peek();
    if (!token) throw new Error("Unexpected end of expression");

    if (token === '-') {
      consume();
      return { neg: parseFactor() };
    }

    if (token === '(') {
      consume();
      const expr = parseExpression();
      if (peek() === ')') consume();
      return expr;
    }

    consume(); // consume identifier or number

    // Number
    if (!isNaN(Number(token))) {
      return Number(token);
    }

    // Function call
    if (peek() === '(') {
      consume(); // consume '('
      const args: Expr[] = [];
      if (peek() !== ')') {
        args.push(parseExpression());
        while (peek() === ',') {
          consume();
          args.push(parseExpression());
        }
      }
      if (peek() === ')') consume();

      switch (token) {
        case 'max': return { max: [args[0], args[1]] };
        case 'min': return { min: [args[0], args[1]] };
        case 'mid': return { mid: [args[0], args[1]] };
        case 'round': return { round: args[0] };
        case 'floor': return { floor: args[0] };
        case 'ceil': return { ceil: args[0] };
        case 'abs': return { abs: args[0] };
        case 'if': return { if: [args[0], args[1], args[2]] };
        case 'stairTopAt': return { stairTopAt: [args[0] as string, args[1]] };
        case 'stairBottomAt': return { stairBottomAt: [args[0] as string, args[1]] };
      }
      return token; // fallback
    }

    // Member access: config.x, wall1.leftEdge
    if (token.includes('.')) {
      const [obj, prop] = token.split('.');
      if (obj === 'config') return { config: prop };
      if (obj === 'fixed') return { fixed: prop };
      if (prop === 'leftEdge') return { leftEdge: obj };
      if (prop === 'rightEdge') return { rightEdge: obj };
      if (prop === 'top') return { top: obj };
      if (prop === 'bottom') return { bottom: obj };
    }

    // Variable reference
    return token;
  }

  try {
    return parseExpression();
  } catch (e) {
    // If parse fails, attempt JSON parse as fallback or return string literal
    try {
      return JSON.parse(input);
    } catch {
      return input;
    }
  }
}
