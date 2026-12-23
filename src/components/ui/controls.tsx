import React from 'react';
import { triggerHaptic } from '../../utils/haptics';

/**
 * Primitivas de control compartidas (una sola gramática visual para toda la app):
 * - Radios: 4px segmentos/kbd · 6px botones/chips/inputs · 8px tarjetas/paneles.
 * - Activo = superficie elevada + hairline fuerte + tinta primaria (nunca bloques blancos).
 * - El relleno CTA sólido se reserva a UNA acción dominante por contexto (ver `btnPrimary`).
 */

type ControlSize = 'sm' | 'md' | 'lg';

const SIZE_HEIGHT: Record<ControlSize, string> = {
  sm: 'h-8 lg:h-7',
  md: 'h-9 lg:h-8',
  lg: 'h-10 lg:h-8',
};

const SEGMENT_ACTIVE =
  'border-strong bg-elevated font-semibold text-ink-primary shadow-rim';
const SEGMENT_IDLE =
  'border-transparent font-medium text-ink-secondary hover:bg-hover hover:text-ink-primary';

export interface SegmentOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ReactNode;
  /** Contador tabular opcional a la derecha de la etiqueta */
  count?: number;
  /** Punto de color de 6px que codifica la etapa */
  dotClass?: string;
  title?: string;
  ariaLabel?: string;
  /** Usa fuente mono (para códigos como 3D, 0.5x) */
  mono?: boolean;
}

interface SegmentedProps<T extends string> {
  options: ReadonlyArray<SegmentOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  size?: ControlSize;
  /** Ocupa todo el ancho repartiendo columnas iguales */
  fill?: boolean;
  className?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
  fill = false,
  className = '',
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      translate="no"
      style={
        fill
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
      className={`${
        fill ? 'grid w-full' : 'inline-flex'
      } shrink-0 gap-0.5 rounded-md border border-subtle p-0.5 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.ariaLabel}
            title={opt.title}
            onClick={() => {
              if (active) return;
              triggerHaptic('selection');
              onChange(opt.value);
            }}
            className={`inline-flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-[4px] border text-xs transition-colors duration-150 ease-expo-out ${
              fill ? 'px-1.5 sm:px-2' : 'gap-1.5 px-2.5'
            } ${
              SIZE_HEIGHT[size]
            } ${opt.mono ? 'font-mono tabular-nums' : ''} ${
              active ? SEGMENT_ACTIVE : SEGMENT_IDLE
            }`}
          >
            {opt.dotClass && (
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${opt.dotClass}`}
              />
            )}
            {opt.icon}
            <span className="truncate">{opt.label}</span>
            {opt.count !== undefined && (
              <span className="font-mono text-[11px] font-normal tabular-nums text-ink-muted">
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface ToggleChipProps {
  pressed: boolean;
  onClick: () => void;
  label: React.ReactNode;
  icon?: React.ReactNode;
  title?: string;
  ariaLabel?: string;
  size?: ControlSize;
  className?: string;
}

/**
 * Interruptor etiquetado con indicador de estado inequívoco:
 * punto relleno = activo, punto hueco = inactivo. La etiqueta nunca cambia.
 */
export const ToggleChip: React.FC<ToggleChipProps> = ({
  pressed,
  onClick,
  label,
  icon,
  title,
  ariaLabel,
  size = 'md',
  className = '',
}) => (
  <button
    type="button"
    aria-pressed={pressed}
    aria-label={ariaLabel}
    title={title}
    onClick={() => {
      triggerHaptic('selection');
      onClick();
    }}
    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors duration-150 ease-expo-out ${
      SIZE_HEIGHT[size]
    } ${
      pressed
        ? 'border-strong bg-elevated text-ink-primary shadow-rim'
        : 'border-subtle text-ink-secondary hover:border-default hover:bg-hover hover:text-ink-primary'
    } ${className}`}
  >
    <span
      aria-hidden="true"
      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
        pressed
          ? 'bg-status-mastered'
          : 'border border-[var(--ink-muted)] bg-transparent'
      }`}
    />
    {icon}
    <span>{label}</span>
  </button>
);

/** Botón secundario neutro con etiqueta (Copiar, Practicar, Filtros…) */
export const btnSecondary = (size: ControlSize = 'md') =>
  `inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-subtle bg-surface px-2.5 text-xs font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary disabled:cursor-not-allowed disabled:text-ink-disabled disabled:opacity-60 ${SIZE_HEIGHT[size]}`;

/** Acción dominante única por contexto (Play, 3D móvil, Mostrar algoritmo) */
export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-md bg-cta px-4 text-sm font-semibold text-cta-ink transition-colors duration-150 ease-expo-out hover:bg-cta-hover disabled:cursor-not-allowed disabled:opacity-40';

/** Etiqueta de sección técnica (10px mono en mayúsculas con contraste AA) */
export const sectionLabel =
  'font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-ink-muted';

export const Kbd: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => (
  <kbd
    className={`rounded-[4px] border border-default bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none tabular-nums text-ink-secondary ${className}`}
  >
    {children}
  </kbd>
);
