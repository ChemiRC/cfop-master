import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  ExternalLink,
  Flame,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CASES_BY_STAGE,
  CFOP_REDUCIDO_CHAPTERS,
  CFOP_REDUCIDO_VIDEO_URL,
  CFOP_SUBCATEGORIES,
  CROSS_TIPS,
  PRINCIPIANTE_CHAPTERS,
  PRINCIPIANTE_VIDEO_URL,
} from '../data/cfopData';
import type {
  CaseMastery,
  CfopCase,
  LearningStage,
  TopFaceColor,
} from '../types/cfop';
import {
  countAlgMoves,
  mirrorAlgLR,
  resolveVisualStage,
} from '../utils/algHelpers';
import { triggerHaptic } from '../utils/haptics';
import { AlgNotationBadges } from './AlgNotationBadges';
import { Cube2DPreview } from './Cube2DPreview';

interface CfopCatalogModuleProps {
  stage: LearningStage;
  selectedCaseId: string;
  onSelectCase: (cfopCase: CfopCase) => void;
  isLeftyGlobal?: boolean;
  /** Orientación superior del cubo ('yellow' por defecto o 'white') */
  topFace?: TopFaceColor;
  /** Estado universal de dominio (Nuevo / Practicando / Dominado) */
  getMastery: (id: string) => CaseMastery;
  onCycleMastery: (id: string) => void;
  /** Abre el entrenador Active Recall sobre los casos filtrados actuales */
  onStartPractice: (cases: CfopCase[], label: string) => void;
  /** Reporta los casos filtrados activos para habilitar Anterior/Siguiente en CubeViewer */
  onFilteredCasesChange?: (cases: CfopCase[]) => void;
  /** Selector de etapas CFOP fijado dentro de la barra sticky en escritorio (lg:) */
  desktopStickySlot?: React.ReactNode;
}

type CatalogScope = 'full' | '2look';
type MasteryFilter = 'all' | CaseMastery;
type CatalogViewMode = 'visual' | 'list';

const CATALOG_VIEW_STORAGE_KEY = 'cfop_catalog_view';

const STAGE_META: Record<
  LearningStage,
  {
    name: string;
    description: string;
    dotColor: string;
    codeColor: string;
    twoLookLabel: string;
  }
> = {
  Principiante: {
    name: 'Guía Cuby 3×3',
    description:
      '7 pasos desde cero con notación WCA y capítulos directos al tutorial de Cuby.',
    dotColor: 'bg-[var(--accent-principiante)]',
    codeColor: 'text-[var(--accent-principiante)]',
    twoLookLabel: 'Base',
  },
  Reducido: {
    name: 'Guía JS cuber',
    description:
      '7 OLL + 2 consejos de cruz + 8 PLL con notación WCA y marcas de tiempo.',
    dotColor: 'bg-[var(--accent-reducido)]',
    codeColor: 'text-[var(--accent-reducido)]',
    twoLookLabel: 'Base',
  },
  Cross: {
    name: 'Cruz Eficiente',
    description: 'Las 4 aristas de la base en 8 movimientos o menos.',
    dotColor: 'bg-[var(--accent-cross)]',
    codeColor: 'text-[var(--accent-cross)]',
    twoLookLabel: 'Básicos',
  },
  F2L: {
    name: 'First Two Layers',
    description: 'Empareja esquina y arista e insértalas juntas en cada ranura.',
    dotColor: 'bg-[var(--accent-f2l)]',
    codeColor: 'text-[var(--accent-f2l)]',
    twoLookLabel: 'Esenciales',
  },
  OLL: {
    name: 'Orientation of Last Layer',
    description: 'Orienta toda la cara superior amarilla en 1 o 2 pasos.',
    dotColor: 'bg-[var(--accent-oll)]',
    codeColor: 'text-[var(--accent-oll)]',
    twoLookLabel: '2-Look OLL',
  },
  PLL: {
    name: 'Permutation of Last Layer',
    description: 'Permuta las piezas de la capa superior para terminar el cubo.',
    dotColor: 'bg-[var(--accent-pll)]',
    codeColor: 'text-[var(--accent-pll)]',
    twoLookLabel: '2-Look PLL',
  },
};

