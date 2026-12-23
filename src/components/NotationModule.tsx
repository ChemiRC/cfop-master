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
  Array<{ face: string; swatchClass: string; label: string }>
> = {
  yellow: [
    { face: 'U', swatchClass: 'bg-[#EAB308]', label: 'Arriba (Amarilla)' },
    { face: 'D', swatchClass: 'bg-[#FAFAFA]', label: 'Abajo (Blanca)' },
    { face: 'F', swatchClass: 'bg-[#10B981]', label: 'Frente (Verde)' },
    { face: 'R', swatchClass: 'bg-[#F97316]', label: 'Derecha (Naranja)' },
  ],
  white: [
    { face: 'U', swatchClass: 'bg-[#FAFAFA]', label: 'Arriba (Blanca)' },
    { face: 'D', swatchClass: 'bg-[#EAB308]', label: 'Abajo (Amarilla)' },
    { face: 'F', swatchClass: 'bg-[#10B981]', label: 'Frente (Verde)' },
    { face: 'R', swatchClass: 'bg-[#EF4444]', label: 'Derecha (Roja)' },
  ],
};

export const NotationModule: React.FC<NotationModuleProps> = ({
  selectedId,
  topFace = 'yellow',
  onSelectMove,
  onSelectTrigger,
}) => {
  const [activeCategory, setActiveCategory] = useState<
    'all' | NotationCategory
  >('all');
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
      {/* Encabezado + Reglas de sintaxis en retícula hairline 1px */}
      <section className="overflow-hidden rounded-lg border border-subtle bg-surface shadow-rim">
        <div className="flex items-baseline justify-between gap-2 border-b border-subtle px-4 py-3.5">
          <h1 className="text-lg font-semibold leading-tight tracking-[-0.02em] text-ink-primary">
            Notación
          </h1>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {NOTATION_MOVES.length} movs
          </span>
        </div>

        <div className="grid grid-cols-2 gap-px bg-[var(--border-subtle)] sm:grid-cols-4">
          {NOTATION_RULES.map((rule) => (
            <div key={rule.symbol} className="bg-surface p-4">
              <div className="flex items-baseline justify-between gap-1.5">
                <span
                  translate="no"
                  className="font-mono text-base font-semibold leading-none tabular-nums text-ink-primary"
                >
                  {rule.symbol}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-ink-muted">
                  {rule.badge}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                {rule.explanation}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Filtro de categorías sin bloques blancos */}
      <div className="-mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-lg border border-subtle bg-surface p-1">
          {(['all', ...CATEGORY_ORDER] as const).map((cat) => {
            const active = activeCategory === cat;
            const label =
              cat === 'all' ? 'Todos' : NOTATION_CATEGORY_LABELS[cat].label;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveCategory(cat);
                }}
                aria-pressed={active}
                className={`h-9 shrink-0 whitespace-nowrap rounded-md border px-3 text-xs transition-colors duration-150 ease-expo-out lg:h-8 ${
                  active
                    ? 'border-strong bg-elevated font-semibold text-ink-primary shadow-rim'
                    : 'border-transparent font-medium text-ink-secondary hover:bg-hover hover:text-ink-primary'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Matrices de movimientos en retícula arquitectónica 1px */}
      {visibleCategories.map((cat) => {
        const meta = NOTATION_CATEGORY_LABELS[cat];
        const moves = NOTATION_MOVES.filter((m) => m.category === cat);

        return (
          <section
            key={cat}
            className="overflow-hidden rounded-lg border border-subtle bg-surface shadow-rim"
          >
            <div className="flex items-baseline justify-between gap-3 border-b border-subtle px-4 py-3">
              <h2 className="shrink-0 text-sm font-semibold tracking-[-0.02em] text-ink-primary">
                {meta.label}
              </h2>
              <span className="truncate font-mono text-[11px] text-ink-muted">
                {meta.subtitle}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-px bg-[var(--border-subtle)] sm:grid-cols-6">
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
                    aria-pressed={isActive}
                    aria-label={`${item.move}: ${item.name}`}
                    className={`flex min-h-[64px] flex-col items-center justify-center gap-1 transition-colors duration-150 ease-expo-out ${
                      isActive
                        ? 'bg-elevated shadow-[inset_0_0_0_1px_var(--border-strong)]'
                        : 'bg-surface hover:bg-hover'
                    }`}
                  >
                    <span
                      translate="no"
                      className="font-mono text-lg font-semibold leading-none tabular-nums text-ink-primary"
                    >
                      {item.move}
                    </span>
                    <span
                      translate="no"
                      className="font-mono text-[11px] tabular-nums text-ink-muted"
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

      {/* Triggers fundamentales */}
      <section className="overflow-hidden rounded-lg border border-subtle bg-surface shadow-rim">
        <div className="flex items-baseline justify-between gap-2 border-b border-subtle px-4 py-3">
          <h2 className="text-sm font-semibold tracking-[-0.02em] text-ink-primary">
            Triggers
          </h2>
          <span className="font-mono text-[11px] text-ink-muted">
            Secuencias base
          </span>
        </div>

        <div className="grid grid-cols-1 gap-px bg-[var(--border-subtle)] sm:grid-cols-2">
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
                aria-pressed={isActive}
                className={`flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 text-left transition-colors duration-150 ease-expo-out ${
                  isActive
                    ? 'bg-elevated shadow-[inset_0_0_0_1px_var(--border-strong)]'
                    : 'bg-surface hover:bg-hover'
                }`}
              >
                <span className="text-sm font-semibold text-ink-primary">
                  {trig.name}
                </span>
                <span
                  translate="no"
                  className="font-mono text-sm tracking-wide tabular-nums text-ink-secondary"
                >
                  {trig.alg}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Leyenda de orientación sincronizada con topFace */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-subtle bg-surface px-4 py-3 shadow-rim">
        <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
          Orientación
        </span>
        {legendItems.map((item) => (
          <span
            key={item.face}
            className="inline-flex items-center gap-1.5 text-xs text-ink-secondary"
          >
            <span
              className={`h-2.5 w-2.5 rounded-[2px] border border-white/20 ${item.swatchClass}`}
            />
            <span
              translate="no"
              className="font-mono font-semibold text-ink-primary"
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
