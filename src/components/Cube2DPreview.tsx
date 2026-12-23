import React, { useId, useMemo } from 'react';
import type { TopFaceColor, VisualStage } from '../types/cfop';
import {
  simulateCasePreState,
  type PllArrow,
  type StickerCell,
} from '../utils/cubeSimulator';

interface Cube2DPreviewProps {
  alg: string;
  stage: VisualStage;
  topFace?: TopFaceColor;
  /** Capa base para Cross/F2L: 'bottom' en CFOP estándar, 'top' en Pasos 1–3 de Principiante con blanca arriba */
  layerAnchor?: 'bottom' | 'top';
  /** Cuando es true, el contenedor llena el ancho disponible en relación 1:1 (ideal para Cuadrícula Visual) */
  fluid?: boolean;
  /** Variante sin borde externo (ideal para miniaturas compactas en el dock móvil) */
  borderless?: boolean;
  /** Clases opcionales para personalizar tamaño/espaciado del contenedor */
  className?: string;
}

function quadPoints(
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  inset = 0.1
): string {
  const cx = (p0[0] + p1[0] + p2[0] + p3[0]) / 4;
  const cy = (p0[1] + p1[1] + p2[1] + p3[1]) / 4;
  const shrink = ([x, y]: [number, number]) =>
    `${(x + (cx - x) * inset).toFixed(1)},${(y + (cy - y) * inset).toFixed(1)}`;
  return `${shrink(p0)} ${shrink(p1)} ${shrink(p2)} ${shrink(p3)}`;
}

/**
 * Diagrama técnico 100% SVG nativo de React (CERO <twisty-player>, CERO WebGL).
 * - OLL: Grid 3x3 amarillo + 12 barras exteriores que indican hacia dónde apuntan los stickers de U.
 * - PLL: 12 barras laterales WCA (faros y bloques) + flechas vectoriales de permutación sobre la cara U.
 * - F2L / Cross: Proyección isométrica 3D con énfasis en el par activo (FR).
 */
