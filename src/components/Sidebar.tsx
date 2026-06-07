import React, { useState, useEffect } from 'react';
import type { DesignDocument, LayoutElement, BoundsCache } from '../core/dsl/types';
import { Copy, Check, AlertTriangle, Trash2, ChevronDown } from 'lucide-react';
import { formatExprForDisplay, parseExpr } from '../core/dsl/exprParser';
import { CAR_MODELS } from './cars';
import { resolveExpr } from '../core/dsl/resolveProps';
import { formatInches } from '../core/dsl/format';

function getActiveToken(text: string, cursorOffset: number) {
  let start = cursorOffset;
  while (start > 0 && /[a-zA-Z0-9_\.]/.test(text[start - 1])) {
    start--;
  }
  let end = cursorOffset;
  while (end < text.length && /[a-zA-Z0-9_\.]/.test(text[end])) {
    end++;
  }
  return {
    word: text.slice(start, end),
    start,
    end
  };
}

function getSubstitutedExprString(
  expr: any,
  ctx: Record<string, any>,
  fixed: Record<string, number>,
  config: Record<string, any>,
  cache: BoundsCache
): string {
  if (expr === undefined || expr === null) return '';
  if (typeof expr === 'number') return expr.toString();
  if (typeof expr === 'boolean') return expr ? 'true' : 'false';
  if (typeof expr === 'string') {
    try {
      const val = resolveExpr(expr, ctx, fixed, config, cache);
      return formatInches(val);
    } catch {
      return expr;
    }
  }

  if (typeof expr === 'object') {
    if ('config' in expr) {
      try {
        const val = Number(config[expr.config]) || 0;
        return formatInches(val);
      } catch {
        return `config.${expr.config}`;
      }
    }
    if ('fixed' in expr) {
      try {
        const val = Number(fixed[expr.fixed]) || 0;
        return formatInches(val);
      } catch {
        return `fixed.${expr.fixed}`;
      }
    }
    if ('leftEdge' in expr) {
      try {
        const val = cache.get(expr.leftEdge)?.leftEdge ?? 0;
        return formatInches(val);
      } catch {
        return `${expr.leftEdge}.leftEdge`;
      }
    }
    if ('rightEdge' in expr) {
      try {
        const val = cache.get(expr.rightEdge)?.rightEdge ?? 0;
        return formatInches(val);
      } catch {
        return `${expr.rightEdge}.rightEdge`;
      }
    }
    if ('top' in expr) {
      try {
        const val = cache.get(expr.top)?.top ?? 0;
        return formatInches(val);
      } catch {
        return `${expr.top}.top`;
      }
    }
    if ('bottom' in expr) {
      try {
        const val = cache.get(expr.bottom)?.bottom ?? 0;
        return formatInches(val);
      } catch {
        return `${expr.bottom}.bottom`;
      }
    }

    const r = (e: any) => getSubstitutedExprString(e, ctx, fixed, config, cache);

    if ('add' in expr) return `(${r(expr.add[0])} + ${r(expr.add[1])})`;
    if ('sub' in expr) return `(${r(expr.sub[0])} - ${r(expr.sub[1])})`;
    if ('mul' in expr) return `(${r(expr.mul[0])} * ${r(expr.mul[1])})`;
    if ('div' in expr) return `(${r(expr.div[0])} / ${r(expr.div[1])})`;

    if ('max' in expr) return `max(${r(expr.max[0])}, ${r(expr.max[1])})`;
    if ('min' in expr) return `min(${r(expr.min[0])}, ${r(expr.min[1])})`;
    if ('mid' in expr) return `mid(${r(expr.mid[0])}, ${r(expr.mid[1])})`;
    
    if ('round' in expr) return `round(${r(expr.round)})`;
    if ('floor' in expr) return `floor(${r(expr.floor)})`;
    if ('ceil' in expr) return `ceil(${r(expr.ceil)})`;
    if ('neg' in expr) return `-${r(expr.neg)}`;
    if ('abs' in expr) return `abs(${r(expr.abs)})`;

    if ('if' in expr) return `if(${r(expr.if[0])}, ${r(expr.if[1])}, ${r(expr.if[2])})`;
    if ('stairTopAt' in expr) return `stairTopAt(${expr.stairTopAt[0]}, ${r(expr.stairTopAt[1])})`;
    if ('stairBottomAt' in expr) return `stairBottomAt(${expr.stairBottomAt[0]}, ${r(expr.stairBottomAt[1])})`;
  }

  return JSON.stringify(expr);
}

