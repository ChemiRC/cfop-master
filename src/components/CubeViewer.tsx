import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'cubing/twisty';
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDot,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  Layers,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import type {
  ActiveSelection,
  CaseMastery,
  CfopStage,
  StickeringType,
  TopFaceColor,
  TwistyCoarseTimelineInfo,
  TwistyCurrentMoveInfo,
  TwistyPlayerElement,
  VisualStage,
} from '../types/cfop';
import {
  getCleanSetupAlg,
  mirrorAlgLR,
  splitAlgMoves,
} from '../utils/algHelpers';
import { triggerHaptic } from '../utils/haptics';
import { AlgNotationBadges } from './AlgNotationBadges';
import { Cube2DPreview } from './Cube2DPreview';

export interface CubeViewerNavigation {
  currentIndex: number;
  total: number;
  prevLabel?: string;
  nextLabel?: string;
  onPrev: () => void;
  onNext: () => void;
}

interface CubeViewerProps {
  selection: ActiveSelection;
  isLeftyGlobal?: boolean;
  /** Sincroniza el espejo L↔R del visor directamente con el estado global */
  onToggleLeftyGlobal?: () => void;
  /** Estado de dominio del caso actual (Nuevo / Practicando / Dominado) */
  mastery?: CaseMastery;
  onCycleMastery?: () => void;
  /** Navegación continua Anterior / Siguiente sobre la lista filtrada activa */
  navigation?: CubeViewerNavigation;
  /** Desactiva atajos de teclado globales (ej. cuando la pestaña Timer está activa) */
  shortcutsEnabled?: boolean;
  /** Orientación del cubo: cara superior Amarilla (por defecto, z2) o Blanca */
  topFace?: TopFaceColor;
  onToggleTopFace?: () => void;
}

/**
 * Máscaras exactas de órbitas 3x3x3 de cubing.js para cada orientación:
 * - En 'yellow' (setupAlg="z2"), las piezas amarillas quedan arriba (U) y las blancas abajo (D).
 * - En 'white' (setupAlg=""), las piezas blancas quedan arriba (U) y las amarillas abajo (D).
 */
const STICKERING_MASKS: Record<TopFaceColor, Record<StickeringType, string>> = {
  yellow: {
    full: 'EDGES:------------,CORNERS:--------,CENTERS:------',
    OLL: 'EDGES:DDDDOOOODDDD,CORNERS:DDDDOOOO,CENTERS:DDDDD-',
    PLL: 'EDGES:DDDDPPPPDDDD,CORNERS:DDDDPPPP,CENTERS:DDDDDD',
    F2L: 'EDGES:----IIII----,CORNERS:----IIII,CENTERS:-----I',
    Cross: 'EDGES:----IIIIIIII,CORNERS:IIIIIIII,CENTERS:-DDDDD',
  },
  white: {
    full: 'EDGES:------------,CORNERS:--------,CENTERS:------',
    OLL: 'EDGES:OOOODDDDDDDD,CORNERS:OOOODDDD,CENTERS:-DDDDD',
    PLL: 'EDGES:PPPPDDDDDDDD,CORNERS:PPPPDDDD,CENTERS:DDDDDD',
    F2L: 'EDGES:IIII--------,CORNERS:IIII----,CENTERS:I-----',
    Cross: 'EDGES:IIII----IIII,CORNERS:IIIIIIII,CENTERS:DDDDD-',
  },
};

const AUTOPLAY_STORAGE_KEY = 'cfop_auto_play';
const LEGACY_AUTOPLAY_STORAGE_KEY = 'cfop_autoplay';
const SHOW_SETUP_STORAGE_KEY = 'cfop_show_setup';

const SPEED_SEGMENTS = [
  { value: 0.25, label: '0.25x' },
  { value: 0.5, label: '0.5x' },
  { value: 1, label: '1x' },
  { value: 1.5, label: '1.5x' },
  { value: 2, label: '2x' },
  { value: 3, label: '3x' },
] as const;

const VALID_SPEEDS: readonly number[] = SPEED_SEGMENTS.map((s) => s.value);

type CameraPreset = 'right' | 'left' | 'top';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { short: string; label: string; lat: number; lon: number }
> = {
  right: { short: 'DER', label: 'Vista derecha', lat: 32, lon: 32 },
  left: { short: 'IZQ', label: 'Vista izquierda', lat: 32, lon: -32 },
  top: { short: 'SUP', label: 'Vista superior', lat: 58, lon: 20 },
};

const STAGE_ACCENTS: Record<
  CfopStage,
  { label: string; dotClass: string; textClass: string }
> = {
  Notation: {
    label: 'WCA',
    dotClass: 'bg-ink-primary',
    textClass: 'text-ink-primary',
  },
  Principiante: {
    label: 'PRINCIPIANTE',
    dotClass: 'bg-accent-principiante',
    textClass: 'text-accent-principiante',
  },
  Reducido: {
    label: 'REDUCIDO',
    dotClass: 'bg-accent-reducido',
    textClass: 'text-accent-reducido',
  },
  Cross: {
    label: 'CROSS',
    dotClass: 'bg-accent-cross',
    textClass: 'text-accent-cross',
  },
  F2L: {
    label: 'F2L',
    dotClass: 'bg-accent-f2l',
    textClass: 'text-accent-f2l',
  },
  OLL: {
    label: 'OLL',
    dotClass: 'bg-accent-oll',
    textClass: 'text-accent-oll',
  },
  PLL: {
    label: 'PLL',
    dotClass: 'bg-accent-pll',
    textClass: 'text-accent-pll',
  },
  Timer: {
    label: 'TIMER',
    dotClass: 'bg-ink-primary',
    textClass: 'text-ink-primary',
  },
};

