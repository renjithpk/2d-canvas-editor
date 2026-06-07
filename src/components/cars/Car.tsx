import { useState } from 'react';
import type React from 'react';
import { carRegistry } from './index';
import { CAR_DEBUG } from './parametric/debug';

const NORM_W = 100;

interface CarProps {
  cx: number;
  plinthH: number;
  carLength: number;
  carHeight: number;
  model?: string;
  flipped?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  selected?: boolean;
  tx: (x: number) => number;
  ty: (y: number) => number;
  zoom: number;
}

export function Car({ cx, plinthH, carLength, carHeight, model = 'city', flipped = false, onClick, selected, tx, ty, zoom }: CarProps) {
  const scale = zoom;
  const carY = -plinthH;
  const [activePoint, setActivePoint] = useState<number | null>(null);
  const [activeArchPoint, setActiveArchPoint] = useState<number | null>(null);

  const car = carRegistry[model] ?? carRegistry['city'];
  const { body, groundClearanceIn } = car;
  const { normH, points, debugPoints, archDebugPoints } = body;

  const sx = carLength / NORM_W;
  const sy = carHeight / normH;

  // When flipped, cx is the left boundary of the car's space; the draw anchor shifts right by carLength
  // so the flip transform mirrors correctly and the car still occupies [cx, cx+carLength].
  const drawCx = flipped ? cx + carLength : cx;

  // Single source of truth: spec-space inches → screen coords.
  const toScreen = (xIn: number, yIn: number): [number, number] => [
    tx(drawCx + xIn),
    ty(carY + yIn * sy),
  ];

  const pts = points
    .map(([normX, yIn]) => {
      const [px, py] = toScreen(normX * sx, yIn);
      return `${px},${py}`;
    })
    .join(' ');

  // Wheel geometry from spec
  const [fwNx, fwYIn] = body.frontWheel;
  const [rwNx, rwYIn] = body.rearWheel;
  const [fwSX, fwSY] = toScreen(fwNx * sx, fwYIn);
  const [rwSX, rwSY] = toScreen(rwNx * sx, rwYIn);

  // Arch radius in screen pixels from spec
  const archR  = body.wheelR * sx * scale;
  const wheelR = (car.wheelSizeIn / 2) * sy * scale;

  const [, archFloorY] = toScreen(0, groundClearanceIn);

  // Arch is a semicircle centred on the wheel centre
  const wheelArch = (wx: number, wy: number) =>
    `M ${wx - archR} ${archFloorY} L ${wx - archR} ${wy} A ${archR} ${archR} 0 0 1 ${wx + archR} ${wy} L ${wx + archR} ${archFloorY}`;

  const labelText = car.label;
  const [centerSX] = toScreen(50 * sx, normH * 0.55);
  const centerSY = ty(carY + normH * 0.55 * sy);
  const nameSize = Math.max(6, 8 * scale);
  const dimSize  = Math.max(5, 7 * scale);
  const lineH = nameSize * 1.3;

  const cxScreen = tx(drawCx);
  const flipTransform = flipped ? `translate(${2 * cxScreen}, 0) scale(-1, 1)` : undefined;

  return (
    <g 
      stroke={selected ? 'var(--color-brand)' : 'var(--cad-stroke)'} 
      strokeWidth={selected ? 2.5 : 1.5} 
      fill="none" 
      transform={flipTransform}
      style={onClick ? { cursor: 'pointer' } : undefined} 
      onClick={onClick}
    >
      <polyline points={pts} />
      {/* Chassis underline: spans the gap between front and rear arches */}
      <line x1={fwSX + archR} y1={archFloorY} x2={rwSX - archR} y2={archFloorY} />
      <circle cx={fwSX} cy={fwSY} r={wheelR} />
      <path d={wheelArch(fwSX, fwSY)} />
      <circle cx={rwSX} cy={rwSY} r={wheelR} />
      <path d={wheelArch(rwSX, rwSY)} />
      {!CAR_DEBUG && (
        <text 
          textAnchor="middle" 
          fill="var(--text-secondary)" 
          stroke="none" 
          fontFamily="var(--font-sans)"
          transform={flipped ? `translate(${2 * centerSX}, 0) scale(-1, 1)` : undefined}
        >
          <tspan x={centerSX} y={centerSY} fontSize={nameSize}>{labelText}</tspan>
          <tspan x={centerSX} dy={lineH} fontSize={dimSize}>{'↔'}{(carLength * 0.0254).toFixed(2)}{'m  ↕'}{(carHeight * 0.0254).toFixed(2)}{'m'}</tspan>
        </text>
      )}
      {CAR_DEBUG && (() => {
        const labelOffsets: [number, number, 'start' | 'middle' | 'end'][] = [
          [-8,   4, 'end'],      // [0]  front arch leading edge  → left
          [-8,   4, 'end'],      // [1]  front bumper bottom      → left
          [-8,  -4, 'end'],      // [2]  front bumper top         → left
          [-8,  -8, 'end'],      // [3]  hood top / windshield    → upper-left
          [  0, -12, 'middle'],  // [4]  A-pillar top / roof start → above
          [  8,  -8, 'start'],   // [5]  rear glass top           → upper-right
          [  8,   4, 'start'],   // [6]  rear glass base          → right
          [  8,  -8, 'start'],   // [7]  rear face top            → upper-right
          [  8,   4, 'start'],   // [8]  rear bumper top          → right
          [  8,  12, 'start'],   // [9]  rear bumper base corner  → lower-right
          [  8,  12, 'start'],   // [10] rear arch trailing edge  → lower-right
        ];

        const CHAR_W = 6.6;
        const PAD = 16;

        const renderPoint = (i: number, showPopup: boolean) => {
          const [normX, yIn] = points[i];
          const [px, py] = toScreen(normX * sx, yIn);
          const dp = debugPoints[i];
          const isActive = activePoint === i;
          const labelLines = dp.formula.split('\n');
          const [ldx, ldy, anchor] = labelOffsets[i] ?? ([8, -8, 'start'] as const);

          const popW = Math.max(...labelLines.map(l => l.length)) * CHAR_W + PAD * 2;
          const popLineH = 16;
          const popH = PAD + labelLines.length * popLineH;
          const popupLeft = i > 5;
          const popX = popupLeft ? px - popW - 8 : px + 8;
          const popY = py - popH / 2;

          return (
            <g key={i} style={{ cursor: 'pointer' }} onClick={() => setActivePoint(isActive ? null : i)}>
              <circle cx={px} cy={py} r={5} fill="rgba(255,0,0,0.8)" stroke="red" strokeWidth={1} />
              <text x={px + ldx} y={py + ldy} fontSize={11} fill="red" stroke="none"
                fontFamily="monospace" fontWeight="bold" textAnchor={anchor}>
                {`[${i}] ${dp.label}`}
              </text>
              {showPopup && isActive && (
                <g>
                  <rect x={popX} y={popY} width={popW} height={popH} rx={3}
                    fill="rgba(20,20,20,0.96)" stroke="red" strokeWidth={1} />
                  {labelLines.map((line, li) => (
                    <text key={li} x={popX + PAD / 2} y={popY + PAD / 2 + (li + 1) * popLineH - 4}
                      fontSize={11} fill="#fff" stroke="none" fontFamily="monospace">
                      {line}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        };

        return [
          ...points.map((_, i) => i !== activePoint ? renderPoint(i, false) : null),
          activePoint !== null ? renderPoint(activePoint, true) : null,
        ];
      })()}
      {CAR_DEBUG && (() => {
        const CHAR_W = 6.6;
        const PAD = 16;

        const archLabelOffsets: [number, number, 'start' | 'middle' | 'end'][] = [
          [  8,  12, 'start'],   // [A0] front arch trailing edge → lower-right
          [  0, -12, 'middle'],  // [A1] front wheel centre       → above
          [  0, -12, 'middle'],  // [A2] rear wheel centre        → above
          [ -8,  12, 'end'],     // [A3] rear arch leading edge   → lower-left
        ];

        const renderArchPoint = (i: number, showPopup: boolean) => {
          const ap = archDebugPoints[i];
          const [screenX, screenY] = toScreen(ap.xIn, ap.yIn);
          const isActive = activeArchPoint === i;
          const labelLines = ap.formula.split('\n');
          const [ldx, ldy, anchor] = archLabelOffsets[i] ?? ([8, -8, 'start'] as const);
          const popW = Math.max(...labelLines.map(l => l.length)) * CHAR_W + PAD * 2;
          const popLineH = 16;
          const popH = PAD + labelLines.length * popLineH;
          const popupLeft = i >= 2;
          const popX = popupLeft ? screenX - popW - 8 : screenX + 8;
          const popY = screenY - popH / 2;
          return (
            <g key={i} style={{ cursor: 'pointer' }} onClick={() => setActiveArchPoint(isActive ? null : i)}>
              <circle cx={screenX} cy={screenY} r={5} fill="rgba(0,120,255,0.85)" stroke="#0078ff" strokeWidth={1} />
              <text x={screenX + ldx} y={screenY + ldy} fontSize={11} fill="#0078ff" stroke="none"
                fontFamily="monospace" fontWeight="bold" textAnchor={anchor}>
                {`[A${i}] ${ap.label}`}
              </text>
              {showPopup && isActive && (
                <g>
                  <rect x={popX} y={popY} width={popW} height={popH} rx={3}
                    fill="rgba(20,20,20,0.96)" stroke="#0078ff" strokeWidth={1} />
                  {labelLines.map((line, li) => (
                    <text key={li} x={popX + PAD / 2} y={popY + PAD / 2 + (li + 1) * popLineH - 4}
                      fontSize={11} fill="#fff" stroke="none" fontFamily="monospace">
                      {line}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        };

        return [
          ...archDebugPoints.map((_, i) => i !== activeArchPoint ? renderArchPoint(i, false) : null),
          activeArchPoint !== null ? renderArchPoint(activeArchPoint, true) : null,
        ];
      })()}
    </g>
  );
}
