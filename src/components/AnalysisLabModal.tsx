import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Brain,
  Cpu,
  Database,
  Infinity as InfinityIcon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  DEFAULT_PRO_ANALYSIS_CONFIG,
  MOVE_GRADE_META,
  formatAnalysisMove,
  resolveSafeAnalysisConfig,
  type AnalysisEngineConfig,
  type MoveGrade,
} from '../analysisEngine';
import {
  applyLearningUpdate,
  loadLearnedModel,
  resetLearnedModel,
  saveLearnedModel,
  type LearnedBossModel,
} from '../botLearnedModel';
import {
  ALL_ARENA_BOTS,
  WAVE_BATCH_SIZE,
  emptyGradeCounts,
  type BossBrilliantMoveHighlight,
  type BotArenaCategory,
  type BossGameFullAnalysis,
  type BossGameSummary,
  type GradeCountsMap,
} from '../botBenchmark';
import {
  BOARD_RANKS,
  BOARD_THEMES,
  FILES,
  isLightSquare,
  parseSquare,
  type PieceType,
} from '../boardConfig';
import { ChessPiece } from './ChessPiece';
import { MoveGradeBadge } from './MoveGradeBadge';
import type {
  BenchmarkWorkerRequest,
  BenchmarkWorkerResponse,
  SimulatedGamePayload,
} from '../botBenchmarkWorker';
import { loadMatchHistory } from '../matchHistory';
import {
  archivePreindexedGame,
  clearPositionArchive,
  getArchiveStats,
  getCachedArchiveStats,
  syncLegacyMatchHistoryToArchive,
  type PositionArchiveStats,
} from '../positionArchive';

interface AnalysisLabModalProps {
  onClose: () => void;
}

export interface BotSoloRecord {
  id: string;
  name: string;
  shortName: string;
  category: BotArenaCategory;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
}

interface AggregatedStats {
  completed: number;
  analyzedGames: number;
  wavesCompleted: number;
  whiteWins: number;
  blackWins: number;
  draws: number;
  totalMoves: number;
  totalSniperShots: number;
  totalWhiteHypnotists: number;
  totalBlackHypnotists: number;
  totalHypnosisCasts: number;
  totalWallPawns: number;
  totalWhiteAccuracy: number;
  totalBlackAccuracy: number;
  totalAnalyzedMoves: number;
  totalDepthSum: number;
  totalEvalLossSum: number;
  whiteGrades: GradeCountsMap;
  blackGrades: GradeCountsMap;
  botRecords: Record<string, BotSoloRecord>;
}

function makeEmptyBotRecords(): Record<string, BotSoloRecord> {
  const map: Record<string, BotSoloRecord> = {};
  for (const bot of ALL_ARENA_BOTS) {
    map[bot.id] = {
      id: bot.id,
      name: bot.name,
      shortName: bot.shortName,
      category: bot.category,
      elo: bot.elo,
      wins: 0,
      losses: 0,
      draws: 0,
    };
  }
  return map;
}

function makeEmptyStats(): AggregatedStats {
  return {
    completed: 0,
    analyzedGames: 0,
    wavesCompleted: 0,
    whiteWins: 0,
    blackWins: 0,
    draws: 0,
    totalMoves: 0,
    totalSniperShots: 0,
    totalWhiteHypnotists: 0,
    totalBlackHypnotists: 0,
    totalHypnosisCasts: 0,
    totalWallPawns: 0,
    totalWhiteAccuracy: 0,
    totalBlackAccuracy: 0,
    totalAnalyzedMoves: 0,
    totalDepthSum: 0,
    totalEvalLossSum: 0,
    whiteGrades: emptyGradeCounts(),
    blackGrades: emptyGradeCounts(),
    botRecords: makeEmptyBotRecords(),
  };
}

function mergeGrades(base: GradeCountsMap, add: GradeCountsMap): GradeCountsMap {
  const next = { ...base };
  (Object.keys(add) as MoveGrade[]).forEach((k) => {
    next[k] = (next[k] ?? 0) + (add[k] ?? 0);
  });
  return next;
}

function formatScore(score: number, givesMate?: boolean): string {
  if (givesMate || Math.abs(score) >= 900) {
    const mateIn = Math.max(1, Math.round(1000 - Math.abs(score)));
    return score >= 0 ? `+M${mateIn}` : `-M${mateIn}`;
  }
  return `${score >= 0 ? '+' : ''}${score.toFixed(2)}`;
}

function formatNumber(n: number): string {
  return n.toLocaleString('vi-VN');
}

function formatPieceNameVi(pieceType: PieceType): string {
  switch (pieceType) {
    case 'king':
      return 'Vua';
    case 'queen':
      return 'Hậu';
    case 'rook':
      return 'Xe';
    case 'bishop':
      return 'Tượng';
    case 'knight':
      return 'Mã';
    case 'sniper':
      return 'Bắn tỉa';
    case 'hypnotist':
      return 'Thôi miên';
    case 'worker':
      return 'Tốt CN';
    default:
      return 'Tốt';
  }
}

function formatReason(reason: BossGameSummary['reason']): string {
  switch (reason) {
    case 'checkmate':
      return 'Chiếu hết';
    case 'no_moves':
      return 'Hết nước';
    case 'repetition':
      return 'Lặp thế';
    default:
      return 'Đủ nhịp';
  }
}

function formatCategoryLabel(category: BotArenaCategory): string {
  switch (category) {
    case 'island_1':
      return 'Đảo 1';
    case 'island_2':
      return 'Đảo 2';
    default:
      return 'Thường';
  }
}

function categoryBadgeStyle(category: BotArenaCategory): string {
  switch (category) {
    case 'island_1':
      return 'bg-[#e8c16d]/16 border-[#e8c16d]/35 text-[#e8c16d]';
    case 'island_2':
      return 'bg-[#a855f7]/18 border-[#c084fc]/35 text-[#d8b4fe]';
    default:
      return 'bg-[#2ad4c0]/14 border-[#2ad4c0]/35 text-[#7ae6db]';
  }
}

const SPEED_MODES = [
  { id: 'fast', label: 'Nhanh (20ms/nước)', budgetMs: 20, maxPlies: 130 },
  { id: 'balanced', label: 'Cân bằng (60ms/nước)', budgetMs: 60, maxPlies: 150 },
  { id: 'deep', label: 'Sâu (200ms/nước)', budgetMs: 200, maxPlies: 180 },
] as const;

const DISPLAY_GRADES: MoveGrade[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

const MAX_READY_WAVES = 1;
const SESSION_STORAGE_KEY = 'co-vua-boss-lab-session-v3';

interface QueuedSimGame {
  gameId: number;
  payload: SimulatedGamePayload;
}

interface SimWaveState {
  waveId: number;
  targetCount: number;
  dispatched: number;
  games: QueuedSimGame[];
}

interface ReadyWaveBatch {
  waveId: number;
  totalCount: number;
  games: QueuedSimGame[];
}

interface ActiveAnalyzeWaveState {
  waveId: number;
  totalCount: number;
  doneCount: number;
  pendingJobs: QueuedSimGame[];
}

export interface LabBrilliantMoment extends BossBrilliantMoveHighlight {
  id: string;
  gameNumber: number;
  whiteBotShort: string;
  blackBotShort: string;
  winner: BossGameSummary['winner'];
  recordedAt: number;
}

interface SavedLabSession {
  version: 3;
  targetGames: number;
  continuousMode: boolean;
  speedModeId: (typeof SPEED_MODES)[number]['id'];
  stats: AggregatedStats;
  recentGames: Array<BossGameSummary & { id: number }>;
  brilliantMoments?: LabBrilliantMoment[];
  latestGame:
    | (BossGameFullAnalysis & {
        gameNumber: number;
        winner: BossGameSummary['winner'];
        reason: BossGameSummary['reason'];
        moves: number;
        whiteBotShort?: string;
        blackBotShort?: string;
      })
    | null;
  gameSeq: number;
}

function hydrateBotRecords(
  saved?: Record<string, Partial<BotSoloRecord>>
): Record<string, BotSoloRecord> {
  const fresh = makeEmptyBotRecords();
  if (!saved) return fresh;
  for (const botId of Object.keys(fresh)) {
    const prev = saved[botId];
    if (prev) {
      fresh[botId] = {
        ...fresh[botId],
        wins: Number(prev.wins) || 0,
        losses: Number(prev.losses) || 0,
        draws: Number(prev.draws) || 0,
      };
    }
  }
  return fresh;
}

function loadSavedLabSession(): SavedLabSession | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedLabSession>;
    if (!parsed || parsed.version !== 3 || !parsed.stats) return null;
    const empty = makeEmptyStats();
    return {
      version: 3,
      targetGames: Math.max(WAVE_BATCH_SIZE, Number(parsed.targetGames) || WAVE_BATCH_SIZE),
      continuousMode: parsed.continuousMode ?? true,
      speedModeId:
        parsed.speedModeId === 'balanced' || parsed.speedModeId === 'deep'
          ? parsed.speedModeId
          : 'fast',
      stats: {
        ...empty,
        ...parsed.stats,
        whiteGrades: { ...empty.whiteGrades, ...(parsed.stats.whiteGrades ?? {}) },
        blackGrades: { ...empty.blackGrades, ...(parsed.stats.blackGrades ?? {}) },
        botRecords: hydrateBotRecords(parsed.stats.botRecords),
      },
      recentGames: Array.isArray(parsed.recentGames) ? parsed.recentGames.slice(0, 16) : [],
      brilliantMoments: Array.isArray(parsed.brilliantMoments)
        ? parsed.brilliantMoments.slice(0, 24)
        : [],
      latestGame: parsed.latestGame ?? null,
      gameSeq: Number(parsed.gameSeq) || parsed.stats.completed || 0,
    };
  } catch {
    return null;
  }
}

