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

function getMoveColorClasses(move: string, isActive: boolean, isDone: boolean): string {
  const style = classifyMoveToken(move);

  if (isActive) {
    return `${
      style.isWideOrRotation ? 'italic ' : ''
    }rounded-md bg-[#FAFAFA] px-1.5 py-0.5 font-semibold text-[#09090B]`;
  }

  let colorClass = 'text-[#FAFAFA]';
  if (style.isDouble) {
    colorClass = 'text-[#7DD3FC] font-medium';
  } else if (style.isPrime) {
    colorClass = 'text-[#E2CFA0] font-medium';
  }

  if (isDone) {
    colorClass = 'text-[#34D399]';
  }

  if (style.isWideOrRotation) {
    return `italic ${colorClass}`;
  }

  return colorClass;
}

/**
 * Renderiza notación WCA en font-mono tabular-nums con alta legibilidad móvil:
 * 1) En modo compact (tarjetas): hoja limpia tipo alg-sheet con paréntesis sutiles sin cajas pesadas
 * 2) En modo interactivo (Visor 3D): tokens táctiles amplios con Karaoke y auto-scroll horizontal
 * 3) Codificación semántica contenida por tipo de giro
 */
export const AlgNotationBadges: React.FC<AlgNotationBadgesProps> = React.memo(({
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
    const tokenClasses = getMoveColorClasses(move, isActive, isDone);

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
          className={`inline-flex shrink-0 items-center justify-center rounded-lg font-mono tabular-nums transition-colors duration-150 ${
            compact
              ? 'min-h-[1.75rem] px-1 text-[13px]'
              : 'min-h-[2.25rem] min-w-[2.1rem] px-2 text-[15px] lg:min-h-[1.9rem] lg:min-w-[1.85rem] lg:px-1.5 lg:text-xs'
          } ${
            isActive
              ? 'bg-[#FAFAFA] font-semibold text-[#09090B]'
              : isDone
              ? 'bg-[#10B981]/10 text-[#34D399]'
              : 'hover:bg-white/[0.06] active:bg-white/[0.1]'
          }`}
        >
          <span
            className={
              isActive || isDone
                ? classifyMoveToken(move).isWideOrRotation
                  ? 'italic'
                  : ''
                : getMoveColorClasses(move, false, false)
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
        className={`inline-flex shrink-0 items-center tabular-nums transition-colors duration-150 ${tokenClasses}`}
      >
        {move}
      </span>
    );
  };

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
            activeMoveIndex >= seg.startIndex && activeMoveIndex <= triggerEnd;

          if (compact && !onMoveClick) {
            return (
              <span
                key={idx}
                title={`Trigger: ${seg.triggerName}`}
                className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-x-1 text-[13px] sm:text-sm"
              >
                <span className="select-none text-zinc-500">(</span>
                {seg.moves.map((m, mIdx) =>
                  renderMoveToken(m, seg.startIndex + mIdx)
                )}
                <span className="select-none text-zinc-500">)</span>
              </span>
            );
          }

          return (
            <span
              key={idx}
              title={`Trigger: ${seg.triggerName}`}
              className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg px-1.5 py-0.5 transition-colors duration-150 ${
                isTriggerActive ? 'bg-white/[0.09]' : 'bg-white/[0.045]'
              } ${compact ? 'text-[13px] sm:text-sm' : 'text-[15px] lg:text-xs'}`}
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
              autoScroll ? 'shrink-0 flex-nowrap' : 'min-w-0 max-w-full flex-wrap'
            } ${compact ? 'text-[13px] sm:text-sm' : 'text-[15px] lg:text-xs'}`}
          >
            {seg.moves.map((m, mIdx) =>
              renderMoveToken(m, seg.startIndex + mIdx)
            )}
          </span>
        );
      })}
    </div>
  );
});

AlgNotationBadges.displayName = 'AlgNotationBadges';