function loadInitialViewMode(): CatalogViewMode {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(CATALOG_VIEW_STORAGE_KEY);
      if (saved === 'visual' || saved === 'list') return saved;
    }
  } catch {
    // Ignore storage errors
  }
  if (
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 639px)').matches
  ) {
    return 'visual';
  }
  return 'list';
}

interface CatalogVisualTileProps {
  item: CfopCase;
  isSelected: boolean;
  mastery: CaseMastery;
  isLeftyGlobal: boolean;
  topFace: TopFaceColor;
  codeColor: string;
  isGuideStage: boolean;
  onSelect: (cfopCase: CfopCase) => void;
  registerCardRef: (id: string, el: HTMLLIElement | null) => void;
}

const CatalogVisualTile = React.memo<CatalogVisualTileProps>(
  ({
    item,
    isSelected,
    mastery,
    isLeftyGlobal,
    topFace,
    codeColor,
    isGuideStage,
    onSelect,
    registerCardRef,
  }) => {
    const setItemRef = useCallback(
      (el: HTMLLIElement | null) => {
        registerCardRef(item.id, el);
      },
      [item.id, registerCardRef]
    );

    const displayAlg = isLeftyGlobal ? mirrorAlgLR(item.alg) : item.alg;
    const moveCount = countAlgMoves(displayAlg);
    const previewStage = resolveVisualStage(item);
    const cardTopFace: TopFaceColor = item.defaultTopFace ?? topFace;
    const layerAnchor: 'bottom' | 'top' =
      item.stage === 'Principiante' && cardTopFace === 'white'
        ? 'top'
        : 'bottom';

    const tileBorderClass = isSelected
      ? 'border-white/80 bg-[#18181D]'
      : 'border-white/[0.07] bg-[#111114] hover:border-white/[0.12] hover:bg-[#17171B]';

    return (
      <li ref={setItemRef}>
        <button
          type="button"
          onClick={() => onSelect(item)}
          aria-pressed={isSelected}
          className={`flex w-full flex-col gap-2 rounded-xl border p-2.5 text-left transition-colors duration-150 active:bg-[#1C1C22] sm:p-3 ${tileBorderClass}`}
        >
          {/* Meta superior limpia */}
          <div className="flex w-full items-center justify-between gap-1.5 px-0.5">
            <span
              translate="no"
              className={`truncate font-mono text-xs font-semibold tabular-nums leading-none ${codeColor}`}
            >
              {item.code}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              {item.isIntuitive && (
                <span className="font-mono text-[10px] font-medium uppercase leading-none text-zinc-400">
                  Intuitivo
                </span>
              )}
              {item.twoLook && !isGuideStage && (
                <span className="font-mono text-[10px] font-medium leading-none text-zinc-400">
                  2L
                </span>
              )}
              {mastery !== 'unlearned' && (
                <span
                  aria-label={
                    mastery === 'mastered' ? 'Dominado' : 'Practicando'
                  }
                  className={`h-2 w-2 rounded-full ${
                    mastery === 'mastered' ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                  }`}
                />
              )}
            </div>
          </div>

          {/* Diagrama 2D centrado con espacio generoso */}
          <Cube2DPreview
            alg={displayAlg}
            stage={previewStage}
            topFace={cardTopFace}
            layerAnchor={layerAnchor}
            fluid
          />

          {/* Nombre legible + HTM */}
          <div className="flex w-full items-center justify-between gap-1.5 px-0.5">
            <span className="truncate text-xs leading-snug text-zinc-300">
              {item.name}
            </span>
            <span
              translate="no"
              className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-500"
            >
              {moveCount}
            </span>
          </div>
        </button>
      </li>
    );
  }
);
CatalogVisualTile.displayName = 'CatalogVisualTile';

interface CatalogListCardProps {
  item: CfopCase;
  isSelected: boolean;
  mastery: CaseMastery;
  isCopied: boolean;
  isLeftyGlobal: boolean;
  topFace: TopFaceColor;
  codeColor: string;
  onSelect: (cfopCase: CfopCase) => void;
  onQuickCopy: (e: React.MouseEvent, caseId: string, algText: string) => void;
  onCycleMastery: (id: string) => void;
  registerCardRef: (id: string, el: HTMLLIElement | null) => void;
}

