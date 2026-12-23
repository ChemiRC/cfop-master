import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  CircleDot,
  Copy,
  Eye,
  EyeOff,
  Lightbulb,
  Play,
  RotateCcw,
  RotateCw,
  Shuffle,
  X,
} from 'lucide-react';
import type {
  CaseMastery,
  CfopCase,
  TopFaceColor,
  VisualStage,
} from '../types/cfop';
import {
  getCleanSetupAlg,
  mirrorAlgLR,
  resolveVisualStage,
} from '../utils/algHelpers';
import { triggerHaptic } from '../utils/haptics';
import { AlgNotationBadges } from './AlgNotationBadges';
import { Cube2DPreview } from './Cube2DPreview';

interface PracticeTrainerModalProps {
  cases: CfopCase[];
  stageLabel: string;
  isLeftyGlobal: boolean;
  topFace: TopFaceColor;
  getMastery: (id: string) => CaseMastery;
  onSetMastery: (id: string, status: CaseMastery) => void;
  onOpenIn3D: (cfopCase: CfopCase) => void;
  onClose: () => void;
}

const SHOW_SETUP_STORAGE_KEY = 'cfop_show_setup';
const RANDOM_AUF_STORAGE_KEY = 'cfop_random_auf';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildSmartQueue(
  cases: CfopCase[],
  getMastery: (id: string) => CaseMastery
): CfopCase[] {
  const practicing: CfopCase[] = [];
  const unlearned: CfopCase[] = [];
  const mastered: CfopCase[] = [];

  for (const c of cases) {
    const m = getMastery(c.id);
    if (m === 'practicing') practicing.push(c);
    else if (m === 'unlearned') unlearned.push(c);
    else mastered.push(c);
  }

  return [
    ...shuffleArray(practicing),
    ...shuffleArray(unlearned),
    ...shuffleArray(mastered),
  ];
}

type AufStep = 0 | 1 | 2 | 3;

const AUF_ROTATIONS: Record<
  AufStep,
  { rotateClass: string; revealedLabel: string }
> = {
  0: { rotateClass: 'rotate-0', revealedLabel: '0° (estándar)' },
  1: { rotateClass: 'rotate-90', revealedLabel: "+90° (AUF U')" },
  2: { rotateClass: 'rotate-180', revealedLabel: '180° (AUF U2)' },
  3: { rotateClass: '-rotate-90', revealedLabel: '-90° (AUF U)' },
};

function randomAufStep(): AufStep {
  return Math.floor(Math.random() * 4) as AufStep;
}

function loadInitialShowSetup(): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(SHOW_SETUP_STORAGE_KEY);
      if (saved === 'false') return false;
      if (saved === 'true') return true;
    }
  } catch {
    // Ignore storage errors
  }
  return true;
}

function loadInitialRandomAuf(defaultValue: boolean): boolean {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(RANDOM_AUF_STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    }
  } catch {
    // Ignore storage errors
  }
  return defaultValue;
}

