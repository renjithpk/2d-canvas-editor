import React, { useState, useEffect } from 'react';
import type { DesignDocument, LayoutElement } from '../core/dsl/types';
import { Copy, Check, AlertTriangle, Trash2 } from 'lucide-react';
import { formatExprForDisplay, parseExpr } from '../core/dsl/exprParser';
import { CAR_MODELS } from './cars';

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
  const inputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    onChange(val);
    setCursorIndex(e.target.selectionStart || 0);
    setIsOpen(true);
    setSelectedIndex(0);
  };

  const handleSelect = (e: React.SyntheticEvent<HTMLInputElement>) => {
    setCursorIndex(e.currentTarget.selectionStart || 0);
  };

  return (
    <div className="autocomplete-container">
      <input
        id={id}
        ref={inputRef}
        type="text"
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
        style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', width: '100%' }}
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

interface SidebarProps {
  design: DesignDocument;
  onChangeDesign: (newDesign: DesignDocument) => void;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onDeleteElement: (id: string) => void;
}

export function Sidebar({ design, onChangeDesign, selectedId, setSelectedId, onDeleteElement }: SidebarProps) {
  const [activeTab, setActiveTab] = useState<'global' | 'inspector' | 'json'>('global');
  const [jsonText, setJsonText] = useState('');

  const [jsonError, setJsonError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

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

  const renderGlobalSliders = () => {
    const keys = Object.keys(design.config);
    return (
      <div className="control-group">
        <div className="section-title">Global Variables</div>
        {keys.map((key) => {
          const val = design.config[key];
          if (typeof val === 'number') {
            // Compute smart limits based on name and value
            let min = 0;
            let max = val * 2 || 100;
            let step = 0.5;

            if (key.includes('Offset') || key.includes('Position')) {
              min = val < 0 ? val * 2 : -val - 50;
              max = val < 0 ? -val + 50 : val * 2 + 50;
              step = 1;
            } else if (key.includes('Riser') || key.includes('Tread')) {
              min = 4;
              max = 18;
              step = 0.1;
            } else if (key.includes('Clear')) {
              min = 3;
              max = 18;
              step = 0.5;
            } else if (key.includes('W') || key.includes('Depth') || key.includes('Size')) {
              min = 10;
              max = val * 2 + 10;
              step = 1;
            }

            return (
              <div key={key} className="control-card">
                <div className="input-field">
                  <label htmlFor={`global-${key}`}>{key.replace(/([A-Z])/g, ' $1')}</label>
                  <div className="input-row">
                    <input
                      id={`global-${key}`}
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={val}
                      onChange={(e) => updateGlobalParam(key, parseFloat(e.target.value))}
                      className="slider-input"
                    />
                    <input
                      type="number"
                      value={val}
                      step={step}
                      onChange={(e) => {
                        const parsed = parseFloat(e.target.value);
                        if (!isNaN(parsed)) updateGlobalParam(key, parsed);
                      }}
                      className="input-text"
                      style={{ padding: '4px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}
                    />
                  </div>
                </div>
              </div>
            );
          } else if (typeof val === 'boolean') {
            return (
              <div key={key} className="control-card">
                <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center' }}>
                  <label htmlFor={`global-bool-${key}`} style={{ fontSize: '13px', fontWeight: '500', flex: 1 }}>
                    {key.replace(/([A-Z])/g, ' $1')}
                  </label>
                  <input
                    id={`global-bool-${key}`}
                    type="checkbox"
                    checked={val}
                    onChange={(e) => updateGlobalParam(key, e.target.checked)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                  />
                </div>
              </div>
            );
          } else if (typeof val === 'string' && key.endsWith('Model')) {
            return (
              <div key={key} className="control-card">
                <div className="input-field">
                  <label htmlFor={`global-select-${key}`}>{key.replace(/([A-Z])/g, ' $1')}</label>
                  <select
                    id={`global-select-${key}`}
                    value={val}
                    onChange={(e) => updateGlobalParam(key, e.target.value)}
                    className="input-select"
                    style={{ width: '100%', padding: '6px', marginTop: '4px' }}
                  >
                    {CAR_MODELS.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.label} ({m.lengthM}m, {m.heightIn}")
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          } else if (typeof val === 'object' && val !== null && 'model' in val) {
            const carVal = val as { enabled: boolean; positionFromWall: number; model: string; flipped: boolean };
            const updateCarProp = (prop: string, propVal: any) => {
              updateGlobalParam(key, {
                ...carVal,
                [prop]: propVal
              });
            };

            return (
              <div key={key} className="control-card" style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '13px', fontWeight: 'bold', textTransform: 'uppercase', color: 'var(--color-brand)' }}>
                    {key.replace(/([A-Z])/g, ' $1')}
                  </label>
                  <input
                    type="checkbox"
                    checked={carVal.enabled}
                    onChange={(e) => updateCarProp('enabled', e.target.checked)}
                    style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                  />
                </div>
                {carVal.enabled && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                    <div className="input-field">
                      <label style={{ fontSize: '11px' }}>Model</label>
                      <select
                        value={carVal.model}
                        onChange={(e) => updateCarProp('model', e.target.value)}
                        className="input-select"
                        style={{ width: '100%', padding: '6px', marginTop: '2px' }}
                      >
                        {CAR_MODELS.map(m => (
                          <option key={m.id} value={m.id}>
                            {m.label} ({m.lengthM}m, {m.heightIn}")
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="input-field">
                      <label style={{ fontSize: '11px' }}>Flip Direction</label>
                      <button
                        className="btn"
                        onClick={() => updateCarProp('flipped', !carVal.flipped)}
                        style={{ width: '100%', justifyContent: 'center', marginTop: '2px', padding: '6px' }}
                      >
                        {carVal.flipped ? 'Flipped (←)' : 'Normal (→)'}
                      </button>
                    </div>

                    <div className="input-field">
                      <label style={{ fontSize: '11px' }}>Position from Wall (in)</label>
                      <div className="input-row">
                        <input
                          type="range"
                          min={0}
                          max={300}
                          step={1}
                          value={carVal.positionFromWall}
                          onChange={(e) => updateCarProp('positionFromWall', parseInt(e.target.value) || 0)}
                          className="slider-input"
                        />
                        <input
                          type="number"
                          value={carVal.positionFromWall}
                          onChange={(e) => updateCarProp('positionFromWall', parseInt(e.target.value) || 0)}
                          className="input-text"
                          style={{ width: '60px', padding: '4px', textAlign: 'center', fontFamily: 'var(--font-mono)' }}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          }
          return null;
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

    return (
      <div key={prop} className="control-card">
        <div className="input-field">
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
        </div>
      </div>
    );
  };

  const renderInspector = () => {
    if (!selectedElement) {
      return (
        <div className="inspector-empty">
          <AlertTriangle size={36} />
          <div>
            <h3 style={{ fontSize: '15px', color: 'var(--text-primary)', marginBottom: '4px' }}>No Element Selected</h3>
            <p style={{ fontSize: '12px' }}>Click any element on the visual canvas grid to inspect and snap its properties.</p>
          </div>
        </div>
      );
    }

    const coordinateProps = ['xLeft', 'xRight', 'x', 'cx', 'yBottom', 'yTop', 'y', 'startY', 'totalHeight', 'targetRiser', 'targetTread', 'runner', 'riser', 'thickness', 'model', 'flipped'];

    return (
      <div className="control-group">
        <div className="section-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Element Inspector</span>
          <button className="btn" onClick={() => setSelectedId(null)} style={{ padding: '2px 6px', fontSize: '10px' }}>Clear Selection</button>
        </div>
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