export const Cube2DPreview: React.FC<Cube2DPreviewProps> = React.memo(
  ({
    alg,
    stage,
    topFace = 'yellow',
    layerAnchor = 'bottom',
    fluid = false,
    borderless = false,
    className,
  }) => {
    const markerUid = useId().replace(/:/g, '');
    const sim = useMemo(
      () => simulateCasePreState(alg, stage, topFace, layerAnchor),
      [alg, stage, topFace, layerAnchor]
    );
    const isLastLayer = stage === 'OLL' || stage === 'PLL';
    const topPrimaryColor = topFace === 'yellow' ? '#EAB308' : '#FAFAFA';
    const hasCustomRadius = Boolean(
      className && /\brounded(?:-[\w[\]]+)?\b/.test(className)
    );
    const borderClass = borderless ? '' : 'border border-subtle';
    const boxClassName = className
      ? `flex shrink-0 items-center justify-center overflow-hidden bg-viewport ${borderClass} ${
          hasCustomRadius ? '' : 'rounded-lg'
        } ${className}`
      : fluid
      ? `flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-viewport p-2 ${borderClass}`
      : `flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-viewport p-1.5 sm:h-20 sm:w-20 ${borderClass}`;

    if (isLastLayer) {
      const cellSize = 18;
      const gap = 2.5;
      const gridStart = 20;
      const barThick = stage === 'PLL' ? 6.5 : 5.5;
      const barInset = 1;

      const cellCenter = (rc: number) =>
        gridStart + rc * (cellSize + gap) + cellSize / 2;

      const renderTopCell = (cell: StickerCell, r: number, c: number) => {
        const x = gridStart + c * (cellSize + gap);
        const y = gridStart + r * (cellSize + gap);
        const fill =
          stage === 'PLL'
            ? topPrimaryColor
            : cell.masked
            ? '#1F1F26'
            : topPrimaryColor;
        const fillOpacity = stage === 'PLL' ? 0.92 : 1;

        return (
          <rect
            key={`u-${r}-${c}`}
            x={x}
            y={y}
            width={cellSize}
            height={cellSize}
            rx={2}
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={cell.masked && stage === 'OLL' ? '#2B2B33' : '#0A0A0C'}
            strokeWidth={1}
          />
        );
      };

      const renderArrow = (arrow: PllArrow, idx: number) => {
        const x1 = cellCenter(arrow.fromCol);
        const y1 = cellCenter(arrow.fromRow);
        const x2 = cellCenter(arrow.toCol);
        const y2 = cellCenter(arrow.toRow);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.hypot(dx, dy);
        if (len < 1) return null;

        const ux = dx / len;
        const uy = dy / len;
        const startPad = arrow.bidirectional ? 4.2 : 2.6;
        const endPad = 4.2;

        const sx = x1 + ux * startPad;
        const sy = y1 + uy * startPad;
        const ex = x2 - ux * endPad;
        const ey = y2 - uy * endPad;

        return (
          <g key={`arr-${idx}`}>
            <line
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke="#0A0A0C"
              strokeWidth={2.8}
              strokeLinecap="round"
            />
            <line
              x1={sx}
              y1={sy}
              x2={ex}
              y2={ey}
              stroke="#0A0A0C"
              strokeWidth={1.65}
              strokeLinecap="round"
              markerEnd={`url(#${markerUid}-end)`}
              markerStart={
                arrow.bidirectional ? `url(#${markerUid}-start)` : undefined
              }
            />
          </g>
        );
      };

      return (
        <div aria-hidden="true" className={boxClassName}>
          <svg
            viewBox="0 0 98 98"
            className="h-full w-full select-none"
            role="img"
          >
            {stage === 'PLL' && (
              <defs>
                <marker
                  id={`${markerUid}-end`}
                  viewBox="0 0 6 6"
                  refX="4.4"
                  refY="3"
                  markerWidth="3.6"
                  markerHeight="3.6"
                  orient="auto"
                >
                  <path d="M 0 0.6 L 5.4 3 L 0 5.4 z" fill="#0A0A0C" />
                </marker>
                <marker
                  id={`${markerUid}-start`}
                  viewBox="0 0 6 6"
                  refX="1.6"
                  refY="3"
                  markerWidth="3.6"
                  markerHeight="3.6"
                  orient="auto"
                >
                  <path d="M 6 0.6 L 0.6 3 L 6 5.4 z" fill="#0A0A0C" />
                </marker>
              </defs>
            )}

            <rect
              x={16.5}
              y={16.5}
              width={65}
              height={65}
              rx={4}
              fill="#131317"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth={1}
            />

            {/* 3 Barras superiores (Cara B) */}
            {sim.backTopRow.map((cell, c) => (
              <rect
                key={`b-${c}`}
                x={gridStart + c * (cellSize + gap) + barInset}
                y={gridStart - barThick - 3.2}
                width={cellSize - barInset * 2}
                height={barThick}
                rx={1.5}
                fill={cell.masked ? '#1F1F26' : cell.color}
                stroke={cell.masked ? '#2B2B33' : '#0A0A0C'}
                strokeWidth={0.7}
              />
            ))}

            {/* 3 Barras inferiores (Cara F) */}
            {sim.frontTopRow.map((cell, c) => (
              <rect
                key={`f-${c}`}
                x={gridStart + c * (cellSize + gap) + barInset}
                y={gridStart + 3 * cellSize + 2 * gap + 3.2}
                width={cellSize - barInset * 2}
                height={barThick}
                rx={1.5}
                fill={cell.masked ? '#1F1F26' : cell.color}
                stroke={cell.masked ? '#2B2B33' : '#0A0A0C'}
                strokeWidth={0.7}
              />
            ))}

            {/* 3 Barras izquierdas (Cara L) */}
            {sim.leftTopRow.map((cell, r) => (
              <rect
                key={`l-${r}`}
                x={gridStart - barThick - 3.2}
                y={gridStart + r * (cellSize + gap) + barInset}
                width={barThick}
                height={cellSize - barInset * 2}
                rx={1.5}
                fill={cell.masked ? '#1F1F26' : cell.color}
                stroke={cell.masked ? '#2B2B33' : '#0A0A0C'}
                strokeWidth={0.7}
              />
            ))}

            {/* 3 Barras derechas (Cara R) */}
            {sim.rightTopRow.map((cell, r) => (
              <rect
                key={`r-${r}`}
                x={gridStart + 3 * cellSize + 2 * gap + 3.2}
                y={gridStart + r * (cellSize + gap) + barInset}
                width={barThick}
                height={cellSize - barInset * 2}
                rx={1.5}
                fill={cell.masked ? '#1F1F26' : cell.color}
                stroke={cell.masked ? '#2B2B33' : '#0A0A0C'}
                strokeWidth={0.7}
              />
            ))}

            {/* Cara superior 3x3 */}
            {sim.topGrid.map((row, r) =>
              row.map((cell, c) => renderTopCell(cell, r, c))
            )}

            {/* Flechas limpias de permutación en PLL */}
            {stage === 'PLL' &&
              sim.pllArrows.map((arrow, idx) => renderArrow(arrow, idx))}
          </svg>
        </div>
      );
    }

    const eR: [number, number] = [12.5, 7.2];
    const eB: [number, number] = [12.5, -7.2];
    const eD: [number, number] = [0, 14.2];

    const ubl: [number, number] = [50, 7.5];
    const ulf: [number, number] = [
      ubl[0] - 3 * eB[0],
      ubl[1] - 3 * eB[1],
    ];
    const ufr: [number, number] = [50, 50.7];

    const ptU = (r: number, c: number): [number, number] => [
      ubl[0] + c * eR[0] - r * eB[0],
      ubl[1] + c * eR[1] - r * eB[1],
    ];

    const ptF = (r: number, c: number): [number, number] => [
      ulf[0] + c * eR[0] + r * eD[0],
      ulf[1] + c * eR[1] + r * eD[1],
    ];

    const ptR = (r: number, c: number): [number, number] => [
      ufr[0] + c * eB[0] + r * eD[0],
      ufr[1] + c * eB[1] + r * eD[1],
    ];

    const resolveIsoFill = (cell: StickerCell) =>
      cell.color === '#1F1F24' ? '#1F1F26' : cell.color;
    const resolveIsoStroke = (cell: StickerCell) =>
      cell.color === '#1F1F24' ? '#2B2B33' : '#0A0A0C';

    return (
      <div aria-hidden="true" className={boxClassName}>
        <svg
          viewBox="0 0 100 100"
          className="h-full w-full select-none"
          role="img"
        >
          <polygon
            points={`${ubl[0]},${ubl[1]} ${ubl[0] + 3 * eR[0]},${ubl[1] + 3 * eR[1]} ${ubl[0] + 3 * eR[0]},${ubl[1] + 3 * eR[1] + 3 * eD[1]} ${ufr[0]},${ufr[1] + 3 * eD[1]} ${ulf[0]},${ulf[1] + 3 * eD[1]} ${ulf[0]},${ulf[1]}`}
            fill="#131317"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth={1.2}
            strokeLinejoin="round"
          />

          {sim.topGrid.map((row, r) =>
            row.map((cell, c) => (
              <polygon
                key={`iso-u-${r}-${c}`}
                points={quadPoints(
                  ptU(r, c),
                  ptU(r, c + 1),
                  ptU(r + 1, c + 1),
                  ptU(r + 1, c),
                  0.12
                )}
                fill={resolveIsoFill(cell)}
                fillOpacity={
                  stage === 'F2L' && cell.masked && cell.color !== '#1F1F24'
                    ? 0.45
                    : 1
                }
                stroke={resolveIsoStroke(cell)}
                strokeWidth={0.8}
                strokeLinejoin="round"
              />
            ))
          )}

          {sim.frontGrid.map((row, r) =>
            row.map((cell, c) => (
              <polygon
                key={`iso-f-${r}-${c}`}
                points={quadPoints(
                  ptF(r, c),
                  ptF(r, c + 1),
                  ptF(r + 1, c + 1),
                  ptF(r + 1, c),
                  0.12
                )}
                fill={resolveIsoFill(cell)}
                fillOpacity={
                  stage === 'F2L' && cell.masked && cell.color !== '#1F1F24'
                    ? 0.45
                    : 1
                }
                stroke={resolveIsoStroke(cell)}
                strokeWidth={0.8}
                strokeLinejoin="round"
              />
            ))
          )}

          {sim.rightGrid.map((row, r) =>
            row.map((cell, c) => (
              <polygon
                key={`iso-r-${r}-${c}`}
                points={quadPoints(
                  ptR(r, c),
                  ptR(r, c + 1),
                  ptR(r + 1, c + 1),
                  ptR(r + 1, c),
                  0.12
                )}
                fill={resolveIsoFill(cell)}
                fillOpacity={
                  stage === 'F2L' && cell.masked && cell.color !== '#1F1F24'
                    ? 0.45
                    : 1
                }
                stroke={resolveIsoStroke(cell)}
                strokeWidth={0.8}
                strokeLinejoin="round"
              />
            ))
          )}
        </svg>
      </div>
    );
  }
);

Cube2DPreview.displayName = 'Cube2DPreview';