export const PracticeTrainerModal: React.FC<PracticeTrainerModalProps> = ({
  cases,
  stageLabel,
  isLeftyGlobal,
  topFace,
  getMastery,
  onSetMastery,
  onOpenIn3D,
  onClose,
}) => {
  const supportsLastLayerAuf = useMemo(
    () =>
      cases.some((c) => {
        const st = resolveVisualStage(c);
        return st === 'OLL' || st === 'PLL';
      }),
    [cases]
  );

  const [queue, setQueue] = useState<CfopCase[]>(() =>
    buildSmartQueue(cases, getMastery)
  );
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isRevealed, setIsRevealed] = useState<boolean>(false);
  // Setup visible y persistente entre tarjetas y sesiones
  const [showSetup, setShowSetup] = useState<boolean>(loadInitialShowSetup);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [randomAufEnabled, setRandomAufEnabled] = useState<boolean>(() =>
    loadInitialRandomAuf(
      cases.some((c) => {
        const st = resolveVisualStage(c);
        return st === 'OLL' || st === 'PLL';
      })
    )
  );
  const [aufStep, setAufStep] = useState<AufStep>(() => randomAufStep());
  const [copiedKey, setCopiedKey] = useState<'alg' | 'setup' | null>(null);
  const [knownCount, setKnownCount] = useState<number>(0);
  const [reviewCount, setReviewCount] = useState<number>(0);
  const [missedIds, setMissedIds] = useState<Set<string>>(() => new Set());

  const handleToggleShowSetup = useCallback(() => {
    triggerHaptic('selection');
    setShowSetup((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SHOW_SETUP_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleToggleRandomAuf = useCallback(() => {
    triggerHaptic('selection');
    setRandomAufEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(RANDOM_AUF_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (next) setAufStep(randomAufStep());
      return next;
    });
  }, []);

  // Bloquea el scroll del fondo mientras el modal está abierto
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const currentCase = queue[currentIndex] ?? null;
  const isComplete = currentIndex >= queue.length;
  const totalRated = knownCount + reviewCount;
  const accuracy =
    totalRated > 0 ? Math.round((knownCount / totalRated) * 100) : null;

  const displayAlg = useMemo(() => {
    if (!currentCase) return '';
    return isLeftyGlobal ? mirrorAlgLR(currentCase.alg) : currentCase.alg;
  }, [currentCase, isLeftyGlobal]);

  const setupAlg = useMemo(() => getCleanSetupAlg(displayAlg), [displayAlg]);

  const currentPreviewStage: VisualStage = currentCase
    ? resolveVisualStage(currentCase)
    : 'OLL';
  const applyAufToCard =
    randomAufEnabled &&
    (currentPreviewStage === 'OLL' || currentPreviewStage === 'PLL');
  const activeAufMeta = AUF_ROTATIONS[applyAufToCard ? aufStep : 0];

  const resetCardUi = useCallback(() => {
    setIsRevealed(false);
    setShowHint(false);
    setCopiedKey(null);
    setAufStep(randomAufStep());
  }, []);

  const handleShuffleDeck = useCallback(() => {
    triggerHaptic('selection');
    setQueue(shuffleArray(cases));
    setCurrentIndex(0);
    setKnownCount(0);
    setReviewCount(0);
    setMissedIds(new Set());
    resetCardUi();
  }, [cases, resetCardUi]);

  const handleRestartMissed = useCallback(() => {
    const missedCases = cases.filter((c) => missedIds.has(c.id));
    if (missedCases.length === 0) {
      handleShuffleDeck();
      return;
    }
    triggerHaptic('selection');
    setQueue(shuffleArray(missedCases));
    setCurrentIndex(0);
    setKnownCount(0);
    setReviewCount(0);
    setMissedIds(new Set());
    resetCardUi();
  }, [cases, handleShuffleDeck, missedIds, resetCardUi]);

  const handleCopy = useCallback(
    async (text: string, kind: 'alg' | 'setup') => {
      try {
        await navigator.clipboard.writeText(text);
        triggerHaptic('success');
        setCopiedKey(kind);
        window.setTimeout(() => setCopiedKey(null), 1400);
      } catch {
        // Portapapeles no disponible
      }
    },
    []
  );

  const handleGradeReview = useCallback(() => {
    if (!currentCase) return;
    triggerHaptic('medium');
    onSetMastery(currentCase.id, 'practicing');
    setReviewCount((c) => c + 1);
    setMissedIds((prev) => {
      const next = new Set(prev);
      next.add(currentCase.id);
      return next;
    });

    // Re-inserta el caso ~3 tarjetas después dentro de la sesión actual
    setQueue((prev) => {
      const insertAt = Math.min(prev.length, currentIndex + 4);
      const next = [...prev];
      const alreadyAhead = prev
        .slice(currentIndex + 1)
        .some((item) => item.id === currentCase.id);
      if (!alreadyAhead && prev.length < cases.length * 3) {
        next.splice(insertAt, 0, currentCase);
      }
      return next;
    });

    setCurrentIndex((i) => i + 1);
    resetCardUi();
  }, [cases.length, currentCase, currentIndex, onSetMastery, resetCardUi]);

  const handleGradeKnown = useCallback(() => {
    if (!currentCase) return;
    triggerHaptic('success');
    onSetMastery(currentCase.id, 'mastered');
    setKnownCount((c) => c + 1);
    setCurrentIndex((i) => i + 1);
    resetCardUi();
  }, [currentCase, onSetMastery, resetCardUi]);

  // Atajos de teclado completos: Space/Enter revelar, 1/← Repasar, 2/→ Dominado, S Setup, H Pista, Esc cerrar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (isComplete || !currentCase) return;

      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleToggleShowSetup();
        return;
      }

      if (!isRevealed) {
        if (e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          triggerHaptic('light');
          setIsRevealed(true);
        } else if (e.key === 'h' || e.key === 'H') {
          e.preventDefault();
          triggerHaptic('selection');
          setShowHint((prev) => !prev);
        }
      } else {
        if (e.key === '1' || e.key === 'ArrowLeft') {
          e.preventDefault();
          handleGradeReview();
        } else if (e.key === '2' || e.key === 'ArrowRight') {
          e.preventDefault();
          handleGradeKnown();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentCase,
    handleGradeKnown,
    handleGradeReview,
    handleToggleShowSetup,
    isComplete,
    isRevealed,
    onClose,
  ]);

  const progressPct =
    queue.length > 0
      ? Math.min(100, Math.round((currentIndex / queue.length) * 100))
      : 100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Entrenamiento Active Recall: ${stageLabel}`}
      className="fixed inset-0 z-50 flex flex-col bg-black/80 sm:items-center sm:justify-center sm:p-4"
    >
      <div className="pt-safe pb-safe-2 flex h-full w-full flex-col bg-surface shadow-rim sm:h-auto sm:max-h-[90dvh] sm:max-w-lg sm:overflow-hidden sm:rounded-lg sm:border sm:border-default sm:pt-0 sm:pb-0">
        {/* Cabecera de sesión */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-subtle px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-status-mastered">
                Active Recall
              </span>
              <span className="text-ink-muted">·</span>
              <span className="truncate text-xs font-medium text-ink-secondary">
                {stageLabel}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px] tabular-nums text-ink-muted">
              <span>
                {Math.min(currentIndex + 1, queue.length)}/{queue.length}
              </span>
              {accuracy !== null && (
                <>
                  <span>·</span>
                  <span className="text-status-mastered">
                    {accuracy}% aciertos
                  </span>
                </>
              )}
              {isLeftyGlobal && (
                <span className="text-ink-secondary">· L↔R</span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {supportsLastLayerAuf && (
              <button
                type="button"
                onClick={handleToggleRandomAuf}
                aria-pressed={randomAufEnabled}
                title="Rotar aleatoriamente 0°/90°/180°/270° cada diagrama OLL/PLL"
                className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[11px] font-medium transition-colors duration-150 ease-expo-out ${
                  randomAufEnabled
                    ? 'border-strong bg-elevated font-semibold text-ink-primary shadow-rim'
                    : 'border-subtle bg-surface text-ink-secondary hover:border-default hover:bg-hover hover:text-ink-primary'
                }`}
              >
                <RotateCw
                  className="h-3.5 w-3.5 shrink-0"
                  strokeWidth={1.75}
                />
                <span className="hidden sm:inline">Random AUF</span>
                <span className="sm:hidden">AUF</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShuffleDeck}
              title="Mezclar tarjetas"
              aria-label="Mezclar tarjetas"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-subtle bg-elevated px-2.5 font-mono text-[11px] font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary"
            >
              <Shuffle className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span className="hidden sm:inline">Mezclar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onClose();
              }}
              aria-label="Cerrar entrenador"
              className="flex h-9 w-9 items-center justify-center rounded-md border border-subtle bg-elevated text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {/* Barra de progreso 2px */}
        <div className="h-[2px] w-full shrink-0 bg-white/[0.06]">
          <div
            className="h-full bg-status-mastered transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Cuerpo principal */}
        {isComplete || !currentCase ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
            <CheckCircle2
              className="h-10 w-10 text-status-mastered"
              strokeWidth={1.75}
            />
            <h2 className="mt-4 text-lg font-semibold leading-tight tracking-[-0.02em] text-ink-primary">
              Sesión completada
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Practicaste {totalRated}{' '}
              {totalRated === 1 ? 'tarjeta' : 'tarjetas'} de {stageLabel}
            </p>

            <div className="mt-6 grid w-full max-w-xs grid-cols-3 gap-px overflow-hidden rounded-lg border border-subtle bg-[var(--border-subtle)]">
              <div className="bg-elevated p-3">
                <div className="font-mono text-lg font-semibold tabular-nums text-status-mastered">
                  {knownCount}
                </div>
                <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Dominados
                </div>
              </div>
              <div className="bg-elevated p-3">
                <div className="font-mono text-lg font-semibold tabular-nums text-status-practicing">
                  {reviewCount}
                </div>
                <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  A repasar
                </div>
              </div>
              <div className="bg-elevated p-3">
                <div className="font-mono text-lg font-semibold tabular-nums text-ink-primary">
                  {accuracy ?? 100}%
                </div>
                <div className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Precisión
                </div>
              </div>
            </div>

            <div className="mt-6 flex w-full max-w-xs flex-col gap-2.5">
              {missedIds.size > 0 && (
                <button
                  type="button"
                  onClick={handleRestartMissed}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md border border-default bg-elevated px-4 text-sm font-semibold text-ink-primary shadow-rim transition-colors duration-150 ease-expo-out hover:border-strong hover:bg-hover"
                >
                  <CircleDot
                    className="h-4 w-4 text-status-practicing"
                    strokeWidth={1.75}
                  />
                  <span>Repasar los que costaron ({missedIds.size})</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleShuffleDeck}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-cta px-4 text-sm font-semibold text-cta-ink transition-colors duration-150 ease-expo-out hover:bg-cta-hover"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
                <span>Otra ronda completa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onClose();
                }}
                className="inline-flex h-12 w-full items-center justify-center rounded-md border border-subtle bg-elevated px-4 text-sm font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary"
              >
                Volver al catálogo
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="no-scrollbar flex flex-1 flex-col items-center overflow-y-auto px-4 py-5">
              {/* Meta limpia sin spoiler */}
              <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs text-ink-secondary">
                <span className="uppercase tracking-wider text-ink-primary">
                  {currentCase.stage === 'Reducido' ||
                  currentCase.stage === 'Principiante'
                    ? currentCase.sectionBadge ?? currentCase.stage
                    : currentCase.stage}
                </span>
                {currentCase.isIntuitive && (
                  <span className="text-accent-principiante">· Intuitivo</span>
                )}
                {currentCase.twoLook &&
                  currentCase.stage !== 'Principiante' &&
                  currentCase.stage !== 'Reducido' && <span>· 2-Look</span>}
                {getMastery(currentCase.id) === 'practicing' && (
                  <span className="inline-flex items-center gap-1.5 text-status-practicing">
                    <span>·</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-status-practicing" />
                    <span>Practicando</span>
                  </span>
                )}
                {getMastery(currentCase.id) === 'mastered' && (
                  <span className="inline-flex items-center gap-1.5 text-status-mastered">
                    <span>·</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-status-mastered" />
                    <span>Dominado</span>
                  </span>
                )}
              </div>

              {/* Diagrama 2D grande con rotación Random AUF opcional */}
              <div className="my-5">
                <div
                  className={`transition-transform duration-150 ease-expo-out ${activeAufMeta.rotateClass}`}
                >
                  <Cube2DPreview
                    alg={displayAlg}
                    stage={currentPreviewStage}
                    topFace={currentCase.defaultTopFace ?? topFace}
                    layerAnchor={
                      currentCase.stage === 'Principiante' &&
                      (currentCase.defaultTopFace ?? topFace) === 'white'
                        ? 'top'
                        : 'bottom'
                    }
                    className="h-44 w-44 rounded-lg p-2.5 sm:h-48 sm:w-48"
                  />
                </div>
              </div>

              {/* Controles de apoyo sin spoiler: Setup siempre visible (persistente) + Pista */}
              <div className="flex w-full max-w-md items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleShowSetup}
                  aria-pressed={showSetup}
                  className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-md border px-3 font-mono text-xs font-medium transition-colors duration-150 ease-expo-out ${
                    showSetup
                      ? 'border-strong bg-elevated text-ink-primary shadow-rim'
                      : 'border-subtle bg-surface text-ink-secondary hover:border-default hover:bg-hover hover:text-ink-primary'
                  }`}
                >
                  {showSetup ? (
                    <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>Setup siempre visible</span>
                  <kbd className="hidden rounded-[4px] border border-default bg-canvas px-1.5 py-0.5 text-[10px] leading-none text-ink-secondary lg:inline">
                    S
                  </kbd>
                </button>

                {!isRevealed && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setShowHint((prev) => !prev);
                    }}
                    aria-expanded={showHint}
                    className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border px-3 font-mono text-xs font-medium transition-colors duration-150 ease-expo-out ${
                      showHint
                        ? 'border-strong bg-elevated text-ink-primary shadow-rim'
                        : 'border-subtle bg-surface text-ink-secondary hover:border-default hover:bg-hover hover:text-ink-primary'
                    }`}
                  >
                    <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Pista</span>
                    <kbd className="hidden rounded-[4px] border border-default bg-canvas px-1.5 py-0.5 text-[10px] leading-none text-ink-secondary lg:inline">
                      H
                    </kbd>
                  </button>
                )}
              </div>

              {/* Bloque Setup (Inverso) — visible por defecto y persistente */}
              {showSetup && (
                <div className="mt-3 flex w-full max-w-md items-center justify-between gap-2.5 rounded-lg border border-subtle bg-elevated px-3.5 py-3">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                      Setup (inverso desde resuelto)
                    </div>
                    <p
                      translate="no"
                      className="mt-1 break-words font-mono text-sm tracking-wide tabular-nums text-ink-primary"
                    >
                      {setupAlg}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(setupAlg, 'setup')}
                    aria-label="Copiar setup inverso"
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-subtle bg-surface px-2.5 font-mono text-[11px] font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary"
                  >
                    {copiedKey === 'setup' ? (
                      <Check
                        className="h-3.5 w-3.5 text-status-mastered"
                        strokeWidth={1.75}
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>
                      {copiedKey === 'setup' ? 'Copiado' : 'Copiar setup'}
                    </span>
                  </button>
                </div>
              )}

              {/* Bloque Pista (sin revelar el algoritmo) */}
              {showHint && !isRevealed && (
                <div className="mt-3 w-full max-w-md rounded-lg border border-subtle bg-elevated px-3.5 py-3 text-left">
                  {currentCase.auf && (
                    <p className="font-mono text-xs text-alg-prime">
                      <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                        AUF:{' '}
                      </span>
                      {currentCase.auf}
                    </p>
                  )}
                  <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
                    {currentCase.recognition}
                  </p>
                </div>
              )}

              {/* Respuesta revelada (un solo nivel de elevación) */}
              {isRevealed ? (
                <div className="mt-3.5 w-full max-w-md space-y-3 rounded-lg border border-default bg-elevated p-4 text-left shadow-rim">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        translate="no"
                        className="font-mono text-xs font-semibold tabular-nums text-status-mastered"
                      >
                        {currentCase.code}
                      </span>
                      <h3 className="truncate text-[15px] font-semibold leading-snug tracking-[-0.02em] text-ink-primary">
                        {currentCase.name}
                      </h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopy(displayAlg, 'alg')}
                        aria-label="Copiar algoritmo"
                        className="inline-flex h-9 items-center gap-1 rounded-md border border-subtle bg-surface px-2.5 font-mono text-[11px] font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary"
                      >
                        {copiedKey === 'alg' ? (
                          <Check
                            className="h-3.5 w-3.5 text-status-mastered"
                            strokeWidth={1.75}
                          />
                        ) : (
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )}
                        <span>{copiedKey === 'alg' ? 'Copiado' : 'Copiar'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          onOpenIn3D(currentCase);
                        }}
                        className="inline-flex h-9 items-center gap-1.5 rounded-md border border-strong bg-surface px-2.5 font-mono text-xs font-semibold text-ink-primary transition-colors duration-150 ease-expo-out hover:bg-hover"
                      >
                        <Play
                          className="h-3.5 w-3.5 fill-current"
                          strokeWidth={1.75}
                        />
                        <span>Abrir en 3D</span>
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-subtle pt-3">
                    <AlgNotationBadges alg={displayAlg} compact />
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-subtle pt-3 font-mono text-xs text-ink-secondary">
                    {applyAufToCard && (
                      <span>
                        <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                          Ángulo:{' '}
                        </span>
                        <span className="text-alg-double">
                          {activeAufMeta.revealedLabel}
                        </span>
                      </span>
                    )}
                    {currentCase.grip && (
                      <span>
                        <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                          Agarre:{' '}
                        </span>
                        <span className="text-ink-primary">
                          {currentCase.grip}
                        </span>
                      </span>
                    )}
                    {currentCase.auf && (
                      <span>
                        <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                          AUF:{' '}
                        </span>
                        <span className="text-ink-primary">
                          {currentCase.auf}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="mt-4 max-w-xs text-center text-xs leading-relaxed text-ink-muted">
                  Reconoce el patrón, ejecútalo en tu cubo físico y revela para
                  verificar.
                </p>
              )}
            </div>

            {/* Zona de pulgar fija en la parte inferior (h-12) */}
            <div className="shrink-0 border-t border-subtle bg-surface px-4 py-3.5">
              {!isRevealed ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setIsRevealed(true);
                  }}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-cta px-4 text-sm font-semibold text-cta-ink transition-colors duration-150 ease-expo-out hover:bg-cta-hover"
                >
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                  <span>Mostrar algoritmo</span>
                  <kbd className="hidden rounded-[4px] border border-black/15 bg-black/5 px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none text-cta-ink/75 lg:inline">
                    Espacio
                  </kbd>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleGradeReview}
                    className="inline-flex h-12 items-center justify-center gap-1.5 rounded-md border border-default bg-elevated px-3 text-sm font-semibold text-ink-primary shadow-rim transition-colors duration-150 ease-expo-out hover:border-strong hover:bg-hover"
                  >
                    <CircleDot
                      className="h-4 w-4 text-status-practicing"
                      strokeWidth={1.75}
                    />
                    <span>Repasar</span>
                    <kbd className="hidden rounded-[4px] border border-default bg-canvas px-1.5 py-0.5 font-mono text-[10px] leading-none text-ink-secondary lg:inline">
                      1 / ←
                    </kbd>
                  </button>
                  <button
                    type="button"
                    onClick={handleGradeKnown}
                    className="inline-flex h-12 items-center justify-center gap-1.5 rounded-md border border-default bg-elevated px-3 text-sm font-semibold text-ink-primary shadow-rim transition-colors duration-150 ease-expo-out hover:border-strong hover:bg-hover"
                  >
                    <CheckCircle2
                      className="h-4 w-4 text-status-mastered"
                      strokeWidth={1.75}
                    />
                    <span>¡Lo domino!</span>
                    <kbd className="hidden rounded-[4px] border border-default bg-canvas px-1.5 py-0.5 font-mono text-[10px] leading-none text-ink-secondary lg:inline">
                      2 / →
                    </kbd>
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
