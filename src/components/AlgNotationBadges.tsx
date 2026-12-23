import React, { useEffect, useMemo, useRef } from 'react';
import {
  classifyMoveToken,
  segmentAlgWithTriggers,
} from '../utils/algHelpers';

interface AlgNotationBadgesProps {
  alg: string;
  compact?: boolean;
  /** Índice del movimiento activo durante reproducción 3D o paso a paso */
  activeMoveIndex?: number;
  /** Cantidad de movimientos ya ejecutados */
  completedMoves?: number;
  /** Callback para saltar a un movimiento específico al tocarlo */
  onMoveClick?: (index: number) => void;
  /** Activa auto-scroll horizontal en algoritmos largos (modo reproductor móvil) */
  autoScroll?: boolean;
}

/**
 * Lectura periférica limpia para speedcubing:
 * - Normal: tinta primaria (#EDEDEF)
 * - Prima ('): arena cálida desaturada (#E6C17A)
 * - Doble (2): cielo suave desaturado (#7DD3FC)
 * - Wide (r, u, f): cursiva limpia sin micro-cajas que compitan con los triggers
 * - Rotación (x, y, z): cursiva atenuada como pausa de re-agarre
 */
function getMoveTokenClasses(
  move: string,
  isActive: boolean,
  isDone: boolean
): string {
  const style = classifyMoveToken(move);

  if (isActive) {
    return `${
      style.isWideOrRotation ? 'italic ' : ''
    }rounded-[4px] bg-cta px-1 font-semibold text-cta-ink`;
  }
  if (isDone) {
    return `${style.isWideOrRotation ? 'italic ' : ''}text-status-mastered`;
  }
  if (style.isRotation) {
    return 'italic text-ink-muted';
  }

  let colorClass = 'text-ink-primary';
  if (style.isDouble) {
    colorClass = 'text-alg-double font-medium';
  } else if (style.isPrime) {
    colorClass = 'text-alg-prime font-medium';
  }

  return style.isWideOrRotation ? `italic ${colorClass}` : colorClass;
}

/**
 * Renderiza notación WCA en font-mono tabular-nums con chunking cognitivo silencioso:
 * 1) Triggers agrupados en cápsulas tonales sutiles (sin paréntesis ni subrayados)
 * 2) Diferenciación periférica contenida (normal / prima / doble / wide / rotación)
 * 3) Modo Karaoke interactivo con tokens amplios en móvil y auto-scroll horizontal
 */
export const AlgNotationBadges: React.FC<AlgNotationBadgesProps> = React.memo(
  ({
    alg,
    compact = false,
    activeMoveIndex = -1,
    completedMoves = 0,
    onMoveClick,
    autoScroll = false,
  }) => {
    const segments = useMemo(() => segmentAlgWithTriggers(alg), [alg]);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const tokenRefs = useRef<Record<number, HTMLElement | null>>({});

    useEffect(() => {
      if (!autoScroll) return;
      const strip = containerRef.current;
      if (!strip) return;

      if (activeMoveIndex < 0) {
        strip.scrollTo({ left: 0, behavior: 'smooth' });
        return;
      }

      const activeEl = tokenRefs.current[activeMoveIndex];
      if (!activeEl || strip.scrollWidth <= strip.clientWidth) return;

      const stripRect = strip.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      const currentScroll = strip.scrollLeft;
      const targetScroll =
        currentScroll +
        (elRect.left - stripRect.left) -
        stripRect.width / 2 +
        elRect.width / 2;

      strip.scrollTo({
        left: Math.max(0, targetScroll),
        behavior: 'smooth',
      });
    }, [activeMoveIndex, autoScroll]);

    const renderMoveToken = (move: string, globalIndex: number) => {
      const isActive = globalIndex === activeMoveIndex;
      const isDone = globalIndex < completedMoves && !isActive;
      const style = classifyMoveToken(move);

      if (onMoveClick) {
        return (
          <button
            key={globalIndex}
            ref={(el) => {
              tokenRefs.current[globalIndex] = el;
            }}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMoveClick(globalIndex);
            }}
            aria-label={`Ir al paso ${globalIndex + 1}: ${move}`}
            className={`inline-flex shrink-0 items-center justify-center rounded-[4px] font-mono tabular-nums transition-colors duration-150 ease-expo-out ${
              compact
                ? 'min-h-[1.75rem] px-1 text-[13px]'
                : 'min-h-[2.25rem] min-w-[2.1rem] px-2 text-[15px] lg:min-h-[1.85rem] lg:min-w-[1.85rem] lg:px-1.5 lg:text-[13px]'
            } ${
              isActive
                ? 'bg-cta font-semibold text-cta-ink'
                : isDone
                ? 'bg-status-mastered/10 text-status-mastered'
                : 'hover:bg-hover active:bg-white/[0.1]'
            }`}
          >
            <span
              className={
                isActive || isDone
                  ? style.isWideOrRotation
                    ? 'italic'
                    : ''
                  : getMoveTokenClasses(move, false, false)
              }
            >
              {move}
            </span>
          </button>
        );
      }

      return (
        <span
          key={globalIndex}
          ref={(el) => {
            tokenRefs.current[globalIndex] = el;
          }}
          className={`inline-flex shrink-0 items-center tabular-nums transition-colors duration-150 ease-expo-out ${getMoveTokenClasses(
            move,
            isActive,
            isDone
          )}`}
        >
          {move}
        </span>
      );
    };

    const sizeClass = compact
      ? 'text-[13px] sm:text-sm'
      : 'text-[15px] lg:text-[13px]';

    return (
      <div
        ref={containerRef}
        translate="no"
        className={`font-mono tracking-wide tabular-nums leading-relaxed ${
          autoScroll
            ? 'no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto scroll-smooth py-0.5 lg:flex-wrap lg:overflow-visible'
            : 'flex flex-wrap items-center gap-x-1.5 gap-y-1'
        }`}
      >
        {segments.map((seg, idx) => {
          if (seg.type === 'trigger') {
            const triggerEnd = seg.startIndex + seg.moves.length - 1;
            const isTriggerActive =
              activeMoveIndex >= seg.startIndex &&
              activeMoveIndex <= triggerEnd;

            return (
              <span
                key={idx}
                title={`Trigger: ${seg.triggerName}`}
                className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 transition-colors duration-150 ease-expo-out ${
                  autoScroll
                    ? 'shrink-0 flex-nowrap gap-0.5'
                    : 'min-w-0 max-w-full flex-wrap gap-x-1.5 gap-y-0.5'
                } ${
                  isTriggerActive ? 'bg-white/[0.09]' : 'bg-white/[0.045]'
                } ${sizeClass}`}
              >
                {seg.moves.map((m, mIdx) =>
                  renderMoveToken(m, seg.startIndex + mIdx)
                )}
              </span>
            );
          }

          return (
            <span
              key={idx}
              className={`inline-flex items-center gap-x-1.5 gap-y-1 ${
                autoScroll
                  ? 'shrink-0 flex-nowrap'
                  : 'min-w-0 max-w-full flex-wrap'
              } ${sizeClass}`}
            >
              {seg.moves.map((m, mIdx) =>
                renderMoveToken(m, seg.startIndex + mIdx)
              )}
            </span>
          );
        })}
      </div>
    );
  }
);

AlgNotationBadges.displayName = 'AlgNotationBadges';
