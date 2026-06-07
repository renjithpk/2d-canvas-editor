import { useState, useMemo, useEffect } from 'react';
import { Canvas } from './components/Canvas';
import { Sidebar } from './components/Sidebar';
import { stairCrossSectionTemplate } from './core/templates/stairCrossSection';
import { createLazyBoundsCache } from './core/dsl/lazyBoundsCache';
import { evaluateDerived, type EvalContext } from './core/dsl/resolveProps';
import type { DesignDocument, LayoutElement } from './core/dsl/types';
import { FileDown, RefreshCw, Layers, Sun, Moon } from 'lucide-react';

const STORAGE_KEY = '2d-canvas-editor-design';

import { CAR_MODELS } from './components/cars';

const IN_PER_M = 39.3701;

function loadInitialDesign(): DesignDocument {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.id && parsed.view) {
        if (!parsed.configSchema && stairCrossSectionTemplate.configSchema) {
          parsed.configSchema = stairCrossSectionTemplate.configSchema;
        }
        return parsed;
      }
    }
  } catch {
    // Ignore error
  }
  return stairCrossSectionTemplate;
}

export default function App() {
  const [design, setDesign] = useState<DesignDocument>(loadInitialDesign);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return (localStorage.getItem('2d-canvas-editor-theme') as 'dark' | 'light') || 'dark';
    } catch {
      return 'dark';
    }
  });

  // Sync theme to document element class and local storage
  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light-theme');
    } else {
      document.documentElement.classList.remove('light-theme');
    }
    try {
      localStorage.setItem('2d-canvas-editor-theme', theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  // Sync state to local storage automatically
  useEffect(() => {
    const timeout = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(design));
    }, 200);
    return () => clearTimeout(timeout);
  }, [design]);

  // Seeding initial car model properties from configuration variables
  const seedCtx = useMemo(() => {
    const config = design.config;
    
    // Normalize car1
    let car1 = config.car1;
    if (typeof car1 !== 'object' || car1 === null) {
      car1 = {
        enabled: config.car1Enabled ?? true,
        positionFromWall: config.car1PositionFromWall ?? 137,
        model: config.car1Model ?? 'innova',
        flipped: config.car1Flipped ?? true,
      };
    }
    
    // Normalize car2
    let car2 = config.car2;
    if (typeof car2 !== 'object' || car2 === null) {
      car2 = {
        enabled: config.car2Enabled ?? true,
        positionFromWall: config.car2PositionFromWall ?? 10,
        model: config.car2Model ?? 'comet',
        flipped: config.car2Flipped ?? true,
      };
    }

    const m1 = CAR_MODELS.find(m => m.id === car1.model) ?? CAR_MODELS[0];
    const m2 = CAR_MODELS.find(m => m.id === car2.model) ?? CAR_MODELS[0];
    
    return {
      car1LengthIn:         Math.round(m1.lengthM * IN_PER_M),
      car1HeightIn:         m1.heightIn,
      car1Model:            m1.id,
      car1Enabled:          car1.enabled ?? true,
      car1Flipped:          car1.flipped ?? true,
      car1PositionFromWall: car1.positionFromWall ?? 137,
      
      car2LengthIn:         Math.round(m2.lengthM * IN_PER_M),
      car2HeightIn:         m2.heightIn,
      car2Model:            m2.id,
      car2Enabled:          car2.enabled ?? true,
      car2Flipped:          car2.flipped ?? true,
      car2PositionFromWall: car2.positionFromWall ?? 10,
    };
  }, [design.config]);

  // Compute lazy bounds cache and derived layout context
  const { evalContext, cache } = useMemo(() => {
    const ctxRef: { current: EvalContext } = { current: seedCtx };

    // Evaluate geometry boundaries lazily first
    const cacheInstance = createLazyBoundsCache(
      design.view.elements,
      ctxRef,
      design.fixed,
      design.config
    );

    // Accumulate derived parameters top-to-bottom
    const evaluated = evaluateDerived(
      design.view.derived || [],
      seedCtx,
      design.fixed,
      design.config,
      cacheInstance
    );

    ctxRef.current = evaluated;

    return { evalContext: evaluated, cache: cacheInstance };
  }, [design.view, seedCtx, design.fixed, design.config]);

  const resetToTemplate = () => {
    if (window.confirm("Are you sure you want to reset all modifications back to the default template?")) {
      setDesign(stairCrossSectionTemplate);
      setSelectedId(null);
    }
  };

  const downloadJsonDesign = () => {
    const blob = new Blob([JSON.stringify(design, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${design.id || 'design'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleAddElement = (newEl: LayoutElement) => {
    setDesign((prev) => {
      return {
        ...prev,
        view: {
          ...prev.view,
          elements: [...prev.view.elements, newEl],
        },
      };
    });
    setSelectedId(newEl.id);
  };

  const handleDeleteElement = (id: string) => {
    setDesign((prev) => {
      return {
        ...prev,
        view: {
          ...prev.view,
          elements: prev.view.elements.filter(el => el.id !== id),
        },
      };
    });
    setSelectedId(null);
  };

  return (
    <div className="app-container">
      {/* 2D Visual Canvas rendering panel */}
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        {/* Global Toolbar Header */}
        <header className="canvas-header" style={{ borderBottom: '1px solid var(--color-border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <Layers className="text-brand" style={{ color: 'var(--color-brand)' }} size={24} />
            <div>
              <h2 style={{ fontSize: '14px', color: 'var(--text-primary)', margin: 0, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                {design.name.toUpperCase()}
              </h2>
              <p style={{ fontSize: '10px', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', letterSpacing: '0.05em' }}>
                DECLARATIVE LAYOUT COORDINATOR & CAD SYSTEM
              </p>
            </div>
          </div>
          
          <div className="toolbar">
            <button 
              className="btn" 
              onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
            <button className="btn" onClick={resetToTemplate}>
              <RefreshCw size={14} />
              Reset Template
            </button>
            <button className="btn btn-primary" onClick={downloadJsonDesign}>
              <FileDown size={14} />
              Export JSON File
            </button>
          </div>
        </header>

        <Canvas 
          design={design}
          config={design.config}
          fixed={design.fixed}
          ctx={evalContext}
          cache={cache}
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          onAddElement={handleAddElement}
          onDeleteElement={handleDeleteElement}
        />
      </div>

      {/* Sidebar configuration, inspector, and JSON editors */}
      <Sidebar 
        design={design}
        onChangeDesign={setDesign}
        selectedId={selectedId}
        setSelectedId={setSelectedId}
        onDeleteElement={handleDeleteElement}
        ctx={evalContext}
        cache={cache}
      />
    </div>
  );
}
