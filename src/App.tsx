import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  Layers,
  PanelLeft,
  PanelRight,
  Play,
  Timer,
  X,
} from 'lucide-react';
import {
  CASES_BY_STAGE,
  CFOP_CASES,
  FUNDAMENTAL_TRIGGERS,
  NOTATION_MOVES,
  type TriggerDemo,
} from './data/cfopData';
import { CfopCatalogModule } from './components/CfopCatalogModule';
import { Cube2DPreview } from './components/Cube2DPreview';
import {
  CubeViewer,
  type CubeViewerNavigation,
} from './components/CubeViewer';
import { NotationModule } from './components/NotationModule';
import { PracticeTrainerModal } from './components/PracticeTrainerModal';
import { TimerModule } from './components/TimerModule';
import { useCaseMastery } from './hooks/useCaseMastery';
import type {
  ActiveSelection,
  CfopCase,
  CfopStage,
  CfopSubStage,
  GuideSubStage,
  LearningStage,
  MainSection,
  NotationMove,
  TopFaceColor,
  ViewerSide,
  VisualStage,
} from './types/cfop';
import { mirrorAlgLR, resolveVisualStage } from './utils/algHelpers';
import { triggerHaptic } from './utils/haptics';

const DESKTOP_QUERY = '(min-width: 1024px)';
const SWIPE_CLOSE_THRESHOLD = 90;
const VIEWER_SIDE_STORAGE_KEY = 'cfop_viewer_side';

function caseToSelection(c: CfopCase, autoPlayNonce?: number): ActiveSelection {
  const visualStage = resolveVisualStage(c);
  const setupAnchor = c.setupAnchorOverride ?? 'end';
  const stickering =
    c.stage === 'Principiante' && setupAnchor === 'start'
      ? 'full'
      : visualStage;
  const stagePrefix =
    c.stage === 'Principiante'
      ? 'Principiante'
      : c.stage === 'Reducido'
      ? 'CFOP Reducido'
      : c.stage;
  return {
    id: c.id,
    code: c.code,
    title: c.name,
    subtitle: `${stagePrefix} · ${c.category}`,
    alg: c.alg,
    altAlgs: c.altAlgs,
    altAlgLabels: c.altAlgLabels,
    guideNote: c.guideNote,
    sectionBadge: c.sectionBadge,
    videoTimestamp: c.videoTimestamp,
    videoUrl: c.videoUrl,
    twoLook: c.twoLook,
    stage: c.stage,
    visualStage,
    defaultTopFace: c.defaultTopFace,
    setupAnchorOverride: c.setupAnchorOverride,
    isIntuitive: c.isIntuitive,
    stickering,
    setupAnchor,
    recognition: c.recognition,
    explanation: c.explanation,
    tags: c.tags,
    grip: c.grip,
    auf: c.auf,
    autoPlayNonce,
  };
}

function moveToSelection(m: NotationMove, nonce: number): ActiveSelection {
  return {
    id: m.id,
    code: m.move,
    title: m.name,
    subtitle: `${m.faceLabel} · ${m.directionLabel}`,
    alg: m.move,
    altAlgs: [],
    twoLook: false,
    stage: 'Notation',
    stickering: 'full',
    setupAnchor: 'start',
    recognition: m.description,
    explanation: m.fingertrickTip,
    tags: [],
    autoPlayNonce: nonce,
  };
}

function triggerToSelection(trig: TriggerDemo, nonce: number): ActiveSelection {
  return {
    id: trig.id,
    code: 'TRIGGER',
    title: trig.name,
    subtitle: 'Secuencia base',
    alg: trig.alg,
    altAlgs: [],
    twoLook: false,
    stage: 'Notation',
    stickering: 'full',
    setupAnchor: 'end',
    recognition: trig.description,
    explanation:
      'Practícalo a 0.5x y sube la velocidad cuando salga sin pausas.',
    tags: [],
    autoPlayNonce: nonce,
  };
}

interface MainNavConfig {
  id: MainSection;
  label: string;
  count?: number;
}

const APRENDER_COUNT =
  CASES_BY_STAGE.Principiante.length + CASES_BY_STAGE.Reducido.length;
const FULL_CFOP_COUNT = CFOP_CASES.length - APRENDER_COUNT;

const MAIN_NAV_ITEMS: MainNavConfig[] = [
  {
    id: 'Aprender',
    label: 'Aprender',
    count: APRENDER_COUNT,
  },
  {
    id: 'CFOP',
    label: 'CFOP',
    count: FULL_CFOP_COUNT,
  },
  { id: 'Notation', label: 'Notación' },
  { id: 'Timer', label: 'Timer' },
];