function saveLabSession(session: SavedLabSession): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function clearLabSession(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore errors
  }
}

function formatEta(remainingGames: number, gamesPerSec: number): string {
  if (remainingGames <= 0) return 'Hoàn tất';
  if (gamesPerSec <= 0.01) return 'Đang đo tốc độ...';
  const totalSec = Math.round(remainingGames / gamesPerSec);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (hours > 0) return `Ước tính còn ~${hours}g ${mins}p`;
  if (mins > 0) return `Ước tính còn ~${mins}p`;
  return `Ước tính còn ~${totalSec}s`;
}

export function AnalysisLabModal({ onClose }: AnalysisLabModalProps) {
  const initialSession = useMemo(() => loadSavedLabSession(), []);
  const initialSpeed =
    SPEED_MODES.find((m) => m.id === initialSession?.speedModeId) ?? SPEED_MODES[0];

  const [config, setConfig] = useState<AnalysisEngineConfig>({
    ...DEFAULT_PRO_ANALYSIS_CONFIG,
    moveBudgetMs: initialSpeed.budgetMs,
  });
  const [speedModeId, setSpeedModeId] = useState<(typeof SPEED_MODES)[number]['id']>(
    initialSpeed.id
  );
  const [targetGames, setTargetGames] = useState<number>(
    initialSession?.targetGames ?? WAVE_BATCH_SIZE
  );
  const [continuousMode, setContinuousMode] = useState<boolean>(
    initialSession?.continuousMode ?? true
  );
  const [archiveStats, setArchiveStats] = useState<PositionArchiveStats>(() =>
    getCachedArchiveStats()
  );
  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'done'>(() =>
    initialSession && initialSession.stats.analyzedGames > 0
      ? !initialSession.continuousMode &&
        initialSession.stats.analyzedGames >= initialSession.targetGames
        ? 'done'
        : 'paused'
      : 'idle'
  );
  const [stats, setStats] = useState<AggregatedStats>(
    () => initialSession?.stats ?? makeEmptyStats()
  );
  const [recentGames, setRecentGames] = useState<Array<BossGameSummary & { id: number }>>(
    () => initialSession?.recentGames ?? []
  );
  const [brilliantMoments, setBrilliantMoments] = useState<LabBrilliantMoment[]>(
    () => initialSession?.brilliantMoments ?? []
  );
  const [selectedBrilliantId, setSelectedBrilliantId] = useState<string | null>(
    () => initialSession?.brilliantMoments?.[0]?.id ?? null
  );
  const [brilliantBoardStage, setBrilliantBoardStage] = useState<'after' | 'before'>('after');
  const [brilliantFullBoard, setBrilliantFullBoard] = useState<boolean>(false);
  const [latestGame, setLatestGame] = useState<
    (BossGameFullAnalysis & {
      gameNumber: number;
      winner: BossGameSummary['winner'];
      reason: BossGameSummary['reason'];
      moves: number;
      whiteBotShort?: string;
      blackBotShort?: string;
    }) | null
  >(() => initialSession?.latestGame ?? null);
  const [activeWorkers, setActiveWorkers] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [gamesPerSec, setGamesPerSec] = useState<number>(0);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);
  const [learnedModel, setLearnedModel] = useState<LearnedBossModel>(() => loadLearnedModel());

  // Live 100-game wave pipeline UI counters
  const [totalSimulatedGames, setTotalSimulatedGames] = useState<number>(
    () => initialSession?.stats.completed ?? 0
  );
  const [simWaveNumber, setSimWaveNumber] = useState<number>(0);
  const [simWaveDone, setSimWaveDone] = useState<number>(0);
  const [simWaveTarget, setSimWaveTarget] = useState<number>(WAVE_BATCH_SIZE);
  const [simWaveWaiting, setSimWaveWaiting] = useState<boolean>(false);
  const [readyWavesCount, setReadyWavesCount] = useState<number>(0);
  const [analyzeWaveNumber, setAnalyzeWaveNumber] = useState<number>(0);
  const [analyzeWaveDone, setAnalyzeWaveDone] = useState<number>(0);
  const [analyzeWaveTarget, setAnalyzeWaveTarget] = useState<number>(WAVE_BATCH_SIZE);

  const simWorkersRef = useRef<Worker[]>([]);
  const analyzerWorkersRef = useRef<Worker[]>([]);
  const idleAnalyzersRef = useRef<Array<{ id: number; worker: Worker }>>([]);
  const idleSimulatorsRef = useRef<Array<{ id: number; worker: Worker }>>([]);

  // Double-buffered 100-game wave pipeline refs
  const simWaveRef = useRef<SimWaveState | null>(null);
  const readyWavesRef = useRef<ReadyWaveBatch[]>([]);
  const activeAnalyzeWaveRef = useRef<ActiveAnalyzeWaveState | null>(null);
  const nextWaveIdRef = useRef<number>((initialSession?.stats.wavesCompleted ?? 0) + 1);
  const sessionAllocatedGamesRef = useRef<number>(initialSession?.stats.completed ?? 0);

  const runningFlagRef = useRef<boolean>(false);
  const totalSimulatedRef = useRef<number>(initialSession?.stats.completed ?? 0);
  const completedRef = useRef<number>(initialSession?.stats.completed ?? 0);
  const runStartedAtRef = useRef<number>(0);
  const runBaseCompletedRef = useRef<number>(initialSession?.stats.completed ?? 0);
  const gameSeqRef = useRef<number>(initialSession?.gameSeq ?? 0);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const learnedModelRef = useRef<LearnedBossModel>(learnedModel);
  useEffect(() => {
    learnedModelRef.current = learnedModel;
  }, [learnedModel]);

  const activeSpeedMode = useMemo(
    () => SPEED_MODES.find((m) => m.id === speedModeId) ?? SPEED_MODES[0],
    [speedModeId]
  );

  const resolvedConfig = useMemo(() => resolveSafeAnalysisConfig(config), [config]);

  const stopAllWorkers = useCallback(() => {
    runningFlagRef.current = false;
    const all = [...simWorkersRef.current, ...analyzerWorkersRef.current];
    simWorkersRef.current = [];
    analyzerWorkersRef.current = [];
    idleAnalyzersRef.current = [];
    idleSimulatorsRef.current = [];
    simWaveRef.current = null;
    readyWavesRef.current = [];
    activeAnalyzeWaveRef.current = null;
    for (const w of all) {
      try {
        const stopMsg: BenchmarkWorkerRequest = { type: 'stop' };
        w.postMessage(stopMsg);
      } catch {
        // Ignore terminated worker postMessage error
      }
      w.terminate();
    }
    setActiveWorkers(0);
    setSimWaveDone(0);
    setSimWaveWaiting(false);
    setReadyWavesCount(0);
    setAnalyzeWaveDone(0);
  }, []);

  useEffect(() => {
    return () => {
      stopAllWorkers();
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [stopAllWorkers]);

  const totalBrilliantFound =
    (stats.whiteGrades.brilliant ?? 0) + (stats.blackGrades.brilliant ?? 0);

  const activeBrilliant = useMemo(() => {
    if (brilliantMoments.length === 0) return null;
    return (
      brilliantMoments.find((m) => m.id === selectedBrilliantId) ?? brilliantMoments[0] ?? null
    );
  }, [brilliantMoments, selectedBrilliantId]);

  const brilliantBoardView = useMemo(() => {
    if (!activeBrilliant) return null;
    const fromPos = parseSquare(activeBrilliant.from);
    const toPos = parseSquare(activeBrilliant.to);
    let minRank = 1;
    let maxRank = BOARD_RANKS;

    if (!brilliantFullBoard && fromPos && toPos) {
      const spanMin = Math.min(fromPos.rank, toPos.rank);
      const spanMax = Math.max(fromPos.rank, toPos.rank);
      const center = Math.round((spanMin + spanMax) / 2);
      const half = Math.max(4, Math.ceil((spanMax - spanMin) / 2) + 2);
      minRank = Math.max(1, center - half);
      maxRank = Math.min(BOARD_RANKS, minRank + Math.max(9, half * 2));
      if (maxRank - minRank < 9) {
        minRank = Math.max(1, maxRank - 9);
      }
    }

    const actor = activeBrilliant.actor;
    const ranks: number[] = [];
    if (actor === 'white') {
      for (let r = maxRank; r >= minRank; r--) ranks.push(r);
    } else {
      for (let r = minRank; r <= maxRank; r++) ranks.push(r);
    }
    const files = actor === 'white' ? [...FILES] : [...FILES].reverse();
    const board =
      brilliantBoardStage === 'before'
        ? activeBrilliant.beforeBoard
        : activeBrilliant.afterBoard;

    let arrowCoords: { x1: number; y1: number; x2: number; y2: number } | null = null;
    if (fromPos && toPos) {
      const fFrom = files.indexOf(FILES[fromPos.fileIndex]);
      const fTo = files.indexOf(FILES[toPos.fileIndex]);
      const rFrom = ranks.indexOf(fromPos.rank);
      const rTo = ranks.indexOf(toPos.rank);
      if (fFrom >= 0 && fTo >= 0 && rFrom >= 0 && rTo >= 0) {
        arrowCoords = {
          x1: ((fFrom + 0.5) / files.length) * 100,
          y1: ((rFrom + 0.5) / ranks.length) * 100,
          x2: ((fTo + 0.5) / files.length) * 100,
          y2: ((rTo + 0.5) / ranks.length) * 100,
        };
      }
    }

    return {
      board,
      ranks,
      files,
      arrowCoords,
      minRank,
      maxRank,
    };
  }, [activeBrilliant, brilliantBoardStage, brilliantFullBoard]);

  // Sync legacy player match history into the IndexedDB position archive on open.
  useEffect(() => {
    let cancelled = false;
    syncLegacyMatchHistoryToArchive(loadMatchHistory())
      .then(() => getArchiveStats())
      .then((s) => {
        if (!cancelled) setArchiveStats(s);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist aggregated session progress so long AFK runs survive reloads/closes.
  useEffect(() => {
    if (stats.completed === 0 && !latestGame && brilliantMoments.length === 0) return;
    saveLabSession({
      version: 3,
      targetGames,
      continuousMode,
      speedModeId,
      stats,
      recentGames: recentGames.slice(0, 16),
      brilliantMoments: brilliantMoments.slice(0, 24),
      latestGame,
      gameSeq: gameSeqRef.current,
    });
  }, [brilliantMoments, continuousMode, latestGame, recentGames, speedModeId, stats, targetGames]);

  // Keep screen awake during long AFK runs when supported by the browser.
  useEffect(() => {
    let cancelled = false;
    const nav =
      typeof navigator !== 'undefined'
        ? (navigator as Navigator & {
            wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
          })
        : undefined;

    if (status === 'running' && nav?.wakeLock) {
      nav.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (cancelled) {
            sentinel.release().catch(() => {});
          } else {
            wakeLockRef.current = sentinel;
            setWakeLockActive(true);
          }
        })
        .catch(() => {
          if (!cancelled) setWakeLockActive(false);
        });
    } else if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
    }

    return () => {
      cancelled = true;
    };
  }, [status]);

  const startOrResume = useCallback(() => {
    if (typeof Worker === 'undefined') {
      setErrorMsg('Trình duyệt này không hỗ trợ Web Worker nên không thể chạy phân tích nền.');
      return;
    }

    const remaining = continuousMode
      ? Number.MAX_SAFE_INTEGER
      : Math.max(0, targetGames - completedRef.current);
    if (!continuousMode && remaining <= 0) {
      setStatus('done');
      return;
    }

    stopAllWorkers();
    setErrorMsg(null);
    setStatus('running');
    runningFlagRef.current = true;
    runStartedAtRef.current = Date.now();
    runBaseCompletedRef.current = completedRef.current;
    sessionAllocatedGamesRef.current = completedRef.current;
    nextWaveIdRef.current = stats.wavesCompleted + 1;

    totalSimulatedRef.current = completedRef.current;
    setTotalSimulatedGames(completedRef.current);

    // Scale both simulators and analyzers up to 4 workers for fast 100-game wave throughput
    const SIM_POOL_SIZE = Math.min(
      remaining,
      Math.max(2, Math.min(4, Math.floor((resolvedConfig.hardwareThreads + 1) / 2)))
    );
    const ANALYZER_POOL_SIZE = Math.min(
      remaining,
      Math.max(2, Math.min(resolvedConfig.effectiveThreads, 4))
    );

    const simActiveSet = new Set<number>();
    const analyzeActiveSet = new Set<number>();
    let lastWaveUiSyncAt = 0;

    const syncWaveUi = (force = false) => {
      const now = Date.now();
      if (!force && now - lastWaveUiSyncAt < 75) return;
      lastWaveUiSyncAt = now;
      const sw = simWaveRef.current;
      const queuedLast = readyWavesRef.current[readyWavesRef.current.length - 1];
      const aw = activeAnalyzeWaveRef.current;
      if (sw) {
        setSimWaveNumber(sw.waveId);
        setSimWaveDone(sw.games.length);
        setSimWaveTarget(sw.targetCount);
        setSimWaveWaiting(false);
      } else if (queuedLast) {
        setSimWaveNumber(queuedLast.waveId);
        setSimWaveDone(queuedLast.totalCount);
        setSimWaveTarget(queuedLast.totalCount);
        setSimWaveWaiting(true);
      } else {
        setSimWaveNumber(Math.max(1, nextWaveIdRef.current - 1));
        setSimWaveDone(0);
        setSimWaveTarget(WAVE_BATCH_SIZE);
        setSimWaveWaiting(false);
      }
      setTotalSimulatedGames(totalSimulatedRef.current);
      setReadyWavesCount(readyWavesRef.current.length);
      setAnalyzeWaveNumber(aw ? aw.waveId : 0);
      setAnalyzeWaveDone(aw ? aw.doneCount : 0);
      setAnalyzeWaveTarget(aw ? aw.totalCount : WAVE_BATCH_SIZE);
    };

    const ensureSimWave = (): SimWaveState | null => {
      if (simWaveRef.current) return simWaveRef.current;
      // Bounded buffer: wait if a completed 100-game wave is already queued ahead of the analyzer
      if (readyWavesRef.current.length >= MAX_READY_WAVES) return null;

      let batchSize = WAVE_BATCH_SIZE;
      if (!continuousMode) {
        const leftToAllocate = Math.max(0, targetGames - sessionAllocatedGamesRef.current);
        if (leftToAllocate <= 0) return null;
        batchSize = Math.min(WAVE_BATCH_SIZE, leftToAllocate);
      }

      sessionAllocatedGamesRef.current += batchSize;
      const waveId = nextWaveIdRef.current++;
      simWaveRef.current = {
        waveId,
        targetCount: batchSize,
        dispatched: 0,
        games: [],
      };
      return simWaveRef.current;
    };

    const pumpSimulators = () => {
      if (!runningFlagRef.current) return;
      while (idleSimulatorsRef.current.length > 0) {
        const wave = ensureSimWave();
        if (!wave || wave.dispatched >= wave.targetCount) break;
        const slot = idleSimulatorsRef.current.shift()!;
        wave.dispatched += 1;
        const gameId = wave.waveId * 100000 + wave.dispatched;
        simActiveSet.add(slot.id);
        const msg: BenchmarkWorkerRequest = {
          type: 'simulate',
          workerId: slot.id,
          gameId,
          maxPlies: activeSpeedMode.maxPlies,
          learnedModel: learnedModelRef.current,
        };
        slot.worker.postMessage(msg);
      }
      syncWaveUi();
    };

    const pumpAnalyzers = () => {
      if (!runningFlagRef.current) return;

      // Only pull the next ready 100-game wave once the current wave is completely analyzed!
      if (!activeAnalyzeWaveRef.current && readyWavesRef.current.length > 0) {
        const nextReady = readyWavesRef.current.shift()!;
        activeAnalyzeWaveRef.current = {
          waveId: nextReady.waveId,
          totalCount: nextReady.totalCount,
          doneCount: 0,
          pendingJobs: [...nextReady.games],
        };
        // A slot opened in readyWavesRef -> wake simulator to immediately fight the next 100 games!
        pumpSimulators();
      }

      while (
        idleAnalyzersRef.current.length > 0 &&
        activeAnalyzeWaveRef.current &&
        activeAnalyzeWaveRef.current.pendingJobs.length > 0
      ) {
        const slot = idleAnalyzersRef.current.shift()!;
        const job = activeAnalyzeWaveRef.current.pendingJobs.shift()!;
        analyzeActiveSet.add(slot.id);
        const msg: BenchmarkWorkerRequest = {
          type: 'analyze',
          workerId: slot.id,
          gameId: job.gameId,
          payload: job.payload,
          config,
        };
        slot.worker.postMessage(msg);
      }

      syncWaveUi();
    };

    const simWorkers: Worker[] = [];
    for (let i = 0; i < SIM_POOL_SIZE; i++) {
      const workerId = i + 1;
      const worker = new Worker(new URL('../botBenchmarkWorker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (event: MessageEvent<BenchmarkWorkerResponse>) => {
        if (!runningFlagRef.current) return;
        const msg = event.data;
        if (msg.type === 'simulated') {
          simActiveSet.delete(workerId);
          idleSimulatorsRef.current.push({ id: workerId, worker });
          totalSimulatedRef.current += 1;

          const wave = simWaveRef.current;
          let waveCompletedNow = false;
          if (wave) {
            wave.games.push({ gameId: msg.gameId, payload: msg.payload });
            if (wave.games.length >= wave.targetCount) {
              // All 100 games of this wave finished fighting -> hand off the whole wave to analyzer!
              readyWavesRef.current.push({
                waveId: wave.waveId,
                totalCount: wave.targetCount,
                games: wave.games,
              });
              simWaveRef.current = null;
              waveCompletedNow = true;
            }
          }

          pumpAnalyzers();
          pumpSimulators();
          if (waveCompletedNow) syncWaveUi(true);
        } else if (msg.type === 'error') {
          simActiveSet.delete(workerId);
          setErrorMsg(msg.message);
          // Reclaim the failed slot inside the current sim wave so it doesn't stall below 100
          if (simWaveRef.current && simWaveRef.current.dispatched > simWaveRef.current.games.length) {
            simWaveRef.current.dispatched -= 1;
          }
          idleSimulatorsRef.current.push({ id: workerId, worker });
          pumpSimulators();
        }
      };

      worker.onerror = () => {
        simActiveSet.delete(workerId);
        const deadIdx = simWorkersRef.current.indexOf(worker);
        if (deadIdx >= 0) simWorkersRef.current.splice(deadIdx, 1);
        setActiveWorkers(simWorkersRef.current.length + analyzerWorkersRef.current.length);
        setErrorMsg('Một luồng đấu Bot gặp lỗi và đã dừng an toàn.');
        if (
          simWorkersRef.current.length === 0 &&
          readyWavesRef.current.length === 0 &&
          !activeAnalyzeWaveRef.current
        ) {
          stopAllWorkers();
          setStatus('paused');
        } else {
          syncWaveUi();
        }
      };

      simWorkers.push(worker);
      idleSimulatorsRef.current.push({ id: workerId, worker });
    }

    const analyzerWorkers: Worker[] = [];
    for (let i = 0; i < ANALYZER_POOL_SIZE; i++) {
      const workerId = 100 + i + 1;
      const worker = new Worker(new URL('../botBenchmarkWorker.ts', import.meta.url), {
        type: 'module',
      });

      worker.onmessage = (event: MessageEvent<BenchmarkWorkerResponse>) => {
        if (!runningFlagRef.current) return;
        const msg = event.data;
        if (msg.type === 'analyzed') {
          analyzeActiveSet.delete(workerId);
          completedRef.current += 1;
          const elapsedSec = Math.max(0.2, (Date.now() - runStartedAtRef.current) / 1000);
          const sessionCompleted = completedRef.current - runBaseCompletedRef.current;
          setGamesPerSec(Math.round((sessionCompleted / elapsedSec) * 100) / 100);

          let waveJustCompleted = false;
          const aw = activeAnalyzeWaveRef.current;
          if (aw) {
            aw.doneCount += 1;
            if (aw.doneCount >= aw.totalCount) {
              activeAnalyzeWaveRef.current = null;
              waveJustCompleted = true;
            }
          }

          const s = msg.summary;
          const ga = msg.analysis;

          setStats((prev) => {
            const nextBotRecords = { ...prev.botRecords };
            const wRec = nextBotRecords[s.whiteBotId] ?? {
              id: s.whiteBotId,
              name: s.whiteBotName,
              shortName: s.whiteBotShort,
              category: s.whiteBotCategory,
              elo: s.whiteBotElo,
              wins: 0,
              losses: 0,
              draws: 0,
            };
            const bRec = nextBotRecords[s.blackBotId] ?? {
              id: s.blackBotId,
              name: s.blackBotName,
              shortName: s.blackBotShort,
              category: s.blackBotCategory,
              elo: s.blackBotElo,
              wins: 0,
              losses: 0,
              draws: 0,
            };

            if (s.winner === 'white') {
              nextBotRecords[s.whiteBotId] = { ...wRec, wins: wRec.wins + 1 };
              nextBotRecords[s.blackBotId] = { ...bRec, losses: bRec.losses + 1 };
            } else if (s.winner === 'black') {
              nextBotRecords[s.whiteBotId] = { ...wRec, losses: wRec.losses + 1 };
              nextBotRecords[s.blackBotId] = { ...bRec, wins: bRec.wins + 1 };
            } else {
              nextBotRecords[s.whiteBotId] = { ...wRec, draws: wRec.draws + 1 };
              nextBotRecords[s.blackBotId] = { ...bRec, draws: bRec.draws + 1 };
            }

            return {
              completed: prev.completed + 1,
              analyzedGames: prev.analyzedGames + 1,
              wavesCompleted: prev.wavesCompleted + (waveJustCompleted ? 1 : 0),
              whiteWins: prev.whiteWins + (s.winner === 'white' ? 1 : 0),
              blackWins: prev.blackWins + (s.winner === 'black' ? 1 : 0),
              draws: prev.draws + (s.winner === 'draw' ? 1 : 0),
              totalMoves: prev.totalMoves + s.moves,
              totalSniperShots: prev.totalSniperShots + (s.sniperShots ?? 0),
              totalWhiteHypnotists: prev.totalWhiteHypnotists + s.whiteHypnotists,
              totalBlackHypnotists: prev.totalBlackHypnotists + s.blackHypnotists,
              totalHypnosisCasts: prev.totalHypnosisCasts + s.hypnosisCasts,
              totalWallPawns: prev.totalWallPawns + s.wallPawnsBuilt,
              totalWhiteAccuracy: prev.totalWhiteAccuracy + ga.whiteAccuracy,
              totalBlackAccuracy: prev.totalBlackAccuracy + ga.blackAccuracy,
              totalAnalyzedMoves: prev.totalAnalyzedMoves + ga.analyzedMoves,
              totalDepthSum: prev.totalDepthSum + ga.depthSum,
              totalEvalLossSum: prev.totalEvalLossSum + ga.evalLossSum,
              whiteGrades: mergeGrades(prev.whiteGrades, msg.whiteGrades),
              blackGrades: mergeGrades(prev.blackGrades, msg.blackGrades),
              botRecords: nextBotRecords,
            };
          });

          const seq = ++gameSeqRef.current;
          setRecentGames((prev) => [{ ...s, id: seq }, ...prev].slice(0, 100));
          if (ga.brilliantMoves && ga.brilliantMoves.length > 0) {
            const nowTs = Date.now();
            const newMoments: LabBrilliantMoment[] = ga.brilliantMoves.map((bm, idx) => ({
              ...bm,
              id: `br-${seq}-${bm.moveNumber}-${idx}`,
              gameNumber: completedRef.current,
              whiteBotShort: s.whiteBotShort,
              blackBotShort: s.blackBotShort,
              winner: s.winner,
              recordedAt: nowTs,
            }));
            setBrilliantMoments((prev) => [...newMoments, ...prev].slice(0, 80));
            setSelectedBrilliantId((prevSelected) => prevSelected ?? newMoments[0]?.id ?? null);
          }
          setLatestGame({
            ...ga,
            winner: s.winner,
            reason: s.reason,
            moves: s.moves,
            whiteBotShort: s.whiteBotShort,
            blackBotShort: s.blackBotShort,
            gameNumber: completedRef.current,
          });

          const nextLearned = saveLearnedModel(
            applyLearningUpdate(learnedModelRef.current, {
              winner: s.winner,
              hypnosisCasts: s.hypnosisCasts,
              whiteAccuracy: ga.whiteAccuracy,
              blackAccuracy: ga.blackAccuracy,
              analyzedMoves: ga.analyzedMoves,
              evalLossSum: ga.evalLossSum,
              strongMoves: ga.strongMoves,
              weakMoves: ga.weakMoves,
            })
          );
          learnedModelRef.current = nextLearned;
          setLearnedModel(nextLearned);

          // Archive every Boss Lab game's full position index into IndexedDB
          void archivePreindexedGame({
            id: `boss-lab-${Date.now()}-${seq}`,
            source: 'boss_lab',
            winner: s.winner,
            reason: s.reason,
            moveCount: s.moves,
            createdAt: Date.now(),
            label: `${s.whiteBotShort} (T) vs ${s.blackBotShort} (Đ) #${seq}`,
            positions: msg.indexedPositions ?? [],
          }).then((nextArchiveStats) => {
            if (runningFlagRef.current) {
              setArchiveStats(nextArchiveStats);
            }
          });

          if (!continuousMode && completedRef.current >= targetGames) {
            stopAllWorkers();
            setStatus('done');
            return;
          }

          idleAnalyzersRef.current.push({ id: workerId, worker });
          pumpAnalyzers();
          pumpSimulators();
        } else if (msg.type === 'error') {
          analyzeActiveSet.delete(workerId);
          setErrorMsg(msg.message);
          const aw = activeAnalyzeWaveRef.current;
          if (aw) {
            aw.doneCount += 1;
            if (aw.doneCount >= aw.totalCount) {
              activeAnalyzeWaveRef.current = null;
            }
          }
          idleAnalyzersRef.current.push({ id: workerId, worker });
          pumpAnalyzers();
          pumpSimulators();
        }
      };

      worker.onerror = () => {
        analyzeActiveSet.delete(workerId);
        const deadIdx = analyzerWorkersRef.current.indexOf(worker);
        if (deadIdx >= 0) analyzerWorkersRef.current.splice(deadIdx, 1);
        setActiveWorkers(simWorkersRef.current.length + analyzerWorkersRef.current.length);
        setErrorMsg('Một luồng phân tích gặp lỗi và đã dừng an toàn.');
        if (analyzerWorkersRef.current.length === 0) {
          stopAllWorkers();
          setStatus('paused');
        } else {
          syncWaveUi();
        }
      };

      analyzerWorkers.push(worker);
      idleAnalyzersRef.current.push({ id: workerId, worker });
    }

    simWorkersRef.current = simWorkers;
    analyzerWorkersRef.current = analyzerWorkers;
    setActiveWorkers(simWorkers.length + analyzerWorkers.length);
    pumpSimulators();
  }, [
    activeSpeedMode.maxPlies,
    config,
    continuousMode,
    resolvedConfig.effectiveThreads,
    resolvedConfig.hardwareThreads,
    stats.wavesCompleted,
    stopAllWorkers,
    targetGames,
  ]);

  const handlePause = useCallback(() => {
    stopAllWorkers();
    setStatus('paused');
  }, [stopAllWorkers]);

  const handleReset = useCallback(() => {
    stopAllWorkers();
    clearLabSession();
    completedRef.current = 0;
    totalSimulatedRef.current = 0;
    sessionAllocatedGamesRef.current = 0;
    nextWaveIdRef.current = 1;
    runBaseCompletedRef.current = 0;
    gameSeqRef.current = 0;
    setStats(makeEmptyStats());
    setRecentGames([]);
    setBrilliantMoments([]);
    setSelectedBrilliantId(null);
    setLatestGame(null);
    setGamesPerSec(0);
    setErrorMsg(null);
    setTotalSimulatedGames(0);
    setSimWaveNumber(0);
    setSimWaveDone(0);
    setSimWaveTarget(WAVE_BATCH_SIZE);
    setSimWaveWaiting(false);
    setReadyWavesCount(0);
    setAnalyzeWaveNumber(0);
    setAnalyzeWaveDone(0);
    setAnalyzeWaveTarget(WAVE_BATCH_SIZE);
    setStatus('idle');
  }, [stopAllWorkers]);

  const handleClose = useCallback(() => {
    stopAllWorkers();
    onClose();
  }, [onClose, stopAllWorkers]);

  const progressPct = Math.min(100, (stats.analyzedGames / Math.max(1, targetGames)) * 100);
  const avgWhiteAcc =
    stats.analyzedGames > 0 ? stats.totalWhiteAccuracy / stats.analyzedGames : 0;
  const avgBlackAcc =
    stats.analyzedGames > 0 ? stats.totalBlackAccuracy / stats.analyzedGames : 0;
  const avgDepth =
    stats.totalAnalyzedMoves > 0 ? stats.totalDepthSum / stats.totalAnalyzedMoves : 0;
  const avgEvalLoss =
    stats.totalAnalyzedMoves > 0 ? stats.totalEvalLossSum / stats.totalAnalyzedMoves : 0;
  const whitePct = stats.completed > 0 ? (stats.whiteWins / stats.completed) * 100 : 0;
  const blackPct = stats.completed > 0 ? (stats.blackWins / stats.completed) * 100 : 0;
  const drawPct = stats.completed > 0 ? (stats.draws / stats.completed) * 100 : 0;

  const sortedBotRecords = useMemo(() => {
    return Object.values(stats.botRecords).sort((a, b) => {
      if (b.elo !== a.elo) return b.elo - a.elo;
      const aTotal = a.wins + a.losses + a.draws;
      const bTotal = b.wins + b.losses + b.draws;
      const aScore = aTotal > 0 ? (a.wins + a.draws * 0.5) / aTotal : -1;
      const bScore = bTotal > 0 ? (b.wins + b.draws * 0.5) / bTotal : -1;
      if (bScore !== aScore) return bScore - aScore;
      return b.wins - a.wins;
    });
  }, [stats.botRecords]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="analysis-lab-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/80"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[#181512] border border-[#c084fc]/35 text-[#f3efe9] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#1f1826]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#a855f7]/20 border border-[#c084fc]/45 flex items-center justify-center text-[#e9d5ff] shrink-0">
              <Cpu className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="analysis-lab-title"
                  className="font-display text-lg font-semibold text-[#f6f2eb]"
                >
                  Phòng Ẩn QTV — Đấu 100 Ván &amp; Phân Tích Liên Tục (14 Bot Solo)
                </h2>
                <span className="px-2 py-0.5 rounded bg-[#a855f7]/22 border border-[#c084fc]/45 text-[10px] font-semibold text-[#e9d5ff]">
                  Ẩn · Chỉ QTV thấy
                </span>
              </div>
              <p className="text-xs text-[#b8aec4] mt-0.5 truncate">
                Ngẫu nhiên 14 con Bot (4 Bot Thường · 5 Đảo 1 · 5 Đảo 2) đấu solo 1v1 theo từng đợt 100 ván liên tục
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng Phòng Lab Phân Tích"
            className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] flex items-center justify-center text-[#d8d0c5] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 board-scroll">
          {/* Config panel */}
          <section className="rounded-xl bg-[#141210] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d8b4fe]">
                Cấu hình máy phân tích (Đợt {WAVE_BATCH_SIZE} ván)
              </h3>
              <button
                type="button"
                disabled={status === 'running'}
                onClick={() => {
                  setConfig({ ...DEFAULT_PRO_ANALYSIS_CONFIG, moveBudgetMs: 20 });
                  setSpeedModeId('fast');
                  setTargetGames(WAVE_BATCH_SIZE);
                  setContinuousMode(true);
                }}
                className="text-[11px] font-medium text-[#7ae6db] hover:text-[#aef5ec] disabled:opacity-40 cursor-pointer"
              >
                Khôi phục chuẩn (8 / 4096 MB / PV3 / Sâu 30)
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
              <label className="space-y-1">
                <span className="text-[#9c9489] block">Luồng (Threads)</span>
                <input
                  type="number"
                  min={1}
                  max={64}
                  disabled={status === 'running'}
                  value={config.threads}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, threads: Number(e.target.value) || 1 }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#1c1916] border border-white/[0.12] font-mono text-[#f6f2eb] disabled:opacity-50"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#9c9489] block">Hash (MB)</span>
                <input
                  type="number"
                  min={16}
                  max={32768}
                  step={64}
                  disabled={status === 'running'}
                  value={config.hashMb}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, hashMb: Number(e.target.value) || 64 }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#1c1916] border border-white/[0.12] font-mono text-[#f6f2eb] disabled:opacity-50"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#9c9489] block">MultiPV</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  disabled={status === 'running'}
                  value={config.multiPv}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, multiPv: Number(e.target.value) || 1 }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#1c1916] border border-white/[0.12] font-mono text-[#f6f2eb] disabled:opacity-50"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[#9c9489] block">Độ sâu tối đa</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  disabled={status === 'running'}
                  value={config.maxDepth}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, maxDepth: Number(e.target.value) || 1 }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#1c1916] border border-white/[0.12] font-mono text-[#f6f2eb] disabled:opacity-50"
                />
              </label>

              <label className="space-y-1 col-span-2 sm:col-span-1">
                <span className="text-[#9c9489] block">Mục tiêu ván</span>
                <input
                  type="number"
                  min={WAVE_BATCH_SIZE}
                  step={WAVE_BATCH_SIZE}
                  max={1_000_000}
                  disabled={status === 'running' || continuousMode}
                  value={targetGames}
                  onChange={(e) =>
                    setTargetGames(Math.max(1, Number(e.target.value) || WAVE_BATCH_SIZE))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#1c1916] border border-white/[0.12] font-mono text-[#f6f2eb] disabled:opacity-50"
                />
              </label>
            </div>

            {/* Speed preset selector + Continuous AFK Mode toggle */}
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[#9c9489]">Chế độ quét từng nước:</span>
                {SPEED_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={status === 'running'}
                    onClick={() => {
                      setSpeedModeId(m.id);
                      setConfig((prev) => ({ ...prev, moveBudgetMs: m.budgetMs }));
                    }}
                    className={`px-2.5 py-1 rounded-md border font-medium cursor-pointer disabled:opacity-45 transition-colors ${
                      speedModeId === m.id
                        ? 'bg-[#a855f7]/28 border-[#c084fc] text-[#f3e8ff]'
                        : 'bg-white/[0.04] border-white/[0.1] text-[#b7afa4] hover:bg-white/[0.08]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={status === 'running'}
                onClick={() => setContinuousMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-semibold cursor-pointer disabled:opacity-45 transition-colors ${
                  continuousMode
                    ? 'bg-[#1cb3a5]/25 border-[#2ad4c0] text-[#7ae6db]'
                    : 'bg-white/[0.04] border-white/[0.12] text-[#c7bfb4] hover:bg-white/[0.08]'
                }`}
              >
                <InfinityIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {continuousMode ? 'Đang bật: Lặp 100 ván liên tục' : 'Chạy đúng số ván mục tiêu'}
                </span>
              </button>
            </div>

            {/* Honest browser-safe runtime limits */}
            <div className="rounded-lg bg-[#241c13] border border-[#d4a853]/35 px-3 py-2 flex items-start gap-2 text-[11px] text-[#ecd296]">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#e8c16d]" aria-hidden="true" />
              <p className="leading-relaxed">
                <strong>Cơ chế cuốn chiếu từng đợt {WAVE_BATCH_SIZE} ván (siêu tốc):</strong> Đấu đủ{' '}
                <span className="font-mono text-[#fff0c4]">{WAVE_BATCH_SIZE} ván</span> rồi chuyển sang
                phân tích đợt đó; <strong>trong lúc đang phân tích</strong>, tối đa 4 luồng nền tăng tốc
                cho 14 con Bot đấu tạo sẵn đợt {WAVE_BATCH_SIZE} ván kế tiếp rồi lặp lại liên tục mà
                không gây đơ máy (phân tích tối đa {resolvedConfig.effectiveThreads} luồng /{' '}
                {resolvedConfig.moveBudgetMs} ms/nước).
              </p>
            </div>
          </section>

          {/* Action Bar & 100-Game Wave Pipeline */}
          <section className="rounded-xl bg-[#1c1916] border border-white/[0.1] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                {status === 'running' ? (
                  <button
                    type="button"
                    onClick={handlePause}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e8c16d] hover:bg-[#f0cf86] text-[#141210] text-xs font-semibold cursor-pointer"
                  >
                    <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    Tạm dừng
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!continuousMode && stats.analyzedGames >= targetGames}
                    onClick={startOrResume}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#a855f7] hover:bg-[#b86ef8] disabled:opacity-45 text-[#141210] text-xs font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    {continuousMode
                      ? `Start · Đấu & Phân tích đợt ${WAVE_BATCH_SIZE} ván`
                      : stats.analyzedGames > 0 && stats.analyzedGames < targetGames
                        ? `Start · Tiếp tục (${formatNumber(stats.analyzedGames)}/${formatNumber(targetGames)})`
                        : `Start · Phân tích ${formatNumber(targetGames)} ván`}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-[#d8d0c5] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Đặt lại
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs tabular-nums flex-wrap">
                {status === 'running' && (
                  <span className="text-[11px] text-[#e8c16d]">
                    {continuousMode
                      ? 'Đang chạy cuốn chiếu 100 ván liên tục'
                      : formatEta(targetGames - stats.analyzedGames, gamesPerSec)}
                    {wakeLockActive ? ' · Giữ sáng màn hình' : ''}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 text-[#c7bfb4]">
                  <Activity
                    className={`w-3.5 h-3.5 ${
                      status === 'running' ? 'text-[#6eece0] animate-pulse' : 'text-[#8e867c]'
                    }`}
                    aria-hidden="true"
                  />
                  {status === 'running'
                    ? `Đang chạy (${activeWorkers} luồng · ${gamesPerSec.toFixed(2)} ván/s)`
                    : status === 'done'
                      ? 'Đã hoàn tất'
                      : status === 'paused'
                        ? 'Đã lưu — đang tạm dừng'
                        : 'Sẵn sàng'}
                </span>
              </div>
            </div>

            {/* Double-buffered 100-game wave pipeline */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] tabular-nums">
              <div className="rounded-lg bg-[#141210] border border-[#c084fc]/30 px-3 py-2 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#c7bfb4] font-medium">
                    Đấu tạo đợt #{simWaveNumber || stats.wavesCompleted + 1}
                    {simWaveWaiting ? ' (Đã đủ)' : ''}
                  </span>
                  <span className="font-mono font-bold text-[#d8b4fe]">
                    {simWaveDone}/{simWaveTarget} ván
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-[#c084fc] transition-all duration-150"
                    style={{
                      width: `${Math.min(100, (simWaveDone / Math.max(1, simWaveTarget)) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-[#141210] border border-[#e8c16d]/30 px-3 py-2 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#c7bfb4] font-medium">Đợt 100 ván chờ xử lý</span>
                  <span className="font-mono font-bold text-[#e8c16d]">
                    {readyWavesCount}/{MAX_READY_WAVES} đợt
                  </span>
                </div>
                <span className="text-[10px] text-[#9c9489]">
                  Đã xong {formatNumber(stats.wavesCompleted)} đợt · Giữ RAM ổn định
                </span>
              </div>

              <div className="rounded-lg bg-[#141210] border border-[#2ad4c0]/30 px-3 py-2 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#c7bfb4] font-medium">
                    {analyzeWaveNumber > 0
                      ? `Phân tích đợt #${analyzeWaveNumber}`
                      : 'Chờ đủ 100 ván đầu'}
                  </span>
                  <span className="font-mono font-bold text-[#7ae6db]">
                    {analyzeWaveDone}/{analyzeWaveTarget} ván
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-[#2ad4c0] transition-all duration-150"
                    style={{
                      width: `${Math.min(
                        100,
                        (analyzeWaveDone / Math.max(1, analyzeWaveTarget)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Overall Progress bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-mono font-semibold text-[#f6f2eb]">
                  {continuousMode
                    ? `Đã đấu ${formatNumber(totalSimulatedGames)} ván · Đã phân tích ${formatNumber(stats.analyzedGames)} ván (${formatNumber(stats.wavesCompleted)} đợt 100 · ${formatNumber(stats.totalAnalyzedMoves)} nước)`
                    : `Đã đấu ${formatNumber(totalSimulatedGames)} ván · Đã phân tích ${formatNumber(stats.analyzedGames)} / ${formatNumber(targetGames)} ván (${formatNumber(stats.totalAnalyzedMoves)} nước)`}
                </span>
                <span className="font-mono text-[#d8b4fe]">
                  {continuousMode ? '∞' : `${progressPct.toFixed(2)}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#a855f7] via-[#c084fc] to-[#2ad4c0] transition-all duration-200"
                  style={{
                    width: `${
                      continuousMode
                        ? status === 'running'
                          ? 100
                          : stats.analyzedGames > 0
                            ? 100
                            : 0
                        : progressPct
                    }%`,
                  }}
                />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg bg-[#e06c5c]/14 border border-[#e06c5c]/40 px-3 py-2 text-xs text-[#f6b1a7]">
                {errorMsg}
              </div>
            )}
          </section>

          {/* Accuracy & Outcome Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl bg-[#1c1916] border border-[#e8c16d]/35 p-3">
              <div className="text-[11px] text-[#9c9489]">Quân Trắng thắng</div>
              <div className="font-mono text-lg font-bold text-[#e8c16d] tabular-nums mt-0.5">
                {formatNumber(stats.whiteWins)} ({whitePct.toFixed(1)}%)
              </div>
              <div className="text-[11px] text-[#b7afa4] tabular-nums">
                Bắn tỉa: {formatNumber(stats.totalSniperShots)} phát
              </div>
            </div>

            <div className="rounded-xl bg-[#1c1916] border border-[#c084fc]/35 p-3">
              <div className="text-[11px] text-[#9c9489]">Quân Đen thắng</div>
              <div className="font-mono text-lg font-bold text-[#d8b4fe] tabular-nums mt-0.5">
                {formatNumber(stats.blackWins)} ({blackPct.toFixed(1)}%)
              </div>
              <div className="text-[11px] text-[#b7afa4] tabular-nums">
                Thôi miên: {formatNumber(stats.totalHypnosisCasts)} lần
              </div>
            </div>

            <div className="rounded-xl bg-[#1c1916] border border-white/[0.08] p-3">
              <div className="text-[11px] text-[#9c9489]">Tỉ lệ Hòa / Chính xác TB</div>
              <div className="font-mono text-lg font-bold text-[#7ae6db] tabular-nums mt-0.5">
                {drawPct.toFixed(1)}% hòa
              </div>
              <div className="text-[11px] text-[#b7afa4] tabular-nums">
                T {avgWhiteAcc.toFixed(1)}% · Đ {avgBlackAcc.toFixed(1)}% ({formatNumber(stats.draws)}h)
              </div>
            </div>

            <div className="rounded-xl bg-[#1c1916] border border-white/[0.08] p-3">
              <div className="text-[11px] text-[#9c9489]">Độ sâu / Tổn thất TB</div>
              <div className="font-mono text-lg font-bold text-[#f6f2eb] tabular-nums mt-0.5">
                d{avgDepth.toFixed(1)} / {resolvedConfig.effectiveMaxDepth}
              </div>
              <div className="text-[11px] text-[#b7afa4] tabular-nums">
                Sai số: {avgEvalLoss.toFixed(2)} tốt/nước
              </div>
            </div>
          </div>

          {/* 14-Bot Solo Arena Leaderboard */}
          <section className="rounded-xl bg-[#171411] border border-[#e8c16d]/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#e8c16d]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[#f6f2eb]">
                  Bảng xếp hạng 14 Bot Solo ngẫu nhiên (Thường · Đảo 1 · Đảo 2)
                </span>
              </div>
              <span className="font-mono text-[10px] text-[#9c9489] tabular-nums">
                {ALL_ARENA_BOTS.length} đấu sĩ · Thử thách 1v1 ngẫu nhiên
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-60 overflow-y-auto board-scroll pr-0.5">
              {sortedBotRecords.map((bot, idx) => {
                const played = bot.wins + bot.losses + bot.draws;
                const winRate = played > 0 ? (bot.wins / played) * 100 : 0;
                return (
                  <div
                    key={bot.id}
                    className="rounded-lg bg-[#141210] border border-white/[0.06] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px] tabular-nums"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-[#9c9489] w-5 shrink-0">
                        #{idx + 1}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-semibold shrink-0 ${categoryBadgeStyle(
                          bot.category
                        )}`}
                      >
                        {formatCategoryLabel(bot.category)}
                      </span>
                      <span className="font-semibold text-[#f6f2eb] truncate" title={bot.name}>
                        {bot.shortName}
                      </span>
                      <span className="font-mono text-[10px] text-[#8e867c] shrink-0">
                        {bot.elo}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 font-mono text-[10px]">
                      <span className="text-[#7ae6db]">{bot.wins}T</span>
                      <span className="text-[#f6b1a7]">{bot.losses}B</span>
                      <span className="text-[#9c9489]">{bot.draws}H</span>
                      <span className="text-[#e8c16d] font-bold w-10 text-right">
                        {played > 0 ? `${winRate.toFixed(0)}%` : '--'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Learned Boss Intelligence Card */}
          <section className="rounded-xl bg-[#191523] border border-[#c084fc]/35 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-[#d8b4fe]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[#f3e8ff]">
                  Trí khôn Bot Tự Học (từ mọi trận solo đã phân tích)
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = saveLearnedModel({
                      ...learnedModelRef.current,
                      enabled: !learnedModelRef.current.enabled,
                    });
                    learnedModelRef.current = next;
                    setLearnedModel(next);
                  }}
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                    learnedModel.enabled
                      ? 'bg-[#1cb3a5]/22 border-[#2ad4c0]/50 text-[#7ae6db]'
                      : 'bg-white/[0.05] border-white/[0.12] text-[#9c9489]'
                  }`}
                >
                  {learnedModel.enabled ? 'Đang áp dụng vào Bot' : 'Đang tắt'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = resetLearnedModel();
                    learnedModelRef.current = next;
                    setLearnedModel(next);
                  }}
                  className="px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] text-[#c7bfb4] cursor-pointer"
                >
                  Đặt lại trí khôn
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Ván đã học</span>
                <span className="font-mono font-semibold text-[#f6f2eb]">
                  {formatNumber(learnedModel.gamesAnalyzed)} ván ({formatNumber(learnedModel.movesAnalyzed)}n)
                </span>
              </div>
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Mẫu nước đã nhớ</span>
                <span className="font-mono font-semibold text-[#7ae6db]">
                  +{Object.keys(learnedModel.bestMovePatterns).length} tốt · -
                  {Object.keys(learnedModel.avoidMovePatterns).length} tránh
                </span>
              </div>
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Hệ số Thôi Miên / Tấn công</span>
                <span className="font-mono font-semibold text-[#d8b4fe]">
                  ×{learnedModel.tunedWeights.hypnotistTargetValueWeight.toFixed(2)} / ×
                  {learnedModel.tunedWeights.kingAttackWeight.toFixed(2)}
                </span>
              </div>
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Hệ số Trung tâm / Né sai</span>
                <span className="font-mono font-semibold text-[#e8c16d]">
                  ×{learnedModel.tunedWeights.centerPressureWeight.toFixed(2)} / ×
                  {learnedModel.tunedWeights.mistakeAvoidanceWeight.toFixed(2)}
                </span>
              </div>
            </div>
          </section>

          {/* Saved Full Game & Position Archive Card */}
          <section className="rounded-xl bg-[#141918] border border-[#2ad4c0]/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#7ae6db]" aria-hidden="true" />
                <span className="text-xs font-semibold text-[#e6fffc]">
                  Kho lưu toàn bộ ván &amp; thế cờ (tự đối chiếu mỗi khi người chơi thắng)
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  void clearPositionArchive().then((empty) => setArchiveStats(empty));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-[#e06c5c]/20 border border-white/[0.1] hover:border-[#e06c5c]/45 text-[11px] text-[#c7bfb4] hover:text-[#f6b1a7] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                Xóa kho đối chiếu
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Tổng ván đã lưu</span>
                <span className="font-mono font-semibold text-[#f6f2eb]">
                  {formatNumber(archiveStats.totalGames)} ván
                </span>
              </div>
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Ván người chơi</span>
                <span className="font-mono font-semibold text-[#7ae6db]">
                  {formatNumber(archiveStats.playerGames)} ván
                </span>
              </div>
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Ván Boss Lab</span>
                <span className="font-mono font-semibold text-[#d8b4fe]">
                  {formatNumber(archiveStats.bossLabGames)} ván
                </span>
              </div>
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-2.5 py-1.5">
                <span className="text-[#9c9489] block text-[10px]">Thế cờ duy nhất</span>
                <span className="font-mono font-semibold text-[#e8c16d]">
                  {formatNumber(archiveStats.uniquePositions)} thế
                </span>
              </div>
            </div>
          </section>

          {/* Aggregated Move Grade Breakdown across all analyzed games */}
          <section className="rounded-xl bg-[#1c1916] border border-white/[0.08] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#f6f2eb]">
                <BarChart3 className="w-3.5 h-3.5 text-[#d8b4fe]" aria-hidden="true" />
                <span>Tổng hợp chất lượng nước đi (mọi ván đã phân tích)</span>
              </div>
              <span className="font-mono text-[10px] text-[#9c9489] tabular-nums">
                Trắng / Đen
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {DISPLAY_GRADES.map((grade) => {
                const meta = MOVE_GRADE_META[grade];
                const wCount = stats.whiteGrades[grade] ?? 0;
                const bCount = stats.blackGrades[grade] ?? 0;
                return (
                  <div
                    key={grade}
                    className={`rounded-lg border px-2.5 py-1.5 ${meta.bgClass} ${meta.borderClass}`}
                  >
                    <div className={`text-[11px] font-semibold ${meta.colorClass} truncate`}>
                      {meta.symbol} {meta.label}
                    </div>
                    <div className="font-mono text-xs text-[#f6f2eb] tabular-nums mt-0.5">
                      {formatNumber(wCount)} <span className="text-[#8e867c]">/</span>{' '}
                      {formatNumber(bCount)}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Brilliant Moves (!!) Showcase */}
          <section className="rounded-xl bg-[#131b1a] border border-[#2ad4c0]/35 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#1cb3a5]/20 border border-[#2ad4c0]/45 p-0.5 flex items-center justify-center shrink-0">
                  <MoveGradeBadge grade="brilliant" />
                </span>
                <div>
                  <h3 className="text-xs font-semibold text-[#e6fffc]">
                    Nước đi Thiên tài (!!) Bot vừa tung ra
                  </h3>
                  <p className="text-[10px] text-[#9edbd5] tabular-nums">
                    Tổng {formatNumber(totalBrilliantFound)} nước (!!) · Lưu xem chi tiết{' '}
                    {brilliantMoments.length} nước gần nhất
                  </p>
                </div>
              </div>

              {activeBrilliant && (
                <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                  <button
                    type="button"
                    onClick={() => setBrilliantBoardStage('before')}
                    className={`px-2 py-1 rounded border font-medium cursor-pointer transition-colors ${
                      brilliantBoardStage === 'before'
                        ? 'bg-[#2ad4c0]/25 border-[#2ad4c0] text-[#e6fffc]'
                        : 'bg-white/[0.04] border-white/[0.1] text-[#b7afa4] hover:bg-white/[0.08]'
                    }`}
                  >
                    Trước khi đi
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrilliantBoardStage('after')}
                    className={`px-2 py-1 rounded border font-medium cursor-pointer transition-colors ${
                      brilliantBoardStage === 'after'
                        ? 'bg-[#2ad4c0]/25 border-[#2ad4c0] text-[#e6fffc]'
                        : 'bg-white/[0.04] border-white/[0.1] text-[#b7afa4] hover:bg-white/[0.08]'
                    }`}
                  >
                    Sau nước !!
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrilliantFullBoard((v) => !v)}
                    className="px-2 py-1 rounded border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.09] text-[#d8d0c5] font-medium cursor-pointer"
                  >
                    {brilliantFullBoard ? 'Cận cảnh khu vực' : 'Toàn bàn 8×20'}
                  </button>
                </div>
              )}
            </div>

            {brilliantMoments.length === 0 ? (
              <div className="rounded-lg bg-[#141210] border border-white/[0.07] px-3 py-4 text-xs text-[#9c9489]">
                Chưa phát hiện nước đi Thiên tài (!!) nào trong phiên này. Hãy bấm Start để máy phân tích các ván — mỗi khi Bot tung đòn thí quân hoặc chiến thuật sắc bén đạt chuẩn <span className="text-[#2ad4c0] font-semibold">!!</span>, thế cờ và diễn biến sẽ hiện ngay tại đây.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                {/* List of Brilliant Moves */}
                <div className="md:col-span-6 space-y-1.5 max-h-80 overflow-y-auto board-scroll pr-1">
                  {brilliantMoments.map((m) => {
                    const isSelected = activeBrilliant?.id === m.id;
                    const moverBot = m.actor === 'white' ? m.whiteBotShort : m.blackBotShort;
                    const oppBot = m.actor === 'white' ? m.blackBotShort : m.whiteBotShort;
                    const actorScore = m.actor === 'white' ? m.evalAfterWhite : -m.evalAfterWhite;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedBrilliantId(m.id);
                          setBrilliantBoardStage('after');
                        }}
                        className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                          isSelected
                            ? 'bg-[#1cb3a5]/20 border-[#2ad4c0] text-[#ffffff]'
                            : 'bg-[#141210] border-white/[0.07] hover:bg-white/[0.04] text-[#e3dcd2]'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                            <span className="px-1.5 py-0.5 rounded bg-[#1cb3a5]/25 border border-[#2ad4c0]/50 font-mono font-bold text-[#2ad4c0] text-[10px]">
                              !!
                            </span>
                            <span className="font-semibold text-[#f6f2eb] truncate">
                              {moverBot} ({m.actor === 'white' ? 'Trắng' : 'Đen'})
                            </span>
                            <span className="text-[#8e867c]">vs {oppBot}</span>
                          </div>
                          <div className="text-[11px] font-mono text-[#9edbd5] tabular-nums">
                            {formatPieceNameVi(m.pieceType)} {m.from}→{m.to}
                            {m.capturedType ? ` ×${formatPieceNameVi(m.capturedType)}` : ''}
                            {m.promotion ? `=${formatPieceNameVi(m.promotion)}` : ''}
                            <span className="text-[#8e867c]">
                              {' '}
                              · Ván #{m.gameNumber} (Nước {m.moveNumber})
                            </span>
                          </div>
                        </div>

                        <div className="text-right shrink-0 font-mono text-[10px] tabular-nums">
                          <div className="font-semibold text-[#7ae6db]">
                            {actorScore >= 0 ? '+' : ''}
                            {actorScore.toFixed(1)}
                          </div>
                          <div className="text-[#8e867c]">d{m.searchDepth}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Brilliant Move Visual Board + Explanation */}
                {activeBrilliant && brilliantBoardView && (
                  <div className="md:col-span-6 rounded-lg bg-[#141210] border border-white/[0.08] p-3 flex flex-col sm:flex-row gap-3 items-center sm:items-start">
                    <div className="shrink-0 flex flex-col items-center gap-1">
                      <div
                        data-board-theme="walnut"
                        className={`board-frame relative rounded-md border p-0.5 shadow-inner select-none ${BOARD_THEMES.walnut.frameClass}`}
                        style={{
                          width: brilliantFullBoard ? 136 : 196,
                        }}
                      >
                        <div
                          className="board-inlay relative w-full rounded-[3px] overflow-hidden border grid grid-cols-8"
                          style={{
                            aspectRatio: `${brilliantBoardView.files.length} / ${brilliantBoardView.ranks.length}`,
                            gridTemplateRows: `repeat(${brilliantBoardView.ranks.length}, minmax(0, 1fr))`,
                          }}
                        >
                          {brilliantBoardView.ranks.map((rank) =>
                            brilliantBoardView.files.map((file, fileIdx) => {
                              const coord = `${file}${rank}`;
                              const fileIndexGlobal = FILES.indexOf(file as (typeof FILES)[number]);
                              const isLight = isLightSquare(fileIndexGlobal, rank);
                              const piece = brilliantBoardView.board[coord];
                              const isFrom = coord === activeBrilliant.from;
                              const isTo = coord === activeBrilliant.to;

                              return (
                                <div
                                  key={coord}
                                  className={`relative flex items-center justify-center ${
                                    isLight ? 'board-sq-light' : 'board-sq-dark'
                                  } ${BOARD_THEMES.walnut.surfaceClass} ${
                                    isTo
                                      ? 'ring-2 ring-inset ring-[#2ad4c0] bg-[#1cb3a5]/30'
                                      : isFrom
                                        ? 'ring-1 ring-inset ring-[#e8c16d] bg-[#e8c16d]/20'
                                        : ''
                                  }`}
                                >
                                  {fileIdx === 0 && (
                                    <span
                                      className={`absolute top-[1px] left-[2px] text-[7px] font-mono pointer-events-none leading-none tabular-nums ${
                                        isLight ? 'board-coord-on-light' : 'board-coord-on-dark'
                                      }`}
                                    >
                                      {rank}
                                    </span>
                                  )}
                                  {piece && (
                                    <div className="w-[84%] h-[84%] flex items-center justify-center">
                                      <ChessPiece type={piece.type} color={piece.color} />
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}

                          {brilliantBoardView.arrowCoords && (
                            <svg
                              viewBox="0 0 100 100"
                              preserveAspectRatio="none"
                              className="absolute inset-0 w-full h-full pointer-events-none z-10"
                            >
                              <defs>
                                <marker
                                  id="lab-brilliant-arrow"
                                  markerWidth="4"
                                  markerHeight="4"
                                  refX="3.1"
                                  refY="2"
                                  orient="auto"
                                >
                                  <polygon points="0 0, 4 2, 0 4" fill="#2ad4c0" fillOpacity="0.92" />
                                </marker>
                              </defs>
                              <line
                                x1={brilliantBoardView.arrowCoords.x1}
                                y1={brilliantBoardView.arrowCoords.y1}
                                x2={brilliantBoardView.arrowCoords.x2}
                                y2={brilliantBoardView.arrowCoords.y2}
                                stroke="#2ad4c0"
                                strokeWidth="1.65"
                                strokeOpacity="0.88"
                                strokeLinecap="round"
                                markerEnd="url(#lab-brilliant-arrow)"
                              />
                            </svg>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono text-[#8e867c] tabular-nums">
                        {brilliantBoardStage === 'before' ? 'Thế cờ trước nước đi' : 'Sau nước !!'} · Hàng{' '}
                        {brilliantBoardView.minRank}–{brilliantBoardView.maxRank}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 space-y-2 text-[11px]">
                      <div>
                        <div className="font-semibold text-[#e6fffc]">
                          {activeBrilliant.actor === 'white'
                            ? activeBrilliant.whiteBotShort
                            : activeBrilliant.blackBotShort}{' '}
                          ({activeBrilliant.actor === 'white' ? 'Trắng' : 'Đen'}) ·{' '}
                          <span className="font-mono text-[#2ad4c0]">
                            {activeBrilliant.from}→{activeBrilliant.to}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#9c9489] mt-0.5 tabular-nums">
                          {activeBrilliant.whiteBotShort} (T) vs {activeBrilliant.blackBotShort} (Đ) · Ván #
                          {activeBrilliant.gameNumber} · Nước {activeBrilliant.moveNumber}
                        </div>
                      </div>

                      <p className="text-[#d8d0c5] leading-relaxed bg-white/[0.03] border border-white/[0.06] rounded-md p-2">
                        {activeBrilliant.explanation}
                      </p>

                      {activeBrilliant.pvLine.length > 0 && (
                        <div className="space-y-0.5">
                          <div className="text-[10px] text-[#9edbd5] font-medium">
                            Biến tiếp theo hay nhất (PV):
                          </div>
                          <div className="font-mono text-[10px] text-[#e3dcd2] bg-[#181512] border border-white/[0.06] rounded px-2 py-1.5 break-words">
                            {activeBrilliant.pvLine.map((pm) => formatAnalysisMove(pm)).join(' · ')}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Latest full-game MultiPV 3 + worst move */}
            <section className="rounded-xl bg-[#1c1916] border border-[#2ad4c0]/28 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#7ae6db]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Phân tích MultiPV {resolvedConfig.effectiveMultiPv} (ván vừa xong)</span>
                </div>
                {latestGame && (
                  <span className="font-mono text-[10px] text-[#b7afa4] tabular-nums">
                    Ván #{latestGame.gameNumber} · {latestGame.analyzedMoves}n
                  </span>
                )}
              </div>

              {!latestGame ? (
                <p className="text-xs text-[#8e867c] py-3">
                  Bấm Start để máy cho 14 con Bot đấu đủ 100 ván rồi phân tích từng nước &amp; lưu vào kho đối chiếu.
                </p>
              ) : (
                <div className="space-y-2">
                  {latestGame.whiteBotShort && latestGame.blackBotShort && (
                    <div className="text-[11px] font-medium text-[#e9d5ff]">
                      {latestGame.whiteBotShort} (Trắng) vs {latestGame.blackBotShort} (Đen)
                    </div>
                  )}
                  <div className="text-[11px] text-[#a8a096] tabular-nums">
                    Chính xác ván này:{' '}
                    <span className="font-mono text-[#7ae6db]">
                      Trắng {latestGame.whiteAccuracy.toFixed(1)}%
                    </span>{' '}
                    ·{' '}
                    <span className="font-mono text-[#d8b4fe]">
                      Đen {latestGame.blackAccuracy.toFixed(1)}%
                    </span>
                  </div>

                  {latestGame.highlightMultiPv && (
                    <div className="space-y-1">
                      <div className="text-[10px] text-[#9c9489]">
                        Thế cờ tiêu biểu ({latestGame.highlightMultiPv.actor === 'white' ? 'Trắng' : 'Đen'} · Sâu{' '}
                        {latestGame.highlightMultiPv.depth}/{resolvedConfig.effectiveMaxDepth})
                      </div>
                      {latestGame.highlightMultiPv.lines.map((line) => (
                        <div
                          key={line.rank}
                          className="rounded-lg bg-[#141210] border border-white/[0.08] px-2.5 py-1.5 text-[11px] flex items-start gap-2"
                        >
                          <span className="font-mono font-bold text-[#d8b4fe] shrink-0">
                            #{line.rank}
                          </span>
                          <span className="font-mono font-semibold text-[#7ae6db] shrink-0 tabular-nums">
                            {formatScore(line.score, line.givesMate)}
                          </span>
                          <span className="font-mono text-[#e3dcd2] break-words">
                            {line.pvLine.map((m) => formatAnalysisMove(m)).join(' · ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {latestGame.worstMove && latestGame.worstMove.evalLoss > 0 && (
                    <div className="rounded-lg bg-[#9c1616]/18 border border-[#c92a2a]/40 px-2.5 py-2 text-[11px] text-[#f8d0d0]">
                      <div className="font-semibold">
                        Sai số lớn nhất ({latestGame.worstMove.actor === 'white' ? 'Trắng' : 'Đen'}{' '}
                        {latestGame.worstMove.from}→{latestGame.worstMove.to}: -
                        {latestGame.worstMove.evalLoss.toFixed(2)})
                      </div>
                      <p className="text-[10px] text-[#e7bdbd] mt-0.5 leading-snug">
                        {latestGame.worstMove.explanation}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Recent analyzed games */}
            <section className="rounded-xl bg-[#1c1916] border border-[#c084fc]/28 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <Swords className="w-3.5 h-3.5 text-[#d8b4fe]" aria-hidden="true" />
                  <span className="font-semibold text-[#e9d5ff]">
                    Các cặp solo vừa phân tích ({recentGames.length})
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#b7afa4] tabular-nums">
                  {stats.completed > 0
                    ? `${(stats.totalSniperShots / stats.completed).toFixed(1)}bt · ${(stats.totalHypnosisCasts / stats.completed).toFixed(1)}tm/ván`
                    : '0.0bt · 0.0tm/ván'}
                </span>
              </div>

              <div className="space-y-1 max-h-48 overflow-y-auto board-scroll">
                {recentGames.length === 0 ? (
                  <p className="text-xs text-[#8e867c] py-2">
                    Chưa có ván nào phân tích xong (đợt đầu sẽ xuất hiện sau khi đấu đủ {WAVE_BATCH_SIZE} ván).
                  </p>
                ) : (
                  recentGames.map((g) => {
                    const winnerShort =
                      g.winner === 'white'
                        ? g.whiteBotShort
                        : g.winner === 'black'
                          ? g.blackBotShort
                          : null;
                    return (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 text-[11px] px-2 py-1.5 rounded bg-[#141210] border border-white/[0.05] tabular-nums"
                      >
                        <span className="font-mono text-[#c7bfb4] truncate">
                          #{g.id} {g.whiteBotShort} <span className="text-[#8e867c]">vs</span>{' '}
                          {g.blackBotShort}
                        </span>
                        <span
                          className={`font-semibold shrink-0 ${
                            g.winner === 'white'
                              ? 'text-[#e8c16d]'
                              : g.winner === 'black'
                                ? 'text-[#d8b4fe]'
                                : 'text-[#7ae6db]'
                          }`}
                        >
                          {winnerShort
                            ? `${winnerShort} thắng (${formatReason(g.reason)})`
                            : `Hòa (${formatReason(g.reason)})`}
                        </span>
                        <span className="font-mono text-[#9c9489] shrink-0">
                          {g.moves}n · {g.sniperShots}bt · {g.hypnosisCasts}tm
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
