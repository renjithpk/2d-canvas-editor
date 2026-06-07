import React, { useState, useRef, useEffect } from 'react';
import type { DesignDocument, LayoutElement, BoundsCache, Config, FixedConstants } from '../core/dsl/types';
import { resolveExpr, resolveText, checkWhen } from '../core/dsl/resolveProps';
import { extractDependentIds } from '../core/dsl/exprParser';
import { resolveStairBox } from '../core/dsl/stairFlightGeometry';
import { ZoomIn, ZoomOut, Maximize, MousePointer, Columns, Square, ChevronsUp, Car as CarIcon } from 'lucide-react';
import { Car } from './cars/Car';
import { formatInches } from '../core/dsl/format';

interface CanvasProps {
  design: DesignDocument;
  config: Config;
  fixed: FixedConstants;
  ctx: Record<string, any>;
  cache: BoundsCache;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  onAddElement: (newEl: LayoutElement) => void;
  onDeleteElement: (id: string) => void;
}

const RULER_WIDTH = 48;
const RULER_HEIGHT = 20;

function getTickInterval(zoom: number) {
  const targetMajorPx = 80;
  const minIntervalInches = targetMajorPx / zoom;

  const allowedIntervals = [
    { major: 1, minor: 0.25 },
    { major: 3, minor: 1 },
    { major: 6, minor: 1 },
    { major: 12, minor: 3 },
    { major: 24, minor: 6 },
    { major: 60, minor: 12 },
    { major: 120, minor: 24 },
    { major: 240, minor: 60 },
    { major: 600, minor: 120 },
    { major: 1200, minor: 240 }
  ];

  for (const interval of allowedIntervals) {
    if (interval.major >= minIntervalInches) {
      return interval;
    }
  }
  return allowedIntervals[allowedIntervals.length - 1];
}

function formatRulerTick(inches: number): string {
  const isNegative = inches < 0;
  const absInches = Math.abs(inches);
  const feet = Math.floor(absInches / 12);
  const remainingInches = Math.round((absInches % 12) * 10) / 10;
  const sign = isNegative ? '-' : '';
  const inchStr = remainingInches.toString();
  return `${sign}${feet}'-${inchStr}"`;
}

