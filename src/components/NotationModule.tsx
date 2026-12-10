import React, { useEffect, useRef, useState } from 'react';
import {
  FUNDAMENTAL_TRIGGERS,
  NOTATION_CATEGORY_LABELS,
  NOTATION_MOVES,
  NOTATION_RULES,
  type TriggerDemo,
} from '../data/cfopData';
import type {
  NotationCategory,
  NotationMove,
  TopFaceColor,
} from '../types/cfop';
import { triggerHaptic } from '../utils/haptics';

interface NotationModuleProps {
  selectedId: string;
  topFace?: TopFaceColor;
  onSelectMove: (move: NotationMove) => void;
  onSelectTrigger: (trigger: TriggerDemo) => void;
}

const CATEGORY_ORDER: NotationCategory[] = [
  'basic',
  'double',
  'slice',
  'wide',
  'rotation',
];

/** Etiqueta compacta e independiente del idioma: sentido + grados */
function compactDirection(move: string): string {
  if (move.includes('2')) return '180°';
  return move.includes("'") ? '↺ 90°' : '↻ 90°';
}

const LEGEND_BY_TOP: Record<
  TopFaceColor,
  Array<{ face: string; color: string; label: string }>
> = {
  yellow: [
    { face: 'U', color: 'bg-[#EAB308]', label: 'Arriba (Amarilla)' },
    { face: 'F', color: 'bg-[#10B981]', label: 'Frente (Verde)' },
    { face: 'R', color: 'bg-[#F97316]', label: 'Derecha (Naranja)' },
    { face: 'D', color: 'bg-[#F3F3F6]', label: 'Abajo (Blanca)' },
  ],
  white: [
    { face: 'U', color: 'bg-[#F3F3F6]', label: 'Arriba (Blanca)' },
    { face: 'F', color: 'bg-[#10B981]', label: 'Frente (Verde)' },
    { face: 'R', color: 'bg-[#EF4444]', label: 'Derecha (Roja)' },
    { face: 'D', color: 'bg-[#EAB308]', label: 'Abajo (Amarilla)' },
  ],
};

export const NotationModule: React.FC<NotationModuleProps> = ({
  selectedId,
  topFace = 'yellow',
  onSelectMove,
  onSelectTrigger,
}) => {
  const [activeCategory, setActiveCategory] = useState<'all' | NotationCategory>('all');
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const hasMountedRef = useRef<boolean>(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const target = itemRefs.current[selectedId];
    if (target) {
      target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedId]);

  const legendItems = LEGEND_BY_TOP[topFace];

  const visibleCategories =
    activeCategory === 'all' ? CATEGORY_ORDER : [activeCategory];

  return (
    <div className="space-y-4">
      {/* Encabezado + Reglas de sintaxis en retícula 1px */}
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#111114]">
        <div className="flex items-baseline justify-between gap-2 border-b border-white/[0.07] px-4 py-3.5">
          <h1 className="text-lg font-semibold leading-tight tracking-[-0.02em] text-[#FAFAFA]">
            Notación
          </h1>
          <span className="font-mono text-xs tabular-nums text-zinc-400">
            {NOTATION_MOVES.length} movs
          </span>
        </div>

        <div className="grid grid-cols-2 gap-px bg-white/[0.07] sm:grid-cols-4">
          {NOTATION_RULES.map((rule) => (
            <div key={rule.symbol} className="bg-[#111114] p-4">
              <div className="flex items-baseline justify-between gap-1.5">
                <span
                  translate="no"
                  className="font-mono text-base font-semibold leading-none tabular-nums text-[#FAFAFA]"
                >
                  {rule.symbol}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-zinc-400">
                  {rule.badge}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                {rule.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Filtro de categorías con mayor altura táctil móvil */}
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-[#111114] p-1">
          {(['all', ...CATEGORY_ORDER] as const).map((cat) => {
            const active = activeCategory === cat;
            const label = cat === 'all' ? 'Todos' : NOTATION_CATEGORY_LABELS[cat].label;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveCategory(cat);
                }}
                className={`h-9 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs transition-colors duration-150 lg:h-8 ${
                  active
                    ? 'bg-[#FAFAFA] font-semibold text-[#09090B]'
                    : 'font-medium text-zinc-400 hover:bg-[#17171B] hover:text-[#FAFAFA]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Matrices de movimientos con celdas amplias */}
      {visibleCategories.map((cat) => {
        const meta = NOTATION_CATEGORY_LABELS[cat];
        const moves = NOTATION_MOVES.filter((m) => m.category === cat);

        return (
          <section
            key={cat}
            className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#111114]"
          >
            <div className="flex items-baseline justify-between gap-3 border-b border-white/[0.07] px-4 py-3">
              <h2 className="shrink-0 text-sm font-semibold tracking-[-0.015em] text-[#FAFAFA]">
                {meta.label}
              </h2>
              <span className="truncate font-mono text-[11px] text-zinc-500">
                {meta.subtitle}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-px bg-white/[0.07] sm:grid-cols-6">
              {moves.map((item) => {
                const isActive = selectedId === item.id;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[item.id] = el;
                    }}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onSelectMove(item);
                    }}
                    aria-label={`${item.move}: ${item.name}`}
                    className={`flex min-h-[64px] flex-col items-center justify-center gap-1 transition-colors duration-150 active:bg-[#1F1F25] ${
                      isActive
                        ? 'bg-[#18181D] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.75)]'
                        : 'bg-[#111114] hover:bg-[#17171B]'
                    }`}
                  >
                    <span
                      translate="no"
                      className="font-mono text-lg font-semibold leading-none tabular-nums text-[#FAFAFA]"
                    >
                      {item.move}
                    </span>
                    <span
                      translate="no"
                      className="font-mono text-[11px] tabular-nums text-zinc-400"
                    >
                      {compactDirection(item.move)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Triggers fundamentales con notación legible text-sm */}
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#111114]">
        <div className="flex items-baseline justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
          <h2 className="text-sm font-semibold tracking-[-0.015em] text-[#FAFAFA]">
            Triggers
          </h2>
          <span className="font-mono text-[11px] text-zinc-500">
            Secuencias base
          </span>
        </div>

        <div className="grid grid-cols-1 gap-px bg-white/[0.07] sm:grid-cols-2">
          {FUNDAMENTAL_TRIGGERS.map((trig) => {
            const isActive = selectedId === trig.id;
            return (
              <button
                key={trig.id}
                ref={(el) => {
                  itemRefs.current[trig.id] = el;
                }}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onSelectTrigger(trig);
                }}
                className={`flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 active:bg-[#1F1F25] ${
                  isActive
                    ? 'bg-[#18181D] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.75)]'
                    : 'bg-[#111114] hover:bg-[#17171B]'
                }`}
              >
                <span className="text-sm font-semibold text-[#FAFAFA]">
                  {trig.name}
                </span>
                <span
                  translate="no"
                  className="font-mono text-sm tracking-wide tabular-nums text-zinc-300"
                >
                  {trig.alg}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Leyenda de orientación sincronizada con topFace */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/[0.07] bg-[#111114] px-4 py-3">
        <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
          Orientación
        </span>
        {legendItems.map((item) => (
          <span
            key={item.face}
            className="inline-flex items-center gap-1.5 text-xs text-zinc-300"
          >
            <span
              className={`h-2.5 w-2.5 rounded-[2px] border border-white/20 ${item.color}`}
            />
            <span
              translate="no"
              className="font-mono font-semibold text-[#FAFAFA]"
            >
              {item.face}
            </span>
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </div>
  );
};