interface SubStageConfig<T extends LearningStage> {
  id: T;
  label: string;
  count: number;
  dotClass: string;
  activeDotClass: string;
}

const GUIDE_SUB_STAGE_ITEMS: SubStageConfig<GuideSubStage>[] = [
  {
    id: 'Principiante',
    label: 'Principiante',
    count: CASES_BY_STAGE.Principiante.length,
    dotClass: 'bg-[var(--accent-principiante)]',
    activeDotClass: 'bg-[var(--accent-principiante)]',
  },
  {
    id: 'Reducido',
    label: 'Reducido',
    count: CASES_BY_STAGE.Reducido.length,
    dotClass: 'bg-[var(--accent-reducido)]',
    activeDotClass: 'bg-[var(--accent-reducido)]',
  },
];

const CFOP_SUB_STAGE_ITEMS: SubStageConfig<CfopSubStage>[] = [
  {
    id: 'Cross',
    label: 'Cross',
    count: CASES_BY_STAGE.Cross.length,
    dotClass: 'bg-[var(--accent-cross)]',
    activeDotClass: 'bg-[var(--ink-dark)]/70',
  },
  {
    id: 'F2L',
    label: 'F2L',
    count: CASES_BY_STAGE.F2L.length,
    dotClass: 'bg-[var(--accent-f2l)]',
    activeDotClass: 'bg-[var(--accent-f2l)]',
  },
  {
    id: 'OLL',
    label: 'OLL',
    count: CASES_BY_STAGE.OLL.length,
    dotClass: 'bg-[var(--accent-oll)]',
    activeDotClass: 'bg-[var(--accent-oll)]',
  },
  {
    id: 'PLL',
    label: 'PLL',
    count: CASES_BY_STAGE.PLL.length,
    dotClass: 'bg-[var(--accent-pll)]',
    activeDotClass: 'bg-[var(--accent-pll)]',
  },
];

function isDesktop(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches
  );
}