function formatSubstitutedExprForDisplay(
  expr: any,
  ctx: Record<string, any>,
  fixed: Record<string, number>,
  config: Record<string, any>,
  cache: BoundsCache
): string {
  let str = getSubstitutedExprString(expr, ctx, fixed, config, cache);
  if (str.startsWith('(') && str.endsWith(')')) {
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

function getFormulaEvaluationLabel(
  expr: any,
  ctx: Record<string, any> | undefined,
  fixed: Record<string, number> | undefined,
  config: Record<string, any> | undefined,
  cache: BoundsCache | undefined
): string {
  if (expr === undefined || expr === null || expr === '') return '';
  const safeCtx = ctx || {};
  const safeFixed = fixed || {};
  const safeConfig = config || {};
  const safeCache = cache || (new Map() as BoundsCache);
  try {
    const resolvedVal = resolveExpr(expr, safeCtx, safeFixed, safeConfig, safeCache);
    const formattedVal = formatInches(resolvedVal);

    if (typeof expr === 'number') {
      return formattedVal;
    }

    const isTerminal = (e: any): boolean => {
      if (!e || typeof e !== 'object') return true;
      if ('config' in e || 'fixed' in e || 'leftEdge' in e || 'rightEdge' in e || 'top' in e || 'bottom' in e) {
        return true;
      }
      return false;
    };

    if (isTerminal(expr)) {
      return formattedVal;
    }

    const substituted = formatSubstitutedExprForDisplay(expr, safeCtx, safeFixed, safeConfig, safeCache);
    if (substituted === formattedVal) {
      return formattedVal;
    }

    return `${substituted} = ${formattedVal}`;
  } catch (err) {
    return '';
  }
}

interface AutocompleteInputProps {
  id?: string;
  value: string;
  onChange: (newValue: string) => void;
  suggestions: string[];
  placeholder?: string;
}

export function AutocompleteInput({ id, value, onChange, suggestions, placeholder }: AutocompleteInputProps) {
  const [inputValue, setInputValue] = useState(value);
  const [cursorIndex, setCursorIndex] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  // Dynamic height adjustment for textarea when text is long/wraps
  useEffect(() => {
    const textarea = inputRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${Math.max(34, textarea.scrollHeight)}px`;
    }
  }, [inputValue]);

  const active = getActiveToken(inputValue, cursorIndex);
  
  const filtered = active.word
    ? suggestions.filter(s => 
        s.toLowerCase().includes(active.word.toLowerCase()) && 
        s.toLowerCase() !== active.word.toLowerCase()
      )
    : [];

  const handleSelectSuggestion = (suggestion: string) => {
    const newValue = inputValue.slice(0, active.start) + suggestion + inputValue.slice(active.end);
    setInputValue(newValue);
    onChange(newValue);
    setIsOpen(false);

    const newCursor = active.start + suggestion.length;
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(newCursor, newCursor);
      }
    }, 0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (filtered.length > 0 && isOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (prev + 1) % filtered.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev => (prev - 1 + filtered.length) % filtered.length);
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        handleSelectSuggestion(filtered[selectedIndex]);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value.replace(/\r?\n|\r/g, ' ');
    setInputValue(val);
    onChange(val);
    setCursorIndex(e.target.selectionStart || 0);
    setIsOpen(true);
    setSelectedIndex(0);
  };

  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    setCursorIndex(e.currentTarget.selectionStart || 0);
  };

  return (
    <div className="autocomplete-container">
      <textarea
        id={id}
        ref={inputRef}
        value={inputValue}
        placeholder={placeholder}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onSelect={handleSelect}
        onFocus={() => {
          setIsOpen(true);
          if (inputRef.current) {
            setCursorIndex(inputRef.current.selectionStart || 0);
          }
        }}
        onBlur={() => {
          setTimeout(() => setIsOpen(false), 200);
        }}
        className="input-text"
        rows={1}
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '12px',
          width: '100%',
          resize: 'none',
          overflowY: 'hidden',
          minHeight: '34px',
          lineHeight: '1.4',
        }}
      />
      {isOpen && filtered.length > 0 && (
        <ul className="autocomplete-dropdown">
          {filtered.map((suggestion, idx) => (
            <li
              key={suggestion}
              onClick={() => handleSelectSuggestion(suggestion)}
              onMouseDown={(e) => {
                e.preventDefault();
              }}
              onMouseEnter={() => setSelectedIndex(idx)}
              className={`autocomplete-item ${idx === selectedIndex ? 'selected' : ''}`}
            >
              {suggestion}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function getCalculatedValues(
  el: LayoutElement,
  ctx: Record<string, any>,
  fixed: Record<string, number>,
  config: Record<string, any>,
  cache: BoundsCache
) {
  const r = (expr: any) => {
    try {
      return resolveExpr(expr, ctx, fixed, config, cache);
    } catch {
      return 0;
    }
  };

  const values: { label: string; value: string }[] = [];

  // Always compute bounds if present in cache and not zero (or if it's one of the bounded types)
  const bounds = cache ? cache.get(el.id) : null;
  
  if (bounds && (el.type === 'Wall' || el.type === 'Slab' || el.type === 'StairFlightToRight' || el.type === 'StairFlightToLeft' || el.type === 'StairBox' || el.type === 'Car')) {
    const left = bounds.leftEdge;
    const right = bounds.rightEdge;
    const bottom = bounds.bottom;
    const top = bounds.top;
    const width = Math.abs(right - left);
    const height = Math.abs(top - bottom);

    values.push({ label: 'X Left', value: formatInches(left) });
    values.push({ label: 'X Right', value: formatInches(right) });
    values.push({ label: 'Width', value: formatInches(width) });
    values.push({ label: 'Y Bottom', value: formatInches(bottom) });
    values.push({ label: 'Y Top', value: formatInches(top) });
    values.push({ label: 'Height', value: formatInches(height) });
  } else {
    // For elements like Label, DimensionLine, Group
    if (el.type === 'Label') {
      const x = r(el.x);
      const y = r(el.y);
      values.push({ label: 'X Position', value: formatInches(x) });
      values.push({ label: 'Y Position', value: formatInches(y) });
    } else if (el.type === 'DimensionLine') {
      if (el.axis === 'h') {
        const xL = r(el.xLeft);
        const xR = r(el.xRight);
        const y = r(el.y);
        const length = Math.abs(xR - xL);
        values.push({ label: 'X Left', value: formatInches(xL) });
        values.push({ label: 'X Right', value: formatInches(xR) });
        values.push({ label: 'Length', value: formatInches(length) });
        values.push({ label: 'Y Position', value: formatInches(y) });
      } else {
        const x = r(el.x);
        const yB = r(el.yBottom);
        const yT = r(el.yTop);
        const length = Math.abs(yT - yB);
        values.push({ label: 'X Position', value: formatInches(x) });
        values.push({ label: 'Y Bottom', value: formatInches(yB) });
        values.push({ label: 'Y Top', value: formatInches(yT) });
        values.push({ label: 'Length', value: formatInches(length) });
      }
    } else if (el.type === 'Group') {
      const x = r(el.origin.x);
      const y = r(el.origin.y);
      values.push({ label: 'Origin X', value: formatInches(x) });
      values.push({ label: 'Origin Y', value: formatInches(y) });
    }
  }

  // Type-specific extra values (e.g. stair flight details)
  if ((el.type === 'StairFlightToRight' || el.type === 'StairFlightToLeft') && cache?.getFlightGeo) {
    const geo = cache.getFlightGeo(el.id);
    if (geo) {
      values.push({ label: 'Steps', value: String(geo.steps) });
      values.push({ label: 'Actual Riser', value: `${geo.actualRiser.toFixed(2)}"` });
      values.push({ label: 'Actual Tread', value: `${geo.actualTread.toFixed(2)}"` });
    }
  }

  return values;
}

interface SidebarProps {
  design: DesignDocument;
  onChangeDesign: (newDesign: DesignDocument) => void;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onDeleteElement: (id: string) => void;
  ctx?: Record<string, any>;
  cache?: BoundsCache;
}

export function Sidebar({ design, onChangeDesign, selectedId, setSelectedId, onDeleteElement, ctx, cache }: SidebarProps) {
  const [activeTab, setActiveTab] = useState<'global' | 'inspector' | 'json'>('global');
  const [jsonText, setJsonText] = useState('');

  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [filterType, setFilterType] = useState<string>('all');

  // Synchronize JSON text view when design updates
  useEffect(() => {
    setJsonText(JSON.stringify(design, null, 2));
    setJsonError(null);
  }, [design]);

  // If selected element changes, switch to Inspector tab automatically
  useEffect(() => {
    if (selectedId) {
      setActiveTab('inspector');
    }
  }, [selectedId]);

  const handleJsonChange = (val: string) => {
    setJsonText(val);
    try {
      const parsed = JSON.parse(val);
      if (parsed.id && parsed.config && parsed.view) {
        onChangeDesign(parsed);
        setJsonError(null);
      } else {
        setJsonError("Invalid schema: Missing 'id', 'config', or 'view' properties.");
      }
    } catch (err: any) {
      setJsonError(err.message || 'JSON Syntax Error');
    }
  };
  const copyToClipboard = () => {
    navigator.clipboard.writeText(jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Track open state of accordion groups
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Initialize group states from configSchema if not already initialized
  useEffect(() => {
    if (design.configSchema) {
      setOpenGroups(prev => {
        const next = { ...prev };
        design.configSchema?.forEach(g => {
          if (next[g.groupName] === undefined) {
            next[g.groupName] = !(g.collapsed ?? false);
          }
        });
        return next;
      });
    }
  }, [design.configSchema]);

  const toggleGroup = (groupName: string) => {
    setOpenGroups(prev => ({
      ...prev,
      [groupName]: !prev[groupName]
    }));
  };

  // ─── Global Parameters Tab logic ──────────────────────────────────────────
  const updateGlobalParam = (key: string, val: any) => {
    const updatedDesign = {
      ...design,
      config: {
        ...design.config,
        [key]: val,
      },
    };
    onChangeDesign(updatedDesign);
  };

  const renderSchemaItem = (item: any) => {
    if (item.type === 'stair-pair') {
      const flight = item.flight ?? 1;
      const riserKey = `stair${flight}TargetRiser`;
      const treadKey = `stair${flight}TargetTread`;
      const offsetKey = `stair${flight}XOffset`;

      const riserVal = design.config[riserKey] ?? 6.5;
      const treadVal = design.config[treadKey] ?? 11;
      const offsetVal = design.config[offsetKey] ?? 0;

      return (
        <div key={`stair-flight-${flight}`} className="stair-pair-card">
          <div className="stair-pair-title">{item.name || `Flight ${flight} Stairs`}</div>
          <div className="stair-pair-grid">
            <div className="stair-pair-cell">
              <span className="stair-pair-cell-label">Riser</span>
              <div className="stair-pair-input-container">
                <input
                  type="number"
                  step={0.1}
                  min={4}
                  max={18}
                  value={riserVal}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!isNaN(v)) updateGlobalParam(riserKey, v);
                  }}
                  className="stair-pair-input"
                />
                <span className="stair-pair-unit">"</span>
              </div>
            </div>
            <div className="stair-pair-cell">
              <span className="stair-pair-cell-label">Tread</span>
              <div className="stair-pair-input-container">
                <input
                  type="number"
                  step={0.1}
                  min={4}
                  max={18}
                  value={treadVal}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!isNaN(v)) updateGlobalParam(treadKey, v);
                  }}
                  className="stair-pair-input"
                />
                <span className="stair-pair-unit">"</span>
              </div>
            </div>
            <div className="stair-pair-cell">
              <span className="stair-pair-cell-label">Offset</span>
              <div className="stair-pair-input-container">
                <input
                  type="number"
                  step={1}
                  value={offsetVal}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!isNaN(v)) updateGlobalParam(offsetKey, v);
                  }}
                  className="stair-pair-input"
                />
                <span className="stair-pair-unit">"</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (item.type === 'car') {
      const carKey = item.carKey ?? 'car1';
      const val = design.config[carKey] ?? { enabled: true, positionFromWall: 10, model: 'comet', flipped: true };
      const updateCarProp = (prop: string, propVal: any) => {
        updateGlobalParam(carKey, {
          ...val,
          [prop]: propVal
        });
      };

      return (
        <div key={carKey} className="control-card" style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '10px', marginBottom: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase', color: 'var(--color-brand)' }}>
              {item.name || carKey}
            </label>
            <input
              type="checkbox"
              checked={val.enabled}
              onChange={(e) => updateCarProp('enabled', e.target.checked)}
              style={{ width: '16px', height: '16px', cursor: 'pointer' }}
            />
          </div>
          {val.enabled && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '2px' }}>
              <div className="compact-row" style={{ padding: '2px 0' }}>
                <span className="compact-label" style={{ fontSize: '11px' }}>Model</span>
                <select
                  value={val.model}
                  onChange={(e) => updateCarProp('model', e.target.value)}
                  className="input-select"
                  style={{ width: '120px', padding: '3px 6px', fontSize: '11px' }}
                >
                  {CAR_MODELS.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="compact-row" style={{ padding: '2px 0' }}>
                <span className="compact-label" style={{ fontSize: '11px' }}>Direction</span>
                <button
                  className="btn"
                  onClick={() => updateCarProp('flipped', !val.flipped)}
                  style={{ padding: '3px 8px', fontSize: '11px' }}
                >
                  {val.flipped ? 'Flipped (←)' : 'Normal (→)'}
                </button>
              </div>

              <div className="compact-row" style={{ padding: '2px 0' }}>
                <span className="compact-label" style={{ fontSize: '11px' }}>Position</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="range"
                    min={0}
                    max={300}
                    step={1}
                    value={val.positionFromWall}
                    onChange={(e) => updateCarProp('positionFromWall', parseInt(e.target.value) || 0)}
                    style={{ width: '60px', height: '4px' }}
                  />
                  <input
                    type="number"
                    value={val.positionFromWall}
                    onChange={(e) => updateCarProp('positionFromWall', parseInt(e.target.value) || 0)}
                    className="compact-input-number"
                    style={{ width: '40px', padding: '2px', border: '1px solid var(--color-border)', backgroundColor: 'var(--bg-primary)', borderRadius: '2px', fontSize: '11px', textAlign: 'center' }}
                  />
                  <span className="compact-unit-label" style={{ fontSize: '10px' }}>in</span>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    const key = item.key;
    if (!key) return null;
    const val = design.config[key];

    if (item.type === 'boolean') {
      return (
        <div key={key} className="compact-row">
          <label htmlFor={`global-bool-${key}`} className="compact-label">
            {item.name || key.replace(/([A-Z])/g, ' $1')}
          </label>
          <input
            id={`global-bool-${key}`}
            type="checkbox"
            checked={!!val}
            onChange={(e) => updateGlobalParam(key, e.target.checked)}
            style={{ width: '16px', height: '16px', cursor: 'pointer' }}
          />
        </div>
      );
    }

    if (item.type === 'select') {
      return (
        <div key={key} className="compact-row">
          <label htmlFor={`global-select-${key}`} className="compact-label">
            {item.name || key.replace(/([A-Z])/g, ' $1')}
          </label>
          <select
            id={`global-select-${key}`}
            value={val}
            onChange={(e) => updateGlobalParam(key, e.target.value)}
            className="input-select"
            style={{ width: '110px', padding: '4px 6px', fontSize: '12px' }}
          >
            {(item.options || []).map((opt: any) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    // Otherwise it's 'slider' or 'number' (with number value)
    if (typeof val === 'number') {
      const min = item.min !== undefined ? item.min : (val < 0 ? val * 2 : 0);
      const max = item.max !== undefined ? item.max : (val < 0 ? 0 : val * 2 || 100);
      const step = item.step !== undefined ? item.step : 0.5;
      const unit = item.unit || '';

      if (item.type === 'slider') {
        return (
          <div key={key} className="control-card" style={{ marginBottom: '6px', padding: '8px 10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <span className="compact-label" style={{ fontWeight: '500' }}>
                {item.name || key.replace(/([A-Z])/g, ' $1')}
              </span>
              <div className="compact-number-container" style={{ width: '85px' }}>
                <input
                  type="number"
                  value={val}
                  step={step}
                  onChange={(e) => {
                    const parsed = parseFloat(e.target.value);
                    if (!isNaN(parsed)) updateGlobalParam(key, parsed);
                  }}
                  className="compact-input-number"
                />
                {unit && <span className="compact-unit-label">{unit}</span>}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <input
                id={`global-${key}`}
                type="range"
                min={min}
                max={max}
                step={step}
                value={val}
                onChange={(e) => updateGlobalParam(key, parseFloat(e.target.value))}
                className="slider-input"
                style={{ width: '100%' }}
              />
            </div>
          </div>
        );
      }

      return (
        <div key={key} className="compact-row">
          <span className="compact-label">
            {item.name || key.replace(/([A-Z])/g, ' $1')}
          </span>
          <div className="compact-number-container">
            <input
              type="number"
              value={val}
              step={step}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value);
                if (!isNaN(parsed)) updateGlobalParam(key, parsed);
              }}
              className="compact-input-number"
            />
            {unit && <span className="compact-unit-label">{unit}</span>}
          </div>
        </div>
      );
    }

    return null;
  };

  const renderGlobalSliders = () => {
    // If no schema is defined, fallback to grouping everything under a default group
    const groups = design.configSchema || [
      {
        groupName: 'Global Variables',
        collapsed: false,
        items: Object.keys(design.config).map(key => {
          const val = design.config[key];
          if (typeof val === 'boolean') {
            return { type: 'boolean', key, name: key.replace(/([A-Z])/g, ' $1') };
          }
          if (typeof val === 'string' && key.endsWith('Model')) {
            return { type: 'select', key, name: key.replace(/([A-Z])/g, ' $1'), options: CAR_MODELS.map(m => ({ label: m.label, value: m.id })) };
          }
          if (typeof val === 'object' && val !== null && 'model' in val) {
            return { type: 'car', carKey: key, name: key.replace(/([A-Z])/g, ' $1') };
          }
          return {
            type: 'slider',
            key,
            name: key.replace(/([A-Z])/g, ' $1')
          };
        })
      }
    ];

    return (
      <div className="control-group">
        {groups.map((group) => {
          const isExpanded = openGroups[group.groupName] !== false;
          const itemCount = group.items.length;

          return (
            <div key={group.groupName} className={`accordion-group ${isExpanded ? 'open' : ''}`}>
              <button 
                type="button"
                className="accordion-header"
                onClick={() => toggleGroup(group.groupName)}
              >
                <div className="accordion-title-row">
                  <span className="accordion-title">{group.groupName}</span>
                  <span className="accordion-badge">{itemCount}</span>
                </div>
                <ChevronDown size={14} className="accordion-chevron" />
              </button>
              <div className="accordion-content">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {group.items.map(renderSchemaItem)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // ─── Selected Element Inspector Tab logic ──────────────────────────────────
  const selectedElement = design.view.elements.find(el => el.id === selectedId);

  const updateElementProp = (propName: string, value: any) => {
    if (!selectedElement) return;
    const updatedElements = design.view.elements.map((el) => {
      if (el.id === selectedElement.id) {
        return {
          ...el,
          [propName]: value,
        };
      }
      return el;
    }) as LayoutElement[];

    const updatedDesign = {
      ...design,
      view: {
        ...design.view,
        elements: updatedElements,
      },
    };
    onChangeDesign(updatedDesign);
  };

  // Renders the Autocomplete Expression Input for a specific coordinate property
  const renderCoordinateInput = (prop: string, val: any) => {
    // Generate suggestions dictionary
    const suggestions: string[] = [];

    // 1. Config keys
    Object.keys(design.config).forEach(key => suggestions.push(`config.${key}`));

    // 2. Derived keys
    if (design.view.derived) {
      design.view.derived.forEach(d => suggestions.push(d[0]));
    }

    // 3. Element edges
    design.view.elements.forEach(el => {
      if (el.id !== selectedId) {
        suggestions.push(`${el.id}.leftEdge`);
        suggestions.push(`${el.id}.rightEdge`);
        suggestions.push(`${el.id}.top`);
        suggestions.push(`${el.id}.bottom`);
      }
    });

    const evalLabel = getFormulaEvaluationLabel(val, ctx, design.fixed, design.config, cache);

    return (
      <div key={prop} className="control-card">
        <div className="input-field" style={{ marginBottom: 0 }}>
          <label htmlFor={`prop-${prop}`} style={{ textTransform: 'capitalize', margin: 0 }}>
            {prop.replace(/([A-Z])/g, ' $1')}
          </label>
          <AutocompleteInput
            id={`prop-${prop}`}
            value={formatExprForDisplay(val)}
            placeholder="e.g. 24 or wall1.leftEdge + 10"
            suggestions={suggestions}
            onChange={(newStr) => {
              const parsed = parseExpr(newStr);
              updateElementProp(prop, parsed);
            }}
          />
          {evalLabel && (
            <div 
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '11px',
                color: 'var(--color-brand)',
                marginTop: '6px',
                paddingLeft: '4px',
                opacity: 0.9
              }}
            >
              {evalLabel}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCalculatedValues = () => {
    if (!selectedElement || !ctx || !cache) return null;
    const vals = getCalculatedValues(selectedElement, ctx, design.fixed, design.config, cache);
    if (vals.length === 0) return null;

    return (
      <div className="calculated-geometry-container">
        <div className="section-title" style={{ marginTop: '16px', marginBottom: '8px' }}>
          Calculated Geometry
        </div>
        <div className="geometry-grid">
          {vals.map((item, idx) => (
            <div key={idx} className="geometry-cell">
              <div className="geometry-cell-label">{item.label}</div>
              <div className="geometry-cell-value">{item.value}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderInspector = () => {
    const coordinateProps = ['xLeft', 'xRight', 'x', 'cx', 'yBottom', 'yTop', 'y', 'startY', 'totalHeight', 'targetRiser', 'targetTread', 'runner', 'riser', 'thickness', 'model', 'flipped'];

    const filteredElements = design.view.elements.filter(el => {
      if (filterType === 'all') return true;
      if (filterType === 'Stair') {
        return el.type.toLowerCase().includes('stair');
      }
      return el.type === filterType;
    });

    return (
      <div className="control-group">
        <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Element Inspector</span>
          {selectedElement && (
            <button className="btn" onClick={() => setSelectedId(null)} style={{ padding: '2px 6px', fontSize: '10px' }}>Clear Selection</button>
          )}
        </div>

        <div className="control-card" style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', gap: '8px' }}>
            <div className="input-field" style={{ flex: 1 }}>
              <label htmlFor="inspector-filter-type">Filter by Type</label>
              <select
                id="inspector-filter-type"
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="input-select"
                style={{ width: '100%', padding: '6px', marginTop: '4px' }}
              >
                <option value="all">All Types</option>
                <option value="Wall">Wall</option>
                <option value="Slab">Slab</option>
                <option value="Car">Car</option>
                <option value="Stair">Stair</option>
                <option value="Label">Label</option>
                <option value="DimensionLine">Dimension Line</option>
                <option value="Group">Group</option>
              </select>
            </div>
            <div className="input-field" style={{ flex: 1.5 }}>
              <label htmlFor="inspector-select-element">Select Element</label>
              <select
                id="inspector-select-element"
                value={selectedId || ''}
                onChange={(e) => setSelectedId(e.target.value || null)}
                className="input-select"
                style={{ width: '100%', padding: '6px', marginTop: '4px' }}
              >
                <option value="">-- No Element Selected --</option>
                {filteredElements.map(el => (
                  <option key={el.id} value={el.id}>
                    {el.id} ({el.type})
                  </option>
                ))}
                {selectedElement && !filteredElements.some(el => el.id === selectedId) && (
                  <option key={selectedElement.id} value={selectedElement.id}>
                    {selectedElement.id} ({selectedElement.type}) [Selected]
                  </option>
                )}
              </select>
            </div>
          </div>
        </div>

        {!selectedElement ? (
          <div className="inspector-empty">
            <AlertTriangle size={36} />
            <div>
              <h3 style={{ fontSize: '15px', color: 'var(--text-primary)', marginBottom: '4px' }}>No Element Selected</h3>
              <p style={{ fontSize: '12px' }}>Click any element on the visual canvas grid to inspect and snap its properties, or choose one from the dropdown above.</p>
            </div>
          </div>
        ) : (
          <>
            <div className="control-card">
              <div className="input-field">
                <label>Component Type</label>
                <input type="text" value={selectedElement.type} disabled className="input-text" style={{ opacity: 0.6 }} />
              </div>

              <div className="input-field" style={{ marginTop: '12px' }}>
                <label htmlFor="inspector-id">Component ID</label>
                <input
                  id="inspector-id"
                  type="text"
                  value={selectedElement.id}
                  onChange={(e) => updateElementProp('id', e.target.value)}
                  className="input-text"
                />
              </div>
            </div>

            {renderCalculatedValues()}

            <div className="section-title">Position & Expressions</div>
            {coordinateProps.map((prop) => {
              if (!(prop in selectedElement)) return null;
              return renderCoordinateInput(prop, (selectedElement as any)[prop]);
            })}

            <div style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button 
                className="btn" 
                onClick={() => onDeleteElement(selectedElement.id)} 
                style={{ 
                  color: 'var(--color-error)', 
                  borderColor: 'var(--color-error)', 
                  justifyContent: 'center', 
                  padding: '10px',
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                <Trash2 size={14} />
                Delete Element
              </button>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="sidebar-container">
      <div className="tabs-header">
        <button
          className={`tab-btn ${activeTab === 'global' ? 'active' : ''}`}
          onClick={() => setActiveTab('global')}
        >
          Globals
        </button>
        <button
          className={`tab-btn ${activeTab === 'inspector' ? 'active' : ''}`}
          onClick={() => setActiveTab('inspector')}
        >
          Inspector
        </button>
        <button
          className={`tab-btn ${activeTab === 'json' ? 'active' : ''}`}
          onClick={() => setActiveTab('json')}
        >
          JSON DSL
        </button>
      </div>

      <div className="tab-content">
        {activeTab === 'global' && renderGlobalSliders()}
        {activeTab === 'inspector' && renderInspector()}
        {activeTab === 'json' && (
          <div className="editor-container">
            <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center', marginBottom: '8px' }}>
              <div className="section-title" style={{ margin: 0 }}>RAW DESIGN DSL SCHEMA</div>
              <button className="btn btn-icon" onClick={copyToClipboard} title="Copy DSL JSON">
                {copied ? <Check size={14} className="text-success" /> : <Copy size={14} />}
              </button>
            </div>
            <textarea
              className="json-textarea"
              value={jsonText}
              onChange={(e) => handleJsonChange(e.target.value)}
            />
            {jsonError ? (
              <div className="validation-bar invalid">
                <span>Invalid JSON: {jsonError}</span>
              </div>
            ) : (
              <div className="validation-bar valid">
                <span>✓ Schema Evaluates Correctly</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
