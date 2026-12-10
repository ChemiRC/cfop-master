import type { CfopCase } from '../types/cfop';

export const PRINCIPIANTE_VIDEO_URL =
  'https://www.youtube.com/watch?v=GyY0OxDk5lI';

function buildYoutubeTimestampUrl(mmss: string): string {
  const [mStr, sStr] = mmss.split(':');
  const seconds = (Number(mStr) || 0) * 60 + (Number(sStr) || 0);
  return `${PRINCIPIANTE_VIDEO_URL}&t=${seconds}s`;
}

export const PRINCIPIANTE_CHAPTERS = [
  {
    label: 'Introducción',
    timestamp: '0:00',
    url: buildYoutubeTimestampUrl('0:00'),
  },
  {
    label: 'Paso 1 · Cruz 1ª capa',
    timestamp: '5:18',
    url: buildYoutubeTimestampUrl('5:18'),
  },
  {
    label: 'Paso 2 · Esquinas 1ª capa',
    timestamp: '9:51',
    url: buildYoutubeTimestampUrl('9:51'),
  },
  {
    label: 'Paso 3 · Aristas 2ª capa',
    timestamp: '16:04',
    url: buildYoutubeTimestampUrl('16:04'),
  },
  {
    label: 'Paso 4 · Cruz 3ª capa',
    timestamp: '22:38',
    url: buildYoutubeTimestampUrl('22:38'),
  },
  {
    label: 'Paso 5 · Casar cruz',
    timestamp: '27:00',
    url: buildYoutubeTimestampUrl('27:00'),
  },
  {
    label: 'Paso 6 · Colocar esquinas',
    timestamp: '30:50',
    url: buildYoutubeTimestampUrl('30:50'),
  },
  {
    label: 'Paso 7 · Orientar esquinas',
    timestamp: '34:09',
    url: buildYoutubeTimestampUrl('34:09'),
  },
] as const;

export const PRINCIPIANTE_SUBCATEGORIES: string[] = [
  'Todos',
  'Primera Capa',
  'Segunda Capa',
  'Última Capa (Cruz)',
  'Última Capa (Esquinas)',
];