const CatalogListCard = React.memo<CatalogListCardProps>(
  ({
    item,
    isSelected,
    mastery,
    isCopied,
    isLeftyGlobal,
    topFace,
    codeColor,
    onSelect,
    onQuickCopy,
    onCycleMastery,
    registerCardRef,
  }) => {
    const setItemRef = useCallback(
      (el: HTMLLIElement | null) => {
        registerCardRef(item.id, el);
      },
      [item.id, registerCardRef]
    );

    const displayAlg = isLeftyGlobal ? mirrorAlgLR(item.alg) : item.alg;
    const moveCount = countAlgMoves(displayAlg);
    const altCount = item.altAlgs.length;
    const previewStage = resolveVisualStage(item);
    const cardTopFace: TopFaceColor = item.defaultTopFace ?? topFace;
    const layerAnchor: 'bottom' | 'top' =
      item.stage === 'Principiante' && cardTopFace === 'white'
        ? 'top'
        : 'bottom';

    const cardBorderClass = isSelected
      ? 'border-white/80 bg-[#18181D]'
      : 'border-white/[0.07] bg-[#111114] hover:border-white/[0.12] hover:bg-[#17171B]';

    const masteryIconClass =
      mastery === 'mastered'
        ? 'text-[#10B981]'
        : mastery === 'practicing'
        ? 'text-[#F59E0B]'
        : 'text-zinc-500 hover:text-[#FAFAFA]';

    const masteryLabel =
      mastery === 'mastered'
        ? 'Dominado'
        : mastery === 'practicing'
        ? 'Practicando'
        : 'Por aprender';

    const metaParts: string[] = [];
    if (item.isIntuitive) {
      metaParts.push('Intuitivo');
    } else if (item.sectionBadge) {
      metaParts.push(item.sectionBadge);
    } else if (item.twoLook) {
      metaParts.push('2-Look');
    }
    if (altCount > 0) metaParts.push(`+${altCount} alt`);
    if (isLeftyGlobal) metaParts.push('Zurdo');
    metaParts.push(`${moveCount} HTM`);

    return (
      <li ref={setItemRef}>
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelect(item)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelect(item);
            }
          }}
          aria-pressed={isSelected}
          className={`flex w-full cursor-pointer items-start gap-3.5 rounded-xl border p-3.5 text-left transition-colors duration-150 active:bg-[#1C1C22] sm:p-4 ${cardBorderClass}`}
        >
          <Cube2DPreview
            alg={displayAlg}
            stage={previewStage}
            topFace={cardTopFace}
            layerAnchor={layerAnchor}
          />

          <div className="min-w-0 flex-1">
            {/* Fila superior despejada: código + texto meta con puntos + 2 botones de 36px */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 pt-0.5">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-mono tabular-nums">
                  <span
                    translate="no"
                    className={`shrink-0 text-xs font-semibold ${codeColor}`}
                  >
                    {item.code}
                  </span>
                  {metaParts.map((part, idx) => (
                    <span
                      key={part}
                      className="whitespace-nowrap text-[11px] text-zinc-400"
                    >
                      {idx > 0 ? '· ' : ''}
                      {part}
                    </span>
                  ))}
                  {item.videoTimestamp && item.videoUrl && (
                    <a
                      href={item.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      title={`Ver en YouTube (${item.videoTimestamp})`}
                      className="shrink-0 whitespace-nowrap text-[11px] text-zinc-400 transition-colors hover:text-[#FAFAFA]"
                    >
                      · ▶ {item.videoTimestamp}
                    </a>
                  )}
                </div>

                <h3 className="mt-1 truncate text-[15px] font-semibold leading-snug tracking-[-0.015em] text-[#FAFAFA]">
                  {item.name}
                </h3>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={(e) => onQuickCopy(e, item.id, displayAlg)}
                  aria-label={`Copiar algoritmo de ${item.name}`}
                  title="Copiar algoritmo"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 transition-colors duration-150 hover:bg-white/[0.06] hover:text-[#FAFAFA] active:bg-white/[0.1]"
                >
                  {isCopied ? (
                    <Check className="h-4 w-4 text-[#10B981]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCycleMastery(item.id);
                  }}
                  aria-label={`${item.name}: ${masteryLabel}. Toca para cambiar estado`}
                  title={`Estado: ${masteryLabel} · Toca para cambiar`}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors duration-150 hover:bg-white/[0.06] active:bg-white/[0.1] ${masteryIconClass}`}
                >
                  {mastery === 'mastered' ? (
                    <CheckCircle2 className="h-[18px] w-[18px]" />
                  ) : mastery === 'practicing' ? (
                    <Flame className="h-[18px] w-[18px]" />
                  ) : (
                    <Circle className="h-[18px] w-[18px]" />
                  )}
                </button>
              </div>
            </div>

            <div className="mt-2.5">
              <AlgNotationBadges alg={displayAlg} compact />
            </div>
          </div>
        </div>
      </li>
    );
  }
);
CatalogListCard.displayName = 'CatalogListCard';

export const CfopCatalogModule: React.FC<CfopCatalogModuleProps> = ({
  stage,
  selectedCaseId,
  onSelectCase,
  isLeftyGlobal = false,
  topFace = 'yellow',
  getMastery,
  onCycleMastery,
  onStartPractice,
  onFilteredCasesChange,
  desktopStickySlot,
}) => {
  const [scope, setScope] = useState<CatalogScope>('full');
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('Todos');
  const [selectedTag, setSelectedTag] = useState<string>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showCrossTips, setShowCrossTips] = useState<boolean>(false);
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [copiedCaseId, setCopiedCaseId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<CatalogViewMode>(loadInitialViewMode);
  const cardRefs = useRef<Record<string, HTMLLIElement | null>>({});
  const hasMountedRef = useRef<boolean>(false);

  useEffect(() => {
    setScope('full');
    setMasteryFilter('all');
    setSelectedSubcategory('Todos');
    setSelectedTag('Todos');
    setSearchQuery('');
    setShowFilters(false);
  }, [stage]);

  // Desplaza suavemente la tarjeta activa a la vista cuando cambia la selección (Prev/Next o teclado)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    const targetEl = cardRefs.current[selectedCaseId];
    if (targetEl) {
      targetEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedCaseId, viewMode]);

  const handleToggleViewMode = useCallback(() => {
    triggerHaptic('selection');
    setViewMode((prev) => {
      const next: CatalogViewMode = prev === 'visual' ? 'list' : 'visual';
      try {
        window.localStorage.setItem(CATALOG_VIEW_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const registerCardRef = useCallback(
    (id: string, el: HTMLLIElement | null) => {
      cardRefs.current[id] = el;
    },
    []
  );

  const handleQuickCopy = useCallback(
    async (e: React.MouseEvent, caseId: string, algText: string) => {
      e.stopPropagation();
      try {
        await navigator.clipboard.writeText(algText);
        triggerHaptic('success');
        setCopiedCaseId(caseId);
        window.setTimeout(() => {
          setCopiedCaseId((prev) => (prev === caseId ? null : prev));
        }, 1400);
      } catch {
        // Portapapeles no disponible
      }
    },
    []
  );

  const isPrincipiante = stage === 'Principiante';
  const isReducido = stage === 'Reducido';
  const isGuideStage = isPrincipiante || isReducido;
  const subcategories = CFOP_SUBCATEGORIES[stage] ?? ['Todos'];
  const meta = STAGE_META[stage];
  const stageCases = CASES_BY_STAGE[stage];

  const twoLookCount = useMemo(
    () => stageCases.filter((item) => item.twoLook).length,
    [stageCases]
  );

  const masteryCounts = useMemo(() => {
    let mastered = 0;
    let practicing = 0;
    let unlearned = 0;
    for (const c of stageCases) {
      const status = getMastery(c.id);
      if (status === 'mastered') mastered += 1;
      else if (status === 'practicing') practicing += 1;
      else unlearned += 1;
    }
    return { mastered, practicing, unlearned };
  }, [getMastery, stageCases]);

  const subcategoryCounts = useMemo(() => {
    const counts: Record<string, number> = { Todos: stageCases.length };
    for (const c of stageCases) {
      counts[c.category] = (counts[c.category] ?? 0) + 1;
    }
    return counts;
  }, [stageCases]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    stageCases.forEach((c) => {
      c.tags?.forEach((t) => {
        if (t !== '2-Look OLL' && t !== '2-Look PLL') {
          set.add(t);
        }
      });
    });
    return Array.from(set);
  }, [stageCases]);

  const filteredCases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return stageCases.filter((item) => {
      if (scope === '2look' && !item.twoLook) {
        return false;
      }

      if (masteryFilter !== 'all' && getMastery(item.id) !== masteryFilter) {
        return false;
      }

      if (
        selectedSubcategory !== 'Todos' &&
        item.category !== selectedSubcategory
      ) {
        return false;
      }

      if (selectedTag !== 'Todos') {
        if (!item.tags || !item.tags.includes(selectedTag)) {
          return false;
        }
      }

      if (query) {
        const unpaddedCode = item.code.replace(/\b0+(\d)/g, '$1');
        const haystack = [
          item.code,
          item.code.replace(/\s+/g, ''),
          unpaddedCode,
          unpaddedCode.replace(/\s+/g, ''),
          item.name,
          item.category,
          item.sectionBadge ?? '',
          item.guideNote ?? '',
          item.videoTimestamp ?? '',
          item.alg,
          ...item.altAlgs,
          ...(item.altAlgLabels ?? []),
          item.recognition,
          ...item.triggers,
          ...item.tags,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [
    stageCases,
    scope,
    masteryFilter,
    getMastery,
    selectedSubcategory,
    selectedTag,
    searchQuery,
  ]);

  useEffect(() => {
    onFilteredCasesChange?.(filteredCases);
  }, [filteredCases, onFilteredCasesChange]);

  const activeFilterCount =
    (masteryFilter !== 'all' ? 1 : 0) + (selectedTag !== 'Todos' ? 1 : 0);

  const totalCount = Math.max(1, stageCases.length);
  const masteredPct = (masteryCounts.mastered / totalCount) * 100;
  const practicingPct = (masteryCounts.practicing / totalCount) * 100;

  const practiceLabel = useMemo(() => {
    const base = isPrincipiante
      ? 'Método Principiante'
      : isReducido
      ? 'CFOP Reducido'
      : stage;
    const parts: string[] = [base];
    if (scope === '2look') parts.push(meta.twoLookLabel);
    if (selectedSubcategory !== 'Todos') parts.push(selectedSubcategory);
    if (masteryFilter === 'practicing') parts.push('Practicando');
    else if (masteryFilter === 'unlearned') parts.push('Por aprender');
    else if (masteryFilter === 'mastered') parts.push('Dominados');
    return parts.join(' · ');
  }, [
    isPrincipiante,
    isReducido,
    masteryFilter,
    meta.twoLookLabel,
    scope,
    selectedSubcategory,
    stage,
  ]);

  const guideVideoConfig = isPrincipiante
    ? {
        url: PRINCIPIANTE_VIDEO_URL,
        buttonLabel: 'Video Cuby',
        chapters: PRINCIPIANTE_CHAPTERS,
        accentTextClass: 'text-[var(--accent-principiante)]',
      }
    : isReducido
    ? {
        url: CFOP_REDUCIDO_VIDEO_URL,
        buttonLabel: 'Video JS cuber',
        chapters: CFOP_REDUCIDO_CHAPTERS,
        accentTextClass: 'text-[var(--accent-reducido)]',
      }
    : null;

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Encabezado limpio + línea de progreso dual de 2px */}
      <header className="space-y-2 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${meta.dotColor}`} />
            <h1 className="truncate text-lg font-semibold leading-tight tracking-[-0.02em] text-[#FAFAFA]">
              <span translate="no">
                {isPrincipiante
                  ? 'Método Principiante'
                  : isReducido
                  ? 'CFOP Reducido'
                  : stage}
              </span>
              <span className="ml-2 hidden text-sm font-normal text-zinc-500 sm:inline">
                {meta.name}
              </span>
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2 font-mono text-xs tabular-nums">
            {masteryCounts.practicing > 0 && (
              <span className="text-[#F59E0B]" title="En práctica">
                {masteryCounts.practicing} práct.
              </span>
            )}
            <span className="text-zinc-400" title="Casos dominados">
              <span className="font-semibold text-[#FAFAFA]">
                {masteryCounts.mastered}
              </span>
              /{stageCases.length}
            </span>
          </div>
        </div>

        {/* Barra de progreso dual de 2px */}
        <div
          role="progressbar"
          aria-label={`Progreso de ${stage}: ${masteryCounts.mastered} dominados, ${masteryCounts.practicing} practicando de ${stageCases.length}`}
          aria-valuenow={masteryCounts.mastered}
          aria-valuemin={0}
          aria-valuemax={stageCases.length}
          className="flex h-[2px] w-full overflow-hidden rounded-full bg-white/[0.07]"
        >
          <div
            className="h-full bg-[#10B981] transition-all duration-300"
            style={{ width: `${masteredPct}%` }}
          />
          <div
            className="h-full bg-[#F59E0B] transition-all duration-300"
            style={{ width: `${practicingPct}%` }}
          />
        </div>
      </header>

      {/* Panel compacto de capítulos de video para guías (Principiante / CFOP Reducido) */}
      {guideVideoConfig && (
        <section className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#111114] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs text-zinc-400">
              {meta.description}
            </p>
            <a
              href={guideVideoConfig.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#17171B] px-2.5 font-mono text-[11px] font-medium text-[#FAFAFA] transition-colors hover:border-white/[0.14] hover:bg-[#1F1F25]"
            >
              <span>{guideVideoConfig.buttonLabel}</span>
              <ExternalLink className="h-3 w-3 text-zinc-400" />
            </a>
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {guideVideoConfig.chapters.map((chap) => (
              <a
                key={chap.timestamp}
                href={chap.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.07] bg-[#17171B] px-2.5 font-mono text-[11px] tabular-nums text-zinc-300 transition-colors hover:border-white/[0.14] hover:text-[#FAFAFA]"
              >
                <span className={guideVideoConfig.accentTextClass}>
                  ▶ {chap.timestamp}
                </span>
                <span>{chap.label}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Consejos de Cross: colapsados por defecto */}
      {stage === 'Cross' && (
        <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#111114]">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setShowCrossTips((prev) => !prev);
            }}
            aria-expanded={showCrossTips}
            className="flex h-11 w-full items-center justify-between px-3.5 text-left transition-colors hover:bg-[#17171B]"
          >
            <span className="text-xs font-medium text-[#FAFAFA] sm:text-sm">
              Consejos clave de inspección y cruz
            </span>
            <ChevronDown
              className={`h-4 w-4 text-zinc-400 transition-transform duration-150 ${
                showCrossTips ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showCrossTips && (
            <ul className="grid gap-px border-t border-white/[0.07] bg-white/[0.07] sm:grid-cols-2">
              {CROSS_TIPS.map((tip) => (
                <li key={tip.title} className="bg-[#111114] px-3.5 py-3">
                  <p className="text-xs font-semibold text-[#FAFAFA]">
                    {tip.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                    {tip.body}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Barra Sticky limpia de 2 filas (búsqueda h-10 + pills h-8) */}
      <div className="top-header sticky z-20 -mx-4 space-y-2 border-b border-white/[0.07] bg-[#09090B]/95 px-4 py-2.5 backdrop-blur-xl sm:mx-0 sm:rounded-xl sm:border sm:bg-[#111114] sm:p-3 sm:backdrop-blur-none lg:top-0">
        {desktopStickySlot && (
          <div className="hidden lg:block">{desktopStickySlot}</div>
        )}
        {/* Fila 1: Buscador h-10 + Filtros (dot activo) + Vista + Practicar */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar…"
              aria-label={`Buscar en ${stage}`}
              className={`h-10 w-full rounded-xl border border-white/[0.08] bg-[#141418] pl-9 text-base text-[#FAFAFA] placeholder:text-zinc-500 transition-colors focus:border-white/40 focus:outline-none sm:text-sm ${
                searchQuery ? 'pr-9' : 'pr-3'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setSearchQuery('');
                }}
                aria-label="Limpiar búsqueda"
                className="absolute top-1/2 right-1 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setShowFilters((prev) => !prev);
            }}
            aria-expanded={showFilters}
            aria-label={
              activeFilterCount > 0
                ? `Filtros (${activeFilterCount} activos)`
                : 'Mostrar filtros de estado y rasgo'
            }
            title="Filtrar por estado de dominio y rasgo visual"
            className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border font-mono text-xs font-medium transition-colors sm:w-auto sm:px-3 ${
              showFilters
                ? 'border-white/80 bg-[#FAFAFA] font-semibold text-[#09090B]'
                : 'border-white/[0.08] bg-[#141418] text-zinc-300 hover:border-white/[0.15] hover:bg-[#1B1B21] hover:text-[#FAFAFA]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Filtros</span>
            {activeFilterCount > 0 && (
              <span
                aria-hidden="true"
                className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full sm:static ${
                  showFilters ? 'bg-[#09090B]' : 'bg-[#10B981]'
                }`}
              />
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleViewMode}
            aria-label={
              viewMode === 'visual'
                ? 'Cambiar a vista de lista detallada'
                : 'Cambiar a cuadrícula visual 2D'
            }
            title={
              viewMode === 'visual'
                ? 'Vista actual: Cuadrícula Visual 2D · Toca para Lista'
                : 'Vista actual: Lista · Toca para Cuadrícula Visual 2D'
            }
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#141418] text-zinc-300 transition-colors hover:border-white/[0.15] hover:bg-[#1B1B21] hover:text-[#FAFAFA] sm:w-auto sm:px-3"
          >
            {viewMode === 'visual' ? (
              <>
                <List className="h-4 w-4 shrink-0" />
                <span className="hidden font-mono text-xs sm:inline">Lista</span>
              </>
            ) : (
              <>
                <LayoutGrid className="h-4 w-4 shrink-0" />
                <span className="hidden font-mono text-xs sm:inline">Visual</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={filteredCases.length === 0}
            onClick={() => {
              triggerHaptic('medium');
              onStartPractice(filteredCases, practiceLabel);
            }}
            title={`Entrenar ${filteredCases.length} casos filtrados (Active Recall)`}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.12] bg-[#17171B] px-3 font-mono text-xs font-medium text-[#FAFAFA] transition-colors hover:border-white/[0.2] hover:bg-[#1F1F25] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Brain className="h-4 w-4 shrink-0 text-[#10B981]" />
            <span>Practicar</span>
          </button>
        </div>

        {/* Fila 2: Riel horizontal con altura táctil h-8 */}
        <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {twoLookCount > 0 && !isGuideStage && (
            <>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setScope((prev) => (prev === '2look' ? 'full' : '2look'));
                }}
                aria-pressed={scope === '2look'}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 font-mono text-xs font-medium transition-colors ${
                  scope === '2look'
                    ? 'border-transparent bg-[#FAFAFA] font-semibold text-[#09090B]'
                    : 'border-white/[0.1] bg-[#17171B] text-[#FAFAFA] hover:border-white/[0.18]'
                }`}
              >
                <span>{meta.twoLookLabel}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    scope === '2look' ? 'text-[#09090B]/60' : 'text-zinc-400'
                  }`}
                >
                  {twoLookCount}
                </span>
              </button>
              <span
                aria-hidden="true"
                className="mx-0.5 h-4 w-px shrink-0 bg-white/[0.08]"
              />
            </>
          )}

          {subcategories.map((sub) => {
            const isActive = selectedSubcategory === sub;
            const count = subcategoryCounts[sub] ?? 0;
            return (
              <button
                key={sub}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedSubcategory(sub);
                }}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'border-transparent bg-[#FAFAFA] font-semibold text-[#09090B]'
                    : 'border-white/[0.07] bg-[#141418] text-zinc-400 hover:border-white/[0.14] hover:text-[#FAFAFA]'
                }`}
              >
                <span>{sub}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isActive ? 'text-[#09090B]/60' : 'text-zinc-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Panel colapsable: Estado de dominio + Rasgos visuales */}
        {showFilters && (
          <div className="space-y-2 border-t border-white/[0.07] pt-2.5">
            <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                ESTADO:
              </span>
              {(
                [
                  {
                    id: 'all',
                    label: 'Todos',
                    count: stageCases.length,
                    activeClass: 'bg-[#FAFAFA] text-[#09090B] font-semibold',
                  },
                  {
                    id: 'unlearned',
                    label: 'Por aprender',
                    count: masteryCounts.unlearned,
                    activeClass:
                      'bg-[#222229] text-[#FAFAFA] font-semibold border border-white/[0.15]',
                  },
                  {
                    id: 'practicing',
                    label: 'Practicando',
                    count: masteryCounts.practicing,
                    activeClass:
                      'bg-[#222229] text-[#F59E0B] font-semibold border border-white/[0.15]',
                  },
                  {
                    id: 'mastered',
                    label: 'Dominados',
                    count: masteryCounts.mastered,
                    activeClass:
                      'bg-[#222229] text-[#10B981] font-semibold border border-white/[0.15]',
                  },
                ] as const
              ).map((opt) => {
                const isActive = masteryFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setMasteryFilter(opt.id);
                    }}
                    className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2.5 font-mono text-xs tabular-nums transition-colors ${
                      isActive
                        ? opt.activeClass
                        : 'text-zinc-400 hover:bg-[#17171B] hover:text-[#FAFAFA]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span className="opacity-70">{opt.count}</span>
                  </button>
                );
              })}
            </div>

            {availableTags.length > 0 && !isGuideStage && (
              <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  RASGO:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setSelectedTag('Todos');
                  }}
                  className={`h-7 shrink-0 rounded-lg px-2.5 font-mono text-xs transition-colors ${
                    selectedTag === 'Todos'
                      ? 'bg-[#222229] font-semibold text-[#FAFAFA]'
                      : 'text-zinc-400 hover:bg-[#17171B] hover:text-[#FAFAFA]'
                  }`}
                >
                  Todos
                </button>
                {availableTags.map((tag) => {
                  const isActive = selectedTag === tag;
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setSelectedTag(tag);
                      }}
                      className={`h-7 shrink-0 rounded-lg px-2.5 font-mono text-xs transition-colors ${
                        isActive
                          ? 'bg-[#222229] font-semibold text-[#FAFAFA]'
                          : 'text-zinc-400 hover:bg-[#17171B] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Catálogo: Vacío / Cuadrícula Visual 2D (grid-cols-2 móvil) / Lista Detallada */}
      {filteredCases.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.07] bg-[#111114] px-6 py-10 text-center">
          <p className="text-sm text-zinc-400">
            Sin resultados para el filtro actual
          </p>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setScope('full');
              setMasteryFilter('all');
              setSelectedSubcategory('Todos');
              setSelectedTag('Todos');
              setSearchQuery('');
            }}
            className="mt-3 h-10 rounded-xl bg-[#FAFAFA] px-4 text-xs font-semibold text-[#09090B] transition-colors hover:bg-zinc-200"
          >
            Ver todos los casos ({stageCases.length})
          </button>
        </div>
      ) : viewMode === 'visual' ? (
        /* MODO CUADRÍCULA VISUAL 2D: espacioso grid-cols-2 en móvil */
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4">
          {filteredCases.map((item) => (
            <CatalogVisualTile
              key={item.id}
              item={item}
              isSelected={item.id === selectedCaseId}
              mastery={getMastery(item.id)}
              isLeftyGlobal={isLeftyGlobal}
              topFace={topFace}
              codeColor={meta.codeColor}
              isGuideStage={isGuideStage}
              onSelect={onSelectCase}
              registerCardRef={registerCardRef}
            />
          ))}
        </ul>
      ) : (
        /* MODO LISTA DETALLADA: diagramas 72px, metadatos limpios y alg legible */
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {filteredCases.map((item) => (
            <CatalogListCard
              key={item.id}
              item={item}
              isSelected={item.id === selectedCaseId}
              mastery={getMastery(item.id)}
              isCopied={copiedCaseId === item.id}
              isLeftyGlobal={isLeftyGlobal}
              topFace={topFace}
              codeColor={meta.codeColor}
              onSelect={onSelectCase}
              onQuickCopy={handleQuickCopy}
              onCycleMastery={onCycleMastery}
              registerCardRef={registerCardRef}
            />
          ))}
        </ul>
      )}
    </div>
  );
};