export function Canvas({ design, config, fixed, ctx, cache, selectedId, setSelectedId, onAddElement, onDeleteElement }: CanvasProps) {
  const [zoom, setZoom] = useState(1.8);
  const [pan, setPan] = useState({ x: 300, y: 450 });
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(null);
  const [activeTool, setActiveTool] = useState<'pan' | 'wall' | 'slab' | 'stair' | 'car' | 'measure'>('pan');
  const [drawStart, setDrawStart] = useState<{ x: number; y: number } | null>(null);
  const [drawCurrent, setDrawCurrent] = useState<{ x: number; y: number } | null>(null);
  const [measurements, setMeasurements] = useState<{ x1: number; y1: number; x2: number; y2: number }[]>([]);  const clampZoom = (nextZoom: number) => {
    let minZ = 0.2;
    if (design.view.maxBounds) {
      const { minX, maxX, minY, maxY } = design.view.maxBounds;
      const boundsW = Math.max(1, maxX - minX);
      const boundsH = Math.max(1, maxY - minY);
      const viewportW = Math.max(1, dimensions.width - RULER_WIDTH);
      const viewportH = Math.max(1, dimensions.height - RULER_HEIGHT);

      const minZoomX = viewportW / boundsW;
      const minZoomY = viewportH / boundsH;
      
      minZ = Math.max(0.2, Math.min(minZoomX, minZoomY));
    }
    return Math.max(minZ, Math.min(8, nextZoom));
  };

  const clampPan = (nextPan: { x: number; y: number }, currentZoom: number) => {
    if (!design.view.maxBounds) return nextPan;

    const { minX, maxX, minY, maxY } = design.view.maxBounds;

    const minPanX = dimensions.width - maxX * currentZoom;
    const maxPanX = RULER_WIDTH - minX * currentZoom;
    const minPanY = dimensions.height + minY * currentZoom;
    const maxPanY = RULER_HEIGHT + maxY * currentZoom;

    let x = nextPan.x;
    let y = nextPan.y;

    if (minPanX > maxPanX) {
      x = (minPanX + maxPanX) / 2;
    } else {
      x = Math.max(minPanX, Math.min(maxPanX, x));
    }

    if (minPanY > maxPanY) {
      y = (minPanY + maxPanY) / 2;
    } else {
      y = Math.max(minPanY, Math.min(maxPanY, y));
    }

    return { x, y };
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeTool !== 'pan') {
          setActiveTool('pan');
        } else {
          setSelectedId(null);
        }
        setDrawStart(null);
        setDrawCurrent(null);
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const activeTag = document.activeElement?.tagName.toLowerCase();
        if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;
        if (selectedId) {
          onDeleteElement(selectedId);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTool, selectedId, onDeleteElement, setSelectedId]);

  useEffect(() => {
    if (!svgRef.current) return;
    const updateSize = () => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect) {
        setDimensions({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    const timer = setTimeout(updateSize, 100);
    return () => {
      window.removeEventListener('resize', updateSize);
      clearTimeout(timer);
    };
  }, []);

  const svgRef = useRef<SVGSVGElement | null>(null);

  const tx = (x: number) => pan.x + x * zoom;
  const ty = (y: number) => pan.y - y * zoom; // Flipped Y so positive goes up

  // Auto-center canvas to fit design bounding box
  const fitToView = () => {
    const nextZoom = 1.8;
    const clampedZoom = clampZoom(nextZoom);
    const rect = svgRef.current?.getBoundingClientRect();
    const width = rect?.width || dimensions.width;
    const height = rect?.height || dimensions.height;
    const centerX = RULER_WIDTH + (width - RULER_WIDTH) / 2;
    const centerY = RULER_HEIGHT + (height - RULER_HEIGHT) / 2;
    
    let originX = 0;
    let originY = 0;

    if (design.view.maxBounds) {
      const { minX, maxX, minY, maxY } = design.view.maxBounds;
      originX = (minX + maxX) / 2;
      originY = (minY + maxY) / 2;
    } else {
      // Fallback if maxBounds is not defined
      const targetPan = {
        x: RULER_WIDTH + (width - RULER_WIDTH) * 0.35,
        y: RULER_HEIGHT + (height - RULER_HEIGHT) * 0.75
      };
      setZoom(clampedZoom);
      setPan(clampPan(targetPan, clampedZoom));
      return;
    }

    const targetPan = {
      x: centerX - originX * clampedZoom,
      y: centerY + originY * clampedZoom
    };

    setZoom(clampedZoom);
    setPan(clampPan(targetPan, clampedZoom));
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fitToView();
    }, 50);
    return () => clearTimeout(timer);
  }, [design.id, design.view.name]);

  useEffect(() => {
    if (!design.view.maxBounds) return;
    const clampedZoom = clampZoom(zoom);
    const clampedPan = clampPan(pan, clampedZoom);
    if (clampedZoom !== zoom) {
      setZoom(clampedZoom);
    }
    if (clampedPan.x !== pan.x || clampedPan.y !== pan.y) {
      setPan(clampedPan);
    }
  }, [dimensions, design.view.maxBounds, zoom, pan]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    if (mouseX < RULER_WIDTH || mouseY < RULER_HEIGHT) {
      return;
    }

    const docX = (mouseX - pan.x) / zoom;
    const docY = (pan.y - mouseY) / zoom;

    // Snap cursor coordinates to standard 6" layout increments
    const snap = 6;
    const snapX = Math.round(docX / snap) * snap;
    const snapY = Math.round(docY / snap) * snap;

    if (activeTool === 'pan') {
      if (e.target === svgRef.current) {
        setIsDragging(true);
        setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        setSelectedId(null);
      }
    } else {
      // Only start drawing if clicking the background, not an existing element (except when measuring)
      if (activeTool !== 'measure' && e.target !== svgRef.current) {
        return;
      }
      // Drawing drag anchor initialization
      setDrawStart({ x: snapX, y: snapY });
      setDrawCurrent({ x: snapX, y: snapY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (rect) {
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const docX = (mouseX - pan.x) / zoom;
      const docY = (pan.y - mouseY) / zoom;
      
      const snap = 6;
      const snapX = Math.round(docX / snap) * snap;
      const snapY = Math.round(docY / snap) * snap;

      const insideCanvas = mouseX >= RULER_WIDTH && mouseY >= RULER_HEIGHT;
      if (insideCanvas) {
        setCursorCoords({ x: snapX, y: snapY });
      } else {
        setCursorCoords(null);
      }

      if (activeTool === 'pan') {
        if (isDragging) {
          setPan(clampPan({
            x: e.clientX - dragStart.x,
            y: e.clientY - dragStart.y
          }, zoom));
        }
      } else {
        // Dragging preview update
        if (drawStart) {
          setDrawCurrent({ x: snapX, y: snapY });
        }
      }
    }
  };

  const handleMouseUp = () => {
    if (activeTool === 'pan') {
      setIsDragging(false);
    } else {
      if (drawStart && drawCurrent) {
        if (activeTool === 'measure') {
          const dx = Math.abs(drawCurrent.x - drawStart.x);
          const dy = Math.abs(drawCurrent.y - drawStart.y);
          if (Math.max(dx, dy) > 2) {
            const isHorizontal = dx >= dy;
            const committed = {
              x1: drawStart.x,
              y1: drawStart.y,
              x2: isHorizontal ? drawCurrent.x : drawStart.x,
              y2: isHorizontal ? drawStart.y : drawCurrent.y
            };
            setMeasurements([...measurements, committed]);
          }
          setDrawStart(null);
          setDrawCurrent(null);
          return;
        }

        const dx = Math.abs(drawCurrent.x - drawStart.x);
        const dy = Math.abs(drawCurrent.y - drawStart.y);

        if (activeTool !== 'car' && dx === 0 && dy === 0) {
          setDrawStart(null);
          setDrawCurrent(null);
          return;
        }

        let newEl: LayoutElement | null = null;
        const totalElements = design.view.elements.length;

        if (activeTool === 'wall') {
          const finalYBottom = Math.min(drawStart.y, drawCurrent.y);
          let finalYTop = Math.max(drawStart.y, drawCurrent.y);
          // If the user drags mostly horizontally (height dy < 12), default height to 96 inches (8 feet)
          if (dy < 12) {
            finalYTop = finalYBottom + 96;
          }
          newEl = {
            type: 'Wall',
            id: `wall-drawn-${totalElements + 1}`,
            xLeft: Math.min(drawStart.x, drawCurrent.x),
            yBottom: finalYBottom,
            yTop: finalYTop,
            thickness: dx < 4 ? 6 : Math.max(4, Math.min(dx, 12))
          };
        } else if (activeTool === 'slab') {
          newEl = {
            type: 'Slab',
            id: `slab-drawn-${totalElements + 1}`,
            xLeft: Math.min(drawStart.x, drawCurrent.x),
            xRight: Math.max(drawStart.x, drawCurrent.x),
            yBottom: Math.min(drawStart.y, drawCurrent.y),
            yTop: Math.max(drawStart.y, drawCurrent.y)
          };
        } else if (activeTool === 'stair') {
          newEl = {
            type: 'StairFlightToRight',
            id: `stair-drawn-${totalElements + 1}`,
            xLeft: Math.min(drawStart.x, drawCurrent.x),
            startY: Math.min(drawStart.y, drawCurrent.y),
            totalHeight: Math.max(12, dy),
            targetRiser: 6.5,
            targetTread: 11
          };
        } else if (activeTool === 'car') {
          newEl = {
            type: 'Car',
            cx: drawStart.x,
            plinthH: drawStart.y,
            carLength: 'car1LengthIn',
            carHeight: 'car1HeightIn',
            model: 'car1Model',
            flipped: 'car1Flipped',
            id: `car-drawn-${totalElements + 1}`
          };
        }

        if (newEl) {
          onAddElement(newEl);
        }
      }
      setDrawStart(null);
      setDrawCurrent(null);
    }
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
    setDrawStart(null);
    setDrawCurrent(null);
    setCursorCoords(null);
  };

  const renderSelectionGrips = (x: number, y: number, w: number, h: number) => {
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} fill="none" className="selected-outline" />
        <rect x={x - 3} y={y - 3} width={6} height={6} className="cad-grip" />
        <rect x={x + w - 3} y={y - 3} width={6} height={6} className="cad-grip" />
        <rect x={x - 3} y={y + h - 3} width={6} height={6} className="cad-grip" />
        <rect x={x + w - 3} y={y + h - 3} width={6} height={6} className="cad-grip" />
      </g>
    );
  };

  const renderGrid = () => {
    const width = dimensions.width;
    const height = dimensions.height;
    const minorSpacing = 12; // 1 foot
    const majorSpacing = 60; // 5 feet

    const minX = Math.floor((RULER_WIDTH - pan.x) / zoom / minorSpacing) * minorSpacing;
    const maxX = Math.ceil((width - pan.x) / zoom / minorSpacing) * minorSpacing;
    const minY = Math.floor((pan.y - height) / zoom / minorSpacing) * minorSpacing;
    const maxY = Math.ceil((pan.y - RULER_HEIGHT) / zoom / minorSpacing) * minorSpacing;

    const lines = [];

    // vertical lines
    for (let x = minX; x <= maxX; x += minorSpacing) {
      const isMajor = x % majorSpacing === 0;
      const stroke = isMajor ? 'var(--color-grid-major)' : 'var(--color-grid-minor)';
      const strokeWidth = isMajor ? 1.0 : 0.6;
      const xPos = tx(x);
      lines.push(
        <line key={`v-${x}`} x1={xPos} y1={RULER_HEIGHT} x2={xPos} y2={height} stroke={stroke} strokeWidth={strokeWidth} />
      );
    }

    // horizontal lines
    for (let y = minY; y <= maxY; y += minorSpacing) {
      const isMajor = y % majorSpacing === 0;
      const stroke = isMajor ? 'var(--color-grid-major)' : 'var(--color-grid-minor)';
      const strokeWidth = isMajor ? 1.0 : 0.6;
      const yPos = ty(y);
      lines.push(
        <line key={`h-${y}`} x1={RULER_WIDTH} y1={yPos} x2={width} y2={yPos} stroke={stroke} strokeWidth={strokeWidth} />
      );
    }

    return lines;
  };



  const handleWheel = (e: WheelEvent | React.WheelEvent) => {
    e.preventDefault();

    if (e.ctrlKey || e.metaKey) {
      // Zoom centered under cursor
      const zoomFactor = Math.max(0.85, Math.min(1.15, Math.exp(-e.deltaY * 0.01)));
      const nextZoom = zoom * zoomFactor;
      const clampedZoom = clampZoom(nextZoom);
      
      const rect = svgRef.current?.getBoundingClientRect();
      if (rect) {
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const dX = mouseX - pan.x;
        const dY = mouseY - pan.y;
        
        const targetPan = {
          x: mouseX - dX * (clampedZoom / zoom),
          y: mouseY - dY * (clampedZoom / zoom)
        };
        
        setZoom(clampedZoom);
        setPan(clampPan(targetPan, clampedZoom));
      }
    } else {
      // Pan/scroll based on two-finger drag or mouse wheel scroll
      setPan(prev => clampPan({
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY
      }, zoom));
    }
  };

  const handleZoomIn = () => {
    setZoom(z => {
      const nextZoom = Math.min(8, z * 1.2);
      const clamped = clampZoom(nextZoom);
      setPan(prev => clampPan(prev, clamped));
      return clamped;
    });
  };

  const handleZoomOut = () => {
    setZoom(z => {
      const nextZoom = Math.max(0.2, z / 1.2);
      const clamped = clampZoom(nextZoom);
      setPan(prev => clampPan(prev, clamped));
      return clamped;
    });
  };

  const handleWheelRef = useRef(handleWheel);
  handleWheelRef.current = handleWheel;

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const onWheelNative = (e: WheelEvent) => {
      handleWheelRef.current(e);
    };

    svgEl.addEventListener('wheel', onWheelNative, { passive: false });
    return () => {
      svgEl.removeEventListener('wheel', onWheelNative);
    };
  }, []);

  // Generic expression evaluator helpers
  const r = (expr: any) => resolveExpr(expr, ctx, fixed, config, cache);
  const rVal = (expr: any) => {
    if (typeof expr === 'string' && expr in ctx) return ctx[expr];
    return resolveExpr(expr, ctx, fixed, config, cache);
  };

  const handleElementClick = (el: LayoutElement, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedId(el.id);
  };

  const selectedElement = design.view.elements.find(el => el.id === selectedId);
  const dependentIds = new Set<string>();
  if (selectedElement) {
    const coordinateProps = ['xLeft', 'xRight', 'x', 'cx', 'yBottom', 'yTop', 'y', 'startY', 'totalHeight', 'targetRiser', 'targetTread', 'runner', 'riser', 'thickness', 'model', 'flipped'];
    for (const prop of coordinateProps) {
      if (prop in selectedElement) {
        const ids = extractDependentIds((selectedElement as any)[prop]);
        ids.forEach(id => dependentIds.add(id));
      }
    }
  }

  const renderElement = (el: LayoutElement, offX = 0, offY = 0): React.ReactNode => {
    if (!checkWhen(el, ctx, fixed, config, cache)) return null;

    const isSelected = selectedId === el.id;
    const isHovered = hoveredId === el.id;

    switch (el.type) {
      case 'Wall': {
        const x = r(el.xLeft) + offX;
        const yBot = r(el.yBottom) + offY;
        const yTop = r(el.yTop) + offY;
        const thick = el.thickness !== undefined ? r(el.thickness) : (fixed.extWallThick ?? 6);

        const xMin = Math.min(x, x + thick);
        const xMax = Math.max(x, x + thick);
        const yMin = Math.min(yBot, yTop);
        const yMax = Math.max(yBot, yTop);

        const svgX = tx(xMin);
        const svgY = ty(yMax);
        const w = (xMax - xMin) * zoom;
        const h = (yMax - yMin) * zoom;

        return (
          <g 
            key={el.id} 
            onClick={(e) => handleElementClick(el, e)}
            onMouseEnter={() => setHoveredId(el.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{ cursor: 'pointer' }}
          >
            {/* Background color to hide grid lines */}
            <rect 
              x={svgX} 
              y={svgY} 
              width={w} 
              height={h}
              fill="var(--bg-secondary)"
            />
            <rect 
              x={svgX} 
              y={svgY} 
              width={w} 
              height={h}
              fill="url(#hatch-wall)"
              stroke={isSelected ? 'var(--color-brand)' : (dependentIds.has(el.id) ? 'var(--color-warning)' : (isHovered ? 'var(--color-brand)' : 'var(--cad-stroke)'))}
              strokeWidth={isSelected ? 2 : (dependentIds.has(el.id) ? 2 : 1.2)}
              strokeDasharray={dependentIds.has(el.id) && !isSelected ? "4,4" : "none"}
            />
            {isSelected && renderSelectionGrips(svgX, svgY, w, h)}
          </g>
        );
      }

      case 'Slab': {
        const xL = r(el.xLeft) + offX;
        const xR = r(el.xRight) + offX;
        const yB = r(el.yBottom) + offY;
        const yT = r(el.yTop) + offY;

        const xMin = Math.min(xL, xR);
        const xMax = Math.max(xL, xR);
        const yMin = Math.min(yB, yT);
        const yMax = Math.max(yB, yT);

        const svgX = tx(xMin);
        const svgY = ty(yMax);
        const w = (xMax - xMin) * zoom;
        const h = (yMax - yMin) * zoom;

        const defaultFill = el.id === 'soil' ? '#271f1b' : (isSelected ? 'rgba(14, 165, 233, 0.1)' : 'url(#hatch-slab)');
        const defaultStroke = isSelected ? 'var(--color-brand)' : (isHovered ? 'var(--color-brand)' : 'var(--cad-stroke)');
        const slabFill = el.fill && el.fill !== '#1e293b' ? el.fill : defaultFill;
        const slabStroke = el.stroke && el.stroke !== '#475569' ? el.stroke : defaultStroke;

        return (
          <g 
            key={el.id} 
            onClick={(e) => handleElementClick(el, e)}
            onMouseEnter={() => setHoveredId(el.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{ cursor: 'pointer' }}
          >
            {/* Background block to prevent grid overlap */}
            <rect 
              x={svgX} 
              y={svgY} 
              width={w} 
              height={h}
              fill="var(--bg-primary)"
            />
            <rect 
              x={svgX} 
              y={svgY} 
              width={w} 
              height={h}
              fill={slabFill}
              stroke={isSelected ? 'var(--color-brand)' : (dependentIds.has(el.id) ? 'var(--color-warning)' : slabStroke)}
              strokeWidth={isSelected ? 2 : (dependentIds.has(el.id) ? 2 : 1.2)}
              strokeDasharray={dependentIds.has(el.id) && !isSelected ? "4,4" : "none"}
            />
            {isSelected && renderSelectionGrips(svgX, svgY, w, h)}
          </g>
        );
      }

      case 'StairFlightToRight':
      case 'StairFlightToLeft': {
        const geo = cache.getFlightGeo?.(el.id);
        if (!geo) return null;

        const substrateThick = fixed.stairSubstrateThick ?? 12;
        const treadThick = fixed.treadThick ?? 1.5;

        // Draw structural concrete zigzag
        let pathD = `M ${tx(geo.startX)} ${ty(geo.startY)}`;
        for (let i = 1; i <= geo.steps; i++) {
          const curX = geo.startX + geo.dir * (i - 1) * geo.actualTread;
          const curY = geo.startY + i * geo.actualRiser;
          pathD += ` L ${tx(curX)} ${ty(curY)}`;
          if (i < geo.steps) {
            pathD += ` L ${tx(geo.startX + geo.dir * i * geo.actualTread)} ${ty(curY)}`;
          }
        }
        
        const endX = geo.startX + geo.dir * (geo.steps - 1) * geo.actualTread;
        const endY = geo.startY + geo.steps * geo.actualRiser;
        // Substrate bottom-slope meeting point (safeguard against division by zero if riser is 0)
        const slopeRatio = geo.actualRiser > 0.001 ? (geo.actualTread / geo.actualRiser) : 0;
        const intersectX = geo.startX - geo.dir * geo.actualTread + geo.dir * substrateThick * slopeRatio;
        
        pathD += ` L ${tx(endX)} ${ty(endY - substrateThick)} L ${tx(intersectX)} ${ty(geo.startY)} Z`;

        // Render finish tread pieces
        const treads = [];
        for (let i = 1; i < geo.steps; i++) {
          const curX = geo.startX + geo.dir * (i - 1) * geo.actualTread;
          const nextX = geo.startX + geo.dir * i * geo.actualTread;
          const curY = geo.startY + i * geo.actualRiser;

          const tLeft = Math.min(tx(curX), tx(nextX));
          const tWidth = Math.abs(tx(nextX) - tx(curX));
          const overhang = geo.dir < 0 ? 4 : 0;
          const tHeight = Math.abs(ty(curY - treadThick) - ty(curY));

          treads.push(
            <rect
              key={i}
              x={tLeft - overhang} 
              y={ty(curY)}
              width={tWidth + 4} 
              height={tHeight}
              fill="var(--tread-fill)"
              stroke={isSelected ? 'var(--color-brand)' : 'var(--cad-stroke)'}
              strokeWidth={1}
            />
          );
        }

        // Bounding box for selection grips
        const xLeft = Math.min(geo.startX, endX);
        const xRight = Math.max(geo.startX, endX);
        const yBottom = geo.startY;
        const yTop = geo.startY + geo.steps * geo.actualRiser;
        const boundsW = (xRight - xLeft) * zoom;
        const boundsH = (yTop - yBottom) * zoom;
        const boundsX = tx(xLeft);
        const boundsY = ty(yTop);

        return (
          <g 
            key={el.id} 
            onClick={(e) => handleElementClick(el, e)}
            onMouseEnter={() => setHoveredId(el.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{ cursor: 'pointer' }}
          >
            <path 
              d={pathD} 
              fill={isSelected ? 'rgba(14, 165, 233, 0.1)' : 'url(#hatch-slab)'} 
              stroke={isSelected ? 'var(--color-brand)' : (dependentIds.has(el.id) ? 'var(--color-warning)' : (isHovered ? 'var(--color-brand)' : 'var(--cad-stroke)'))} 
              strokeWidth={isSelected ? 2 : (dependentIds.has(el.id) ? 2 : 1.2)} 
              strokeDasharray={dependentIds.has(el.id) && !isSelected ? "4,4" : "none"}
            />
            {treads}
            {isSelected && renderSelectionGrips(boundsX, boundsY, boundsW, boundsH)}
          </g>
        );
      }

      case 'StairBox': {
        const xL = r(el.xLeft) + offX;
        const xR = r(el.xRight) + offX;
        const yB = r(el.yBottom) + offY;
        const zF = el.zFront !== undefined ? r(el.zFront) : undefined;
        const zBack = el.zBack !== undefined ? r(el.zBack) : undefined;
        const totalH = el.totalHeight !== undefined ? r(el.totalHeight) : undefined;
        const runner = r(el.runner);
        const riser = r(el.riser);
        const treadThick = fixed.treadThick ?? 1.5;

        const geo = resolveStairBox({ zFront: zF, zBack, totalHeight: totalH, runner, riser });
        const yT = yB + geo.totalHeight;

        const xMin = Math.min(xL, xR);
        const xMax = Math.max(xL, xR);
        const yMin = Math.min(yB, yT);
        const yMax = Math.max(yB, yT);

        const svgX = tx(xMin);
        const svgY = ty(yMax);
        const w = (xMax - xMin) * zoom;
        const h = (yMax - yMin) * zoom;

        // Draw horizontal steps lines inside stairbox rectangle
        const stepLines = [];
        const n = geo.steps;
        for (let i = 1; i <= n; i++) {
          const lineY = svgY + (h * i) / (n + 1);
          const tHeight = Math.abs(ty(0 - treadThick) - ty(0));
          stepLines.push(
            <rect 
              key={i} 
              x={svgX + 4} 
              y={lineY - tHeight / 2}
              width={w - 8} 
              height={tHeight}
              fill="var(--tread-fill)" 
              stroke="var(--cad-stroke)"
              strokeWidth={0.5}
            />
          );
        }

        return (
          <g 
            key={el.id} 
            onClick={(e) => handleElementClick(el, e)}
            onMouseEnter={() => setHoveredId(el.id)}
            onMouseLeave={() => setHoveredId(null)}
            style={{ cursor: 'pointer' }}
          >
            <rect 
              x={svgX} 
              y={svgY} 
              width={w} 
              height={h}
              fill={isSelected ? 'rgba(14, 165, 233, 0.1)' : 'url(#hatch-slab)'}
              stroke={isSelected ? 'var(--color-brand)' : (dependentIds.has(el.id) ? 'var(--color-warning)' : (isHovered ? 'var(--color-brand)' : 'var(--cad-stroke)'))}
              strokeWidth={isSelected ? 2 : (dependentIds.has(el.id) ? 2 : 1.2)} 
              strokeDasharray={dependentIds.has(el.id) && !isSelected ? "4,4" : "none"}
            />
            {stepLines}
            <text 
              x={svgX + w / 2} 
              y={svgY + 14} 
              textAnchor="middle"
              fill={isSelected ? 'var(--color-brand)' : 'var(--text-secondary)'} 
              fontSize={12} 
              fontFamily="var(--font-mono)"
            >↑</text>
            {isSelected && renderSelectionGrips(svgX, svgY, w, h)}
          </g>
        );
      }

      case 'Car': {
        const cx = r(el.cx) + offX;
        const plinthH = r(el.plinthH) + offY;
        const len = r(el.carLength);
        const ht = r(el.carHeight);
        const model = rVal(el.model) || 'city';
        const flipped = Boolean(rVal(el.flipped));

        return (
          <Car
            key={el.id}
            cx={cx}
            plinthH={plinthH}
            carLength={len}
            carHeight={ht}
            model={model}
            flipped={flipped}
            onClick={(e) => handleElementClick(el, e)}
            selected={isSelected}
            tx={tx}
            ty={ty}
            zoom={zoom}
          />
        );
      }

      case 'Label': {
        const x = r(el.x) + offX;
        const y = r(el.y) + offY;
        const textStr = resolveText(el.text, ctx, fixed, config, cache);
        const anchor = el.anchor || 'middle';
        const fSize = el.fontSize || 12;

        return (
          <text
            key={el.id}
            x={tx(x)}
            y={ty(y)}
            fill={isSelected ? 'var(--color-brand)' : 'var(--text-secondary)'}
            fontSize={fSize * Math.max(0.7, zoom * 0.5)}
            fontFamily="var(--font-sans)"
            fontWeight={isSelected ? '600' : '400'}
            textAnchor={anchor}
            dominantBaseline="middle"
            onClick={(e) => handleElementClick(el, e)}
            style={{ cursor: 'pointer', userSelect: 'none' }}
          >
            {textStr.toUpperCase()}
          </text>
        );
      }

      case 'DimensionLine': {
        const value = rVal(el.threshold) || rVal(el.warnThreshold) ? r(el.id) : undefined;
        const threshold = el.threshold ? Number(fixed[el.threshold]) : undefined;
        const warnThreshold = el.warnThreshold ? Number(fixed[el.warnThreshold]) : undefined;

        const hasThreshold = threshold !== undefined || warnThreshold !== undefined;
        const isViolated = value !== undefined && threshold !== undefined && value < threshold;
        const isWarning = value !== undefined && warnThreshold !== undefined && value < warnThreshold;
        
        const color = isViolated ? 'var(--color-error)' : (isWarning ? 'var(--color-warning)' : (hasThreshold ? 'var(--color-success)' : 'var(--color-brand)'));
        const strokeColor = isSelected ? 'var(--color-brand)' : color;
        const textColor = isSelected ? 'var(--color-brand)' : color;
        const strokeWidth = isSelected ? 1.5 : 1.0;

        const rawLabel = el.label;
        const dimLabel = (
          typeof rawLabel === 'object' && 
          'prefix' in rawLabel && 
          rawLabel.expr === undefined
        ) ? {
          prefix: rawLabel.prefix,
          expr: el.axis === 'h'
            ? { sub: [el.xRight, el.xLeft] }
            : { sub: [(el as any).yTop, (el as any).yBottom] }
        } : rawLabel;
        const labelText = resolveText(dimLabel as any, ctx, fixed, config, cache);

        if (el.axis === 'h') {
          const y = r(el.y) + offY;
          const xLeft = r(el.xLeft) + offX;
          const xRight = r(el.xRight) + offX;

          const svgX1 = tx(xLeft);
          const svgX2 = tx(xRight);
          const svgY = ty(y);
          const midX = (svgX1 + svgX2) / 2;
          const labelY = el.side === 'below' ? svgY + 12 : svgY - 12;

          return (
            <g 
              key={el.id} 
              onClick={(e) => handleElementClick(el, e)}
              style={{ cursor: 'pointer' }}
            >
              {/* Horizontal Line */}
              <line x1={svgX1} y1={svgY} x2={svgX2} y2={svgY} stroke={strokeColor} strokeWidth={strokeWidth} />
              {/* CAD Oblique Ticks */}
              <line x1={svgX1 - 4} y1={svgY + 4} x2={svgX1 + 4} y2={svgY - 4} stroke={strokeColor} strokeWidth={strokeWidth + 0.5} />
              <line x1={svgX2 - 4} y1={svgY + 4} x2={svgX2 + 4} y2={svgY - 4} stroke={strokeColor} strokeWidth={strokeWidth + 0.5} />
              {/* Dimension label */}
              <text 
                x={midX} 
                y={labelY} 
                fill={textColor} 
                fontSize={10} 
                fontFamily="var(--font-mono)" 
                fontWeight="500" 
                textAnchor="middle" 
                dominantBaseline="middle"
              >
                {labelText}
              </text>
            </g>
          );
        } else {
          // Vertical Line
          const x = r(el.x) + offX;
          const yBot = r(el.yBottom) + offY;
          const yTop = r(el.yTop) + offY;

          const svgX = tx(x);
          const svgY1 = ty(yBot);
          const svgY2 = ty(yTop);
          const midY = (svgY1 + svgY2) / 2;
          const labelX = el.side === 'left' ? svgX - 10 : svgX + 10;
          const anchor = el.side === 'left' ? 'end' : 'start';

          return (
            <g 
              key={el.id} 
              onClick={(e) => handleElementClick(el, e)}
              style={{ cursor: 'pointer' }}
            >
              <line x1={svgX} y1={svgY1} x2={svgX} y2={svgY2} stroke={strokeColor} strokeWidth={strokeWidth} />
              {/* CAD Oblique Ticks */}
              <line x1={svgX - 4} y1={svgY1 + 4} x2={svgX + 4} y2={svgY1 - 4} stroke={strokeColor} strokeWidth={strokeWidth + 0.5} />
              <line x1={svgX - 4} y1={svgY2 + 4} x2={svgX + 4} y2={svgY2 - 4} stroke={strokeColor} strokeWidth={strokeWidth + 0.5} />
              <text 
                x={labelX} 
                y={midY} 
                fill={textColor} 
                fontSize={10} 
                fontFamily="var(--font-mono)" 
                fontWeight="500" 
                textAnchor={anchor} 
                dominantBaseline="middle"
              >
                {labelText}
              </text>
            </g>
          );
        }
      }

      case 'Group': {
        const oX = r(el.origin.x) + offX;
        const oY = r(el.origin.y) + offY;
        
        return (
          <React.Fragment key={el.id}>
            {el.children.map(child => renderElement(child, oX, oY))}
          </React.Fragment>
        );
      }

      default:
        return null;
    }
  };

  const renderTopRuler = () => {
    const ticks: React.ReactNode[] = [];
    const interval = getTickInterval(zoom);
    const major = interval.major;
    const minor = interval.minor;

    const minDocX = (RULER_WIDTH - pan.x) / zoom;
    const maxDocX = (dimensions.width - pan.x) / zoom;

    const firstMinorDocX = Math.ceil(minDocX / minor) * minor;

    for (let x = firstMinorDocX; x <= maxDocX; x += minor) {
      const screenX = tx(x);
      if (screenX < RULER_WIDTH || screenX > dimensions.width) continue;

      const isMajor = Math.round(x / minor) % Math.round(major / minor) === 0;

      if (isMajor) {
        ticks.push(
          <g key={`top-t-${x}`}>
            <line
              x1={screenX}
              y1={RULER_HEIGHT}
              x2={screenX}
              y2={0}
              stroke="var(--color-border)"
              strokeWidth={1}
            />
            <text
              x={screenX}
              y={RULER_HEIGHT - 8}
              textAnchor="middle"
              fontSize={10}
              fill="var(--text-secondary)"
              fontFamily="var(--font-mono)"
            >
              {formatRulerTick(x)}
            </text>
          </g>
        );
      } else {
        ticks.push(
          <line
            key={`top-t-${x}`}
            x1={screenX}
            y1={RULER_HEIGHT}
            x2={screenX}
            y2={RULER_HEIGHT - 6}
            stroke="var(--text-tertiary)"
            strokeWidth={0.6}
          />
        );
      }
    }

    return (
      <g>
        <rect
          x={RULER_WIDTH}
          y={0}
          width={dimensions.width - RULER_WIDTH}
          height={RULER_HEIGHT}
          fill="var(--bg-secondary)"
        />
        <line
          x1={RULER_WIDTH}
          y1={RULER_HEIGHT}
          x2={dimensions.width}
          y2={RULER_HEIGHT}
          stroke="var(--color-border)"
          strokeWidth={1}
        />
        {ticks}
      </g>
    );
  };

  const renderLeftRuler = () => {
    const ticks: React.ReactNode[] = [];
    const interval = getTickInterval(zoom);
    const major = interval.major;
    const minor = interval.minor;

    const minDocY = (pan.y - dimensions.height) / zoom;
    const maxDocY = (pan.y - RULER_HEIGHT) / zoom;

    const firstMinorDocY = Math.ceil(minDocY / minor) * minor;

    for (let y = firstMinorDocY; y <= maxDocY; y += minor) {
      const screenY = ty(y);
      if (screenY < RULER_HEIGHT || screenY > dimensions.height) continue;

      const isMajor = Math.round(y / minor) % Math.round(major / minor) === 0;

      if (isMajor) {
        ticks.push(
          <g key={`left-t-${y}`}>
            <line
              x1={RULER_WIDTH}
              y1={screenY}
              x2={0}
              y2={screenY}
              stroke="var(--color-border)"
              strokeWidth={1}
            />
            <text
              x={RULER_WIDTH - 6}
              y={screenY}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize={10}
              fill="var(--text-secondary)"
              fontFamily="var(--font-mono)"
            >
              {formatRulerTick(y)}
            </text>
          </g>
        );
      } else {
        ticks.push(
          <line
            key={`left-t-${y}`}
            x1={RULER_WIDTH}
            y1={screenY}
            x2={RULER_WIDTH - 6}
            y2={screenY}
            stroke="var(--text-tertiary)"
            strokeWidth={0.6}
          />
        );
      }
    }

    return (
      <g>
        <rect
          x={0}
          y={RULER_HEIGHT}
          width={RULER_WIDTH}
          height={dimensions.height - RULER_HEIGHT}
          fill="var(--bg-secondary)"
        />
        <line
          x1={RULER_WIDTH}
          y1={RULER_HEIGHT}
          x2={RULER_WIDTH}
          y2={dimensions.height}
          stroke="var(--color-border)"
          strokeWidth={1}
        />
        {ticks}
      </g>
    );
  };

  const renderRulerCornerAndIndicators = () => {
    return (
      <g>
        <rect
          x={0}
          y={0}
          width={RULER_WIDTH}
          height={RULER_HEIGHT}
          fill="var(--bg-tertiary)"
        />
        <line
          x1={RULER_WIDTH}
          y1={0}
          x2={RULER_WIDTH}
          y2={RULER_HEIGHT}
          stroke="var(--color-border)"
          strokeWidth={1}
        />
        <line
          x1={0}
          y1={RULER_HEIGHT}
          x2={RULER_WIDTH}
          y2={RULER_HEIGHT}
          stroke="var(--color-border)"
          strokeWidth={1}
        />
        <text
          x={RULER_WIDTH / 2}
          y={RULER_HEIGHT / 2 + 1}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={10}
          fontWeight="600"
          fill="var(--text-tertiary)"
          fontFamily="var(--font-mono)"
        >
          ft-in
        </text>

        {cursorCoords && (
          <>
            {tx(cursorCoords.x) >= RULER_WIDTH && tx(cursorCoords.x) <= dimensions.width && (
              <line
                x1={tx(cursorCoords.x)}
                y1={0}
                x2={tx(cursorCoords.x)}
                y2={RULER_HEIGHT}
                stroke="var(--color-brand)"
                strokeWidth={1.2}
                strokeDasharray="2, 2"
              />
            )}
            {ty(cursorCoords.y) >= RULER_HEIGHT && ty(cursorCoords.y) <= dimensions.height && (
              <line
                x1={0}
                y1={ty(cursorCoords.y)}
                x2={RULER_WIDTH}
                y2={ty(cursorCoords.y)}
                stroke="var(--color-brand)"
                strokeWidth={1.2}
                strokeDasharray="2, 2"
              />
            )}
          </>
        )}
      </g>
    );
  };

  return (
    <div className="canvas-container">
      <div className="canvas-header">
        <div className="editor-tools">
          <button 
            className={`btn btn-icon ${activeTool === 'pan' ? 'active' : ''}`} 
            onClick={() => {
              setActiveTool('pan');
              setSelectedId(null);
            }}
            title="Select & Pan (Escape)"
          >
            <MousePointer size={16} />
          </button>
          <button 
            className={`btn btn-icon ${activeTool === 'wall' ? 'active' : ''}`} 
            onClick={() => {
              setActiveTool('wall');
              setSelectedId(null);
            }}
            title="Draw Wall"
          >
            <Columns size={16} />
          </button>
          <button 
            className={`btn btn-icon ${activeTool === 'slab' ? 'active' : ''}`} 
            onClick={() => {
              setActiveTool('slab');
              setSelectedId(null);
            }}
            title="Draw Slab"
          >
            <Square size={16} />
          </button>
          <button 
            className={`btn btn-icon ${activeTool === 'stair' ? 'active' : ''}`} 
            onClick={() => {
              setActiveTool('stair');
              setSelectedId(null);
            }}
            title="Draw Stair Flight"
          >
            <ChevronsUp size={16} />
          </button>
          <button 
            className={`btn btn-icon ${activeTool === 'car' ? 'active' : ''}`} 
            onClick={() => {
              setActiveTool('car');
              setSelectedId(null);
            }}
            title="Place Car Bumper"
          >
            <CarIcon size={16} />
          </button>
        </div>
        <div className="toolbar">
          <button className="btn btn-icon" onClick={handleZoomIn} title="Zoom In">
            <ZoomIn size={16} />
          </button>
          <button className="btn btn-icon" onClick={handleZoomOut} title="Zoom Out">
            <ZoomOut size={16} />
          </button>
          <button className="btn btn-icon" onClick={fitToView} title="Reset View">
            <Maximize size={16} />
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        className="svg-viewport"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      >
        <defs>
          {/* Diagonal hatch pattern for walls */}
          <pattern id="hatch-wall" width="10" height="10" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="10" stroke="var(--color-hatch-wall)" strokeWidth="1.2" />
          </pattern>
          {/* Finer hatch pattern for slabs */}
          <pattern id="hatch-slab" width="6" height="6" patternTransform="rotate(-45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-hatch-slab)" strokeWidth="0.8" />
          </pattern>
          {/* Viewport clip path */}
          <clipPath id="canvas-clip">
            <rect 
              x={RULER_WIDTH} 
              y={RULER_HEIGHT} 
              width={Math.max(0, dimensions.width - RULER_WIDTH)} 
              height={Math.max(0, dimensions.height - RULER_HEIGHT)} 
            />
          </clipPath>
        </defs>

        {/* Render architectural background grid, elements, and previews clipped to viewport */}
        <g clipPath="url(#canvas-clip)">
          <g>
            {renderGrid()}
          </g>

          {/* Dynamic elements collection */}
          {design.view.elements.map(el => renderElement(el))}

          {/* Active element drawing preview overlay */}
          {drawStart && drawCurrent && (
            <g>
              {activeTool === 'wall' || activeTool === 'slab' ? (
                <rect
                  x={tx(Math.min(drawStart.x, drawCurrent.x))}
                  y={ty(Math.max(drawStart.y, drawCurrent.y))}
                  width={Math.abs(drawCurrent.x - drawStart.x) * zoom}
                  height={Math.abs(drawCurrent.y - drawStart.y) * zoom}
                  fill="rgba(14, 165, 233, 0.15)"
                  stroke="var(--color-brand)"
                  strokeWidth={1.5}
                  strokeDasharray="4, 4"
                />
              ) : activeTool === 'stair' ? (
                <rect
                  x={tx(Math.min(drawStart.x, drawCurrent.x))}
                  y={ty(Math.max(drawStart.y, drawCurrent.y))}
                  width={Math.abs(drawCurrent.x - drawStart.x) * zoom}
                  height={Math.abs(drawCurrent.y - drawStart.y) * zoom}
                  fill="rgba(16, 185, 129, 0.1)"
                  stroke="var(--color-success)"
                  strokeWidth={1.5}
                  strokeDasharray="4, 4"
                />
              ) : activeTool === 'car' ? (
                <g>
                  <rect
                    x={tx(drawStart.x - 90)}
                    y={ty(drawStart.y + 60)}
                    width={180 * zoom}
                    height={60 * zoom}
                    fill="none"
                    stroke="var(--color-brand)"
                    strokeWidth={1.2}
                    strokeDasharray="4, 4"
                  />
                  <circle cx={tx(drawStart.x - 45)} cy={ty(drawStart.y)} r={5 * zoom} fill="none" stroke="var(--color-brand)" strokeWidth={1} />
                  <circle cx={tx(drawStart.x + 45)} cy={ty(drawStart.y)} r={5 * zoom} fill="none" stroke="var(--color-brand)" strokeWidth={1} />
                </g>
              ) : null}
            </g>
          )}
        </g>

        {/* Axis scale rulers rendered on top of canvas viewport */}
        {renderTopRuler()}
        {renderLeftRuler()}
        {renderRulerCornerAndIndicators()}
      </svg>

      {/* Selected Element Information Popup */}
      {selectedId && selectedElement && cache.has(selectedId) && (
        <div 
          className="selected-info-popup"
          style={{
            position: 'absolute',
            left: tx((cache.get(selectedId)!.leftEdge + cache.get(selectedId)!.rightEdge) / 2),
            top: ty(cache.get(selectedId)!.top) - 10,
            transform: 'translate(-50%, -100%)',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--color-brand)',
            borderRadius: '4px',
            padding: '8px 12px',
            pointerEvents: 'none',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px'
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 'bold', color: 'var(--color-brand)', textTransform: 'uppercase' }}>
            {selectedElement.type}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-primary)' }}>
            ID: {selectedElement.id}
          </div>
          <div style={{ fontSize: '10px', color: 'var(--text-secondary)' }}>
            W: {formatInches(cache.get(selectedId)!.rightEdge - cache.get(selectedId)!.leftEdge)} × 
            H: {formatInches(cache.get(selectedId)!.top - cache.get(selectedId)!.bottom)}
          </div>
        </div>
      )}

      {/* Coordinate HUD Status Bar */}
      <div className="hud-status-bar">
        <div className="hud-item">
          <span>X:</span>
          <span style={{ color: 'var(--color-brand)', minWidth: '70px', fontWeight: 'bold' }}>
            {cursorCoords ? cursorCoords.x.toFixed(1) + '″' : '0.0″'}
          </span>
          <span>Y:</span>
          <span style={{ color: 'var(--color-brand)', minWidth: '70px', fontWeight: 'bold' }}>
            {cursorCoords ? cursorCoords.y.toFixed(1) + '″' : '0.0″'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: '16px' }}>
          <div className="hud-item" style={{ opacity: 0.8 }}>
            <span>Grid:</span>
            <span>12″ / 60″</span>
          </div>
          <div className="hud-item" style={{ opacity: 0.8 }}>
            <span>Snap:</span>
            <span style={{ color: 'var(--color-success)' }}>Active</span>
          </div>
          <div className="hud-item" style={{ opacity: 0.8 }}>
            <span>Zoom:</span>
            <span>{(zoom * 100).toFixed(0)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