export const PRINCIPIANTE_CASES: CfopCase[] = [
  // ============================================================================
  // PRIMERA CAPA — PASOS 1 Y 2 (CARA BLANCA ARRIBA)
  // ============================================================================
  {
    id: 'prin-01',
    code: 'PASO 1',
    name: 'Cruz de la primera capa',
    stage: 'Principiante',
    visualStage: 'Cross',
    defaultTopFace: 'white',
    isIntuitive: true,
    category: 'Primera Capa',
    sectionBadge: '1ª Capa',
    twoLook: true,
    alg: 'F2',
    altAlgs: ["D' R' F R"],
    altAlgLabels: ['Subida directa', 'Arista invertida'],
    guideNote: 'Paso intuitivo · Cara blanca arriba (U)',
    videoTimestamp: '5:18',
    videoUrl: buildYoutubeTimestampUrl('5:18'),
    recognition:
      'Localiza cada una de las 4 aristas con sticker blanco y llévala a la capa inferior (D) debajo del centro lateral que coincida con su segundo color.',
    explanation:
      'Alinea siempre el color lateral de la arista blanca con su centro lateral correspondiente antes de girarla hacia la cara superior blanca con F2. Si la arista llega invertida (blanco mirando al frente en lugar de abajo), usa la variante D\' R\' F R para orientarla y subirla sin desarmar las demás aristas ya resueltas.',
    triggers: [],
    tags: ['Primera capa', 'Cruz blanca', 'Intuitivo'],
    grip: 'Cara blanca arriba (U), centro a empatar al frente (F)',
    auf: 'Alinear arista en D con su centro lateral antes de subir',
  },
  {
    id: 'prin-02',
    code: 'PASO 2',
    name: 'Esquinas de la primera capa',
    stage: 'Principiante',
    visualStage: 'F2L',
    defaultTopFace: 'white',
    isIntuitive: true,
    category: 'Primera Capa',
    sectionBadge: '1ª Capa',
    twoLook: true,
    alg: "D' R' D R",
    altAlgs: ["D L D' L'"],
    altAlgLabels: ['Blanco a la derecha', 'Blanco a la izquierda'],
    guideNote: 'Paso intuitivo · Cara blanca arriba (U)',
    videoTimestamp: '9:51',
    videoUrl: buildYoutubeTimestampUrl('9:51'),
    recognition:
      'Busca una esquina con blanco en la capa inferior (D) y colócala justo debajo del hueco entre los dos centros que coinciden con sus otros dos colores.',
    explanation:
      'Con la esquina debajo de su posición final, haz coincidir su color lateral con el centro y guarda la esquina apartándola en D, baja la columna (R\' o L\'), insértala y vuelve a subir sin romper la cruz blanca. Si el sticker blanco apunta hacia abajo, ejecuta R\' D2 R D para sacarlo a un costado y luego insértala.',
    triggers: [],
    tags: ['Primera capa', 'Esquinas', 'Intuitivo'],
    grip: 'Cara blanca arriba (U), hueco objetivo en frente-derecha (UFR)',
    auf: 'Girar D hasta dejar la esquina justo debajo de su hueco',
  },

  // ============================================================================
  // SEGUNDA CAPA — PASO 3 (IZQUIERDA Y DERECHA, CARA BLANCA ARRIBA)
  // ============================================================================
  {
    id: 'prin-03a',
    code: 'PASO 3A',
    name: 'Arista segunda capa (a la izquierda)',
    stage: 'Principiante',
    visualStage: 'F2L',
    defaultTopFace: 'white',
    category: 'Segunda Capa',
    sectionBadge: '2ª Capa',
    twoLook: true,
    alg: "D L D' L' D' F' D F",
    altAlgs: [],
    guideNote: 'Colocar a la izquierda · Cara blanca arriba (U)',
    videoTimestamp: '16:04',
    videoUrl: buildYoutubeTimestampUrl('16:04'),
    recognition:
      'En la capa inferior (D), elige una arista SIN amarillo, alinea su color frontal con el centro de enfrente (formando una T) y verifica que su color inferior coincida con el centro de la IZQUIERDA (L).',
    explanation:
      'Aparta la arista hacia el lado contrario al que va (D hacia la derecha), baja la izquierda (L), devuélvela (D\') y recupera la columna (L\'). Después corrige la esquina blanca desplazada con D\' F\' D F para cerrar la arista en el hueco frontal-izquierdo.',
    triggers: [],
    tags: ['Segunda capa', 'Arista izquierda'],
    grip: 'Cara blanca arriba (U), color frontal empatado con centro F',
    auf: 'Alinear arista en D con su centro F (color inferior = centro L)',
  },
  {
    id: 'prin-03b',
    code: 'PASO 3B',
    name: 'Arista segunda capa (a la derecha)',
    stage: 'Principiante',
    visualStage: 'F2L',
    defaultTopFace: 'white',
    category: 'Segunda Capa',
    sectionBadge: '2ª Capa',
    twoLook: true,
    alg: "D' R' D R D F D' F'",
    altAlgs: [],
    guideNote: 'Colocar a la derecha · Cara blanca arriba (U)',
    videoTimestamp: '16:04',
    videoUrl: buildYoutubeTimestampUrl('16:04'),
    recognition:
      'En la capa inferior (D), elige una arista SIN amarillo, alinea su color frontal con el centro de enfrente (formando una T) y verifica que su color inferior coincida con el centro de la DERECHA (R).',
    explanation:
      'Es el espejo exacto del Paso 3A: aparta la arista con D\', baja la derecha (R\'), devuélvela (D) y sube (R); luego recoloca la esquina blanca con D F D\' F\'. Si una arista de la segunda capa ya está metida pero volteada, inserta cualquiera para sacarla a D y vuelve a aplicarlo.',
    triggers: [],
    tags: ['Segunda capa', 'Arista derecha'],
    grip: 'Cara blanca arriba (U), color frontal empatado con centro F',
    auf: 'Alinear arista en D con su centro F (color inferior = centro R)',
  },

  // ============================================================================
  // ÚLTIMA CAPA — PASOS 4 Y 5 (CRUZ AMARILLA, CARA AMARILLA ARRIBA)
  // ============================================================================
  {
    id: 'prin-04',
    code: 'PASO 4',
    name: 'Cruz de la tercera capa',
    stage: 'Principiante',
    visualStage: 'OLL',
    defaultTopFace: 'yellow',
    category: 'Última Capa (Cruz)',
    sectionBadge: '3ª Capa · Cruz',
    twoLook: true,
    alg: "F R U R' U' F'",
    altAlgs: [],
    guideNote: 'Voltea el cubo (amarilla arriba) · Repetir hasta lograr la cruz',
    videoTimestamp: '22:38',
    videoUrl: buildYoutubeTimestampUrl('22:38'),
    recognition:
      'Voltea el cubo dejando la cara amarilla arriba (U) y observa solo las aristas amarillas: verás Punto (solo centro), una L (dos aristas adyacentes), una Línea o la Cruz completa.',
    explanation:
      'Sigue siempre la progresión Punto → L → Línea → Cruz aplicando F (R U R\' U\') F\'. Con Punto aplícalo desde cualquier ángulo; con la L colócala apuntando arriba-izquierda (9 y 12 del reloj); con la Línea colócala en horizontal (izquierda-derecha) para completar la cruz amarilla en un solo paso.',
    triggers: ['Sexy Move'],
    tags: ['Última capa', 'Cruz amarilla', 'OLL'],
    grip: 'Cara amarilla arriba (U), home grip',
    auf: 'L en arriba-izquierda (UL/UB) · Línea en horizontal (UL/UR)',
  },
  {
    id: 'prin-05',
    code: 'PASO 5',
    name: 'Casar cruz con centros',
    stage: 'Principiante',
    visualStage: 'PLL',
    defaultTopFace: 'yellow',
    category: 'Última Capa (Cruz)',
    sectionBadge: '3ª Capa · Cruz',
    twoLook: true,
    alg: "R' U' R U' R' U2 R U'",
    altAlgs: [],
    guideNote: '2 centros adyacentes al frente y derecha',
    videoTimestamp: '27:00',
    videoUrl: buildYoutubeTimestampUrl('27:00'),
    recognition:
      'Gira solo la capa superior (U) hasta que al menos 2 aristas de la cruz amarilla coincidan con sus centros laterales. Comprueba si esas 2 aristas coincidentes son adyacentes o están opuestas.',
    explanation:
      'Si coinciden 2 aristas adyacentes, sujeta el cubo dejando esas 2 caras coincidentes al FRENTE (F) y a la DERECHA (R), y ejecuta R\' U\' R U\' R\' U2 R U\' para casar las 4 aristas de golpe. Si solo coinciden 2 aristas opuestas (ej. F y B), ejecuta el algoritmo una vez desde cualquier ángulo, gira U para emparejar 2 adyacentes y repítelo.',
    triggers: [],
    tags: ['Última capa', 'Cruz amarilla', 'PLL'],
    grip: 'Cara amarilla arriba (U), home grip',
    auf: 'Aristas coincidentes en Frente (F) y Derecha (R)',
  },

  // ============================================================================
  // ÚLTIMA CAPA — PASOS 6 Y 7 (ESQUINAS AMARILLAS, CARA AMARILLA ARRIBA)
  // ============================================================================
  {
    id: 'prin-06',
    code: 'PASO 6',
    name: 'Colocar esquinas de la tercera capa',
    stage: 'Principiante',
    visualStage: 'PLL',
    defaultTopFace: 'yellow',
    category: 'Última Capa (Esquinas)',
    sectionBadge: '3ª Capa · Esq.',
    twoLook: true,
    alg: "U R U' L' U R' U' L",
    altAlgs: [],
    guideNote: 'Esquina correcta arriba-derecha (UFR)',
    videoTimestamp: '30:50',
    videoUrl: buildYoutubeTimestampUrl('30:50'),
    recognition:
      'Revisa qué esquinas superiores tienen los 3 colores de los centros que las rodean (aunque estén giradas/desorientadas). Busca 1 esquina en su sitio correcto.',
    explanation:
      'Coloca la esquina que ya está en su lugar correcto en la posición frente-arriba-derecha (UFR) y ejecuta U R U\' L\' U R\' U\' L para rotar las otras 3 esquinas sin mover UFR (repítelo una segunda vez si aún no encajan). Si ninguna de las 4 esquinas está en su sitio, aplica el algoritmo una vez desde cualquier ángulo para que aparezca una correcta.',
    triggers: [],
    tags: ['Última capa', 'Esquinas', 'PLL'],
    grip: 'Cara amarilla arriba (U), home grip',
    auf: 'Esquina ya en su lugar en UFR (frente-derecha)',
  },
  {
    id: 'prin-07',
    code: 'PASO 7',
    name: 'Orientar esquinas de la tercera capa',
    stage: 'Principiante',
    visualStage: 'OLL',
    defaultTopFace: 'yellow',
    setupAnchorOverride: 'start',
    category: 'Última Capa (Esquinas)',
    sectionBadge: '3ª Capa · Esq.',
    twoLook: true,
    alg: "R' D' R D",
    altAlgs: [],
    guideNote: 'Repetir hasta orientar la esquina · Gira solo U para la siguiente',
    videoTimestamp: '34:09',
    videoUrl: buildYoutubeTimestampUrl('34:09'),
    recognition:
      'Todas las esquinas están en su posición correcta, pero faltan 2, 3 o 4 esquinas por girar para que su sticker amarillo quede mirando hacia arriba (U).',
    explanation:
      'Coloca una esquina sin orientar en frente-derecha (UFR) y repite el bloque completo R\' D\' R D (2 o 4 veces, sin olvidar el último D) hasta que el amarillo quede arriba. MUY IMPORTANTE: las dos capas inferiores parecerán desarmadas a mitad del paso; NO rotes el cubo completo, gira únicamente la capa U para traer la siguiente esquina sin orientar a UFR y sigue repitiendo R\' D\' R D hasta que todo el cubo quede resuelto.',
    triggers: [],
    tags: ['Última capa', 'Esquinas', 'Orientación'],
    grip: 'Cara amarilla arriba (U) · ¡NO rotar el cubo durante el paso!',
    auf: 'Traer cada esquina sin orientar a UFR girando SOLO U',
  },
];
