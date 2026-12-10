export type MainSection = 'Aprender' | 'CFOP' | 'Notation' | 'Timer';

export type GuideSubStage = 'Principiante' | 'Reducido';

export type CfopSubStage = 'Cross' | 'F2L' | 'OLL' | 'PLL';

export type LearningStage = GuideSubStage | CfopSubStage;

export type CfopStage = 'Notation' | LearningStage | 'Timer';

export type VisualStage = CfopSubStage;

export type TopFaceColor = 'yellow' | 'white';

export type ViewerSide = 'right' | 'left';

export type CaseMastery = 'unlearned' | 'practicing' | 'mastered';

export type StickeringType = 'full' | 'Cross' | 'F2L' | 'OLL' | 'PLL';

export type NotationCategory = 'basic' | 'double' | 'slice' | 'wide' | 'rotation';

export interface NotationMove {
  id: string;
  move: string;
  name: string;
  category: NotationCategory;
  faceLabel: string;
  directionLabel: string;
  description: string;
  fingertrickTip: string;
}

export interface CfopCase {
  id: string;
  code: string;
  name: string;
  stage: LearningStage;
  /** Etapa visual/stickering real para el diagrama 2D y el visor 3D (útil en guías Principiante y Reducido) */
  visualStage?: VisualStage;
  /** Cara superior recomendada para este caso (ej. 'white' en Pasos 1-3 de Principiante, 'yellow' en Pasos 4-7) */
  defaultTopFace?: TopFaceColor;
  /** Ancla de setup personalizada para <twisty-player> (por defecto 'end'; 'start' en Paso 7 R' D' R D) */
  setupAnchorOverride?: 'start' | 'end';
  /** Marca pasos intuitivos que se resuelven por lógica más que por memorización estricta */
  isIntuitive?: boolean;
  /** Familia/categoría oficial del caso */
  category: string;
  /** Etiqueta compacta de bloque/subsección (ej. 'OLL', 'Consejos Cruz', 'PLL Esquinas') */
  sectionBadge?: string;
  /** Algoritmo principal en notación WCA limpia compatible con <twisty-player> */
  alg: string;
  /** Variantes secundarias en notación WCA limpia */
  altAlgs: string[];
  /** Etiquetas descriptivas para [principal, alt1, alt2...] (ej. '2da forma', 'SUN+ANTISUN') */
  altAlgLabels?: string[];
  /** Nota o etiqueta original de la guía (ej. 'F (Sexy)×3 F\'', '2da forma', 'SUN+ANTISUN') */
  guideNote?: string;
  /** Marca de tiempo del video guía (ej. '02:16') */
  videoTimestamp?: string;
  /** Enlace directo al video con marca de tiempo */
  videoUrl?: string;
  /** Indica si pertenece al subconjunto esencial 2-Look OLL / 2-Look PLL / F2L básico */
  twoLook: boolean;
  /** Clave de reconocimiento visual: patrones, faros, bloques, barras */
  recognition: string;
  /** Explicación en español y consejos de fingertricks */
  explanation: string;
  /** Triggers presentes en el algoritmo */
  triggers: string[];
  /** Etiquetas visuales rápidas (e.g. 'Faros', 'Barra 1×3', 'Bloque 2×2') */
  tags: string[];
  /** Agarre recomendado al iniciar */
  grip: string;
  /** Orientación / AUF recomendada antes de ejecutar */
  auf: string;
}

export interface ActiveSelection {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  alg: string;
  altAlgs: string[];
  altAlgLabels?: string[];
  guideNote?: string;
  sectionBadge?: string;
  videoTimestamp?: string;
  videoUrl?: string;
  twoLook: boolean;
  stage: CfopStage;
  visualStage?: VisualStage;
  defaultTopFace?: TopFaceColor;
  setupAnchorOverride?: 'start' | 'end';
  isIntuitive?: boolean;
  stickering: StickeringType;
  setupAnchor: 'start' | 'end';
  recognition: string;
  explanation: string;
  tags: string[];
  grip?: string;
  auf?: string;
  autoPlayNonce?: number;
}

/**
 * Tipado seguro para el Web Component nativo <twisty-player> registrado localmente
 * desde `cubing/twisty`.
 */
export interface TwistyCoarseTimelineInfo {
  playing: boolean;
  atStart: boolean;
  atEnd: boolean;
}

export interface TwistyCurrentMoveInfo {
  patternIndex: number;
  currentMoves: unknown[];
  movesFinishing?: unknown[];
  movesFinished?: unknown[];
}

export interface TwistyIndexer {
  indexToMoveStartTimestamp: (index: number) => number;
  moveDuration: (index: number) => number;
}

export interface TwistyPlayerElement extends HTMLElement {
  alg: string;
  tempoScale: number;
  experimentalSetupAlg: string;
  experimentalSetupAnchor: 'start' | 'end';
  experimentalStickering: StickeringType;
  experimentalStickeringMaskOrbits: string | null;
  background: 'none' | 'checkered' | 'auto';
  hintFacelets: 'floating' | 'none' | 'auto';
  controlPanel: 'none' | 'bottom-row' | 'auto';
  visualization: '3D' | '2D' | 'experimental-2D-LL' | 'auto';
  cameraLatitude: number;
  cameraLongitude: number;
  indexer: 'auto' | 'tree' | 'simple' | 'simultaneous';
  timestamp: number | 'start' | 'end';
  play?: () => void;
  pause?: () => void;
  togglePlay?: (play?: boolean) => void;
  jumpToStart?: (options?: { flash: boolean }) => void;
  jumpToEnd?: (options?: { flash: boolean }) => void;
  controller?: {
    animationController?: {
      play?: (options?: {
        direction?: 1 | -1;
        untilBoundary?: 'move' | 'entire-timeline';
        autoSkipToOtherEndIfStartingAtBoundary?: boolean;
      }) => Promise<void>;
    };
  };
  experimentalModel?: {
    coarseTimelineInfo?: {
      addFreshListener: (cb: (info: TwistyCoarseTimelineInfo) => void) => void;
      removeFreshListener: (cb: (info: TwistyCoarseTimelineInfo) => void) => void;
    };
    currentMoveInfo?: {
      addFreshListener: (cb: (info: TwistyCurrentMoveInfo) => void) => void;
      removeFreshListener: (cb: (info: TwistyCurrentMoveInfo) => void) => void;
    };
    indexer?: {
      get: () => Promise<TwistyIndexer>;
    };
  };
}