const CTRL_BTN =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-default bg-elevated text-ink-secondary shadow-rim transition-colors duration-150 ease-expo-out hover:border-strong hover:bg-hover hover:text-ink-primary disabled:cursor-not-allowed disabled:text-ink-disabled disabled:opacity-50 lg:h-9 lg:w-9';

const UTILITY_CHIP_BASE =
  'inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 font-mono text-[11px] font-medium transition-colors duration-150 ease-expo-out lg:h-7 lg:px-2';

function utilityChipClass(active: boolean): string {
  return `${UTILITY_CHIP_BASE} ${
    active
      ? 'border-strong bg-elevated text-ink-primary shadow-rim'
      : 'border-subtle bg-surface text-ink-secondary hover:border-default hover:bg-hover hover:text-ink-primary'
  }`;
}

const IsolatedTwistyHost = React.memo(
  React.forwardRef<HTMLDivElement, { hidden?: boolean }>(({ hidden }, ref) => (
    <div
      ref={ref}
      className={`absolute inset-0 select-none ${
        hidden ? 'pointer-events-none invisible opacity-0' : 'opacity-100'
      }`}
    />
  ))
);
IsolatedTwistyHost.displayName = 'IsolatedTwistyHost';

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

export const CubeViewer: React.FC<CubeViewerProps> = ({
  selection,
  isLeftyGlobal,
  onToggleLeftyGlobal,
  mastery,
  onCycleMastery,
  navigation,
  shortcutsEnabled = true,
  topFace,
  onToggleTopFace,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<TwistyPlayerElement | null>(null);
  const loopTimerRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const prevSelectionIdRef = useRef<string>(selection.id);

  const [internalTopFace, setInternalTopFace] =
    useState<TopFaceColor>('yellow');
  const effectiveTopFace: TopFaceColor = topFace ?? internalTopFace;
  const handleToggleOrientation = useCallback(() => {
    triggerHaptic('selection');
    if (onToggleTopFace) {
      onToggleTopFace();
    } else {
      setInternalTopFace((prev) => (prev === 'yellow' ? 'white' : 'yellow'));
    }
  }, [onToggleTopFace]);

  const [playerReady, setPlayerReady] = useState<boolean>(false);
  const [initTimedOut, setInitTimedOut] = useState<boolean>(false);

  const [tempoScale, setTempoScale] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('cfop_tempo_scale');
      const parsed = saved ? Number(saved) : 1;
      if (VALID_SPEEDS.includes(parsed)) return parsed;
    } catch {
      // Ignore storage errors
    }
    return 1;
  });

  // Auto-Play persistente (activo por defecto en desktop)
  const [autoPlayEnabled, setAutoPlayEnabled] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved =
          window.localStorage.getItem(AUTOPLAY_STORAGE_KEY) ??
          window.localStorage.getItem(LEGACY_AUTOPLAY_STORAGE_KEY);
        if (saved === 'true') return true;
        if (saved === 'false') return false;
      }
    } catch {
      // Ignore storage errors
    }
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 1024px)').matches
    );
  });

  const handleToggleAutoPlay = useCallback(() => {
    triggerHaptic('selection');
    setAutoPlayEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Setup inverso visible por defecto y persistente entre cambios de caso
  const [showSetup, setShowSetup] = useState<boolean>(loadInitialShowSetup);

  const handleToggleSetup = useCallback(() => {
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

  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>(
    isLeftyGlobal ? 'left' : 'right'
  );
  const [internalMirrored, setInternalMirrored] = useState<boolean>(
    Boolean(isLeftyGlobal)
  );
  const isMirrored = onToggleLeftyGlobal
    ? Boolean(isLeftyGlobal)
    : internalMirrored;

  const [selectedAlgIndex, setSelectedAlgIndex] = useState<number>(0);
  const [forceFullStickering, setForceFullStickering] = useState<boolean>(false);
  // Compacto en portátiles 13" (< 820px de altura): detalles colapsados por defecto
  const [showDetails, setShowDetails] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 1024px) and (min-height: 820px)').matches
  );

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLooping, setIsLooping] = useState<boolean>(false);
  const [atStart, setAtStart] = useState<boolean>(true);
  const [atEnd, setAtEnd] = useState<boolean>(false);
  const [activeMoveIndex, setActiveMoveIndex] = useState<number>(-1);
  const [completedMoves, setCompletedMoves] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedSetup, setCopiedSetup] = useState<boolean>(false);

  const isLoopingRef = useRef<boolean>(false);
  isLoopingRef.current = isLooping;

  const clearLoopTimer = useCallback(() => {
    if (loopTimerRef.current !== null) {
      window.clearTimeout(loopTimerRef.current);
      loopTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!onToggleLeftyGlobal) {
      setInternalMirrored(Boolean(isLeftyGlobal));
    }
    setSelectedAlgIndex(0);
    setForceFullStickering(false);
  }, [selection.id, isLeftyGlobal, onToggleLeftyGlobal]);

  useEffect(() => {
    clearLoopTimer();
    setIsLooping(false);
  }, [selection.id, clearLoopTimer]);

  const availableAlgs = useMemo(() => {
    const raw = [selection.alg, ...selection.altAlgs].filter(Boolean);
    return Array.from(new Set(raw));
  }, [selection.alg, selection.altAlgs]);

  const baseAlg = availableAlgs[selectedAlgIndex] ?? selection.alg;
  const effectiveAlg = useMemo(
    () => (isMirrored ? mirrorAlgLR(baseAlg) : baseAlg),
    [baseAlg, isMirrored]
  );

  const setupAlg = useMemo(
    () => getCleanSetupAlg(effectiveAlg),
    [effectiveAlg]
  );

  const moves = useMemo(() => splitAlgMoves(effectiveAlg), [effectiveAlg]);

  const effectiveStickering: StickeringType =
    forceFullStickering ||
    (selection.stage === 'Principiante' && selection.setupAnchor === 'start')
      ? 'full'
      : selection.stickering;
  const effectiveSetupAlg = effectiveTopFace === 'yellow' ? 'z2' : '';
  const isPrincipianteWhiteTop =
    selection.stage === 'Principiante' &&
    selection.defaultTopFace === 'white' &&
    effectiveTopFace === 'white';
  const effectiveStickeringMask = isPrincipianteWhiteTop
    ? STICKERING_MASKS.yellow[effectiveStickering]
    : STICKERING_MASKS[effectiveTopFace][effectiveStickering];

  const latestPropsRef = useRef({
    alg: effectiveAlg,
    setupAlg: effectiveSetupAlg,
    setupAnchor: selection.setupAnchor,
    stickering: effectiveStickering,
    stickeringMask: effectiveStickeringMask,
    tempoScale,
  });
  latestPropsRef.current = {
    alg: effectiveAlg,
    setupAlg: effectiveSetupAlg,
    setupAnchor: selection.setupAnchor,
    stickering: effectiveStickering,
    stickeringMask: effectiveStickeringMask,
    tempoScale,
  };

  // Montaje único del Web Component <twisty-player> (Safari-safe)
  useEffect(() => {
    let isMounted = true;
    const container = containerRef.current;
    let removeListeners: (() => void) | null = null;

    const timeoutId = window.setTimeout(() => {
      if (isMounted && !playerRef.current) {
        setInitTimedOut(true);
      }
    }, 6000);

    const mountSinglePlayer = async () => {
      try {
        if (typeof customElements !== 'undefined') {
          await customElements.whenDefined('twisty-player');
        }
        if (!isMounted || !containerRef.current || playerRef.current) return;

        window.clearTimeout(timeoutId);
        setInitTimedOut(false);

        const initial = latestPropsRef.current;
        const player = document.createElement(
          'twisty-player'
        ) as TwistyPlayerElement;

        player.setAttribute('puzzle', '3x3x3');
        player.visualization = '3D';
        player.background = 'none';
        player.hintFacelets = 'floating';
        player.controlPanel = 'none';
        player.experimentalSetupAlg = initial.setupAlg;
        player.experimentalSetupAnchor = initial.setupAnchor;
        player.experimentalStickering = initial.stickering;
        player.experimentalStickeringMaskOrbits = initial.stickeringMask;
        player.alg = initial.alg;
        player.tempoScale = initial.tempoScale;
        player.cameraLatitude = CAMERA_PRESETS.right.lat;
        player.cameraLongitude = CAMERA_PRESETS.right.lon;

        try {
          player.indexer = 'tree';
        } catch {
          // Propiedad opcional
        }

        player.style.display = 'grid';
        player.style.width = '100%';
        player.style.height = '100%';

        containerRef.current.appendChild(player);
        playerRef.current = player;

        const onCoarseTimeline = (info: TwistyCoarseTimelineInfo) => {
          if (!isMounted) return;
          setIsPlaying(Boolean(info.playing));
          setAtStart(Boolean(info.atStart));
          setAtEnd(Boolean(info.atEnd));
        };

        const onMoveInfo = (moveInfo: TwistyCurrentMoveInfo) => {
          if (!isMounted) return;
          const finishingLen = moveInfo.movesFinishing?.length ?? 0;
          const finishedLen = moveInfo.movesFinished?.length ?? 0;
          const doneCount =
            (moveInfo.patternIndex ?? 0) + finishingLen + finishedLen;

          setCompletedMoves(doneCount);
          if ((moveInfo.currentMoves?.length ?? 0) > 0) {
            setActiveMoveIndex(doneCount);
          } else if (doneCount > 0) {
            setActiveMoveIndex(doneCount - 1);
          } else {
            setActiveMoveIndex(-1);
          }
        };

        const coarseProp = player.experimentalModel?.coarseTimelineInfo;
        const moveProp = player.experimentalModel?.currentMoveInfo;

        coarseProp?.addFreshListener(onCoarseTimeline);
        moveProp?.addFreshListener(onMoveInfo);

        removeListeners = () => {
          try {
            coarseProp?.removeFreshListener(onCoarseTimeline);
            moveProp?.removeFreshListener(onMoveInfo);
          } catch {
            // Ignorar errores de limpieza
          }
        };

        if (isMounted) {
          setPlayerReady(true);
        }
      } catch (err) {
        console.error('[CubeViewer] Error inicializando twisty-player:', err);
        if (isMounted) {
          setInitTimedOut(true);
        }
      }
    };

    mountSinglePlayer();

    return () => {
      isMounted = false;
      window.clearTimeout(timeoutId);
      if (loopTimerRef.current !== null) {
        window.clearTimeout(loopTimerRef.current);
        loopTimerRef.current = null;
      }
      removeListeners?.();
      try {
        const currentPlayer = playerRef.current;
        if (
          container &&
          currentPlayer &&
          currentPlayer.parentNode === container
        ) {
          container.replaceChildren();
        }
      } catch {
        // Evita DOMException NotFoundError en Safari
      }
      playerRef.current = null;
    };
  }, []);

  // Sincronización reactiva de propiedades sin tocar el DOM
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;

    const selectionChanged = prevSelectionIdRef.current !== selection.id;
    prevSelectionIdRef.current = selection.id;

    try {
      player.pause?.();
      player.experimentalSetupAlg = effectiveSetupAlg;
      player.experimentalSetupAnchor = selection.setupAnchor;
      player.experimentalStickering = effectiveStickering;
      player.experimentalStickeringMaskOrbits = effectiveStickeringMask;
      player.alg = effectiveAlg;
      player.jumpToStart?.({ flash: false });
      setActiveMoveIndex(-1);
      setCompletedMoves(0);

      const shouldAutoPlay =
        Boolean(selection.autoPlayNonce) ||
        (autoPlayEnabled && selectionChanged);

      if (shouldAutoPlay) {
        const timer = window.setTimeout(() => {
          try {
            playerRef.current?.jumpToStart?.({ flash: false });
            playerRef.current?.play?.();
          } catch {
            // Ignorar interrupción
          }
        }, 90);
        return () => window.clearTimeout(timer);
      }
    } catch (err) {
      console.warn('[CubeViewer] Error actualizando propiedades:', err);
    }
  }, [
    playerReady,
    selection.id,
    effectiveAlg,
    effectiveSetupAlg,
    selection.setupAnchor,
    effectiveStickering,
    effectiveStickeringMask,
    selection.autoPlayNonce,
    autoPlayEnabled,
  ]);

  useEffect(() => {
    try {
      window.localStorage.setItem('cfop_tempo_scale', String(tempoScale));
    } catch {
      // Ignore storage errors
    }
    const player = playerRef.current;
    if (!player || !playerReady) return;
    try {
      player.tempoScale = tempoScale;
    } catch {
      // Ignorar error transitorio
    }
  }, [playerReady, tempoScale]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;
    const coords = CAMERA_PRESETS[cameraPreset];
    try {
      player.cameraLatitude = coords.lat;
      player.cameraLongitude = coords.lon;
    } catch {
      // Ignorar error transitorio
    }
  }, [playerReady, cameraPreset]);

  // Bucle automático manos libres (repite tras pausa breve de 850ms)
  useEffect(() => {
    clearLoopTimer();
    if (!isLooping || !playerReady || !atEnd || isPlaying) return;

    loopTimerRef.current = window.setTimeout(() => {
      const player = playerRef.current;
      if (!player || !isLoopingRef.current) return;
      try {
        player.jumpToStart?.({ flash: false });
        player.play?.();
      } catch {
        // Ignorar interrupción
      }
    }, 850);

    return clearLoopTimer;
  }, [isLooping, atEnd, isPlaying, playerReady, effectiveAlg, clearLoopTimer]);

  const handleTogglePlay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;

    triggerHaptic('medium');
    clearLoopTimer();
    try {
      if (isPlaying) {
        setIsLooping(false);
        player.pause?.();
      } else {
        if (atEnd) {
          player.jumpToStart?.({ flash: false });
        }
        player.play?.();
      }
    } catch {
      // Ignorar error de reproducción
    }
  }, [isPlaying, atEnd, clearLoopTimer]);

  const handleToggleLoop = useCallback(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;
    triggerHaptic('selection');
    clearLoopTimer();

    setIsLooping((prev) => {
      const next = !prev;
      if (next && !isPlaying) {
        try {
          if (atEnd) {
            player.jumpToStart?.({ flash: false });
          }
          player.play?.();
        } catch {
          // Ignorar error de reproducción
        }
      }
      return next;
    });
  }, [atEnd, clearLoopTimer, isPlaying, playerReady]);

  const handleReset = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    triggerHaptic('medium');
    clearLoopTimer();
    setIsLooping(false);
    try {
      player.pause?.();
      player.jumpToStart?.({ flash: false });
      setActiveMoveIndex(-1);
      setCompletedMoves(0);
    } catch {
      // Ignorar error
    }
  }, [clearLoopTimer]);

  const handleJumpToEnd = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    triggerHaptic('medium');
    clearLoopTimer();
    setIsLooping(false);
    try {
      player.pause?.();
      player.jumpToEnd?.({ flash: false });
    } catch {
      // Ignorar error
    }
  }, [clearLoopTimer]);

  const stepPlayer = useCallback(
    (direction: 1 | -1) => {
      const player = playerRef.current;
      if (!player) return;
      triggerHaptic('light');
      clearLoopTimer();
      setIsLooping(false);
      try {
        player.controller?.animationController?.play?.({
          direction,
          untilBoundary: 'move',
          autoSkipToOtherEndIfStartingAtBoundary: false,
        });
      } catch {
        // Ignorar error
      }
    },
    [clearLoopTimer]
  );

  const handleStepForward = useCallback(() => {
    if (!atEnd) stepPlayer(1);
  }, [atEnd, stepPlayer]);

  const handleStepBackward = useCallback(() => {
    if (!atStart) stepPlayer(-1);
  }, [atStart, stepPlayer]);

  const handleToggleMirror = useCallback(() => {
    const next = !isMirrored;
    setCameraPreset(next ? 'left' : 'right');
    if (onToggleLeftyGlobal) {
      onToggleLeftyGlobal();
    } else {
      triggerHaptic('selection');
      setInternalMirrored(next);
    }
  }, [isMirrored, onToggleLeftyGlobal]);

  const handleAdjustSpeed = useCallback((delta: -1 | 1) => {
    setTempoScale((prev) => {
      const idx = SPEED_SEGMENTS.findIndex(
        (seg) => Math.abs(seg.value - prev) < 0.03
      );
      const safeIdx = idx >= 0 ? idx : 2;
      const nextIdx = Math.max(
        0,
        Math.min(SPEED_SEGMENTS.length - 1, safeIdx + delta)
      );
      if (nextIdx !== safeIdx) triggerHaptic('selection');
      return SPEED_SEGMENTS[nextIdx].value;
    });
  }, []);

  // Atajos de teclado Pro: Space, ←/→, ↑/↓ (K/J), L, R, M, S, [/]
  useEffect(() => {
    if (!shortcutsEnabled) return;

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

      if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        if (navigation && navigation.total > 1) {
          e.preventDefault();
          navigation.onPrev();
        }
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        if (navigation && navigation.total > 1) {
          e.preventDefault();
          navigation.onNext();
        }
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMirror();
        return;
      }
      if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        handleToggleSetup();
        return;
      }
      if (e.key === '[') {
        e.preventDefault();
        handleAdjustSpeed(-1);
        return;
      }
      if (e.key === ']') {
        e.preventDefault();
        handleAdjustSpeed(1);
        return;
      }

      if (!playerReady) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBackward();
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleToggleLoop();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    shortcutsEnabled,
    playerReady,
    navigation,
    handleTogglePlay,
    handleStepForward,
    handleStepBackward,
    handleToggleLoop,
    handleReset,
    handleToggleMirror,
    handleToggleSetup,
    handleAdjustSpeed,
  ]);

  const handleJumpToMove = useCallback(
    async (index: number) => {
      const player = playerRef.current;
      if (!player) return;
      triggerHaptic('light');
      clearLoopTimer();
      setIsLooping(false);
      try {
        player.pause?.();
        const indexer = await player.experimentalModel?.indexer?.get();
        if (indexer) {
          player.timestamp =
            indexer.indexToMoveStartTimestamp(index) +
            indexer.moveDuration(index);
        }
      } catch {
        // Ignorar error transitorio
      }
    },
    [clearLoopTimer]
  );

  const handleCopyAlg = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(effectiveAlg);
      triggerHaptic('success');
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Portapapeles no disponible
    }
  }, [effectiveAlg]);

  const handleCopySetup = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(setupAlg);
      triggerHaptic('success');
      setCopiedSetup(true);
      window.setTimeout(() => setCopiedSetup(false), 1600);
    } catch {
      // Portapapeles no disponible
    }
  }, [setupAlg]);

  // Swipe horizontal seguro solo en cabecera y tira de secuencia (nunca en el visor 3D)
  const handleSwipeStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    swipeStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  }, []);

  const handleSwipeEnd = useCallback(
    (e: React.TouchEvent) => {
      const start = swipeStartRef.current;
      swipeStartRef.current = null;
      if (!start || !navigation || navigation.total <= 1) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx < 0) {
          navigation.onNext();
        } else {
          navigation.onPrev();
        }
      }
    },
    [navigation]
  );

  const stageAccent = STAGE_ACCENTS[selection.stage] ?? STAGE_ACCENTS.Notation;
  const previewStageFor2D: VisualStage =
    selection.visualStage ??
    (selection.stage === 'Notation' ||
    selection.stage === 'Principiante' ||
    selection.stage === 'Reducido' ||
    selection.stage === 'Timer'
      ? 'F2L'
      : selection.stage);
  const isNotation = selection.stage === 'Notation';
  const canShowSetup = !isNotation || moves.length > 1;

  const statusTagLabel = selection.isIntuitive
    ? 'Intuitivo'
    : selection.sectionBadge
    ? selection.sectionBadge
    : selection.twoLook &&
      selection.stage !== 'Principiante' &&
      selection.stage !== 'Reducido'
    ? '2-Look'
    : null;

  const effectiveMastery: CaseMastery = mastery ?? 'unlearned';

  const masteryMeta =
    effectiveMastery === 'mastered'
      ? {
          label: 'Dominado',
          className:
            'border-default bg-elevated text-status-mastered hover:bg-hover',
          title: 'Dominado · Toca para reiniciar estado',
        }
      : effectiveMastery === 'practicing'
      ? {
          label: 'Practicando',
          className:
            'border-default bg-elevated text-status-practicing hover:bg-hover',
          title: 'Practicando · Toca para marcar como Dominado',
        }
      : {
          label: 'Nuevo',
          className:
            'border-subtle bg-elevated text-ink-secondary hover:border-default hover:bg-hover hover:text-ink-primary',
          title: 'Por aprender · Toca para marcar como Practicando',
        };

  return (
    <div className="flex flex-col overflow-hidden rounded-lg border border-subtle bg-surface shadow-rim">
      {/* Bloque 1 — Cabecera del caso */}
      <div
        onTouchStart={handleSwipeStart}
        onTouchEnd={handleSwipeEnd}
        className="flex items-center gap-2 border-b border-subtle px-3.5 py-2.5 lg:py-2"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            translate="no"
            className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${stageAccent.textClass}`}
          >
            {selection.code}
          </span>
          <h2 className="min-w-0 truncate text-sm font-semibold tracking-[-0.02em] text-ink-primary">
            {selection.title}
          </h2>
          {statusTagLabel && (
            <span className="hidden shrink-0 rounded-[4px] bg-elevated px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink-secondary sm:inline-block">
              {statusTagLabel}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onCycleMastery && !isNotation && (
            <button
              type="button"
              onClick={onCycleMastery}
              title={masteryMeta.title}
              aria-label={`Estado de aprendizaje: ${masteryMeta.label}. Toca para cambiar`}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] font-medium transition-colors duration-150 ease-expo-out ${masteryMeta.className}`}
            >
              {effectiveMastery === 'mastered' ? (
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : effectiveMastery === 'practicing' ? (
                <CircleDot className="h-3.5 w-3.5" strokeWidth={1.75} />
              ) : (
                <Circle className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>{masteryMeta.label}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopyAlg}
            aria-label="Copiar algoritmo"
            title="Copiar algoritmo"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-subtle bg-elevated px-2 font-mono text-[11px] font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary"
          >
            {copied ? (
              <Check
                className="h-3.5 w-3.5 text-status-mastered"
                strokeWidth={1.75}
              />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
            )}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>
      </div>

      {/* Bloque 2 — Escenario 3D / 2D despejado */}
      <div className="relative h-[clamp(195px,29dvh,250px)] border-b border-subtle bg-viewport lg:h-52 xl:h-60">
        <IsolatedTwistyHost ref={containerRef} hidden={viewMode !== '3D'} />

        {viewMode === '2D' && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Cube2DPreview
              alg={effectiveAlg}
              stage={previewStageFor2D}
              topFace={effectiveTopFace}
              layerAnchor={isPrincipianteWhiteTop ? 'top' : 'bottom'}
              className="h-44 w-44 rounded-lg p-2"
            />
          </div>
        )}

        {viewMode === '3D' && !playerReady && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="font-mono text-xs text-ink-muted">
              {initTimedOut
                ? 'No se pudo inicializar el visor 3D'
                : 'Cargando 3D…'}
            </span>
          </div>
        )}

        {/* Superior izquierda: etapa + HTM */}
        <div
          translate="no"
          className="pointer-events-none absolute top-3 left-3.5 z-10 flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-ink-muted"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${stageAccent.dotClass}`} />
          <span className="text-ink-secondary">{stageAccent.label}</span>
          <span className="text-ink-muted">/</span>
          <span>{moves.length} HTM</span>
        </div>

        {/* Superior derecha: conmutador limpio 3D | 2D */}
        <div
          translate="no"
          role="radiogroup"
          aria-label="Modo del visor"
          className="absolute top-2.5 right-2.5 z-10 inline-flex rounded-md border border-subtle bg-surface p-0.5"
        >
          {(['3D', '2D'] as const).map((mode) => {
            const active = viewMode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic('selection');
                  setViewMode(mode);
                }}
                className={`h-7 rounded-[4px] px-2.5 font-mono text-[11px] font-medium transition-colors duration-150 ease-expo-out lg:h-6 lg:px-2 ${
                  active
                    ? 'border border-strong bg-elevated font-semibold text-ink-primary shadow-rim'
                    : 'border border-transparent text-ink-secondary hover:text-ink-primary'
                }`}
              >
                {mode}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bloque 3 — Barra de utilidades etiquetada bajo el cubo (scroll horizontal en móvil, visible completa en escritorio) */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-subtle bg-surface px-3 py-2 lg:flex-wrap lg:overflow-visible lg:py-1.5">
        <button
          type="button"
          onClick={handleToggleOrientation}
          aria-label={
            effectiveTopFace === 'yellow'
              ? 'Cara superior Amarilla. Toca para cambiar a Blanca arriba'
              : 'Cara superior Blanca. Toca para cambiar a Amarilla arriba'
          }
          className={utilityChipClass(false)}
        >
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 shrink-0 rounded-[2px] border ${
              effectiveTopFace === 'yellow'
                ? 'border-black/40 bg-[#EAB308]'
                : 'border-black/30 bg-[#FAFAFA]'
            }`}
          />
          <span>
            {effectiveTopFace === 'yellow'
              ? 'Amarilla arriba'
              : 'Blanca arriba'}
          </span>
        </button>

        {viewMode === '3D' && (
          <div
            translate="no"
            role="group"
            aria-label="Ángulo de cámara"
            className="inline-flex h-9 shrink-0 items-center rounded-md border border-subtle bg-canvas p-0.5 lg:h-7"
          >
            {(['right', 'left', 'top'] as const).map((preset) => {
              const active = cameraPreset === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setCameraPreset(preset);
                  }}
                  aria-label={CAMERA_PRESETS[preset].label}
                  aria-pressed={active}
                  className={`h-full rounded-[4px] px-2 font-mono text-[11px] font-medium transition-colors duration-150 ease-expo-out ${
                    active
                      ? 'border border-strong bg-elevated text-ink-primary shadow-rim'
                      : 'border border-transparent text-ink-secondary hover:text-ink-primary'
                  }`}
                >
                  {CAMERA_PRESETS[preset].short}
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={handleToggleMirror}
          aria-pressed={isMirrored}
          title="Espejo global izquierda ↔ derecha (M)"
          className={utilityChipClass(isMirrored)}
        >
          <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>Espejo L↔R</span>
        </button>

        {selection.stickering !== 'full' && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setForceFullStickering((prev) => !prev);
            }}
            aria-pressed={forceFullStickering}
            title="Alternar máscara de etapa o todos los colores"
            className={utilityChipClass(forceFullStickering)}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span>{forceFullStickering ? 'Full color' : 'Solo etapa'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleAutoPlay}
          aria-pressed={autoPlayEnabled}
          title={
            autoPlayEnabled
              ? 'Auto-play activo al seleccionar cada caso'
              : 'Activar reproducción automática al seleccionar un caso'
          }
          className={utilityChipClass(autoPlayEnabled)}
        >
          <Play className="h-3 w-3 shrink-0" strokeWidth={1.75} />
          <span>Auto-play</span>
        </button>
      </div>

      {/* Bloque 4 — Panel dual: Algoritmo (Karaoke) + Setup visible por defecto + Meta */}
      <div
        onTouchStart={handleSwipeStart}
        onTouchEnd={handleSwipeEnd}
        className="space-y-2.5 border-b border-subtle bg-surface px-3.5 py-3 lg:space-y-2 lg:py-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
              Algoritmo
            </span>
            {availableAlgs.length > 1 && (
              <div className="flex items-center gap-1">
                {availableAlgs.map((algVariant, idx) => {
                  const active = selectedAlgIndex === idx;
                  const label =
                    selection.altAlgLabels?.[idx] ??
                    (idx === 0 ? 'Principal' : `Alt ${idx}`);
                  return (
                    <button
                      key={idx}
                      type="button"
                      title={isMirrored ? mirrorAlgLR(algVariant) : algVariant}
                      onClick={() => {
                        triggerHaptic('selection');
                        setSelectedAlgIndex(idx);
                      }}
                      className={`inline-flex h-6 shrink-0 items-center rounded-md border px-2 font-mono text-[11px] font-medium transition-colors duration-150 ease-expo-out ${
                        active
                          ? 'border-strong bg-elevated text-ink-primary shadow-rim'
                          : 'border-subtle bg-canvas text-ink-secondary hover:border-default hover:text-ink-primary'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
            {canShowSetup && (
              <button
                type="button"
                onClick={handleToggleSetup}
                aria-expanded={showSetup}
                title="Mostrar u ocultar el algoritmo inverso de preparación (S)"
                className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:bg-hover hover:text-ink-primary"
              >
                {showSetup ? (
                  <EyeOff className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-3 w-3 shrink-0" strokeWidth={1.75} />
                )}
                <span>{showSetup ? 'Ocultar setup' : 'Mostrar setup'}</span>
              </button>
            )}
            <span translate="no" className="text-ink-muted">
              {Math.min(completedMoves, moves.length)}/{moves.length} HTM
            </span>
          </div>
        </div>

        <AlgNotationBadges
          alg={effectiveAlg}
          activeMoveIndex={activeMoveIndex}
          completedMoves={completedMoves}
          onMoveClick={handleJumpToMove}
          autoScroll
        />

        {/* Setup (Inverso desde resuelto) visible por defecto y persistente */}
        {canShowSetup && showSetup && (
          <div className="flex items-center justify-between gap-2.5 border-t border-subtle pt-2.5">
            <div className="min-w-0">
              <span className="block font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                Setup (inverso desde resuelto)
              </span>
              <p
                translate="no"
                className="mt-0.5 break-words font-mono text-xs tracking-wide tabular-nums text-ink-primary sm:text-[13px]"
              >
                {setupAlg}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopySetup}
              aria-label="Copiar setup inverso"
              title="Copiar setup inverso"
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-subtle bg-elevated px-2.5 font-mono text-[11px] font-medium text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary"
            >
              {copiedSetup ? (
                <Check
                  className="h-3.5 w-3.5 text-status-mastered"
                  strokeWidth={1.75}
                />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>{copiedSetup ? 'Copiado' : 'Copiar setup'}</span>
            </button>
          </div>
        )}

        {/* Tira compacta de Agarre, AUF y enlace al video */}
        {(selection.grip || selection.auf || selection.videoUrl) && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-subtle pt-2 font-mono text-[11px] tabular-nums text-ink-secondary">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
              {selection.grip && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                    Agarre:
                  </span>
                  <span className="text-ink-primary">{selection.grip}</span>
                </div>
              )}
              {selection.auf && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] uppercase tracking-wider text-ink-muted">
                    AUF:
                  </span>
                  <span className="text-ink-primary">{selection.auf}</span>
                </div>
              )}
            </div>
            {selection.videoUrl && selection.videoTimestamp && (
              <a
                href={selection.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-subtle bg-elevated px-2 font-mono text-[11px] font-medium text-ink-primary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover"
              >
                <span
                  className={
                    selection.stage === 'Principiante'
                      ? 'text-accent-principiante'
                      : 'text-accent-reducido'
                  }
                >
                  ▶ {selection.videoTimestamp}
                </span>
                <span className="text-ink-secondary">
                  {selection.stage === 'Principiante'
                    ? 'Video Cuby'
                    : 'Video JS cuber'}
                </span>
                <ExternalLink
                  className="h-3 w-3 text-ink-muted"
                  strokeWidth={1.75}
                />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Bloque 5 — Consola de transporte táctil + Velocidad + Anterior/Siguiente */}
      <div className="space-y-2.5 border-b border-subtle px-3.5 py-3 lg:space-y-2 lg:py-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleReset}
            disabled={!playerReady}
            aria-label="Reiniciar al inicio"
            title="Reiniciar (R)"
            className={CTRL_BTN}
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={handleStepBackward}
            disabled={!playerReady || atStart}
            aria-label="Paso anterior"
            title="Paso anterior (←)"
            className={CTRL_BTN}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </button>

          {/* CTA principal único del estudio */}
          <button
            type="button"
            onClick={handleTogglePlay}
            disabled={!playerReady}
            title="Reproducir / Pausar (Espacio)"
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-md bg-cta px-3 text-sm font-semibold text-cta-ink transition-colors duration-150 ease-expo-out hover:bg-cta-hover disabled:cursor-not-allowed disabled:opacity-40 lg:h-9 lg:text-xs"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4 fill-current" strokeWidth={1.75} />
                <span>Pausa</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" strokeWidth={1.75} />
                <span>{atEnd ? 'Repetir' : 'Play'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleLoop}
            disabled={!playerReady}
            aria-pressed={isLooping}
            aria-label={
              isLooping
                ? 'Desactivar bucle automático'
                : 'Activar bucle automático'
            }
            title={
              isLooping
                ? 'Bucle activo · Se repite automáticamente (L)'
                : 'Activar repetición en bucle (L)'
            }
            className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border px-2.5 font-mono text-xs font-medium shadow-rim transition-colors duration-150 ease-expo-out disabled:cursor-not-allowed disabled:text-ink-disabled disabled:opacity-50 lg:h-9 lg:px-2.5 lg:text-[11px] ${
              isLooping
                ? 'border-strong bg-elevated text-status-mastered'
                : 'border-default bg-elevated text-ink-secondary hover:border-strong hover:bg-hover hover:text-ink-primary'
            }`}
          >
            <Repeat className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span className="hidden min-[370px]:inline">Bucle</span>
          </button>

          <button
            type="button"
            onClick={handleStepForward}
            disabled={!playerReady || atEnd}
            aria-label="Paso siguiente"
            title="Paso siguiente (→)"
            className={CTRL_BTN}
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={handleJumpToEnd}
            disabled={!playerReady}
            aria-label="Ir al final"
            title="Ir al final"
            className={`${CTRL_BTN} hidden sm:inline-flex`}
          >
            <SkipForward className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Selector de velocidad de 6 pasos (sin bloques blancos invasivos) */}
        <div
          translate="no"
          role="radiogroup"
          aria-label="Velocidad de reproducción"
          className="grid grid-cols-6 gap-0.5 rounded-md border border-subtle bg-canvas p-0.5"
        >
          {SPEED_SEGMENTS.map((seg) => {
            const active = Math.abs(tempoScale - seg.value) < 0.03;
            return (
              <button
                key={seg.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerHaptic('selection');
                  setTempoScale(seg.value);
                }}
                className={`h-9 rounded-[4px] font-mono text-xs font-medium tabular-nums transition-colors duration-150 ease-expo-out lg:h-7 lg:text-[11px] ${
                  active
                    ? 'border border-strong bg-elevated font-semibold text-ink-primary shadow-rim'
                    : 'border border-transparent text-ink-secondary hover:bg-hover hover:text-ink-primary'
                }`}
              >
                {seg.label}
              </button>
            );
          })}
        </div>

        {/* Navegación continua Anterior / Siguiente sobre el mazo filtrado */}
        {navigation && navigation.total > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={navigation.onPrev}
              aria-label="Caso anterior"
              className="inline-flex h-11 min-w-0 flex-1 items-center justify-start gap-1.5 rounded-md border border-subtle bg-elevated px-3 font-mono text-xs text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary lg:h-8"
            >
              <ChevronLeft
                className="h-4 w-4 shrink-0 text-ink-muted"
                strokeWidth={1.75}
              />
              <span className="truncate">
                {navigation.prevLabel ?? 'Anterior'}
              </span>
            </button>

            <span
              translate="no"
              className="shrink-0 px-1 font-mono text-[11px] tabular-nums text-ink-muted"
            >
              {navigation.currentIndex + 1}/{navigation.total}
            </span>

            <button
              type="button"
              onClick={navigation.onNext}
              aria-label="Caso siguiente"
              className="inline-flex h-11 min-w-0 flex-1 items-center justify-end gap-1.5 rounded-md border border-subtle bg-elevated px-3 font-mono text-xs text-ink-secondary transition-colors duration-150 ease-expo-out hover:border-default hover:bg-hover hover:text-ink-primary lg:h-8"
            >
              <span className="truncate">
                {navigation.nextLabel ?? 'Siguiente'}
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-ink-muted"
                strokeWidth={1.75}
              />
            </button>
          </div>
        )}

        {/* Atajos de teclado Pro: solo en pantallas con teclado */}
        <div className="hidden flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-ink-muted lg:flex">
          {[
            { keys: ['Espacio'], label: 'Play' },
            { keys: ['←', '→'], label: 'Paso' },
            { keys: ['↑', '↓'], label: 'Caso' },
            { keys: ['L'], label: 'Bucle' },
            { keys: ['R'], label: 'Reset' },
            { keys: ['M'], label: 'Espejo' },
            { keys: ['S'], label: 'Setup' },
            { keys: ['[', ']'], label: 'Vel.' },
          ].map((hint) => (
            <span key={hint.label} className="inline-flex items-center gap-1">
              {hint.keys.map((k) => (
                <kbd
                  key={k}
                  className="rounded-[4px] border border-default bg-elevated px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums text-ink-secondary"
                >
                  {k}
                </kbd>
              ))}
              <span>{hint.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Detalles colapsables */}
      <div>
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setShowDetails((prev) => !prev);
          }}
          aria-expanded={showDetails}
          className="flex h-11 w-full items-center justify-between px-3.5 text-left transition-colors duration-150 ease-expo-out hover:bg-hover lg:h-10"
        >
          <span className="text-xs font-medium text-ink-primary">
            {isNotation ? 'Cómo se hace' : 'Reconocimiento y ejecución'}
          </span>
          <ChevronDown
            strokeWidth={1.75}
            className={`h-4 w-4 text-ink-muted transition-transform duration-150 ease-expo-out ${
              showDetails ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showDetails && (
          <dl className="space-y-3 border-t border-subtle px-3.5 py-3 text-[13px] leading-relaxed lg:text-xs">
            <div>
              <dt className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                {isNotation ? 'Movimiento' : 'Reconocer'}
              </dt>
              <dd className="mt-1 text-ink-secondary">
                {selection.recognition}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                {isNotation ? 'Dedos' : 'Ejecutar'}
              </dt>
              <dd className="mt-1 text-ink-secondary">
                {selection.explanation}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  );
};