export const App: React.FC = () => {
  const [activeSection, setActiveSection] = useState<MainSection>('CFOP');
  const [activeGuideStage, setActiveGuideStage] =
    useState<GuideSubStage>('Principiante');
  const [activeCfopStage, setActiveCfopStage] = useState<CfopSubStage>('F2L');
  const [topFace, setTopFace] = useState<TopFaceColor>('yellow');
  const [isSheetOpen, setIsSheetOpen] = useState<boolean>(false);
  const [dragOffset, setDragOffset] = useState<number>(0);
  const dragStartY = useRef<number | null>(null);
  const lastStageCaseIdsRef = useRef<Partial<Record<LearningStage, string>>>({});
  const prevSelectedStageRef = useRef<CfopStage>('F2L');
  const catalogPaneRef = useRef<HTMLDivElement | null>(null);

  // Lado del Visor 3D en escritorio (persistente: derecha por defecto o izquierda)
  const [viewerSide, setViewerSide] = useState<ViewerSide>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem(VIEWER_SIDE_STORAGE_KEY);
        if (saved === 'left' || saved === 'right') return saved;
      }
    } catch {
      // Ignore
    }
    return 'right';
  });

  const toggleViewerSide = useCallback(() => {
    setViewerSide((prev) => {
      const next: ViewerSide = prev === 'right' ? 'left' : 'right';
      try {
        window.localStorage.setItem(VIEWER_SIDE_STORAGE_KEY, next);
      } catch {
        // Ignore
      }
      triggerHaptic('selection');
      return next;
    });
  }, []);

  const scrollCatalogTop = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (isDesktop() && catalogPaneRef.current) {
      catalogPaneRef.current.scrollTo({ top: 0, behavior });
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  }, []);

  // Modo Zurdo Global persistente
  const [isLeftyMode, setIsLeftyMode] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem('cfop_lefty') === 'true';
      }
    } catch {
      // Ignore
    }
    return false;
  });

  const [filteredCatalogCases, setFilteredCatalogCases] = useState<CfopCase[]>(
    () => CASES_BY_STAGE.F2L
  );
  const [practiceSession, setPracticeSession] = useState<{
    cases: CfopCase[];
    label: string;
  } | null>(null);

  // Sistema universal de dominio (Nuevo / Practicando / Dominado) para los 142 casos
  const { getMastery, setMastery, cycleMastery } = useCaseMastery();

  const toggleLeftyMode = useCallback(() => {
    setIsLeftyMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('cfop_lefty', String(next));
      } catch {
        // Ignore
      }
      triggerHaptic('medium');
      return next;
    });
  }, []);

  const toggleTopFace = useCallback(() => {
    setTopFace((prev) => (prev === 'yellow' ? 'white' : 'yellow'));
  }, []);

  const [selection, setSelection] = useState<ActiveSelection>(() => {
    const initialCase = CASES_BY_STAGE.F2L[0] ?? CFOP_CASES[0];
    lastStageCaseIdsRef.current[initialCase.stage] = initialCase.id;
    prevSelectedStageRef.current = initialCase.stage;
    return caseToSelection(initialCase);
  });

  const openSheetOnMobile = useCallback(() => {
    if (!isDesktop()) setIsSheetOpen(true);
  }, []);

  const selectCfopCase = useCallback(
    (
      cfopCase: CfopCase,
      options?: { autoPlay?: boolean; openMobileSheet?: boolean }
    ) => {
      lastStageCaseIdsRef.current[cfopCase.stage] = cfopCase.id;
      if (cfopCase.defaultTopFace) {
        setTopFace(cfopCase.defaultTopFace);
      } else if (prevSelectedStageRef.current === 'Principiante') {
        setTopFace('yellow');
      }
      prevSelectedStageRef.current = cfopCase.stage;
      setSelection(
        caseToSelection(cfopCase, options?.autoPlay ? Date.now() : undefined)
      );
      if (options?.openMobileSheet) {
        openSheetOnMobile();
      }
    },
    [openSheetOnMobile]
  );

  const handleMainSectionChange = useCallback(
    (section: MainSection) => {
      triggerHaptic('selection');
      setActiveSection(section);
      setIsSheetOpen(false);
      scrollCatalogTop(section === 'Timer' ? 'auto' : 'smooth');

      if (section === 'Timer') return;
      if (section === 'Notation') {
        if (prevSelectedStageRef.current === 'Principiante') {
          setTopFace('yellow');
        }
        prevSelectedStageRef.current = 'Notation';
        setSelection(moveToSelection(NOTATION_MOVES[0], 0));
        return;
      }

      const targetStage: LearningStage =
        section === 'Aprender' ? activeGuideStage : activeCfopStage;
      const stageCases = CASES_BY_STAGE[targetStage];
      const rememberedId = lastStageCaseIdsRef.current[targetStage];
      const targetCase =
        (rememberedId && stageCases.find((c) => c.id === rememberedId)) ||
        stageCases[0];
      if (targetCase) {
        selectCfopCase(targetCase);
      }
    },
    [activeCfopStage, activeGuideStage, scrollCatalogTop, selectCfopCase]
  );

  const handleGuideStageChange = useCallback(
    (stage: GuideSubStage) => {
      triggerHaptic('selection');
      setActiveGuideStage(stage);
      setIsSheetOpen(false);
      scrollCatalogTop('smooth');
      const stageCases = CASES_BY_STAGE[stage];
      const rememberedId = lastStageCaseIdsRef.current[stage];
      const targetCase =
        (rememberedId && stageCases.find((c) => c.id === rememberedId)) ||
        stageCases[0];
      if (targetCase) {
        selectCfopCase(targetCase);
      }
    },
    [scrollCatalogTop, selectCfopCase]
  );

  const handleCfopStageChange = useCallback(
    (stage: CfopSubStage) => {
      triggerHaptic('selection');
      setActiveCfopStage(stage);
      setIsSheetOpen(false);
      scrollCatalogTop('smooth');
      const firstStageCase = CASES_BY_STAGE[stage][0];
      if (firstStageCase) {
        selectCfopCase(firstStageCase);
      }
    },
    [scrollCatalogTop, selectCfopCase]
  );

  const handleSelectMove = useCallback(
    (move: NotationMove) => {
      triggerHaptic('light');
      setSelection(moveToSelection(move, Date.now()));
      openSheetOnMobile();
    },
    [openSheetOnMobile]
  );

  const handleSelectTrigger = useCallback(
    (trig: TriggerDemo) => {
      triggerHaptic('light');
      setSelection(triggerToSelection(trig, Date.now()));
      openSheetOnMobile();
    },
    [openSheetOnMobile]
  );

  const handleSelectCase = useCallback(
    (cfopCase: CfopCase) => {
      triggerHaptic('light');
      selectCfopCase(cfopCase, { openMobileSheet: true });
    },
    [selectCfopCase]
  );

  const handleStartPractice = useCallback(
    (cases: CfopCase[], label: string) => {
      if (cases.length === 0) return;
      setIsSheetOpen(false);
      setPracticeSession({ cases, label });
    },
    []
  );

  const handleOpenPracticeCaseIn3D = useCallback(
    (cfopCase: CfopCase) => {
      setPracticeSession(null);
      selectCfopCase(cfopCase, { autoPlay: true, openMobileSheet: true });
    },
    [selectCfopCase]
  );

  // Bloquea el scroll del fondo mientras el panel inferior está abierto (iOS)
  useEffect(() => {
    if (!isSheetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isSheetOpen]);

  // Cierra el panel móvil si la ventana pasa a tamaño desktop
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => {
      if (mq.matches) setIsSheetOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Gesto de deslizar hacia abajo para cerrar (solo en la barra de arrastre)
  const onHandleTouchStart = (e: React.TouchEvent) => {
    dragStartY.current = e.touches[0].clientY;
  };
  const onHandleTouchMove = (e: React.TouchEvent) => {
    if (dragStartY.current === null) return;
    setDragOffset(Math.max(0, e.touches[0].clientY - dragStartY.current));
  };
  const onHandleTouchEnd = () => {
    if (dragOffset > SWIPE_CLOSE_THRESHOLD) setIsSheetOpen(false);
    dragStartY.current = null;
    setDragOffset(0);
  };

  const isTimerTab = activeSection === 'Timer';
  const activeCatalogStage: LearningStage =
    activeSection === 'Aprender' ? activeGuideStage : activeCfopStage;

  const notationDeck = useMemo(
    () => [
      ...NOTATION_MOVES.map((m) => ({
        kind: 'move' as const,
        id: m.id,
        label: m.move,
        item: m,
      })),
      ...FUNDAMENTAL_TRIGGERS.map((t) => ({
        kind: 'trigger' as const,
        id: t.id,
        label: t.name,
        item: t,
      })),
    ],
    []
  );

  const headerMetric = useMemo(() => {
    if (activeSection === 'Timer') return 'WCA 3×3';
    if (activeSection === 'Notation') {
      const idx =
        Math.max(
          0,
          notationDeck.findIndex((entry) => entry.id === selection.id)
        ) + 1;
      return `${idx}/${notationDeck.length}`;
    }
    const stageCases = CASES_BY_STAGE[activeCatalogStage];
    const idx =
      Math.max(0, stageCases.findIndex((c) => c.id === selection.id)) + 1;
    const label =
      activeCatalogStage === 'Principiante'
        ? 'PRIN'
        : activeCatalogStage === 'Reducido'
        ? 'RED'
        : activeCatalogStage;
    return `${idx}/${stageCases.length} ${label}`;
  }, [activeCatalogStage, activeSection, notationDeck, selection.id]);

  const dockPreviewStage: VisualStage =
    selection.visualStage ??
    (selection.stage === 'Notation' ||
    selection.stage === 'Principiante' ||
    selection.stage === 'Reducido' ||
    selection.stage === 'Timer'
      ? 'F2L'
      : selection.stage);
  const dockLayerAnchor: 'bottom' | 'top' =
    selection.stage === 'Principiante' &&
    selection.defaultTopFace === 'white' &&
    topFace === 'white'
      ? 'top'
      : 'bottom';
  const dockDisplayAlg = isLeftyMode
    ? mirrorAlgLR(selection.alg)
    : selection.alg;

  const isSelectionLearningCase =
    selection.stage !== 'Notation' && selection.stage !== 'Timer';

  const handleCycleSelectedMastery = useCallback(() => {
    cycleMastery(selection.id);
  }, [cycleMastery, selection.id]);

  const viewerNavigation = useMemo<CubeViewerNavigation | undefined>(() => {
    if (isTimerTab) return undefined;

    if (activeSection === 'Notation') {
      const total = notationDeck.length;
      if (total <= 1) return undefined;
      const rawIdx = notationDeck.findIndex((entry) => entry.id === selection.id);
      const currentIndex = rawIdx >= 0 ? rawIdx : 0;
      const prevEntry = notationDeck[(currentIndex - 1 + total) % total];
      const nextEntry = notationDeck[(currentIndex + 1) % total];

      const selectNotationEntry = (entry: (typeof notationDeck)[number]) => {
        triggerHaptic('selection');
        if (entry.kind === 'move') {
          setSelection(moveToSelection(entry.item, Date.now()));
        } else {
          setSelection(triggerToSelection(entry.item, Date.now()));
        }
      };

      return {
        currentIndex,
        total,
        prevLabel: prevEntry.label,
        nextLabel: nextEntry.label,
        onPrev: () => selectNotationEntry(prevEntry),
        onNext: () => selectNotationEntry(nextEntry),
      };
    }

    const deckCases =
      filteredCatalogCases.length > 0 &&
      filteredCatalogCases[0]?.stage === activeCatalogStage
        ? filteredCatalogCases
        : CASES_BY_STAGE[activeCatalogStage];
    const total = deckCases.length;
    if (total <= 1) return undefined;

    const rawIdx = deckCases.findIndex((c) => c.id === selection.id);
    const currentIndex = rawIdx >= 0 ? rawIdx : 0;
    const prevCase = deckCases[(currentIndex - 1 + total) % total];
    const nextCase = deckCases[(currentIndex + 1) % total];

    const selectDeckCase = (target: CfopCase) => {
      triggerHaptic('selection');
      selectCfopCase(target);
    };

    return {
      currentIndex,
      total,
      prevLabel: prevCase.code,
      nextLabel: nextCase.code,
      onPrev: () => selectDeckCase(prevCase),
      onNext: () => selectDeckCase(nextCase),
    };
  }, [
    activeCatalogStage,
    activeSection,
    filteredCatalogCases,
    isTimerTab,
    notationDeck,
    selectCfopCase,
    selection.id,
  ]);

  const renderMainNavIcon = (
    id: MainSection,
    isActive: boolean,
    sizeClass = 'h-3.5 w-3.5',
    variant: 'desktop' | 'mobile' = 'desktop'
  ) => {
    const colorClass =
      variant === 'mobile'
        ? isActive
          ? 'text-[#FAFAFA]'
          : 'text-zinc-500'
        : isActive
        ? 'text-[#09090B]'
        : 'text-zinc-400';

    switch (id) {
      case 'Aprender':
        return <GraduationCap className={`${sizeClass} shrink-0 ${colorClass}`} />;
      case 'CFOP':
        return <Layers className={`${sizeClass} shrink-0 ${colorClass}`} />;
      case 'Notation':
        return <BookOpen className={`${sizeClass} shrink-0 ${colorClass}`} />;
      case 'Timer':
        return <Timer className={`${sizeClass} shrink-0 ${colorClass}`} />;
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] flex-col bg-[#09090B] text-[#FAFAFA]">
      {/* Header limpio: 52px en móvil, 56px en desktop */}
      <header className="pt-safe sticky top-0 z-30 border-b border-white/[0.07] bg-[#09090B]/95 backdrop-blur-xl">
        <div className="px-safe mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-3 sm:px-6 lg:h-14">
          <button
            type="button"
            onClick={() => scrollCatalogTop('smooth')}
            className="flex shrink-0 items-center gap-2.5 rounded-lg py-1 transition-opacity duration-150 hover:opacity-90"
            aria-label="CFOP Master, volver arriba"
          >
            <span
              aria-hidden="true"
              className="grid h-5 w-5 grid-cols-2 gap-[1.5px] rounded-[5px] border border-white/[0.14] bg-[#111114] p-[2px]"
            >
              <span className="rounded-[1px] bg-[#FAFAFA]" />
              <span className="rounded-[1px] bg-[#3B82F6]" />
              <span className="rounded-[1px] bg-[#EAB308]" />
              <span className="rounded-[1px] bg-[#EF4444]" />
            </span>
            <span className="text-sm font-semibold tracking-[-0.02em] text-[#FAFAFA]">
              CFOP Master
            </span>
          </button>

          {/* Barra de navegación Desktop: 4 pilares monocromos */}
          <nav
            aria-label="Secciones principales"
            className="hidden items-center gap-1 rounded-xl border border-white/[0.07] bg-[#111114] p-1 lg:flex"
          >
            {MAIN_NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMainSectionChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3.5 text-xs transition-colors duration-150 ${
                    isActive
                      ? 'bg-[#FAFAFA] font-semibold text-[#09090B]'
                      : 'font-medium text-zinc-400 hover:bg-[#17171B] hover:text-[#FAFAFA]'
                  }`}
                >
                  {renderMainNavIcon(item.id, isActive, 'h-3.5 w-3.5', 'desktop')}
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className={`font-mono text-[11px] tabular-nums leading-none ${
                        isActive ? 'text-[#09090B]/60' : 'text-zinc-500'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Controles rápidos de la derecha */}
          <div className="flex shrink-0 items-center gap-2">
            {!isTimerTab && (
              <>
                <button
                  type="button"
                  onClick={toggleViewerSide}
                  title={
                    viewerSide === 'right'
                      ? 'Mover Visor 3D a la izquierda'
                      : 'Mover Visor 3D a la derecha'
                  }
                  aria-label={
                    viewerSide === 'right'
                      ? 'Mover Visor 3D a la izquierda'
                      : 'Mover Visor 3D a la derecha'
                  }
                  className="hidden h-8 items-center justify-center rounded-lg border border-white/[0.07] bg-[#111114] px-2 font-mono text-[11px] font-medium text-zinc-400 transition-colors duration-150 hover:border-white/[0.12] hover:bg-[#17171B] hover:text-[#FAFAFA] lg:inline-flex"
                >
                  {viewerSide === 'right' ? (
                    <PanelLeft className="h-3.5 w-3.5" />
                  ) : (
                    <PanelRight className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={toggleLeftyMode}
                  title={
                    isLeftyMode
                      ? 'Modo Zurdo activo (L↔R activado en todos los algoritmos)'
                      : 'Activar Modo Zurdo global (espejo L↔R)'
                  }
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-mono text-[11px] font-medium transition-colors duration-150 ${
                    isLeftyMode
                      ? 'border-white/75 bg-[#18181D] text-[#FAFAFA]'
                      : 'border-white/[0.07] bg-[#111114] text-zinc-400 hover:border-white/[0.12] hover:bg-[#17171B] hover:text-[#FAFAFA]'
                  }`}
                >
                  <span>L↔R</span>
                  <span className="hidden sm:inline">
                    {isLeftyMode ? 'ZURDO' : 'DIESTRO'}
                  </span>
                </button>
              </>
            )}

            <span
              translate="no"
              className="font-mono text-xs tabular-nums text-zinc-400"
              aria-label="Indicador actual"
            >
              {headerMetric}
            </span>
          </div>
        </div>
      </header>

      {/* Contenido principal: Timer a pantalla completa o Dual-Pane bloqueado en Desktop */}
      <main
        className={
          isTimerTab
            ? 'flex w-full flex-1 flex-col pb-[calc(3.5rem+1px+env(safe-area-inset-bottom))] lg:pb-0'
            : 'px-safe pb-dock mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-5 pt-4 sm:px-6 sm:pt-5 lg:h-[calc(100dvh-3.5rem-1px)] lg:flex-none lg:grid-cols-12 lg:items-stretch lg:gap-6 lg:overflow-hidden lg:pt-0 lg:pb-0'
        }
      >
        {isTimerTab ? (
          <TimerModule />
        ) : (
          <div
            ref={catalogPaneRef}
            className={`min-w-0 lg:col-span-7 lg:flex lg:h-full lg:flex-col lg:overflow-y-auto lg:pt-4 ${
              viewerSide === 'left'
                ? 'lg:order-2 lg:pl-1.5'
                : 'lg:order-1 lg:pr-1.5'
            }`}
          >
            <div className="flex-1">
              {activeSection === 'Notation' ? (
                <NotationModule
                  selectedId={selection.id}
                  topFace={topFace}
                  onSelectMove={handleSelectMove}
                  onSelectTrigger={handleSelectTrigger}
                />
              ) : (
                <>
                  {activeSection === 'Aprender' && (
                    <nav
                      aria-label="Guías de aprendizaje móvil"
                      className="mb-3.5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-[#111114] p-1 lg:hidden"
                    >
                      {GUIDE_SUB_STAGE_ITEMS.map((sub) => {
                        const isActive = activeGuideStage === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleGuideStageChange(sub.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-xs transition-colors duration-150 ${
                              isActive
                                ? 'bg-[#FAFAFA] font-semibold text-[#09090B]'
                                : 'font-medium text-zinc-400 hover:bg-[#17171B] hover:text-[#FAFAFA]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                isActive ? sub.activeDotClass : sub.dotClass
                              }`}
                            />
                            <span className="whitespace-nowrap">
                              {sub.label}
                            </span>
                            <span
                              className={`font-mono text-[11px] tabular-nums leading-none ${
                                isActive ? 'text-[#09090B]/60' : 'text-zinc-500'
                              }`}
                            >
                              {sub.count}
                            </span>
                          </button>
                        );
                      })}
                    </nav>
                  )}

                  {activeSection === 'CFOP' && (
                    <nav
                      aria-label="Etapas CFOP móvil"
                      className="mb-3.5 grid grid-cols-4 gap-1 rounded-xl border border-white/[0.07] bg-[#111114] p-1 lg:hidden"
                    >
                      {CFOP_SUB_STAGE_ITEMS.map((sub) => {
                        const isActive = activeCfopStage === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleCfopStageChange(sub.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`inline-flex h-10 items-center justify-center gap-1 rounded-lg px-1 text-xs transition-colors duration-150 sm:gap-1.5 sm:px-2 ${
                              isActive
                                ? 'bg-[#FAFAFA] font-semibold text-[#09090B]'
                                : 'font-medium text-zinc-400 hover:bg-[#17171B] hover:text-[#FAFAFA]'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                isActive ? sub.activeDotClass : sub.dotClass
                              }`}
                            />
                            <span className="whitespace-nowrap">
                              {sub.label}
                            </span>
                            <span
                              className={`font-mono text-[10px] tabular-nums leading-none sm:text-[11px] ${
                                isActive ? 'text-[#09090B]/60' : 'text-zinc-500'
                              }`}
                            >
                              {sub.count}
                            </span>
                          </button>
                        );
                      })}
                    </nav>
                  )}

                  <CfopCatalogModule
                    stage={activeCatalogStage}
                    selectedCaseId={selection.id}
                    onSelectCase={handleSelectCase}
                    isLeftyGlobal={isLeftyMode}
                    topFace={topFace}
                    getMastery={getMastery}
                    onCycleMastery={cycleMastery}
                    onStartPractice={handleStartPractice}
                    onFilteredCasesChange={setFilteredCatalogCases}
                    desktopStickySlot={
                      activeSection === 'Aprender' ? (
                        <nav
                          aria-label="Guías de aprendizaje"
                          className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-[#17171B] p-1"
                        >
                          {GUIDE_SUB_STAGE_ITEMS.map((sub) => {
                            const isActive = activeGuideStage === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleGuideStageChange(sub.id)}
                                aria-current={isActive ? 'page' : undefined}
                                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs transition-colors duration-150 ${
                                  isActive
                                    ? 'bg-[#FAFAFA] font-semibold text-[#09090B]'
                                    : 'font-medium text-zinc-400 hover:bg-[#1F1F25] hover:text-[#FAFAFA]'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    isActive ? sub.activeDotClass : sub.dotClass
                                  }`}
                                />
                                <span className="whitespace-nowrap">
                                  {sub.label}
                                </span>
                                <span
                                  className={`font-mono text-[11px] tabular-nums leading-none ${
                                    isActive ? 'text-[#09090B]/60' : 'text-zinc-500'
                                  }`}
                                >
                                  {sub.count}
                                </span>
                              </button>
                            );
                          })}
                        </nav>
                      ) : activeSection === 'CFOP' ? (
                        <nav
                          aria-label="Etapas CFOP"
                          className="grid grid-cols-4 gap-1 rounded-xl border border-white/[0.07] bg-[#17171B] p-1"
                        >
                          {CFOP_SUB_STAGE_ITEMS.map((sub) => {
                            const isActive = activeCfopStage === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleCfopStageChange(sub.id)}
                                aria-current={isActive ? 'page' : undefined}
                                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs transition-colors duration-150 ${
                                  isActive
                                    ? 'bg-[#FAFAFA] font-semibold text-[#09090B]'
                                    : 'font-medium text-zinc-400 hover:bg-[#1F1F25] hover:text-[#FAFAFA]'
                                }`}
                              >
                                <span
                                  aria-hidden="true"
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                    isActive ? sub.activeDotClass : sub.dotClass
                                  }`}
                                />
                                <span className="whitespace-nowrap">
                                  {sub.label}
                                </span>
                                <span
                                  className={`font-mono text-[11px] tabular-nums leading-none ${
                                    isActive ? 'text-[#09090B]/60' : 'text-zinc-500'
                                  }`}
                                >
                                  {sub.count}
                                </span>
                              </button>
                            );
                          })}
                        </nav>
                      ) : undefined
                    }
                  />
                </>
              )}
            </div>

            {/* Footer compacto integrado al fondo del panel de catálogo en escritorio (cero scroll externo) */}
            <footer className="mt-6 hidden border-t border-white/[0.07] py-3.5 lg:block">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-zinc-500">
                <span>
                  CFOP Master · 8 Principiante + 17 Reducido + 125 Full CFOP (Cross, 41 F2L, 57 OLL, 21 PLL)
                </span>
                <span>WCA · cubing.js · PWA</span>
              </div>
            </footer>
          </div>
        )}

        {/* Fondo oscuro del panel móvil */}
        {!isTimerTab && (
          <div
            onClick={() => setIsSheetOpen(false)}
            aria-hidden="true"
            className={`fixed inset-0 z-40 bg-black/75 backdrop-blur-sm transition-opacity duration-200 lg:hidden ${
              isSheetOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          />
        )}

        {/* Visor 3D (fijo en viewport desktop, bottom sheet deslizable con curva spring en móvil) */}
        <aside
          aria-label="Visor 3D"
          aria-hidden={isTimerTab || undefined}
          style={
            dragOffset > 0
              ? { transform: `translateY(${dragOffset}px)`, transition: 'none' }
              : undefined
          }
          className={
            isTimerTab
              ? 'hidden'
              : `lg:col-span-5 lg:static lg:z-auto lg:block lg:h-full lg:overflow-y-auto lg:py-4 ${
                  viewerSide === 'left' ? 'lg:order-1' : 'lg:order-2'
                } max-lg:max-h-sheet max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-50 max-lg:flex max-lg:flex-col max-lg:rounded-t-2xl max-lg:border-t max-lg:border-white/[0.1] max-lg:bg-[#0B0B0E] max-lg:transition-transform max-lg:duration-300 max-lg:ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isSheetOpen
                    ? 'max-lg:translate-y-0'
                    : 'max-lg:pointer-events-none max-lg:translate-y-full'
                }`
          }
        >
          {/* Barra de arrastre prominente (móvil) */}
          <div
            onTouchStart={onHandleTouchStart}
            onTouchMove={onHandleTouchMove}
            onTouchEnd={onHandleTouchEnd}
            className="relative flex h-10 shrink-0 touch-none items-center justify-center lg:hidden"
          >
            <span className="h-1.5 w-11 rounded-full bg-white/25" />
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setIsSheetOpen(false);
              }}
              aria-label="Minimizar visor"
              className="absolute top-1/2 right-2.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-[#FAFAFA]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="no-scrollbar max-lg:pb-safe-2 max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto max-lg:overscroll-contain max-lg:px-2.5">
            <CubeViewer
              selection={selection}
              isLeftyGlobal={isLeftyMode}
              shortcutsEnabled={!isTimerTab && practiceSession === null}
              topFace={topFace}
              onToggleTopFace={toggleTopFace}
              navigation={viewerNavigation}
              mastery={
                isSelectionLearningCase ? getMastery(selection.id) : undefined
              }
              onCycleMastery={
                isSelectionLearningCase ? handleCycleSelectedMastery : undefined
              }
            />
          </div>
        </aside>
      </main>

      {/* Navegación móvil nativa: Mini-player flotante + Tab bar translúcida */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 lg:hidden">
        {!isTimerTab && (
          <div className="pointer-events-auto mx-3 mb-2 flex h-[54px] items-center gap-2.5 rounded-2xl border border-white/[0.1] bg-[#141418]/95 px-2.5 shadow-2xl backdrop-blur-xl">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setIsSheetOpen(true);
              }}
              aria-label={`Abrir visor 3D de ${selection.code} ${selection.title}`}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-left transition-opacity duration-150 active:opacity-80"
            >
              <Cube2DPreview
                alg={dockDisplayAlg}
                stage={dockPreviewStage}
                topFace={topFace}
                layerAnchor={dockLayerAnchor}
                className="h-10 w-10 rounded-xl p-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-1.5">
                  <span
                    translate="no"
                    className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[#FAFAFA]"
                  >
                    {selection.code}
                  </span>
                  <span className="truncate text-xs font-medium text-zinc-300">
                    {selection.title}
                  </span>
                </div>
                <p
                  translate="no"
                  className="truncate font-mono text-xs tabular-nums text-zinc-400"
                >
                  {dockDisplayAlg}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                setSelection((prev) => ({
                  ...prev,
                  autoPlayNonce: Date.now(),
                }));
                setIsSheetOpen(true);
              }}
              aria-label="Abrir y reproducir en 3D"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#FAFAFA] px-3 font-mono text-xs font-semibold text-[#09090B] transition-colors active:bg-zinc-200"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>3D</span>
            </button>
          </div>
        )}

        {/* Tab bar nativa de 4 columnas con indicador superior limpio */}
        <nav
          aria-label="Secciones móviles"
          className="pointer-events-auto pb-safe border-t border-white/[0.08] bg-[#09090B]/90 backdrop-blur-xl"
        >
          <div className="grid h-14 grid-cols-4">
            {MAIN_NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMainSectionChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex h-full flex-col items-center justify-center gap-1 px-1 text-[11px] leading-none transition-colors duration-150 ${
                    isActive
                      ? 'font-semibold text-[#FAFAFA]'
                      : 'font-medium text-zinc-500 active:text-zinc-300'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 h-[2.5px] w-7 rounded-full bg-[#FAFAFA]"
                    />
                  )}
                  {renderMainNavIcon(item.id, isActive, 'h-[18px] w-[18px]', 'mobile')}
                  <span className="max-w-full truncate whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Entrenador Active Recall en 1 toque */}
      {practiceSession && (
        <PracticeTrainerModal
          cases={practiceSession.cases}
          stageLabel={practiceSession.label}
          isLeftyGlobal={isLeftyMode}
          topFace={topFace}
          getMastery={getMastery}
          onSetMastery={setMastery}
          onOpenIn3D={handleOpenPracticeCaseIn3D}
          onClose={() => setPracticeSession(null)}
        />
      )}
    </div>
  );
};

export default App;
