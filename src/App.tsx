import { Suspense, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Award,
  Clock,
  Download,
  Eye,
  Flag,
  HelpCircle,
  History,
  Maximize2,
  Minimize2,
  Puzzle,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  ChessBoard,
  type ScrollTarget,
  type VisibleRankRange,
} from './components/ChessBoard';
import { LiveMiniBoard } from './components/LiveMiniBoard';
import { type BoardArrow } from './components/BoardArrows';
import { PuzzlePanel, resetPuzzleProgress } from './components/PuzzlePanel';
import { SummonPanel } from './components/SummonPanel';
import { LobbyScreen } from './components/LobbyScreen';
import { MatchDialogs } from './components/MatchDialogs';
import {
  getSafeCurrentUid,
  isBoardThemeAllowed,
  isValidBoardThemeId,
  loadInitialBoardTheme,
  loadInitialPieceSet,
  saveBoardThemeToStorage,
  savePieceSetToStorage,
} from './themeStorage';
import {
  deleteBrilliantMatch,
  deleteMemorableMatch,
  loadLocalBrilliantMatches,
  loadLocalMemorableMatches,
  updateMemorableMatchMeta,
  upsertBrilliantMatch,
  upsertMemorableMatch,
  type BrilliantMatchEntry,
  type MemorableMatchEntry,
} from './matchCollections';
import {
  BRILLIANT_DARK_FRAME_THRESHOLD,
  BRILLIANT_MASTER_FRAME_THRESHOLD,
  countTotalBrilliantMoves,
  getAchievementDefinition,
  hasPlayedThreePawnDefense,
  isSmotheredCheckmate,
  loadLocalAchievements,
  loadLocalBrilliantMoves,
  loadLocalGeniusDarkExpanded,
  mergeAchievementsMaps,
  mergeBrilliantMovesMaps,
  parseAchievementsMap,
  parseBrilliantMovesMap,
  recordMatchBrilliantMoves,
  sanitizeBrilliantMatchKey,
  saveLocalAchievements,
  saveLocalBrilliantMoves,
  saveLocalGeniusDarkExpanded,
  type AchievementId,
  type AchievementProgressMap,
  type BrilliantMovesByMatch,
} from './achievements';
import type { MatchAnalysisReport } from './analysisEngine';
import { PieceSetContext } from './PieceSetContext';
import { auth, rtdb } from './firebase';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ref,
  set,
  update,
  onValue,
  increment as rtdbIncrement,
  type Unsubscribe,
} from 'firebase/database';
import {
  ensureUserProfileInRtdb,
  isAdminAccount,
  parsePlayerEntry,
  type FriendRequestEntry,
  type PlayerDirectoryEntry,
} from './friendsService';

import {
  HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
  HYPNOTIST_CONTROL_DURATION_MS,
  HYPNOTIST_COOLDOWN_MS,
  INITIAL_PIECES,
  MAX_WORKER_PAWNS,
  MOVE_COOLDOWN_MS,
  PIECE_LABELS,
  SNIPER_SHOT_COOLDOWN_MS,
  SUMMON_COSTS,
  SUMMON_GROUPS,
  applyHypnotize,
  applyMainBoardMove,
  applySniperShot,
  canSummonAt,
  countHypnotistPieces,
  countPiecesByColor,
  countSniperPieces,
  countWorkerPawns,
  findMainKingSquare,
  getHypnotistTargets,
  getMainBoardEndState,
  getMainBoardLegalMoves,
  getSniperShotTargets,
  isMainKingInCheck,
  isMainPawnPromotionMove,
  type BoardPiecesMap,
  type BoardThemeId,
  type CoordinateMode,
  type MainBoardMove,
  type Orientation,
  type PieceColor,
  type PieceSetId,
  type PromotionPieceType,
  type SummonablePieceType,
} from './boardConfig';
import { ChessPiece } from './components/ChessPiece';
import {
  boardSignature,
  chooseBotHypnotistCast,
  chooseBotMove,
  chooseBotSniperShot,
  chooseBotSummon,
  chooseHypnotizedAutoMove,
  formatMoveNotation,
  getBotConfig,
  pickBotPuzzleTask,
  rollBotLessonPlan,
  type BotDifficultyId,
  type BotLessonPlan,
} from './botEngine';
import {
  canUseSpecialWorldPiece,
  consumeWorldAttempt,
  getEffectiveEquippedSpecialPieces,
  isWorldStageUnlocked,
  loadLocalWorldProgress,
  loadWorldProgressFromRtdb,
  markWorldStageCleared,
  saveLocalWorldProgress,
  saveWorldProgressToRtdb,
  toggleEquipSpecialPiece,
  type SpecialWorldPieceId,
  type WorldProgress,
  type WorldStageConfig,
} from './worldMode';
import { DIFFICULTY_LABELS, type PuzzleDifficulty } from './chessEngine';
import {
  clearMatchHistory,
  cloneBoard,
  deleteMatchRecord,
  loadMatchHistory,
  saveMatchRecord,
  type MatchMode,
  type MatchRecord,
  type MatchResult,
  type ReplayFrame,
} from './matchHistory';
import { archiveMatchRecord } from './positionArchive';
import { playWoodTap } from './sound';
import {
  advanceLobbySimulation,
  createInitialLobbySimState,
  type LobbySimState,
} from './lobbySimulation';

import { lazyWithRetry } from './lazyWithRetry';

const PlayModeModal = lazyWithRetry(() =>
  import('./components/PlayModeModal').then((m) => ({ default: m.PlayModeModal }))
);
const MatchHistoryModal = lazyWithRetry(() =>
  import('./components/MatchHistoryModal').then((m) => ({ default: m.MatchHistoryModal }))
);
const AuthProfileModal = lazyWithRetry(() =>
  import('./components/AuthProfileModal').then((m) => ({ default: m.AuthProfileModal }))
);
const AddFriendModal = lazyWithRetry(() =>
  import('./components/AddFriendModal').then((m) => ({ default: m.AddFriendModal }))
);
const FriendDetailModal = lazyWithRetry(() =>
  import('./components/FriendDetailModal').then((m) => ({ default: m.FriendDetailModal }))
);
const SettingsModal = lazyWithRetry(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal }))
);
const BoardThemeModal = lazyWithRetry(() =>
  import('./components/BoardThemeModal').then((m) => ({ default: m.BoardThemeModal }))
);
const StudyModal = lazyWithRetry(() =>
  import('./components/StudyModal').then((m) => ({ default: m.StudyModal }))
);
const AchievementsModal = lazyWithRetry(() =>
  import('./components/AchievementsModal').then((m) => ({ default: m.AchievementsModal }))
);
const BrilliantMatchesModal = lazyWithRetry(() =>
  import('./components/BrilliantMatchesModal').then((m) => ({ default: m.BrilliantMatchesModal }))
);
const MemorableMatchesModal = lazyWithRetry(() =>
  import('./components/MemorableMatchesModal').then((m) => ({ default: m.MemorableMatchesModal }))
);
const HowToPlayModal = lazyWithRetry(() =>
  import('./components/HowToPlayModal').then((m) => ({ default: m.HowToPlayModal }))
);
const WorldModal = lazyWithRetry(() =>
  import('./components/WorldModal').then((m) => ({ default: m.WorldModal }))
);
const EquipModal = lazyWithRetry(() =>
  import('./components/EquipModal').then((m) => ({ default: m.EquipModal }))
);
const AnalysisLabModal = lazyWithRetry(() =>
  import('./components/AnalysisLabModal').then((m) => ({ default: m.AnalysisLabModal }))
);
const InstallAppModal = lazyWithRetry(() =>
  import('./components/InstallAppModal').then((m) => ({ default: m.InstallAppModal }))
);

type ScreenState = 'lobby' | 'playing';

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('lobby');
  const [themeId, setThemeId] = useState<BoardThemeId>(loadInitialBoardTheme);
  const [pieceSetId, setPieceSetId] = useState<PieceSetId>(loadInitialPieceSet);
  const [showBoardThemeModal, setShowBoardThemeModal] = useState<boolean>(false);
  const [orientation, setOrientation] = useState<Orientation>('white');
  const [coordinateMode, setCoordinateMode] = useState<CoordinateMode>('outer');
  const [pieces, setPieces] = useState<BoardPiecesMap>(INITIAL_PIECES);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [hoveredSquare, setHoveredSquare] = useState<string | null>(null);
  const [markedSquares, setMarkedSquares] = useState<Set<string>>(() => new Set());
  const [arrows, setArrows] = useState<BoardArrow[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [showCenterGuide, setShowCenterGuide] = useState<boolean>(false);
  const [showLineGuides, setShowLineGuides] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [visibleRange, setVisibleRange] = useState<VisibleRankRange>({ low: 1, high: 8 });
  const [scrollTarget, setScrollTarget] = useState<ScrollTarget | null>(null);

  // Puzzle points (total solved vs remaining points to spend summoning)
  const [solvedCount, setSolvedCount] = useState<number>(0);
  const [availablePoints, setAvailablePoints] = useState<number>(0);
  const [sessionKey, setSessionKey] = useState<number>(0);

  // Game mode, bot & modals
  const [matchMode, setMatchMode] = useState<MatchMode>('bot');
  const [botDifficulty, setBotDifficulty] = useState<BotDifficultyId>('easy');
  const [showPlayModal, setShowPlayModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showAddFriendModal, setShowAddFriendModal] = useState<boolean>(false);
  const [addFriendInitialTab, setAddFriendInitialTab] = useState<'search' | 'requests'>('search');
  const [selectedFriendUid, setSelectedFriendUid] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [showStudyModal, setShowStudyModal] = useState<boolean>(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState<boolean>(false);
  const [showBrilliantModal, setShowBrilliantModal] = useState<boolean>(false);
  const [showMemorableModal, setShowMemorableModal] = useState<boolean>(false);
  const [showWorldModal, setShowWorldModal] = useState<boolean>(false);
  const [showEquipModal, setShowEquipModal] = useState<boolean>(false);
  const [showAdminLabModal, setShowAdminLabModal] = useState<boolean>(false);
  const [showInstallAppModal, setShowInstallAppModal] = useState<boolean>(false);
  const [worldProgress, setWorldProgress] = useState<WorldProgress>(() =>
    loadLocalWorldProgress(getSafeCurrentUid())
  );
  const worldProgressRef = useRef<WorldProgress>(worldProgress);
  const [activeWorldStage, setActiveWorldStage] = useState<WorldStageConfig | null>(null);
  const activeWorldStageRef = useRef<WorldStageConfig | null>(null);
  const [sniperCooldowns, setSniperCooldowns] = useState<Record<string, number>>({});
  const sniperCooldownsRef = useRef<Record<string, number>>({});
  const [sniperShotFx, setSniperShotFx] = useState<{
    from: string;
    to: string;
    color: PieceColor;
    nonce: number;
  } | null>(null);
  const sniperShotNonceRef = useRef<number>(1);
  const sniperShotTimerRef = useRef<number | null>(null);
  const [hypnotistCooldowns, setHypnotistCooldowns] = useState<Record<string, number>>({});
  const hypnotistCooldownsRef = useRef<Record<string, number>>({});
  const [hypnotizedPieces, setHypnotizedPieces] = useState<
    Record<
      string,
      {
        originalColor: PieceColor;
        controllerColor: PieceColor;
        expiresAt: number;
        nextAutoMoveAt: number;
      }
    >
  >({});
  const hypnotizedPiecesRef = useRef<
    Record<
      string,
      {
        originalColor: PieceColor;
        controllerColor: PieceColor;
        expiresAt: number;
        nextAutoMoveAt: number;
      }
    >
  >({});
  const [hypnotistCastFx, setHypnotistCastFx] = useState<{
    from: string;
    to: string;
    color: PieceColor;
    nonce: number;
  } | null>(null);
  const hypnotistCastNonceRef = useRef<number>(1);
  const hypnotistCastTimerRef = useRef<number | null>(null);
  const [brilliantMatches, setBrilliantMatches] = useState<BrilliantMatchEntry[]>(() =>
    loadLocalBrilliantMatches(getSafeCurrentUid())
  );
  const brilliantMatchesRef = useRef<BrilliantMatchEntry[]>(brilliantMatches);
  const [memorableMatches, setMemorableMatches] = useState<MemorableMatchEntry[]>(() =>
    loadLocalMemorableMatches(getSafeCurrentUid())
  );
  const memorableMatchesRef = useRef<MemorableMatchEntry[]>(memorableMatches);
  const [extraReplayRecord, setExtraReplayRecord] = useState<MatchRecord | null>(null);
  const [achievements, setAchievements] = useState<AchievementProgressMap>(() =>
    loadLocalAchievements(getSafeCurrentUid())
  );
  const achievementsRef = useRef<AchievementProgressMap>(achievements);
  const [brilliantByMatch, setBrilliantByMatch] = useState<BrilliantMovesByMatch>(() =>
    loadLocalBrilliantMoves(getSafeCurrentUid())
  );
  const brilliantByMatchRef = useRef<BrilliantMovesByMatch>(brilliantByMatch);
  const [geniusDarkExpanded, setGeniusDarkExpanded] = useState<boolean>(() =>
    loadLocalGeniusDarkExpanded(getSafeCurrentUid())
  );
  const [achievementToast, setAchievementToast] = useState<{
    id: AchievementId;
    title: string;
    subtitle?: string;
  } | null>(null);
  const achievementToastTimerRef = useRef<number | null>(null);
  const [activeStudyOpening, setActiveStudyOpening] = useState<string | null>(null);
  const [mobileMode, setMobileMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('chess-legacy-mobile-mode') === '1';
    } catch {
      return false;
    }
  });
  const [mobilePlayTab, setMobilePlayTab] = useState<'puzzle' | 'summon' | 'opponent' | 'menu'>('puzzle');
  const [mobileLobbyTab, setMobileLobbyTab] = useState<'friends' | 'customize' | 'info'>('friends');
  const [mobileBoardExpanded, setMobileBoardExpanded] = useState<boolean>(false);
  const [historyInitialId, setHistoryInitialId] = useState<string | null>(null);
  const [historyAutoAnalyze, setHistoryAutoAnalyze] = useState<boolean>(false);
  const [showExitConfirm, setShowExitConfirm] = useState<boolean>(false);
  const [showResignConfirm, setShowResignConfirm] = useState<boolean>(false);
  const [showDrawConfirm, setShowDrawConfirm] = useState<boolean>(false);
  const [historyRecords, setHistoryRecords] = useState<MatchRecord[]>(() => loadMatchHistory());
  const [lobbySim, setLobbySim] = useState<LobbySimState>(() => createInitialLobbySimState());

  const isAnyLobbyModalOpen =
    showPlayModal ||
    showHistoryModal ||
    showStudyModal ||
    showSettingsModal ||
    showAchievementsModal ||
    showBrilliantModal ||
    showMemorableModal ||
    showBoardThemeModal ||
    showHelpModal ||
    showAuthModal ||
    showAddFriendModal ||
    showAdminLabModal ||
    Boolean(selectedFriendUid);

  useEffect(() => {
    if (screen !== 'lobby' || isAnyLobbyModalOpen) return;
    const timer = window.setInterval(() => {
      setLobbySim((prev) => advanceLobbySimulation(prev, 'easy'));
    }, 575);
    return () => window.clearInterval(timer);
  }, [screen, isAnyLobbyModalOpen]);

  const lobbyScrollTarget = useMemo<ScrollTarget>(
    () => ({ zone: lobbySim.focusZone, rank: lobbySim.focusRank, nonce: lobbySim.focusNonce }),
    [lobbySim.focusZone, lobbySim.focusRank, lobbySim.focusNonce]
  );

  // Tài khoản, bạn bè & lời mời kết bạn (Firebase Auth + RTDB)
  const [currentUser, setCurrentUser] = useState<User | null>(() => auth.currentUser);
  const [myRtdbProfile, setMyRtdbProfile] = useState<PlayerDirectoryEntry | null>(null);
  const [friendUids, setFriendUids] = useState<string[]>([]);
  const [friendsList, setFriendsList] = useState<PlayerDirectoryEntry[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestEntry[]>([]);
  const [sentRequestUids, setSentRequestUids] = useState<Set<string>>(() => new Set());

  // Trạng thái chơi trực tuyến (Online Multiplayer via Firebase)
  const [onlineRoomId, setOnlineRoomId] = useState<string | null>(null);
  const [playerOnlineColor, setPlayerOnlineColor] = useState<PieceColor>('white');
  const [onlineOpponentEmail, setOnlineOpponentEmail] = useState<string>('');
  const [opponentDrawOffered, setOpponentDrawOffered] = useState<boolean>(false);
  const lastActionIdRef = useRef<string>('');

  // Summoning & drag-to-summon state
  const [selectedSummon, setSelectedSummon] = useState<SummonablePieceType | null>(null);
  const [dragSummonState, setDragSummonState] = useState<{
    type: SummonablePieceType;
    hoverCoord: string | null;
  } | null>(null);
  const [externalInvalidFlashSq, setExternalInvalidFlashSq] = useState<string | null>(null);
  const invalidFlashTimerRef = useRef<number | null>(null);
  const coordFinderRef = useRef<((clientX: number, clientY: number) => string | null) | null>(null);

  // 2-second move cooldown & bot live HUD state
  const [playerCooldownUntil, setPlayerCooldownUntil] = useState<number>(0);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [botPoints, setBotPoints] = useState<number>(0);
  const [botCooldownUntil, setBotCooldownUntil] = useState<number>(0);
  const [botSolveProgress, setBotSolveProgress] = useState<number>(0);
  const [botIsSolving, setBotIsSolving] = useState<boolean>(true);
  const [botPuzzleDiff, setBotPuzzleDiff] = useState<PuzzleDifficulty>('easy');
  const [botPuzzleReward, setBotPuzzleReward] = useState<number>(1);
  const [activityFeed, setActivityFeed] = useState<
    Array<{ id: number; actor: 'white' | 'black' | 'system'; text: string; timeSec: number }>
  >([]);
  const [gameOverState, setGameOverState] = useState<{
    winner: PieceColor;
    reason: string;
    isDraw?: boolean;
  } | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);

  // Refs for accurate bot loop & match replay recording
  const piecesRef = useRef<BoardPiecesMap>(INITIAL_PIECES);
  const availablePointsRef = useRef<number>(0);
  const solvedCountRef = useRef<number>(0);
  const botPointsRef = useRef<number>(0);
  const botCooldownUntilRef = useRef<number>(0);
  const botSolveStartRef = useRef<number>(0);
  const botNextSolveAtRef = useRef<number>(0);
  const botIsSolvingRef = useRef<boolean>(true);
  const botPuzzleDiffRef = useRef<PuzzleDifficulty>('easy');
  const botPuzzleRewardRef = useRef<number>(1);
  const botActionUntilRef = useRef<number>(0);
  const activityIdRef = useRef<number>(1);
  const matchIdRef = useRef<string>('');
  const matchStartedAtRef = useRef<number>(0);
  const matchSavedRef = useRef<boolean>(false);
  const moveCountRef = useRef<number>(0);
  const whiteSummonsRef = useRef<number>(0);
  const blackSummonsRef = useRef<number>(0);
  const captureCountRef = useRef<number>(0);
  const hadMidgameClashRef = useRef<boolean>(false);
  const framesRef = useRef<ReplayFrame[]>([]);
  const gameOverRef = useRef<boolean>(false);
  const botRecentBoardsRef = useRef<Set<string>>(new Set());
  const botRecentMovesRef = useRef<MainBoardMove[]>([]);
  const botLessonPlanRef = useRef<BotLessonPlan | null>(null);

  useEffect(() => {
    piecesRef.current = pieces;
  }, [pieces]);

  useEffect(() => {
    availablePointsRef.current = availablePoints;
  }, [availablePoints]);

  useEffect(() => {
    solvedCountRef.current = solvedCount;
  }, [solvedCount]);

  useEffect(() => {
    botPointsRef.current = botPoints;
  }, [botPoints]);

  const handleSelectTheme = useCallback((nextId: BoardThemeId) => {
    setThemeId(nextId);
    saveBoardThemeToStorage(nextId);
  }, []);

  useEffect(() => {
    savePieceSetToStorage(pieceSetId);
  }, [pieceSetId]);

  useEffect(() => {
    gameOverRef.current = Boolean(gameOverState);
  }, [gameOverState]);

  useEffect(() => {
    achievementsRef.current = achievements;
  }, [achievements]);

  useEffect(() => {
    brilliantByMatchRef.current = brilliantByMatch;
  }, [brilliantByMatch]);

  const isAdmin = useMemo(
    () =>
      isAdminAccount({
        uid: currentUser?.uid,
        email: currentUser?.email,
        providerEmails: currentUser?.providerData?.map((p) => p?.email),
        role: myRtdbProfile?.role,
      }),
    [currentUser, myRtdbProfile?.role]
  );

  const brilliantMoveCount = useMemo(
    () => countTotalBrilliantMoves(brilliantByMatch),
    [brilliantByMatch]
  );
  const geniusUnlocked = Boolean(achievements.first_brilliant) || brilliantMoveCount >= 1;
  const geniusDarkAvailable =
    geniusUnlocked && brilliantMoveCount >= BRILLIANT_DARK_FRAME_THRESHOLD && geniusDarkExpanded;
  const geniusMasterAvailable =
    geniusUnlocked && brilliantMoveCount >= BRILLIANT_MASTER_FRAME_THRESHOLD;

  // Restore saved board theme once admin privilege / RTDB profile resolves after page reload
  useEffect(() => {
    if (!isAdmin) return;
    try {
      const saved = window.localStorage.getItem('chess-legacy-board-theme');
      if (isValidBoardThemeId(saved)) {
        setThemeId(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [isAdmin]);

  const handleExpandGeniusDark = useCallback(() => {
    const uid = auth.currentUser?.uid || null;
    setGeniusDarkExpanded(true);
    saveLocalGeniusDarkExpanded(true, uid);
  }, []);

  useEffect(() => {
    resetPuzzleProgress();
    return () => {
      if (invalidFlashTimerRef.current !== null) {
        window.clearTimeout(invalidFlashTimerRef.current);
      }
      if (achievementToastTimerRef.current !== null) {
        window.clearTimeout(achievementToastTimerRef.current);
      }
      if (sniperShotTimerRef.current !== null) {
        window.clearTimeout(sniperShotTimerRef.current);
      }
      if (hypnotistCastTimerRef.current !== null) {
        window.clearTimeout(hypnotistCastTimerRef.current);
      }
    };
  }, []);

  // Theo dõi trạng thái đăng nhập và đồng bộ danh sách bạn bè / lời mời theo thời gian thực
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        const local = loadLocalAchievements(user.uid);
        achievementsRef.current = local;
        setAchievements(local);
        const localBrilliant = loadLocalBrilliantMoves(user.uid);
        brilliantByMatchRef.current = localBrilliant;
        setBrilliantByMatch(localBrilliant);
        const localBrilliantList = loadLocalBrilliantMatches(user.uid);
        brilliantMatchesRef.current = localBrilliantList;
        setBrilliantMatches(localBrilliantList);
        const localMemorableList = loadLocalMemorableMatches(user.uid);
        memorableMatchesRef.current = localMemorableList;
        setMemorableMatches(localMemorableList);
        const darkExpanded = loadLocalGeniusDarkExpanded(user.uid);
        setGeniusDarkExpanded(darkExpanded);
        const localWorld = loadLocalWorldProgress(user.uid);
        worldProgressRef.current = localWorld;
        setWorldProgress(localWorld);
        void loadWorldProgressFromRtdb(user.uid).then((merged) => {
          worldProgressRef.current = merged;
          setWorldProgress(merged);
          saveLocalWorldProgress(user.uid, merged);
        });
        ensureUserProfileInRtdb(user);

        try {
          const saved = window.localStorage.getItem('chess-legacy-board-theme');
          const adminUser = isAdminAccount({
            uid: user.uid,
            email: user.email,
            providerEmails: user.providerData?.map((p) => p?.email),
          });
          const totalB = countTotalBrilliantMoves(localBrilliant);
          if (isValidBoardThemeId(saved) && isBoardThemeAllowed(saved, adminUser, local, totalB, darkExpanded)) {
            setThemeId(saved);
          } else {
            setThemeId((prev) =>
              isBoardThemeAllowed(prev, adminUser, local, totalB, darkExpanded) ? prev : 'walnut'
            );
          }
        } catch {
          // ignore storage errors
        }
      } else {
        const guest = loadLocalAchievements(null);
        achievementsRef.current = guest;
        setAchievements(guest);
        const guestBrilliant = loadLocalBrilliantMoves(null);
        brilliantByMatchRef.current = guestBrilliant;
        setBrilliantByMatch(guestBrilliant);
        const guestBrilliantList = loadLocalBrilliantMatches(null);
        brilliantMatchesRef.current = guestBrilliantList;
        setBrilliantMatches(guestBrilliantList);
        const guestMemorableList = loadLocalMemorableMatches(null);
        memorableMatchesRef.current = guestMemorableList;
        setMemorableMatches(guestMemorableList);
        const darkExpanded = loadLocalGeniusDarkExpanded(null);
        setGeniusDarkExpanded(darkExpanded);
        const guestWorld = loadLocalWorldProgress(null);
        worldProgressRef.current = guestWorld;
        setWorldProgress(guestWorld);
        try {
          const totalB = countTotalBrilliantMoves(guestBrilliant);
          setThemeId((prev) =>
            isBoardThemeAllowed(prev, false, guest, totalB, darkExpanded) ? prev : 'walnut'
          );
        } catch {
          // ignore
        }
        setMyRtdbProfile(null);
        setFriendUids([]);
        setFriendsList([]);
        setIncomingRequests([]);
        setSentRequestUids(new Set());
        setShowAddFriendModal(false);
        setSelectedFriendUid(null);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!currentUser) return;

    const uid = currentUser.uid;
    const unsubSelf = onValue(ref(rtdb, `users/${uid}`), (snap) => {
      if (snap.exists()) {
        try {
          const val = snap.val();
          setMyRtdbProfile(parsePlayerEntry(uid, val));
          const remoteAch = parseAchievementsMap(val?.achievements);
          const merged = mergeAchievementsMaps(achievementsRef.current, remoteAch);
          achievementsRef.current = merged;
          setAchievements(merged);
          saveLocalAchievements(merged, uid);

          const remoteBrilliant = parseBrilliantMovesMap(val?.brilliantByMatch);
          const mergedBrilliant = mergeBrilliantMovesMaps(brilliantByMatchRef.current, remoteBrilliant);
          brilliantByMatchRef.current = mergedBrilliant;
          setBrilliantByMatch(mergedBrilliant);
          saveLocalBrilliantMoves(mergedBrilliant, uid);
        } catch (err) {
          console.error('RTDB profile sync error:', err);
        }
      } else {
        setMyRtdbProfile(
          parsePlayerEntry(uid, {
            uid,
            email: currentUser.email || '',
            displayName: currentUser.displayName || 'Kỳ thủ',
          })
        );
      }
    });

    const unsubFriends = onValue(ref(rtdb, `friends/${uid}`), (snap) => {
      if (!snap.exists()) {
        setFriendUids([]);
        return;
      }
      const raw = snap.val();
      if (!raw || typeof raw !== 'object') {
        setFriendUids([]);
        return;
      }
      setFriendUids(Object.keys(raw));
    });

    const unsubIncoming = onValue(ref(rtdb, `friendRequests/${uid}`), (snap) => {
      if (!snap.exists()) {
        setIncomingRequests([]);
        return;
      }
      const raw = snap.val();
      if (!raw || typeof raw !== 'object') {
        setIncomingRequests([]);
        return;
      }
      const list: FriendRequestEntry[] = Object.entries(raw)
        .map(([fromUid, item]: [string, any]) => ({
          fromUid,
          fromName: item?.fromName || 'Kỳ thủ',
          fromEmail: item?.fromEmail || '',
          fromElo: typeof item?.fromElo === 'number' ? item.fromElo : 500,
          createdAt: typeof item?.createdAt === 'number' ? item.createdAt : 0,
        }))
        .sort((a, b) => b.createdAt - a.createdAt);
      setIncomingRequests(list);
    });

    const unsubSent = onValue(ref(rtdb, `sentFriendRequests/${uid}`), (snap) => {
      if (!snap.exists()) {
        setSentRequestUids(new Set());
        return;
      }
      const raw = snap.val();
      if (!raw || typeof raw !== 'object') {
        setSentRequestUids(new Set());
        return;
      }
      setSentRequestUids(new Set(Object.keys(raw)));
    });

    return () => {
      unsubSelf();
      unsubFriends();
      unsubIncoming();
      unsubSent();
    };
  }, [currentUser]);

  // Lắng nghe hồ sơ & Elo trực tiếp của từng người bạn trong danh sách
  useEffect(() => {
    if (!currentUser || friendUids.length === 0) {
      setFriendsList([]);
      return;
    }

    const profilesMap = new Map<string, PlayerDirectoryEntry>();
    const syncList = () => {
      const sorted = Array.from(profilesMap.values()).sort(
        (a, b) => b.elo - a.elo || a.displayName.localeCompare(b.displayName)
      );
      setFriendsList(sorted);
    };

    const unsubs = friendUids.map((fid) =>
      onValue(ref(rtdb, `users/${fid}`), (snap) => {
        if (snap.exists()) {
          profilesMap.set(fid, parsePlayerEntry(fid, snap.val()));
        } else {
          profilesMap.set(fid, parsePlayerEntry(fid, { uid: fid }));
        }
        syncList();
      })
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [currentUser, friendUids]);

  // Warn before closing tab while playing with progress
  useEffect(() => {
    if (screen !== 'playing' || (solvedCount <= 0 && moveCountRef.current <= 0)) return;
    if (gameOverState) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [screen, solvedCount, gameOverState]);

  const pushActivity = useCallback(
    (actor: 'white' | 'black' | 'system', text: string) => {
      const timeSec = Math.max(
        0,
        Math.round((Date.now() - (matchStartedAtRef.current || Date.now())) / 1000)
      );
      const id = activityIdRef.current++;
      setActivityFeed((prev) => [{ id, actor, text, timeSec }, ...prev].slice(0, 18));
    },
    []
  );

  const recordReplayFrame = useCallback(
    (board: BoardPiecesMap, label: string, actor: 'white' | 'black' | 'system') => {
      const elapsedSec = Math.max(
        0,
        Math.round((Date.now() - (matchStartedAtRef.current || Date.now())) / 1000)
      );
      framesRef.current = [
        ...framesRef.current,
        { board: cloneBoard(board), label, actor, elapsedSec },
      ];
    },
    []
  );

  const persistCurrentMatch = useCallback(
    (result: MatchResult, endReason: string, force = false) => {
      if (matchSavedRef.current) return;
      if (!force && moveCountRef.current === 0 && whiteSummonsRef.current === 0 && solvedCountRef.current === 0) {
        return;
      }
      matchSavedRef.current = true;
      const record: MatchRecord = {
        id: matchIdRef.current || `match-${Date.now()}`,
        mode: matchMode,
        playerColor: matchMode === 'online' ? playerOnlineColor : 'white',
        botDifficulty: matchMode === 'bot' ? botDifficulty : undefined,
        botElo:
          matchMode === 'bot'
            ? activeWorldStageRef.current?.elo ?? getBotConfig(botDifficulty).elo
            : undefined,
        result,
        startedAt: matchStartedAtRef.current || Date.now(),
        endedAt: Date.now(),
        totalSolved: solvedCountRef.current,
        whiteSummons: whiteSummonsRef.current,
        blackSummons: blackSummonsRef.current,
        moveCount: moveCountRef.current,
        endReason,
        frames: framesRef.current,
      };
      const updated = saveMatchRecord(record);
      setHistoryRecords(updated);
      // Save complete game & index every position into IndexedDB archive for future win cross-checks
      void archiveMatchRecord(record);

      // Đồng bộ vào Realtime Database nếu người chơi đã đăng nhập Firebase
      if (auth.currentUser) {
        const uid = auth.currentUser.uid;
        const rawDelta =
          matchMode === 'online'
            ? result === 'win'
              ? 8
              : result === 'loss' || result === 'abandoned'
                ? -8
                : 0
            : 0;
        const knownElo = myRtdbProfile?.elo;
        const eloDelta =
          rawDelta < 0 && typeof knownElo === 'number'
            ? -Math.min(Math.max(0, knownElo), Math.abs(rawDelta))
            : rawDelta;

        set(ref(rtdb, `users/${uid}/matches/${record.id}`), {
          id: record.id,
          result,
          opponent:
            matchMode === 'bot'
              ? activeWorldStageRef.current
                ? `World Màn ${activeWorldStageRef.current.stageNumber}: ${activeWorldStageRef.current.name} (${activeWorldStageRef.current.elo} Elo)`
                : `Bot (${getBotConfig(botDifficulty).elo} Elo)`
              : onlineOpponentEmail && !onlineOpponentEmail.includes('@')
                ? onlineOpponentEmail
                : 'Đối thủ online',
          eloChange: eloDelta,
          date: new Date().toLocaleDateString('vi-VN'),
          timestamp: Date.now(),
        }).catch(() => {});

        const userStatsPatch: Record<string, unknown> = {
          wins: result === 'win' ? rtdbIncrement(1) : rtdbIncrement(0),
          losses: result === 'loss' || (matchMode === 'online' && result === 'abandoned') ? rtdbIncrement(1) : rtdbIncrement(0),
          draws: result === 'draw' ? rtdbIncrement(1) : rtdbIncrement(0),
          matchesPlayed: rtdbIncrement(1),
        };
        if (eloDelta !== 0) {
          userStatsPatch.elo = rtdbIncrement(eloDelta);
        }
        update(ref(rtdb, `users/${uid}`), userStatsPatch).catch(() => {});
      }
    },
    [botDifficulty, matchMode, myRtdbProfile?.elo, onlineOpponentEmail, playerOnlineColor]
  );

  // Thành tựu 1–3 chỉ tính khi đấu trực tuyến (matchMode === 'online');
  // riêng 'first_brilliant' mở khóa khi máy phân tích công nhận nước thiên tài.
  const unlockAchievement = useCallback(
    (
      id: AchievementId,
      playSound = false,
      options?: { skipOnlineCheck?: boolean; subtitle?: string }
    ) => {
      if (!options?.skipOnlineCheck && matchMode !== 'online') return;
      if (achievementsRef.current[id]) return;

      const unlockedAt = Date.now();
      const next: AchievementProgressMap = {
        ...achievementsRef.current,
        [id]: { unlockedAt },
      };
      achievementsRef.current = next;
      setAchievements(next);

      const uid = auth.currentUser?.uid || null;
      saveLocalAchievements(next, uid);
      if (uid) {
        set(ref(rtdb, `users/${uid}/achievements/${id}`), { unlockedAt }).catch(() => {});
      }

      const def = getAchievementDefinition(id);
      setAchievementToast({ id, title: def.title, subtitle: options?.subtitle });
      if (achievementToastTimerRef.current !== null) {
        window.clearTimeout(achievementToastTimerRef.current);
      }
      achievementToastTimerRef.current = window.setTimeout(() => {
        setAchievementToast(null);
        achievementToastTimerRef.current = null;
      }, 4500);

      if (playSound && soundEnabled) {
        playWoodTap('win');
      }
    },
    [matchMode, soundEnabled]
  );

  const memorableIds = useMemo(
    () => new Set(memorableMatches.map((e) => e.record.id)),
    [memorableMatches]
  );

  const historyModalRecords = useMemo(() => {
    if (!extraReplayRecord) return historyRecords;
    if (historyRecords.some((r) => r.id === extraReplayRecord.id)) return historyRecords;
    return [extraReplayRecord, ...historyRecords];
  }, [extraReplayRecord, historyRecords]);

  useEffect(() => {
    brilliantMatchesRef.current = brilliantMatches;
  }, [brilliantMatches]);

  useEffect(() => {
    memorableMatchesRef.current = memorableMatches;
  }, [memorableMatches]);

  const handleToggleMemorableMatch = useCallback((record: MatchRecord) => {
    const uid = auth.currentUser?.uid || null;
    const exists = memorableMatchesRef.current.some((e) => e.record.id === record.id);
    const next = exists
      ? deleteMemorableMatch(memorableMatchesRef.current, record.id, uid)
      : upsertMemorableMatch(memorableMatchesRef.current, record, '', '', uid);
    memorableMatchesRef.current = next;
    setMemorableMatches(next);
  }, []);

  const handleSaveMemorableMatch = useCallback(
    (record: MatchRecord, title: string, note: string) => {
      const uid = auth.currentUser?.uid || null;
      const next = upsertMemorableMatch(memorableMatchesRef.current, record, title, note, uid);
      memorableMatchesRef.current = next;
      setMemorableMatches(next);
    },
    []
  );

  const handleUpdateMemorableMeta = useCallback(
    (matchId: string, title: string, note: string) => {
      const uid = auth.currentUser?.uid || null;
      const next = updateMemorableMatchMeta(memorableMatchesRef.current, matchId, title, note, uid);
      memorableMatchesRef.current = next;
      setMemorableMatches(next);
    },
    []
  );

  const handleDeleteMemorableMatch = useCallback((matchId: string) => {
    const uid = auth.currentUser?.uid || null;
    const next = deleteMemorableMatch(memorableMatchesRef.current, matchId, uid);
    memorableMatchesRef.current = next;
    setMemorableMatches(next);
  }, []);

  const handleDeleteBrilliantMatch = useCallback((matchId: string) => {
    const uid = auth.currentUser?.uid || null;
    const next = deleteBrilliantMatch(brilliantMatchesRef.current, matchId, uid);
    brilliantMatchesRef.current = next;
    setBrilliantMatches(next);
  }, []);

  const handleMatchAnalysisComplete = useCallback(
    (record: MatchRecord, report: MatchAnalysisReport) => {
      if (record.mode === 'sandbox') return;
      const myColor: PieceColor =
        record.mode === 'online' ? (record.playerColor ?? 'white') : 'white';
      const brilliantCount =
        myColor === 'white'
          ? report.whiteCounts.brilliant
          : report.blackCounts.brilliant;
      if (brilliantCount <= 0) return;

      const uid = auth.currentUser?.uid || null;
      const brilliantMoves = report.frames
        .filter((f) => f.actor === myColor && f.grade === 'brilliant')
        .map((f) => record.frames[f.frameIndex]?.label || '')
        .filter(Boolean);

      const savedList = upsertBrilliantMatch(
        brilliantMatchesRef.current,
        record,
        brilliantCount,
        brilliantMoves,
        uid
      );
      if (savedList.changed) {
        brilliantMatchesRef.current = savedList.list;
        setBrilliantMatches(savedList.list);
      }

      const updated = recordMatchBrilliantMoves(
        brilliantByMatchRef.current,
        record.id,
        brilliantCount,
        uid
      );
      if (updated.changed) {
        brilliantByMatchRef.current = updated.map;
        setBrilliantByMatch(updated.map);
        if (uid) {
          const safeKey = sanitizeBrilliantMatchKey(record.id);
          set(ref(rtdb, `users/${uid}/brilliantByMatch/${safeKey}`), brilliantCount).catch(
            () => {}
          );
        }
      }

      unlockAchievement('first_brilliant', true, {
        skipOnlineCheck: true,
        subtitle: 'Phần thưởng: Bàn cờ thiên tài (khung xanh nhạt)',
      });
    },
    [unlockAchievement]
  );

  const checkAndHandleEndgame = useCallback(
    (board: BoardPiecesMap, wPts: number, bPts: number) => {
      if (gameOverRef.current || screen !== 'playing') return false;
      const end = getMainBoardEndState(board, wPts, bPts);
      if (!end) return false;

      const myColor: PieceColor = matchMode === 'online' ? playerOnlineColor : 'white';
      const didWin = end.winner === myColor;

      gameOverRef.current = true;
      setGameOverState(end);
      setSelectedSummon(null);
      setDragSummonState(null);
      recordReplayFrame(board, end.reason, 'system');
      persistCurrentMatch(didWin ? 'win' : 'loss', end.reason, true);
      if (didWin && matchMode === 'online') {
        if (isSmotheredCheckmate(board, myColor)) {
          unlockAchievement('checkmate_opponent', false);
        }
        unlockAchievement('first_win', false);
      }
      if (didWin && activeWorldStageRef.current) {
        const clearedStage = activeWorldStageRef.current;
        const {
          progress: nextWorld,
          newlyUnlockedSniper,
          newlyUnlockedHypnotist,
        } = markWorldStageCleared(worldProgressRef.current, clearedStage.id);
        worldProgressRef.current = nextWorld;
        setWorldProgress(nextWorld);
        const uid = auth.currentUser?.uid || null;
        saveLocalWorldProgress(uid, nextWorld);
        if (uid) saveWorldProgressToRtdb(uid, nextWorld);
        if (newlyUnlockedHypnotist) {
          if (achievementToastTimerRef.current !== null) {
            window.clearTimeout(achievementToastTimerRef.current);
          }
          setAchievementToast({
            id: 'first_win',
            title: 'Chinh phục Đảo 2: Kẻ Thôi Miên!',
            subtitle: 'Đã mở khóa vĩnh viễn quân Thôi Miên (không mất dù hết lượt)',
          });
          achievementToastTimerRef.current = window.setTimeout(() => {
            setAchievementToast(null);
          }, 5500);
        } else if (newlyUnlockedSniper) {
          if (achievementToastTimerRef.current !== null) {
            window.clearTimeout(achievementToastTimerRef.current);
          }
          setAchievementToast({
            id: 'first_win',
            title: 'Chinh phục Đảo 1: Kẻ Bắn Tỉa!',
            subtitle: 'Đã mở khóa vĩnh viễn quân Bắn Tỉa (không mất dù hết lượt)',
          });
          achievementToastTimerRef.current = window.setTimeout(() => {
            setAchievementToast(null);
          }, 5500);
        }
      }
      if (soundEnabled) playWoodTap(didWin ? 'win' : 'error');
      return true;
    },
    [
      matchMode,
      persistCurrentMatch,
      playerOnlineColor,
      recordReplayFrame,
      screen,
      soundEnabled,
      unlockAchievement,
    ]
  );

  // Start fresh match (vs Bot, World stage, or Sandbox)
  const beginMatch = useCallback(
    (mode: MatchMode, diff: BotDifficultyId, worldStage: WorldStageConfig | null = null) => {
      resetPuzzleProgress();
      const now = Date.now();
      const freshBoard = cloneBoard(INITIAL_PIECES);

      setMatchMode(mode);
      setBotDifficulty(diff);
      setActiveWorldStage(worldStage);
      activeWorldStageRef.current = worldStage;
      setSniperCooldowns({});
      sniperCooldownsRef.current = {};
      setSniperShotFx(null);
      setHypnotistCooldowns({});
      hypnotistCooldownsRef.current = {};
      setHypnotizedPieces({});
      hypnotizedPiecesRef.current = {};
      setHypnotistCastFx(null);
      setPieces(freshBoard);
      piecesRef.current = freshBoard;
      setSelectedSquare(null);
      setHoveredSquare(null);
      setMarkedSquares(new Set());
      setArrows([]);
      setLastMove(null);
      setSolvedCount(0);
      solvedCountRef.current = 0;
      setAvailablePoints(0);
      availablePointsRef.current = 0;
      setSelectedSummon(null);
      setDragSummonState(null);
      setPlayerCooldownUntil(0);
      setBotPoints(0);
      botPointsRef.current = 0;
      const initialBotCd = worldStage && worldStage.stageNumber >= 2 ? 700 : 1200;
      setBotCooldownUntil(now + initialBotCd);
      botCooldownUntilRef.current = now + initialBotCd;
      setBotSolveProgress(0);
      const firstTask = pickBotPuzzleTask(diff, worldStage);
      botIsSolvingRef.current = true;
      setBotIsSolving(true);
      botPuzzleDiffRef.current = firstTask.puzzleDifficulty;
      setBotPuzzleDiff(firstTask.puzzleDifficulty);
      botPuzzleRewardRef.current = firstTask.rewardPoints;
      setBotPuzzleReward(firstTask.rewardPoints);
      botSolveStartRef.current = now;
      botNextSolveAtRef.current = now + firstTask.solveDurationMs;
      botActionUntilRef.current = now;
      setActivityFeed([
        {
          id: activityIdRef.current++,
          actor: 'system',
          text: worldStage
            ? `World · Màn ${worldStage.stageNumber}: ${worldStage.name} (${worldStage.elo} Elo)`
            : mode === 'bot'
              ? `Bắt đầu đấu Bot ${getBotConfig(diff).elo} Elo`
              : 'Bắt đầu ván tự chơi',
          timeSec: 0,
        },
      ]);
      setGameOverState(null);
      setPendingPromotion(null);
      gameOverRef.current = false;
      setSessionKey((k) => k + 1);
      setShowExitConfirm(false);
      setShowPlayModal(false);
      setShowWorldModal(false);
      setOrientation('white');
      setNowTick(now);

      matchIdRef.current = `match-${now}-${Math.floor(Math.random() * 1000)}`;
      matchStartedAtRef.current = now;
      matchSavedRef.current = false;
      moveCountRef.current = 0;
      whiteSummonsRef.current = 0;
      blackSummonsRef.current = 0;
      captureCountRef.current = 0;
      hadMidgameClashRef.current = false;
      botRecentBoardsRef.current = new Set([boardSignature(freshBoard)]);
      botRecentMovesRef.current = [];
      botLessonPlanRef.current =
        mode === 'bot' && !worldStage ? rollBotLessonPlan(diff) : null;
      framesRef.current = [
        {
          board: cloneBoard(freshBoard),
          label: worldStage
            ? `World Màn ${worldStage.stageNumber}: ${worldStage.name} (${worldStage.elo} Elo)`
            : mode === 'bot'
              ? `Bắt đầu ván đấu vs Bot ${getBotConfig(diff).elo} Elo`
              : 'Bắt đầu ván tự chơi',
          actor: 'system',
          elapsedSec: 0,
        },
      ];

      setScreen('playing');
      if (soundEnabled) playWoodTap('flip');
    },
    [soundEnabled]
  );

  const handleStartWorldStage = useCallback(
    (stage: WorldStageConfig) => {
      if (isAdmin) {
        // Quản trị viên không bị mất lượt và có thể chọn chơi bất kỳ màn nào
        setShowWorldModal(false);
        beginMatch('bot', stage.baseDifficulty, stage);
        return;
      }

      if (!isWorldStageUnlocked(worldProgressRef.current, stage, false)) {
        if (soundEnabled) playWoodTap('error');
        return;
      }

      const { progress: nextWorld, allowed } = consumeWorldAttempt(worldProgressRef.current);
      if (!allowed) {
        if (soundEnabled) playWoodTap('error');
        setShowWorldModal(true);
        return;
      }

      worldProgressRef.current = nextWorld;
      setWorldProgress(nextWorld);
      const uid = auth.currentUser?.uid || null;
      saveLocalWorldProgress(uid, nextWorld);
      if (uid) saveWorldProgressToRtdb(uid, nextWorld);

      setShowWorldModal(false);
      beginMatch('bot', stage.baseDifficulty, stage);
    },
    [beginMatch, isAdmin, soundEnabled]
  );

  const handleToggleEquipSpecial = useCallback(
    (pieceId: SpecialWorldPieceId): 'equipped' | 'unequipped' | 'locked' | 'full' => {
      const { progress: nextWorld, action } = toggleEquipSpecialPiece(
        worldProgressRef.current,
        pieceId,
        isAdmin
      );
      if (action === 'equipped' || action === 'unequipped') {
        worldProgressRef.current = nextWorld;
        setWorldProgress(nextWorld);
        const uid = auth.currentUser?.uid || null;
        saveLocalWorldProgress(uid, nextWorld);
        if (uid) saveWorldProgressToRtdb(uid, nextWorld);
        if (soundEnabled) playWoodTap('select');
      } else if (soundEnabled) {
        playWoodTap('error');
      }
      return action;
    },
    [isAdmin, soundEnabled]
  );

  const triggerSniperShotFx = useCallback((from: string, to: string, color: PieceColor) => {
    const nonce = sniperShotNonceRef.current++;
    setSniperShotFx({ from, to, color, nonce });
    if (sniperShotTimerRef.current !== null) {
      window.clearTimeout(sniperShotTimerRef.current);
    }
    sniperShotTimerRef.current = window.setTimeout(() => {
      setSniperShotFx((prev) => (prev && prev.nonce === nonce ? null : prev));
      sniperShotTimerRef.current = null;
    }, 700);
  }, []);

  const triggerHypnotistCastFx = useCallback((from: string, to: string, color: PieceColor) => {
    const nonce = hypnotistCastNonceRef.current++;
    setHypnotistCastFx({ from, to, color, nonce });
    if (hypnotistCastTimerRef.current !== null) {
      window.clearTimeout(hypnotistCastTimerRef.current);
    }
    hypnotistCastTimerRef.current = window.setTimeout(() => {
      setHypnotistCastFx((prev) => (prev && prev.nonce === nonce ? null : prev));
      hypnotistCastTimerRef.current = null;
    }, 700);
  }, []);

  // Bắt đầu ván đấu trực tuyến qua Firebase Realtime Database
  const startOnlineGame = useCallback(
    (roomCode: string, color: PieceColor, initialBoard: BoardPiecesMap) => {
      resetPuzzleProgress();
      const now = Date.now();
      const freshBoard = cloneBoard(initialBoard || INITIAL_PIECES);

      setMatchMode('online');
      setOnlineRoomId(roomCode);
      setPlayerOnlineColor(color);
      setOrientation(color);
      setSniperCooldowns({});
      sniperCooldownsRef.current = {};
      setSniperShotFx(null);
      setHypnotistCooldowns({});
      hypnotistCooldownsRef.current = {};
      setHypnotizedPieces({});
      hypnotizedPiecesRef.current = {};
      setHypnotistCastFx(null);
      setPieces(freshBoard);
      piecesRef.current = freshBoard;
      setSelectedSquare(null);
      setHoveredSquare(null);
      setMarkedSquares(new Set());
      setArrows([]);
      setLastMove(null);
      setSolvedCount(0);
      solvedCountRef.current = 0;
      setAvailablePoints(0);
      availablePointsRef.current = 0;
      setSelectedSummon(null);
      setDragSummonState(null);
      setPlayerCooldownUntil(0);
      setActivityFeed([]);
      setGameOverState(null);
      setPendingPromotion(null);
      gameOverRef.current = false;
      setOpponentDrawOffered(false);
      lastActionIdRef.current = '';

      matchIdRef.current = `online-${roomCode}-${now}`;
      matchStartedAtRef.current = now;
      matchSavedRef.current = false;
      moveCountRef.current = 0;
      whiteSummonsRef.current = 0;
      blackSummonsRef.current = 0;
      framesRef.current = [
        {
          board: cloneBoard(freshBoard),
          label: `Bắt đầu ván đấu trực tuyến (${color === 'white' ? 'Quân Trắng' : 'Quân Đen'}) - Phòng ${roomCode}`,
          actor: 'system',
          elapsedSec: 0,
        },
      ];

      setScreen('playing');
      if (soundEnabled) playWoodTap('flip');
    },
    [soundEnabled]
  );

  // Lắng nghe trạng thái phòng chơi trực tuyến theo thời gian thực qua Firebase Realtime Database
  useEffect(() => {
    if (screen !== 'playing' || matchMode !== 'online' || !onlineRoomId) return;

    let unsubRtdb: Unsubscribe | null = null;

    const handleRoomUpdate = (val: any) => {
      if (!val) return;

      if (playerOnlineColor === 'white' && val.blackEmail) {
        setOnlineOpponentEmail(val.blackEmail);
      } else if (playerOnlineColor === 'black' && val.whiteEmail) {
        setOnlineOpponentEmail(val.whiteEmail);
      }

      // 1. Đối thủ đầu hàng
      if (val.status === 'resigned' && val.resignedBy) {
        if (val.resignedBy !== playerOnlineColor && !gameOverRef.current) {
          gameOverRef.current = true;
          const winReason = 'Đối thủ đã đầu hàng! Bạn giành chiến thắng.';
          setGameOverState({ winner: playerOnlineColor, reason: winReason });
          pushActivity('system', winReason);
          persistCurrentMatch('win', winReason, true);
          unlockAchievement('first_win', false);
          if (soundEnabled) playWoodTap('win');
        }
        return;
      }

      // 2. Hai bên đồng ý hòa cờ
      if (val.status === 'draw_accepted' && !gameOverRef.current) {
        gameOverRef.current = true;
        const drawReason = 'Hai bên đã đồng ý hòa ván cờ.';
        setGameOverState({ winner: playerOnlineColor, reason: drawReason, isDraw: true });
        pushActivity('system', drawReason);
        persistCurrentMatch('draw', drawReason, true);
        if (soundEnabled) playWoodTap('select');
        return;
      }

      // 3. Đối thủ gửi lời xin hòa
      if (val.status === 'draw_offered' && val.drawOfferedBy !== playerOnlineColor) {
        setOpponentDrawOffered(true);
      }

      // 4. Đối thủ thực hiện nước đi hoặc triệu hồi quân
      if (
        val.lastAction &&
        val.lastAction.color !== playerOnlineColor &&
        val.lastAction.id &&
        val.lastAction.id !== lastActionIdRef.current
      ) {
        lastActionIdRef.current = val.lastAction.id;
        const nextBoard: BoardPiecesMap = val.board || INITIAL_PIECES;
        piecesRef.current = nextBoard;
        setPieces(nextBoard);
        if (val.lastMove) {
          setLastMove(val.lastMove);
        }
        if (val.lastAction.notation) {
          pushActivity(val.lastAction.color, val.lastAction.notation);
          recordReplayFrame(nextBoard, val.lastAction.notation, val.lastAction.color);
        }
        if (soundEnabled) playWoodTap('select');
        checkAndHandleEndgame(nextBoard, availablePointsRef.current, 0);
      }
    };

    try {
      unsubRtdb = onValue(ref(rtdb, `rooms/${onlineRoomId}`), (snapshot) => {
        handleRoomUpdate(snapshot.val());
      });
    } catch {
      // ignore listener errors
    }

    return () => {
      if (unsubRtdb) unsubRtdb();
    };
  }, [
    checkAndHandleEndgame,
    matchMode,
    onlineRoomId,
    persistCurrentMatch,
    playerOnlineColor,
    pushActivity,
    recordReplayFrame,
    screen,
    soundEnabled,
    unlockAchievement,
  ]);

  // Cooldown visual ticker (200ms) while playing — skips state updates when no cooldowns/timers are active
  useEffect(() => {
    if (screen !== 'playing' || gameOverState) return;
    let lastTickHadActiveTimer = true;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const hasPlayerCd = playerCooldownUntil > now;
      const hasBotCd = matchMode === 'bot' && botCooldownUntilRef.current > now;
      const hasSniperCd = Object.values(sniperCooldownsRef.current).some((t) => t > now);
      const hasHypCd = Object.values(hypnotistCooldownsRef.current).some((t) => t > now);
      const hasHypPiece = Object.keys(hypnotizedPiecesRef.current).length > 0;
      const anyActive = hasPlayerCd || hasBotCd || hasSniperCd || hasHypCd || hasHypPiece;

      if (anyActive || lastTickHadActiveTimer) {
        setNowTick(now);
      }
      lastTickHadActiveTimer = anyActive;

      // Update bot progress bar (solving puzzle vs action window)
      if (matchMode === 'bot') {
        if (botIsSolvingRef.current) {
          const span = Math.max(1, botNextSolveAtRef.current - botSolveStartRef.current);
          const progress = Math.max(0, Math.min(1, (now - botSolveStartRef.current) / span));
          setBotSolveProgress(progress);
        } else {
          const span = Math.max(1, botActionUntilRef.current - botNextSolveAtRef.current);
          const rem = Math.max(0, Math.min(1, (botActionUntilRef.current - now) / span));
          setBotSolveProgress(rem);
        }
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [gameOverState, matchMode, playerCooldownUntil, screen]);

  // Bot autonomous AI loop:
  // Alternates strictly between SOLVING A PUZZLE (pieces locked — cannot move!)
  // and an ACTION WINDOW (summon & move pieces obeying 2s cooldown).
  useEffect(() => {
    if (screen !== 'playing' || matchMode !== 'bot' || gameOverState) return;

    const timer = window.setInterval(() => {
      if (gameOverRef.current) return;
      const now = Date.now();

      // 1. Check for any pre-existing checkmate right away
      if (checkAndHandleEndgame(piecesRef.current, availablePointsRef.current, botPointsRef.current)) {
        return;
      }

      // 1b. Independent Sniper shot firing for Bot (respects 5s cooldown per sniper, stationary!)
      if (activeWorldStageRef.current && activeWorldStageRef.current.maxBotSnipers > 0) {
        const botShot = chooseBotSniperShot(
          piecesRef.current,
          'black',
          sniperCooldownsRef.current,
          now
        );
        if (botShot) {
          const victim = piecesRef.current[botShot.to];
          const nextBoard = applySniperShot(piecesRef.current, botShot.from, botShot.to);
          const nextCds = {
            ...sniperCooldownsRef.current,
            [botShot.from]: now + SNIPER_SHOT_COOLDOWN_MS,
          };
          delete nextCds[botShot.to];
          sniperCooldownsRef.current = nextCds;
          setSniperCooldowns(nextCds);
          if (hypnotistCooldownsRef.current[botShot.to]) {
            const nextHypCds = { ...hypnotistCooldownsRef.current };
            delete nextHypCds[botShot.to];
            hypnotistCooldownsRef.current = nextHypCds;
            setHypnotistCooldowns(nextHypCds);
          }
          if (hypnotizedPiecesRef.current[botShot.to]) {
            const nextHyp = { ...hypnotizedPiecesRef.current };
            delete nextHyp[botShot.to];
            hypnotizedPiecesRef.current = nextHyp;
            setHypnotizedPieces(nextHyp);
          }
          piecesRef.current = nextBoard;
          setPieces(nextBoard);
          captureCountRef.current += 1;
          triggerSniperShotFx(botShot.from, botShot.to, 'black');
          const shotLabel = `Đen: Bắn Tỉa ${botShot.from} bắn hạ ${victim ? PIECE_LABELS[victim.type] : 'quân'} ${botShot.to}`;
          recordReplayFrame(nextBoard, shotLabel, 'black');
          pushActivity('black', shotLabel);
          if (soundEnabled) playWoodTap('select');
          if (checkAndHandleEndgame(nextBoard, availablePointsRef.current, botPointsRef.current)) {
            return;
          }
        }
      }

      // 1c. Independent Hypnotist cast for Bot (converts White piece into Black ally for 30s!)
      if (activeWorldStageRef.current && (activeWorldStageRef.current.maxBotHypnotists ?? 0) > 0) {
        const botCast = chooseBotHypnotistCast(
          piecesRef.current,
          'black',
          hypnotistCooldownsRef.current,
          hypnotizedPiecesRef.current,
          now
        );
        if (botCast) {
          const victim = piecesRef.current[botCast.to];
          if (victim) {
            const nextBoard = applyHypnotize(piecesRef.current, botCast.from, botCast.to);
            const nextHypCds = {
              ...hypnotistCooldownsRef.current,
              [botCast.from]: now + HYPNOTIST_COOLDOWN_MS,
            };
            hypnotistCooldownsRef.current = nextHypCds;
            setHypnotistCooldowns(nextHypCds);
            const nextHyp = {
              ...hypnotizedPiecesRef.current,
              [botCast.to]: {
                originalColor: victim.color,
                controllerColor: 'black' as PieceColor,
                expiresAt: now + HYPNOTIST_CONTROL_DURATION_MS,
                nextAutoMoveAt: now + HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
              },
            };
            hypnotizedPiecesRef.current = nextHyp;
            setHypnotizedPieces(nextHyp);
            piecesRef.current = nextBoard;
            setPieces(nextBoard);
            triggerHypnotistCastFx(botCast.from, botCast.to, 'black');
            const castLabel = `Đen: Thôi Miên ${botCast.from} mê hoặc ${PIECE_LABELS[victim.type]} ${botCast.to} (30s)`;
            recordReplayFrame(nextBoard, castLabel, 'black');
            pushActivity('black', castLabel);
            if (soundEnabled) playWoodTap('select');
            if (checkAndHandleEndgame(nextBoard, availablePointsRef.current, botPointsRef.current)) {
              return;
            }
          }
        }
      }

      // 2. If Bot is currently solving a puzzle: CANNOT move or summon pieces!
      if (botIsSolvingRef.current) {
        if (now < botNextSolveAtRef.current) {
          return;
        }
        // Finished current puzzle -> award points by difficulty & open action window!
        const earned = botPuzzleRewardRef.current;
        const nextPts = botPointsRef.current + earned;
        botPointsRef.current = nextPts;
        setBotPoints(nextPts);
        pushActivity(
          'black',
          `Đen giải xong câu đố ${DIFFICULTY_LABELS[botPuzzleDiffRef.current]} (+${earned}đ)`
        );

        botIsSolvingRef.current = false;
        setBotIsSolving(false);
        // Focused action window (~1.4s): react quickly, summon affordable pieces and move, then solve again!
        botActionUntilRef.current = now + 1400;
        if (checkAndHandleEndgame(piecesRef.current, availablePointsRef.current, nextPts)) {
          return;
        }
      }

      // 3. Inside Action Window: summon all affordable Black pieces (ranks 18–20, same costs, never worker)
      let summonedThisTick = false;
      const getBotStrategyCtx = () => ({
        totalMoves: moveCountRef.current,
        totalSummons: whiteSummonsRef.current + blackSummonsRef.current,
        captureCount: captureCountRef.current,
        hadMidgameClash: hadMidgameClashRef.current,
        lessonPlan: botLessonPlanRef.current ?? undefined,
        worldStage: activeWorldStageRef.current,
      });
      for (let sCount = 0; sCount < 3; sCount++) {
        const summonDecision = chooseBotSummon(
          piecesRef.current,
          botPointsRef.current,
          botDifficulty,
          getBotStrategyCtx()
        );
        if (!summonDecision) break;
        summonedThisTick = true;
        const cost = SUMMON_COSTS[summonDecision.type];
        const nextPts = botPointsRef.current - cost;
        const nextBoard: BoardPiecesMap = {
          ...piecesRef.current,
          [summonDecision.square]: { type: summonDecision.type, color: 'black' },
        };
        botPointsRef.current = nextPts;
        setBotPoints(nextPts);
        piecesRef.current = nextBoard;
        setPieces(nextBoard);
        blackSummonsRef.current += 1;
        botRecentBoardsRef.current.add(boardSignature(nextBoard));
        setLastMove({ from: summonDecision.square, to: summonDecision.square });
        const summonLabel = `Đen: Triệu hồi ${PIECE_LABELS[summonDecision.type]} ${summonDecision.square}`;
        recordReplayFrame(nextBoard, summonLabel, 'black');
        pushActivity('black', summonLabel);
        if (soundEnabled) playWoodTap('select');
        if (checkAndHandleEndgame(nextBoard, availablePointsRef.current, nextPts)) return;
      }

      // 4. Inside Action Window: move a Black piece if cooldown ready (or King in check)
      const blackInCheckNow = isMainKingInCheck(piecesRef.current, 'black');
      const cooldownReady = now >= botCooldownUntilRef.current;
      let movedThisTick = false;
      if (cooldownReady || blackInCheckNow) {
        const candidateMove = chooseBotMove(piecesRef.current, botDifficulty, {
          recentBoardHashes: botRecentBoardsRef.current,
          recentMoves: botRecentMovesRef.current,
          ...getBotStrategyCtx(),
        });
        let move = candidateMove;
        if (!cooldownReady && blackInCheckNow) {
          if (!move || piecesRef.current[move.from]?.type !== 'king') {
            const kingSq = findMainKingSquare(piecesRef.current, 'black');
            const kingEscapes = kingSq
              ? getMainBoardLegalMoves(piecesRef.current, kingSq)
              : [];
            move =
              kingSq && kingEscapes.length > 0
                ? { from: kingSq, to: kingEscapes[0] }
                : null;
          }
        }
        if (move) {
          movedThisTick = true;
          const wasCapture = Boolean(piecesRef.current[move.to]);
          const isBotPromo = isMainPawnPromotionMove(piecesRef.current, move.from, move.to);
          const promoChoice: PromotionPieceType | undefined = isBotPromo
            ? move.promotion ?? 'queen'
            : undefined;
          const notation = formatMoveNotation(
            piecesRef.current,
            move.from,
            move.to,
            'black',
            promoChoice
          );
          const nextBoard = applyMainBoardMove(
            piecesRef.current,
            move.from,
            move.to,
            promoChoice
          );
          if (sniperCooldownsRef.current[move.from] || sniperCooldownsRef.current[move.to]) {
            const nextCds = { ...sniperCooldownsRef.current };
            if (nextCds[move.from]) {
              nextCds[move.to] = nextCds[move.from];
              delete nextCds[move.from];
            } else {
              delete nextCds[move.to];
            }
            sniperCooldownsRef.current = nextCds;
            setSniperCooldowns(nextCds);
          }
          if (hypnotistCooldownsRef.current[move.from] || hypnotistCooldownsRef.current[move.to]) {
            const nextHypCds = { ...hypnotistCooldownsRef.current };
            if (nextHypCds[move.from]) {
              nextHypCds[move.to] = nextHypCds[move.from];
              delete nextHypCds[move.from];
            } else {
              delete nextHypCds[move.to];
            }
            hypnotistCooldownsRef.current = nextHypCds;
            setHypnotistCooldowns(nextHypCds);
          }
          if (hypnotizedPiecesRef.current[move.from] || hypnotizedPiecesRef.current[move.to]) {
            const nextHyp = { ...hypnotizedPiecesRef.current };
            if (nextHyp[move.from]) {
              nextHyp[move.to] = nextHyp[move.from];
              delete nextHyp[move.from];
            } else {
              delete nextHyp[move.to];
            }
            hypnotizedPiecesRef.current = nextHyp;
            setHypnotizedPieces(nextHyp);
          }
          if (wasCapture) captureCountRef.current += 1;
          if (captureCountRef.current >= 2) {
            hadMidgameClashRef.current = true;
          }
          botRecentMovesRef.current = [...botRecentMovesRef.current.slice(-14), move];
          botRecentBoardsRef.current.add(boardSignature(nextBoard));
          piecesRef.current = nextBoard;
          setPieces(nextBoard);
          moveCountRef.current += 1;
          setLastMove({ from: move.from, to: move.to });
          const nextCd = now + (activeWorldStageRef.current?.moveCooldownMs ?? MOVE_COOLDOWN_MS);
          botCooldownUntilRef.current = nextCd;
          setBotCooldownUntil(nextCd);
          recordReplayFrame(nextBoard, notation, 'black');
          pushActivity('black', notation);
          if (soundEnabled) playWoodTap('select');
          if (checkAndHandleEndgame(nextBoard, availablePointsRef.current, botPointsRef.current)) {
            return;
          }
        }
      }

      // Return swiftly to solving puzzles once summons & move are done (avoid forcing pointless shuffling)
      const nextSummonAvailable = chooseBotSummon(
        piecesRef.current,
        botPointsRef.current,
        botDifficulty,
        getBotStrategyCtx()
      );
      if (!nextSummonAvailable && !blackInCheckNow) {
        if (movedThisTick) {
          botActionUntilRef.current = Math.min(botActionUntilRef.current, now + 120);
        } else if (!summonedThisTick && (cooldownReady || countPiecesByColor(piecesRef.current, 'black') <= 1)) {
          botActionUntilRef.current = now;
        }
      }

      // 5. Once action window expires, return to solving the next puzzle (locking piece moves)
      if (now >= botActionUntilRef.current) {
        const nextTask = pickBotPuzzleTask(botDifficulty, activeWorldStageRef.current);
        botIsSolvingRef.current = true;
        setBotIsSolving(true);
        botPuzzleDiffRef.current = nextTask.puzzleDifficulty;
        setBotPuzzleDiff(nextTask.puzzleDifficulty);
        botPuzzleRewardRef.current = nextTask.rewardPoints;
        setBotPuzzleReward(nextTask.rewardPoints);
        botSolveStartRef.current = now;
        botNextSolveAtRef.current = now + nextTask.solveDurationMs;
      }
    }, 120);

    return () => window.clearInterval(timer);
  }, [
    botDifficulty,
    checkAndHandleEndgame,
    gameOverState,
    matchMode,
    pushActivity,
    recordReplayFrame,
    screen,
    soundEnabled,
    triggerHypnotistCastFx,
    triggerSniperShotFx,
  ]);

  // Also check end-game whenever pieces/points change
  useEffect(() => {
    if (screen !== 'playing' || gameOverState) return;
    checkAndHandleEndgame(pieces, availablePoints, botPoints);
  }, [availablePoints, botPoints, checkAndHandleEndgame, gameOverState, pieces, screen]);

  // Hypnotized piece loop: every 2s auto-move (no turn/cooldown cost) & revert color after 30s
  useEffect(() => {
    if (screen !== 'playing' || gameOverState) return;
    const timer = window.setInterval(() => {
      if (gameOverRef.current) return;
      const entries = Object.entries(hypnotizedPiecesRef.current);
      if (entries.length === 0) return;

      const now = Date.now();
      let board = piecesRef.current;
      let boardChanged = false;
      const nextHyp = { ...hypnotizedPiecesRef.current };
      let hypChanged = false;
      let nextSniperCds = sniperCooldownsRef.current;
      let sniperCdsChanged = false;
      let nextHypCds = hypnotistCooldownsRef.current;
      let hypCdsChanged = false;

      for (const [sq, entry] of entries) {
        const currentPiece = board[sq];
        if (!currentPiece || currentPiece.color !== entry.controllerColor) {
          delete nextHyp[sq];
          hypChanged = true;
          continue;
        }

        if (now >= entry.expiresAt) {
          board = {
            ...board,
            [sq]: { ...currentPiece, color: entry.originalColor },
          };
          boardChanged = true;
          delete nextHyp[sq];
          hypChanged = true;
          const revertLabel = `${PIECE_LABELS[currentPiece.type]} ${sq} hết thôi miên, trở về phe ${entry.originalColor === 'white' ? 'Trắng' : 'Đen'}`;
          recordReplayFrame(board, revertLabel, entry.originalColor);
          pushActivity(entry.originalColor, revertLabel);
          continue;
        }

        if (now >= entry.nextAutoMoveAt) {
          const autoMove = chooseHypnotizedAutoMove(
            board,
            sq,
            entry.controllerColor,
            entry.originalColor
          );
          if (autoMove) {
            const wasCapture = Boolean(board[autoMove.to]);
            const isPromo = isMainPawnPromotionMove(board, autoMove.from, autoMove.to);
            const promoChoice: PromotionPieceType | undefined = isPromo ? 'queen' : undefined;
            const movedLabel = `${entry.controllerColor === 'white' ? 'Trắng' : 'Đen'} (Thôi miên): ${PIECE_LABELS[currentPiece.type]} ${autoMove.from}→${autoMove.to}`;
            board = applyMainBoardMove(board, autoMove.from, autoMove.to, promoChoice);
            boardChanged = true;
            if (wasCapture) captureCountRef.current += 1;

            delete nextHyp[autoMove.from];
            nextHyp[autoMove.to] = {
              ...entry,
              nextAutoMoveAt: now + HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
            };
            hypChanged = true;

            if (nextSniperCds[autoMove.from] || nextSniperCds[autoMove.to]) {
              nextSniperCds = { ...nextSniperCds };
              if (nextSniperCds[autoMove.from]) {
                nextSniperCds[autoMove.to] = nextSniperCds[autoMove.from];
                delete nextSniperCds[autoMove.from];
              } else {
                delete nextSniperCds[autoMove.to];
              }
              sniperCdsChanged = true;
            }
            if (nextHypCds[autoMove.from] || nextHypCds[autoMove.to]) {
              nextHypCds = { ...nextHypCds };
              if (nextHypCds[autoMove.from]) {
                nextHypCds[autoMove.to] = nextHypCds[autoMove.from];
                delete nextHypCds[autoMove.from];
              } else {
                delete nextHypCds[autoMove.to];
              }
              hypCdsChanged = true;
            }

            setLastMove({ from: autoMove.from, to: autoMove.to });
            recordReplayFrame(board, movedLabel, entry.controllerColor);
            pushActivity(entry.controllerColor, movedLabel);
            if (soundEnabled) playWoodTap('select');
          } else {
            nextHyp[sq] = {
              ...entry,
              nextAutoMoveAt: now + HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
            };
            hypChanged = true;
          }
        }
      }

      if (sniperCdsChanged) {
        sniperCooldownsRef.current = nextSniperCds;
        setSniperCooldowns(nextSniperCds);
      }
      if (hypCdsChanged) {
        hypnotistCooldownsRef.current = nextHypCds;
        setHypnotistCooldowns(nextHypCds);
      }
      if (hypChanged) {
        hypnotizedPiecesRef.current = nextHyp;
        setHypnotizedPieces(nextHyp);
      }
      if (boardChanged) {
        piecesRef.current = board;
        setPieces(board);
        checkAndHandleEndgame(board, availablePointsRef.current, botPointsRef.current);
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [checkAndHandleEndgame, gameOverState, pushActivity, recordReplayFrame, screen, soundEnabled]);

  const handlePuzzleSolved = useCallback(
    (points: number, byWorker = false) => {
      setSolvedCount((prev) => {
        const next = prev + 1;
        solvedCountRef.current = next;
        return next;
      });
      setAvailablePoints((prev) => {
        const next = prev + points;
        availablePointsRef.current = next;
        return next;
      });
      pushActivity(
        'white',
        byWorker ? `Tốt CN tự giải xong câu đố (+${points}đ)` : `Bạn giải đúng câu đố (+${points}đ)`
      );
    },
    [pushActivity]
  );

  const handleResignClick = useCallback(() => {
    if (gameOverState) return;
    setShowResignConfirm(true);
  }, [gameOverState]);

  const handleConfirmResign = useCallback(() => {
    setShowResignConfirm(false);
    if (matchMode === 'online' && onlineRoomId) {
      update(ref(rtdb, `rooms/${onlineRoomId}`), {
        status: 'resigned',
        resignedBy: playerOnlineColor,
      }).catch(() => {});
    }
    const winReason = matchMode === 'online' ? 'Bạn đã đầu hàng' : 'Trắng đầu hàng (Resignation)';
    gameOverRef.current = true;
    persistCurrentMatch('loss', winReason, true);
    setGameOverState({
      winner: matchMode === 'online' ? (playerOnlineColor === 'white' ? 'black' : 'white') : 'black',
      reason: winReason,
    });
    if (soundEnabled) playWoodTap('error');
  }, [matchMode, onlineRoomId, persistCurrentMatch, playerOnlineColor, soundEnabled]);

  const handleDrawClick = useCallback(() => {
    if (gameOverState) return;
    setShowDrawConfirm(true);
  }, [gameOverState]);

  const handleConfirmDraw = useCallback(() => {
    setShowDrawConfirm(false);
    if (matchMode === 'online' && onlineRoomId) {
      update(ref(rtdb, `rooms/${onlineRoomId}`), {
        status: 'draw_offered',
        drawOfferedBy: playerOnlineColor,
      }).catch(() => {});
      pushActivity('system', 'Bạn đã gửi lời đề nghị hòa cờ tới đối thủ.');
      return;
    }
    const winReason = 'Ván đấu hòa (Draw by Agreement)';
    gameOverRef.current = true;
    persistCurrentMatch('draw', winReason, false);
    setGameOverState({ winner: 'white', reason: winReason, isDraw: true });
    if (soundEnabled) playWoodTap('select');
  }, [matchMode, onlineRoomId, persistCurrentMatch, playerOnlineColor, pushActivity, soundEnabled]);

  const handleRequestExit = useCallback(() => {
    if (gameOverState) {
      resetPuzzleProgress();
      setSolvedCount(0);
      setAvailablePoints(0);
      setGameOverState(null);
      setOnlineRoomId(null);
      setOnlineOpponentEmail('');
      setScreen('lobby');
      return;
    }
    setShowExitConfirm(true);
  }, [gameOverState]);

  const handleCancelExit = useCallback(() => {
    setShowExitConfirm(false);
  }, []);

  const handleConfirmExit = useCallback(() => {
    if (matchMode === 'online' && onlineRoomId && !gameOverRef.current) {
      update(ref(rtdb, `rooms/${onlineRoomId}`), {
        status: 'resigned',
        resignedBy: playerOnlineColor,
      }).catch(() => {});
    }
    persistCurrentMatch('abandoned', 'Người chơi thoát ra sảnh giữa chừng', false);
    resetPuzzleProgress();
    setSolvedCount(0);
    setAvailablePoints(0);
    setSelectedSummon(null);
    setDragSummonState(null);
    setShowExitConfirm(false);
    setHoveredSquare(null);
    setGameOverState(null);
    setOnlineRoomId(null);
    setOnlineOpponentEmail('');
    setPieces(INITIAL_PIECES);
    setLastMove(null);
    setScreen('lobby');
    if (soundEnabled) playWoodTap('flip');
  }, [matchMode, onlineRoomId, persistCurrentMatch, playerOnlineColor, soundEnabled]);

  const handleFlip = useCallback(() => {
    setOrientation((prev) => (prev === 'white' ? 'black' : 'white'));
    if (soundEnabled) playWoodTap('flip');
  }, [soundEnabled]);

  const handleJumpZone = useCallback((zone: 'low' | 'mid' | 'high') => {
    setScrollTarget({ zone, nonce: Date.now() });
  }, []);

  const handleJumpRole = useCallback(
    (role: 'home' | 'center' | 'opponent') => {
      if (role === 'center') {
        handleJumpZone('mid');
        return;
      }
      if (role === 'home') {
        handleJumpZone(orientation === 'white' ? 'low' : 'high');
        return;
      }
      handleJumpZone(orientation === 'white' ? 'high' : 'low');
    },
    [handleJumpZone, orientation]
  );

  useEffect(() => {
    if (screen !== 'playing') return;
    const isModalBlocking =
      showPlayModal ||
      showHistoryModal ||
      showStudyModal ||
      showSettingsModal ||
      showAchievementsModal ||
      showBoardThemeModal ||
      showHelpModal ||
      showAuthModal ||
      showAddFriendModal ||
      Boolean(selectedFriendUid) ||
      showExitConfirm ||
      showResignConfirm ||
      showDrawConfirm ||
      Boolean(pendingPromotion);
    if (isModalBlocking) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (event.key === '1') {
        event.preventDefault();
        handleJumpRole('home');
      } else if (event.key === '2') {
        event.preventDefault();
        handleJumpRole('center');
      } else if (event.key === '3') {
        event.preventDefault();
        handleJumpRole('opponent');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    screen,
    handleJumpRole,
    showPlayModal,
    showHistoryModal,
    showStudyModal,
    showSettingsModal,
    showAchievementsModal,
    showBoardThemeModal,
    showHelpModal,
    showAuthModal,
    showAddFriendModal,
    selectedFriendUid,
    showExitConfirm,
    showResignConfirm,
    showDrawConfirm,
    pendingPromotion,
  ]);

  const handleSelectSquare = useCallback(
    (coord: string) => {
      setMarkedSquares((prev) => (prev.size > 0 ? new Set() : prev));
      setArrows((prev) => (prev.length > 0 ? [] : prev));
      setSelectedSquare((prev) => (prev === coord ? null : coord));
      if (soundEnabled) playWoodTap('select');
    },
    [soundEnabled]
  );

  const handleToggleMarkSquare = useCallback(
    (coord: string) => {
      setMarkedSquares((prev) => {
        const next = new Set(prev);
        if (next.has(coord)) next.delete(coord);
        else next.add(coord);
        return next;
      });
      if (soundEnabled) playWoodTap('mark');
    },
    [soundEnabled]
  );

  const handleToggleArrow = useCallback(
    (from: string, to: string) => {
      if (from === to) return;
      setArrows((prev) => {
        const exists = prev.some((a) => a.from === from && a.to === to);
        return exists
          ? prev.filter((a) => !(a.from === from && a.to === to))
          : [...prev, { from, to }];
      });
      if (soundEnabled) playWoodTap('mark');
    },
    [soundEnabled]
  );

  const handleClearAnnotations = useCallback(() => {
    setMarkedSquares((prev) => (prev.size > 0 ? new Set() : prev));
    setArrows((prev) => (prev.length > 0 ? [] : prev));
  }, []);

  const triggerInvalidFlash = useCallback((coord: string) => {
    if (invalidFlashTimerRef.current !== null) {
      window.clearTimeout(invalidFlashTimerRef.current);
    }
    setExternalInvalidFlashSq(coord);
    invalidFlashTimerRef.current = window.setTimeout(() => {
      setExternalInvalidFlashSq(null);
      invalidFlashTimerRef.current = null;
    }, 340);
  }, []);

  const handleSummonAt = useCallback(
    (type: SummonablePieceType, coord: string): boolean => {
      if (screen !== 'playing' || gameOverRef.current) return false;
      if (
        (type === 'sniper' || type === 'hypnotist') &&
        !canUseSpecialWorldPiece(worldProgressRef.current, type, isAdmin)
      ) {
        triggerInvalidFlash(coord);
        if (soundEnabled) playWoodTap('error');
        return false;
      }
      const cost = SUMMON_COSTS[type];
      if (availablePointsRef.current < cost) {
        triggerInvalidFlash(coord);
        if (soundEnabled) playWoodTap('error');
        return false;
      }
      const summonColor = matchMode === 'online' ? playerOnlineColor : 'white';
      if (!canSummonAt(piecesRef.current, coord, summonColor, type)) {
        triggerInvalidFlash(coord);
        if (soundEnabled) playWoodTap('error');
        return false;
      }

      const nextPts = availablePointsRef.current - cost;
      const nextBoard: BoardPiecesMap = {
        ...piecesRef.current,
        [coord]: { type, color: summonColor },
      };

      availablePointsRef.current = nextPts;
      setAvailablePoints(nextPts);
      piecesRef.current = nextBoard;
      setPieces(nextBoard);
      if (summonColor === 'white') {
        whiteSummonsRef.current += 1;
      } else {
        blackSummonsRef.current += 1;
      }
      setSelectedSummon(null);
      setDragSummonState(null);
      setSelectedSquare(null);
      setLastMove({ from: coord, to: coord });
      const summonText = `${summonColor === 'white' ? 'Trắng' : 'Đen'}: Triệu hồi ${PIECE_LABELS[type]} ${coord}`;
      recordReplayFrame(nextBoard, summonText, summonColor);
      pushActivity(summonColor, summonText);
      if (soundEnabled) playWoodTap('win');
      if (matchMode === 'online' && hasPlayedThreePawnDefense(nextBoard, summonColor)) {
        unlockAchievement('play_three_pawn_defense', false);
      }
      checkAndHandleEndgame(nextBoard, nextPts, botPointsRef.current);

      if (matchMode === 'online' && onlineRoomId) {
        const actionId = `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        lastActionIdRef.current = actionId;
        update(ref(rtdb, `rooms/${onlineRoomId}`), {
          [`board/${coord}`]: { type, color: summonColor },
          lastMove: { from: coord, to: coord },
          lastAction: {
            id: actionId,
            type: 'summon',
            color: summonColor,
            notation: summonText,
            coord,
            timestamp: Date.now(),
          },
          updatedAt: Date.now(),
        }).catch(() => {});
      }
      return true;
    },
    [
      checkAndHandleEndgame,
      isAdmin,
      matchMode,
      onlineRoomId,
      playerOnlineColor,
      pushActivity,
      recordReplayFrame,
      screen,
      soundEnabled,
      triggerInvalidFlash,
      unlockAchievement,
    ]
  );

  const handleSummonSquareClick = useCallback(
    (coord: string) => {
      if (!selectedSummon) return;
      handleSummonAt(selectedSummon, coord);
    },
    [handleSummonAt, selectedSummon]
  );

  const handleRegisterCoordFinder = useCallback(
    (fn: (clientX: number, clientY: number) => string | null) => {
      coordFinderRef.current = fn;
    },
    []
  );

  const findBoardCoordAtPoint = useCallback((clientX: number, clientY: number) => {
    return coordFinderRef.current ? coordFinderRef.current(clientX, clientY) : null;
  }, []);

  const handleMovePiece = useCallback(
    (from: string, to: string, promoteTo?: PromotionPieceType) => {
      const current = piecesRef.current;
      const piece = current[from];
      if (!piece) return;

      if (screen === 'playing') {
        if (gameOverRef.current) return;
        const isCheckedKingEscape =
          piece.type === 'king' && isMainKingInCheck(current, piece.color);
        if (Date.now() < playerCooldownUntil && !isCheckedKingEscape) {
          if (soundEnabled) playWoodTap('error');
          return;
        }
      }

      if (screen === 'playing') {
        if (matchMode === 'bot' && piece.color !== 'white') return;
        if (matchMode === 'online' && piece.color !== playerOnlineColor) return;
      }
      if (!getMainBoardLegalMoves(current, from).includes(to)) return;

      const isPromo = isMainPawnPromotionMove(current, from, to);
      if (isPromo && !promoteTo) {
        setPendingPromotion({ from, to, color: piece.color });
        return;
      }

      const wasCapture = Boolean(current[to]);
      const promoChoice = isPromo ? promoteTo ?? 'queen' : undefined;
      const notation = formatMoveNotation(current, from, to, piece.color, promoChoice);
      const nextBoard = applyMainBoardMove(current, from, to, promoChoice);

      if (sniperCooldownsRef.current[from] || sniperCooldownsRef.current[to]) {
        const nextCds = { ...sniperCooldownsRef.current };
        if (nextCds[from]) {
          nextCds[to] = nextCds[from];
          delete nextCds[from];
        } else {
          delete nextCds[to];
        }
        sniperCooldownsRef.current = nextCds;
        setSniperCooldowns(nextCds);
      }
      if (hypnotistCooldownsRef.current[from] || hypnotistCooldownsRef.current[to]) {
        const nextHypCds = { ...hypnotistCooldownsRef.current };
        if (nextHypCds[from]) {
          nextHypCds[to] = nextHypCds[from];
          delete nextHypCds[from];
        } else {
          delete nextHypCds[to];
        }
        hypnotistCooldownsRef.current = nextHypCds;
        setHypnotistCooldowns(nextHypCds);
      }
      if (hypnotizedPiecesRef.current[from] || hypnotizedPiecesRef.current[to]) {
        const nextHyp = { ...hypnotizedPiecesRef.current };
        if (nextHyp[from]) {
          nextHyp[to] = nextHyp[from];
          delete nextHyp[from];
        } else {
          delete nextHyp[to];
        }
        hypnotizedPiecesRef.current = nextHyp;
        setHypnotizedPieces(nextHyp);
      }

      setPendingPromotion(null);
      piecesRef.current = nextBoard;
      setPieces(nextBoard);
      setLastMove({ from, to });
      setSelectedSquare(null);
      setMarkedSquares((prev) => (prev.size > 0 ? new Set() : prev));
      setArrows((prev) => (prev.length > 0 ? [] : prev));

      if (screen === 'playing') {
        moveCountRef.current += 1;
        if (wasCapture) captureCountRef.current += 1;
        if (captureCountRef.current >= 2) {
          hadMidgameClashRef.current = true;
        }
        // Start mandatory 2-second move cooldown after moving a piece
        const nextCd = Date.now() + MOVE_COOLDOWN_MS;
        setPlayerCooldownUntil(nextCd);
        setNowTick(Date.now());
        recordReplayFrame(nextBoard, notation, piece.color);
        pushActivity(piece.color, notation);
        if (matchMode === 'online' && hasPlayedThreePawnDefense(nextBoard, piece.color)) {
          unlockAchievement('play_three_pawn_defense', true);
        }
        checkAndHandleEndgame(nextBoard, availablePointsRef.current, botPointsRef.current);

        if (matchMode === 'online' && onlineRoomId) {
          const actionId = `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          lastActionIdRef.current = actionId;
          update(ref(rtdb, `rooms/${onlineRoomId}`), {
            [`board/${from}`]: null,
            [`board/${to}`]: nextBoard[to] ?? null,
            lastMove: { from, to },
            lastAction: {
              id: actionId,
              type: 'move',
              color: piece.color,
              notation,
              from,
              to,
              timestamp: Date.now(),
            },
            updatedAt: Date.now(),
          }).catch(() => {});
        }
      }

      if (soundEnabled) playWoodTap('select');
    },
    [
      checkAndHandleEndgame,
      matchMode,
      onlineRoomId,
      playerCooldownUntil,
      playerOnlineColor,
      pushActivity,
      recordReplayFrame,
      screen,
      soundEnabled,
      unlockAchievement,
    ]
  );

  const handleSniperShoot = useCallback(
    (from: string, target: string) => {
      if (screen !== 'playing' || gameOverRef.current) return;
      const current = piecesRef.current;
      const shooter = current[from];
      const victim = current[target];
      if (!shooter || shooter.type !== 'sniper' || !victim) return;
      if (matchMode === 'bot' && shooter.color !== 'white') return;
      if (matchMode === 'online' && shooter.color !== playerOnlineColor) return;

      const now = Date.now();
      if (now < (sniperCooldownsRef.current[from] ?? 0)) {
        if (soundEnabled) playWoodTap('error');
        return;
      }
      if (!getSniperShotTargets(current, from).includes(target)) {
        if (soundEnabled) playWoodTap('error');
        return;
      }

      const nextBoard = applySniperShot(current, from, target);
      const nextCds = {
        ...sniperCooldownsRef.current,
        [from]: now + SNIPER_SHOT_COOLDOWN_MS,
      };
      delete nextCds[target];
      sniperCooldownsRef.current = nextCds;
      setSniperCooldowns(nextCds);
      if (hypnotistCooldownsRef.current[target]) {
        const nextHypCds = { ...hypnotistCooldownsRef.current };
        delete nextHypCds[target];
        hypnotistCooldownsRef.current = nextHypCds;
        setHypnotistCooldowns(nextHypCds);
      }
      if (hypnotizedPiecesRef.current[target]) {
        const nextHyp = { ...hypnotizedPiecesRef.current };
        delete nextHyp[target];
        hypnotizedPiecesRef.current = nextHyp;
        setHypnotizedPieces(nextHyp);
      }

      piecesRef.current = nextBoard;
      setPieces(nextBoard);
      setSelectedSquare(null);
      setNowTick(now);
      captureCountRef.current += 1;
      triggerSniperShotFx(from, target, shooter.color);

      const notation = `${shooter.color === 'white' ? 'Trắng' : 'Đen'}: Bắn Tỉa ${from} bắn hạ ${PIECE_LABELS[victim.type]} ${target}`;
      recordReplayFrame(nextBoard, notation, shooter.color);
      pushActivity(shooter.color, notation);
      if (soundEnabled) playWoodTap('win');
      checkAndHandleEndgame(nextBoard, availablePointsRef.current, botPointsRef.current);
    },
    [
      checkAndHandleEndgame,
      matchMode,
      playerOnlineColor,
      pushActivity,
      recordReplayFrame,
      screen,
      soundEnabled,
      triggerSniperShotFx,
    ]
  );

  const handleHypnotize = useCallback(
    (from: string, target: string) => {
      if (screen !== 'playing' || gameOverRef.current) return;
      const current = piecesRef.current;
      const caster = current[from];
      const victim = current[target];
      if (!caster || caster.type !== 'hypnotist' || !victim) return;
      if (matchMode === 'bot' && caster.color !== 'white') return;
      if (matchMode === 'online' && caster.color !== playerOnlineColor) return;

      const now = Date.now();
      if (now < (hypnotistCooldownsRef.current[from] ?? 0)) {
        if (soundEnabled) playWoodTap('error');
        return;
      }
      if (!getHypnotistTargets(current, from, hypnotizedPiecesRef.current).includes(target)) {
        if (soundEnabled) playWoodTap('error');
        return;
      }

      const nextBoard = applyHypnotize(current, from, target);
      const nextHypCds = {
        ...hypnotistCooldownsRef.current,
        [from]: now + HYPNOTIST_COOLDOWN_MS,
      };
      hypnotistCooldownsRef.current = nextHypCds;
      setHypnotistCooldowns(nextHypCds);

      const nextHyp = {
        ...hypnotizedPiecesRef.current,
        [target]: {
          originalColor: victim.color,
          controllerColor: caster.color,
          expiresAt: now + HYPNOTIST_CONTROL_DURATION_MS,
          nextAutoMoveAt: now + HYPNOTIST_AUTO_MOVE_COOLDOWN_MS,
        },
      };
      hypnotizedPiecesRef.current = nextHyp;
      setHypnotizedPieces(nextHyp);

      piecesRef.current = nextBoard;
      setPieces(nextBoard);
      setSelectedSquare(null);
      setNowTick(now);
      triggerHypnotistCastFx(from, target, caster.color);

      const notation = `${caster.color === 'white' ? 'Trắng' : 'Đen'}: Thôi Miên ${from} mê hoặc ${PIECE_LABELS[victim.type]} ${target} (30s)`;
      recordReplayFrame(nextBoard, notation, caster.color);
      pushActivity(caster.color, notation);
      if (soundEnabled) playWoodTap('win');
      checkAndHandleEndgame(nextBoard, availablePointsRef.current, botPointsRef.current);
    },
    [
      checkAndHandleEndgame,
      matchMode,
      playerOnlineColor,
      pushActivity,
      recordReplayFrame,
      screen,
      soundEnabled,
      triggerHypnotistCastFx,
    ]
  );

  const handleResetKings = useCallback(() => {
    setPieces(INITIAL_PIECES);
    piecesRef.current = INITIAL_PIECES;
    setSelectedSquare(null);
    setLastMove(null);
    if (soundEnabled) playWoodTap('flip');
  }, [soundEnabled]);

  const handleClear = useCallback(() => {
    setSelectedSquare(null);
    setMarkedSquares(new Set());
    setArrows([]);
  }, []);

  const handleDeleteHistory = useCallback((id: string) => {
    setHistoryRecords(deleteMatchRecord(id));
  }, []);

  const handleClearHistory = useCallback(() => {
    clearMatchHistory();
    setHistoryRecords([]);
  }, []);

  const openHistoryModal = useCallback((initialId: string | null = null, autoAnalyze = false) => {
    setHistoryInitialId(initialId);
    setHistoryAutoAnalyze(autoAnalyze);
    setShowHistoryModal(true);
  }, []);

  const closeHistoryModal = useCallback(() => {
    setShowHistoryModal(false);
    setHistoryInitialId(null);
    setHistoryAutoAnalyze(false);
    setExtraReplayRecord(null);
  }, []);

  const handleOpenCollectionMatch = useCallback(
    (record: MatchRecord, autoAnalyze: boolean) => {
      setShowBrilliantModal(false);
      setShowMemorableModal(false);
      setExtraReplayRecord(record);
      setHistoryInitialId(record.id);
      setHistoryAutoAnalyze(autoAnalyze);
      setShowHistoryModal(true);
    },
    []
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'f' || e.key === 'F') {
        if (!showExitConfirm && !showPlayModal && !showHistoryModal && !showHelpModal) handleFlip();
      } else if (e.key === 'Escape') {
        if (pendingPromotion) {
          setPendingPromotion(null);
        } else if (showBoardThemeModal) {
          setShowBoardThemeModal(false);
        } else if (showHelpModal) {
          setShowHelpModal(false);
        } else if (showHistoryModal) {
          closeHistoryModal();
        } else if (showPlayModal) {
          setShowPlayModal(false);
        } else if (showExitConfirm) {
          handleCancelExit();
        } else if (selectedSummon) {
          setSelectedSummon(null);
        } else if (screen === 'playing') {
          if (selectedSquare) {
            setSelectedSquare(null);
          } else {
            handleRequestExit();
          }
        } else {
          setSelectedSquare(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    selectedSquare,
    selectedSummon,
    pendingPromotion,
    showExitConfirm,
    showPlayModal,
    showHistoryModal,
    showHelpModal,
    handleFlip,
    handleCancelExit,
    handleRequestExit,
    closeHistoryModal,
  ]);

  const activeCoord = hoveredSquare ?? selectedSquare;
  const activePiece = activeCoord ? pieces[activeCoord] : null;
  const hasAnnotations = selectedSquare !== null || markedSquares.size > 0 || arrows.length > 0;
  const whiteKingSq = findMainKingSquare(pieces, 'white') ?? 'e1';
  const blackKingSq = findMainKingSquare(pieces, 'black') ?? 'e20';
  const kingsMoved = whiteKingSq !== 'e1' || blackKingSq !== 'e20';
  const whiteInCheck = useMemo(() => isMainKingInCheck(pieces, 'white'), [pieces]);
  const blackInCheck = useMemo(() => isMainKingInCheck(pieces, 'black'), [pieces]);
  const whiteWorkerCount = useMemo(() => countWorkerPawns(pieces, 'white'), [pieces]);
  const blackWorkerCount = useMemo(() => countWorkerPawns(pieces, 'black'), [pieces]);
  const blackPieceCount = useMemo(() => countPiecesByColor(pieces, 'black'), [pieces]);
  const blackSniperCount = useMemo(() => countSniperPieces(pieces, 'black'), [pieces]);
  const blackHypnotistCount = useMemo(() => countHypnotistPieces(pieces, 'black'), [pieces]);
  const allowedMoveColorsMemo = useMemo<PieceColor[]>(
    () =>
      matchMode === 'bot'
        ? ['white']
        : matchMode === 'online'
          ? [playerOnlineColor]
          : ['white', 'black'],
    [matchMode, playerOnlineColor]
  );

  const playerCooldownSec = Math.max(0, (playerCooldownUntil - nowTick) / 1000);
  const botCooldownSec = Math.max(0, (botCooldownUntil - nowTick) / 1000);
  const cooldownProgressPct = Math.min(100, (playerCooldownSec / (MOVE_COOLDOWN_MS / 1000)) * 100);

  const effectiveSummonHighlight =
    dragSummonState ??
    (selectedSummon ? { type: selectedSummon, hoverCoord: hoveredSquare } : null);

  const handleToggleMobileMode = useCallback(() => {
    setMobileMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('chess-legacy-mobile-mode', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleMobileSelectSummon = useCallback(
    (type: SummonablePieceType | null) => {
      setSelectedSummon((prev) => {
        const next = prev === type ? null : type;
        if (next) {
          const myColor: PieceColor = matchMode === 'online' ? playerOnlineColor : 'white';
          setScrollTarget({ zone: myColor === 'white' ? 'low' : 'high', nonce: Date.now() });
        }
        return next;
      });
    },
    [matchMode, playerOnlineColor]
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-app-theme', themeId);
    }
  }, [themeId]);

  // Playing view: Main 8×20 board (left) + 3 Summon Panels (middle) + Random Puzzle Board (right)
  if (screen === 'playing') {
    const botCfg = getBotConfig(botDifficulty);
    const activePlayerColor: PieceColor = matchMode === 'online' ? playerOnlineColor : 'white';
    const activeWorkerCount = activePlayerColor === 'white' ? whiteWorkerCount : blackWorkerCount;
    const activeInCheck = activePlayerColor === 'white' ? whiteInCheck : blackInCheck;
    const sniperOwned = isAdmin || Boolean(worldProgress.unlockedPieces.sniper);
    const sniperUnlocked = canUseSpecialWorldPiece(worldProgress, 'sniper', isAdmin);
    const sniperLockedHint = sniperOwned ? 'Chưa trang bị' : 'Phá Đảo 1';
    const hypnotistOwned = isAdmin || Boolean(worldProgress.unlockedPieces.hypnotist);
    const hypnotistUnlocked = canUseSpecialWorldPiece(worldProgress, 'hypnotist', isAdmin);
    const hypnotistLockedHint = hypnotistOwned ? 'Chưa trang bị' : 'Phá Đảo 2';
    const quickSummonItems = SUMMON_GROUPS.flatMap((g) => g.items).filter((item) => {
      if (item.type === 'sniper') return sniperUnlocked;
      if (item.type === 'hypnotist') return hypnotistUnlocked;
      return true;
    });

    return (
      <PieceSetContext.Provider value={pieceSetId}>
        <div
          data-app-theme={themeId}
          className={
            mobileMode
            ? 'min-h-[100dvh] w-full app-theme-surface text-[#f3efe9] flex flex-col'
            : 'min-h-screen w-full app-theme-surface text-[#f3efe9] p-3 sm:p-5 lg:p-6 flex flex-col justify-center items-start'
        }
      >
        {mobileMode ? (
          <div className="w-full max-w-[540px] mx-auto flex flex-col gap-2 px-2 pb-3 pt-1.5">
            {/* Sticky Compact Top Match Bar */}
            <header className="sticky top-0 z-30 -mx-2 px-2.5 py-2 app-header-surface border-b flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1 flex items-center justify-start gap-1.5 text-[11px] tabular-nums">
                {matchMode === 'online' && onlineRoomId ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d2725]/90 border border-[#17a89c]/45 text-[#6eece0] truncate">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#1cb3a5] animate-pulse shrink-0" />
                    <span className="truncate font-semibold">
                      {onlineRoomId} · {playerOnlineColor === 'white' ? 'Trắng' : 'Đen'}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141210]/80 border border-white/[0.12] text-[#e6dfd5] truncate">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        botIsSolving ? 'bg-[#d4a853]' : 'bg-[#7db580] animate-pulse'
                      }`}
                    />
                    <span className="truncate">
                      {activeWorldStage
                        ? `Màn ${activeWorldStage.stageNumber} (${activeWorldStage.elo})`
                        : `Bot ${botCfg.elo}`}{' '}
                      · {botPoints}đ · {botIsSolving ? 'Khóa quân' : 'Đang đi'}
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="px-2 py-1 rounded-lg bg-[#141210]/80 border border-[#d4a853]/45 font-mono text-xs font-bold text-[#e8c16d] tabular-nums">
                  {availablePoints}đ
                </div>
                <button
                  type="button"
                  onClick={() => setShowHelpModal(true)}
                  aria-label="Hướng dẫn cách chơi"
                  title="Cách chơi"
                  className="p-1.5 rounded-lg app-header-btn border transition cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowInstallAppModal(true)}
                  aria-label="Cài đặt & Tải App (EXE / APK)"
                  title="Cài đặt & Tải App (EXE / APK)"
                  className="p-1.5 rounded-lg bg-[#141210]/80 border border-[#d4a853]/45 text-[#f6e05e] hover:bg-[#141210] transition cursor-pointer"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(true)}
                  aria-label="Mở cài đặt"
                  className="p-1.5 rounded-lg bg-[#141210]/80 border border-[#d4a853]/45 text-[#e8c16d] hover:bg-[#141210] transition cursor-pointer"
                >
                  <Settings className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Main 8×20 Board (Compact dual-board viewport by default, expandable to full square) */}
            <div className="relative">
              <ChessBoard
                themeId={themeId}
                orientation={orientation}
                coordinateMode={coordinateMode}
                pieces={pieces}
                selectedSquare={selectedSquare}
                markedSquares={markedSquares}
                arrows={arrows}
                showCenterGuide={showCenterGuide}
                showLineGuides={showLineGuides}
                soundEnabled={soundEnabled}
                allowedMoveColors={allowedMoveColorsMemo}
                playerColor={activePlayerColor}
                lastMove={lastMove}
                cooldownRemainingSec={playerCooldownSec}
                sniperCooldowns={sniperCooldowns}
                sniperShotFx={sniperShotFx}
                hypnotistCooldowns={hypnotistCooldowns}
                hypnotizedPieces={hypnotizedPieces}
                hypnotistCastFx={hypnotistCastFx}
                nowMs={nowTick}
                summonHighlight={effectiveSummonHighlight}
                externalInvalidFlashSq={externalInvalidFlashSq}
                gameOver={Boolean(gameOverState)}
                mobileMode={true}
                compactViewport={!mobileBoardExpanded}
                scrollTarget={scrollTarget}
                onVisibleRangeChange={setVisibleRange}
                onSelectSquare={handleSelectSquare}
                onMovePiece={handleMovePiece}
                onSniperShoot={handleSniperShoot}
                onHypnotize={handleHypnotize}
                onSummonSquareClick={handleSummonSquareClick}
                onRegisterCoordFinder={handleRegisterCoordFinder}
                onClearAnnotations={handleClearAnnotations}
                onToggleMarkSquare={handleToggleMarkSquare}
                onToggleArrow={handleToggleArrow}
                onHoverSquare={setHoveredSquare}
              />
            </div>

            {/* Compact Cooldown + Rank Jump + Expand Toggle */}
            <div className="rounded-xl bg-[#1c1916] border border-white/[0.08] px-2.5 py-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums">
                <div className="min-w-0 truncate">
                  {whiteInCheck ? (
                    <span className="inline-flex items-center gap-1 text-[#f08b7d] font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Vua trắng bị chiếu!
                    </span>
                  ) : blackInCheck ? (
                    <span className="inline-flex items-center gap-1 text-[#e8c16d] font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Vua đen bị chiếu!
                    </span>
                  ) : playerCooldownSec > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[#e8c16d] font-medium">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Hồi: {playerCooldownSec.toFixed(1)}s
                    </span>
                  ) : (
                    <span className="text-[#9ec49f] font-medium">
                      Hàng {visibleRange.low}–{visibleRange.high} · Sẵn sàng
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMobileBoardExpanded((v) => !v)}
                  aria-label={mobileBoardExpanded ? 'Thu gọn bàn cờ' : 'Mở rộng bàn cờ'}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#d4a853]/18 border border-[#d4a853]/35 text-[#e8c16d] font-semibold cursor-pointer text-[10px] shrink-0"
                >
                  {mobileBoardExpanded ? (
                    <Minimize2 className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{mobileBoardExpanded ? '2 bàn' : 'Mở rộng'}</span>
                </button>
              </div>

              <div className="grid grid-cols-[1fr_1fr_1.22fr] gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => handleJumpRole('home')}
                  className="inline-flex items-center justify-center gap-1 px-1 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#e6dfd5] font-medium cursor-pointer whitespace-nowrap"
                >
                  <span>Thành nhà</span>
                  <kbd className="px-1 rounded bg-white/[0.1] text-[#e8c16d] text-[9px] leading-tight">1</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpRole('center')}
                  className="inline-flex items-center justify-center gap-1 px-1 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#e6dfd5] font-medium cursor-pointer whitespace-nowrap"
                >
                  <span>Trung tâm</span>
                  <kbd className="px-1 rounded bg-white/[0.1] text-[#e8c16d] text-[9px] leading-tight">2</kbd>
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpRole('opponent')}
                  className="inline-flex items-center justify-center gap-1 px-1 py-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#e6dfd5] font-medium cursor-pointer whitespace-nowrap"
                >
                  <span>Thành đối thủ</span>
                  <kbd className="px-1 rounded bg-white/[0.1] text-[#e8c16d] text-[9px] leading-tight">3</kbd>
                </button>
              </div>

              <div aria-hidden="true" className="w-full h-1 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    playerCooldownSec > 0 ? 'bg-[#d4a853]' : 'bg-[#7db580]'
                  }`}
                  style={{ width: `${playerCooldownSec > 0 ? cooldownProgressPct : 100}%` }}
                />
              </div>
            </div>

            {/* Quick Tap-to-Summon Bar (summon without leaving Puzzle view) */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 board-scroll">
              {quickSummonItems.map((item) => {
                const cost = SUMMON_COSTS[item.type];
                const cappedWorker = item.type === 'worker' && activeWorkerCount >= MAX_WORKER_PAWNS;
                const affordable =
                  !gameOverState && !activeInCheck && !cappedWorker && availablePoints >= cost;
                const isSelected = selectedSummon === item.type;

                return (
                  <button
                    key={item.type}
                    type="button"
                    disabled={!affordable}
                    onClick={() => handleMobileSelectSummon(item.type)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] shrink-0 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-[#d4a853]/25 border-[#d4a853] text-[#f6f2eb]'
                        : affordable
                          ? 'bg-white/[0.05] border-white/[0.12] text-[#f3efe9]'
                          : 'bg-white/[0.02] border-white/[0.06] text-[#8e867c]'
                    }`}
                  >
                    <span className="w-5 h-5 flex items-center justify-center shrink-0">
                      <ChessPiece type={item.type} color={activePlayerColor} />
                    </span>
                    <span className="font-medium whitespace-nowrap">{item.label}</span>
                    <span className="font-mono text-[10px] text-[#e8c16d]">{cost}đ</span>
                  </button>
                );
              })}
            </div>

            {selectedSummon && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[#d4a853]/14 border border-[#d4a853]/40 text-[11px] text-[#e8c16d] flex items-center justify-between gap-2">
                <span>
                  Chạm ô trống ở hàng {activePlayerColor === 'black' ? '18–20' : '1–3'} trên bàn cờ chính để đặt quân.
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSummon(null)}
                  className="px-2 py-0.5 rounded bg-white/[0.08] text-[#f3efe9] text-[10px] shrink-0 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}

            {/* Mobile Dock Switcher: Câu đố | Triệu hồi | Đối thủ | Trận đấu */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#1c1916] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setMobilePlayTab('puzzle')}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  mobilePlayTab === 'puzzle'
                    ? 'bg-[#d4a853] text-[#161412]'
                    : 'text-[#a8a096] hover:text-[#f3efe9]'
                }`}
              >
                <Puzzle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Câu đố</span>
              </button>
              <button
                type="button"
                onClick={() => setMobilePlayTab('summon')}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  mobilePlayTab === 'summon'
                    ? 'bg-[#d4a853] text-[#161412]'
                    : 'text-[#a8a096] hover:text-[#f3efe9]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Triệu hồi</span>
              </button>
              <button
                type="button"
                onClick={() => setMobilePlayTab('opponent')}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  mobilePlayTab === 'opponent'
                    ? 'bg-[#d4a853] text-[#161412]'
                    : 'text-[#a8a096] hover:text-[#f3efe9]'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Đối thủ</span>
              </button>
              <button
                type="button"
                onClick={() => setMobilePlayTab('menu')}
                className={`py-2 px-1 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                  mobilePlayTab === 'menu'
                    ? 'bg-[#d4a853] text-[#161412]'
                    : 'text-[#a8a096] hover:text-[#f3efe9]'
                }`}
              >
                <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Trận đấu</span>
              </button>
            </div>

            {/* Active Mobile Panel Content */}
            <div className="rounded-xl bg-[#1c1916] border border-white/[0.08] p-3">
              <div className={mobilePlayTab === 'puzzle' ? 'block' : 'hidden'}>
                <PuzzlePanel
                  key={sessionKey}
                  themeId={themeId}
                  soundEnabled={soundEnabled}
                  solvedCount={solvedCount}
                  availablePoints={availablePoints}
                  workerCount={activeWorkerCount}
                  isWorldMode={Boolean(activeWorldStage)}
                  mobileCompact={true}
                  onPuzzleSolved={handlePuzzleSolved}
                />
              </div>

              {mobilePlayTab === 'summon' && (
                <SummonPanel
                  availablePoints={availablePoints}
                  pieces={pieces}
                  workerCount={activeWorkerCount}
                  selectedSummon={selectedSummon}
                  onSelectSummon={handleMobileSelectSummon}
                  onSummonAt={handleSummonAt}
                  onDragSummonStateChange={setDragSummonState}
                  onInvalidDrop={triggerInvalidFlash}
                  getCoordAtClientPoint={findBoardCoordAtPoint}
                  soundEnabled={soundEnabled}
                  disabled={Boolean(gameOverState)}
                  inCheck={activeInCheck}
                  sniperUnlocked={sniperUnlocked}
                  sniperLockedHint={sniperLockedHint}
                  hypnotistUnlocked={hypnotistUnlocked}
                  hypnotistLockedHint={hypnotistLockedHint}
                  playerColor={activePlayerColor}
                  mobileCompact={true}
                  botInfo={
                    matchMode === 'bot'
                      ? {
                          difficulty: botDifficulty,
                          points: botPoints,
                          pieceCount: blackPieceCount,
                          cooldownSec: botCooldownSec,
                          isSolving: botIsSolving,
                          puzzleDifficulty: botPuzzleDiff,
                          puzzleReward: botPuzzleReward,
                          nextSolveProgress: botSolveProgress,
                          worldStageLabel: activeWorldStage
                            ? `Màn ${activeWorldStage.stageNumber}: ${activeWorldStage.name}`
                            : undefined,
                          worldElo: activeWorldStage?.elo,
                          worldSniperCount: activeWorldStage
                            ? blackSniperCount
                            : undefined,
                          worldMaxSnipers: activeWorldStage?.maxBotSnipers,
                          worldHypnotistCount: activeWorldStage
                            ? blackHypnotistCount
                            : undefined,
                          worldMaxHypnotists: activeWorldStage?.maxBotHypnotists,
                        }
                      : null
                  }
                />
              )}

              {mobilePlayTab === 'opponent' && (
                <div className="flex flex-col gap-3">
                  <LiveMiniBoard
                    pieces={pieces}
                    lastMove={lastMove}
                    themeId={themeId}
                    orientation={orientation}
                    playerColor={activePlayerColor}
                  />
                  <div className="rounded-lg bg-white/[0.025] border border-white/[0.07] p-2.5">
                    <div className="text-[11px] font-semibold text-[#d5cdc2] mb-1.5">
                      Diễn biến gần đây
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1 text-[11px]">
                      {activityFeed.length === 0 ? (
                        <p className="text-[#7e776e]">Chưa có nước đi nào.</p>
                      ) : (
                        activityFeed.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 text-[#c7bfb4]"
                          >
                            <span className="truncate">{item.text}</span>
                            <span className="font-mono text-[10px] text-[#7e776e] shrink-0 tabular-nums">
                              {item.timeSec}s
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}



              {mobilePlayTab === 'menu' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleFlip}
                    className="py-2.5 px-3 text-xs font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xoay bàn cờ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(true)}
                    className="py-2.5 px-3 text-xs font-medium rounded-lg border border-[#d4a853]/35 bg-[#d4a853]/12 text-[#e8c16d] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cài đặt</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInstallAppModal(true)}
                    className="py-2.5 px-3 text-xs font-semibold rounded-lg border border-[#d4a853]/45 bg-[#d4a853]/20 text-[#f6e05e] hover:bg-[#d4a853]/30 flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Cài đặt ra Desktop (PC) dạng .EXE hoặc điện thoại dạng .APK"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tải App (.EXE / .APK)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResignClick}
                    disabled={Boolean(gameOverState)}
                    className="py-2.5 px-3 text-xs font-semibold rounded-lg border border-[#e06c5c]/40 bg-[#e06c5c]/12 text-[#f08b7d] disabled:opacity-40 cursor-pointer"
                  >
                    Đầu hàng
                  </button>
                  <button
                    type="button"
                    onClick={handleDrawClick}
                    disabled={Boolean(gameOverState)}
                    className="py-2.5 px-3 text-xs font-semibold rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] disabled:opacity-40 cursor-pointer"
                  >
                    Hòa cờ
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
        <div className="w-full flex flex-col lg:flex-row items-start justify-start gap-5 xl:gap-6">
          {/* Left: Main 8×20 board + cooldown bar + quick zone jump */}
          <main
            aria-label="Bàn cờ vua 8×20"
            className="w-full max-w-[min(calc(100vh-116px),560px)] min-w-0 shrink-1 flex flex-col gap-2.5"
          >
            {matchMode === 'online' && onlineRoomId && (
              <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-[#17a89c]/15 border border-[#17a89c]/35 text-xs text-[#1cb3a5]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#1cb3a5] animate-pulse" />
                  <span className="font-semibold">Phòng: {onlineRoomId}</span>
                  <span className="text-[#a8a096]">|</span>
                  <span>Bạn cầm: <strong className="text-[#f6f2eb]">{playerOnlineColor === 'white' ? 'Quân Trắng' : 'Quân Đen'}</strong></span>
                </div>
                {onlineOpponentEmail && !onlineOpponentEmail.includes('@') && (
                  <span className="text-[11px] text-[#b7afa4]">
                    vs {onlineOpponentEmail}
                  </span>
                )}
              </div>
            )}

            <div className="relative">
              <ChessBoard
                themeId={themeId}
                orientation={orientation}
                coordinateMode={coordinateMode}
                pieces={pieces}
                selectedSquare={selectedSquare}
                markedSquares={markedSquares}
                arrows={arrows}
                showCenterGuide={showCenterGuide}
                showLineGuides={showLineGuides}
                soundEnabled={soundEnabled}
                allowedMoveColors={allowedMoveColorsMemo}
                playerColor={matchMode === 'online' ? playerOnlineColor : 'white'}
                lastMove={lastMove}
                cooldownRemainingSec={playerCooldownSec}
                sniperCooldowns={sniperCooldowns}
                sniperShotFx={sniperShotFx}
                hypnotistCooldowns={hypnotistCooldowns}
                hypnotizedPieces={hypnotizedPieces}
                hypnotistCastFx={hypnotistCastFx}
                nowMs={nowTick}
                summonHighlight={effectiveSummonHighlight}
                externalInvalidFlashSq={externalInvalidFlashSq}
                gameOver={Boolean(gameOverState)}
                scrollTarget={scrollTarget}
                onVisibleRangeChange={setVisibleRange}
                onSelectSquare={handleSelectSquare}
                onMovePiece={handleMovePiece}
                onSniperShoot={handleSniperShoot}
                onHypnotize={handleHypnotize}
                onSummonSquareClick={handleSummonSquareClick}
                onRegisterCoordFinder={handleRegisterCoordFinder}
                onClearAnnotations={handleClearAnnotations}
                onToggleMarkSquare={handleToggleMarkSquare}
                onToggleArrow={handleToggleArrow}
                onHoverSquare={setHoveredSquare}
              />
            </div>

            {/* Cooldown + check indicator + quick jump bar */}
            <div className="rounded-xl bg-[#1c1916] border border-white/[0.08] px-3 py-2.5 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <div className="flex items-center gap-2 min-w-0">
                  {whiteInCheck ? (
                    <span className="inline-flex items-center gap-1.5 text-[#f08b7d] font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Vua trắng đang bị chiếu — bắt buộc đi Vua!
                    </span>
                  ) : blackInCheck ? (
                    <span className="inline-flex items-center gap-1.5 text-[#e8c16d] font-semibold">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Vua đen đang bị chiếu!
                    </span>
                  ) : playerCooldownSec > 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-[#e8c16d] font-medium">
                      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Hồi chiêu đi quân: {playerCooldownSec.toFixed(1)}s
                    </span>
                  ) : (
                    <span className="text-[#9ec49f] font-medium">
                      {matchMode === 'online'
                        ? 'Sẵn sàng di chuyển · Đối đầu trực tuyến'
                        : activeWorldStage
                          ? `Sẵn sàng di chuyển · World Màn ${activeWorldStage.stageNumber}: ${activeWorldStage.name} (${activeWorldStage.elo} Elo)`
                          : `Sẵn sàng di chuyển · Đấu Bot ${botCfg.elo} Elo`}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleJumpRole('home')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#e6dfd5] font-medium cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Thành nhà</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-white/[0.1] text-[#e8c16d] text-[10px] leading-none font-semibold">1</kbd>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJumpRole('center')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#e6dfd5] font-medium cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Trung tâm</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-white/[0.1] text-[#e8c16d] text-[10px] leading-none font-semibold">2</kbd>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJumpRole('opponent')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-[#e6dfd5] font-medium cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <span>Thành đối thủ</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-white/[0.1] text-[#e8c16d] text-[10px] leading-none font-semibold">3</kbd>
                  </button>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-100 ${
                    playerCooldownSec > 0 ? 'bg-[#d4a853]' : 'bg-[#7db580]'
                  }`}
                  style={{ width: `${playerCooldownSec > 0 ? cooldownProgressPct : 100}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8e867c] tabular-nums">
                <span>
                  Hàng {visibleRange.low}–{visibleRange.high} · Vua: {whiteKingSq} (1–8) /{' '}
                  {blackKingSq} (13–20)
                </span>
                <span>Hậu &amp; Xe đi tối đa 4 ô</span>
              </div>
            </div>
          </main>

          {/* Middle: 4 Summon Tables right beside the main board */}
          <SummonPanel
            availablePoints={availablePoints}
            pieces={pieces}
            workerCount={activeWorkerCount}
            selectedSummon={selectedSummon}
            onSelectSummon={setSelectedSummon}
            onSummonAt={handleSummonAt}
            onDragSummonStateChange={setDragSummonState}
            onInvalidDrop={triggerInvalidFlash}
            getCoordAtClientPoint={findBoardCoordAtPoint}
            soundEnabled={soundEnabled}
            disabled={Boolean(gameOverState)}
            inCheck={activeInCheck}
            sniperUnlocked={sniperUnlocked}
            sniperLockedHint={sniperLockedHint}
            hypnotistUnlocked={hypnotistUnlocked}
            hypnotistLockedHint={hypnotistLockedHint}
            playerColor={matchMode === 'online' ? playerOnlineColor : 'white'}
            botInfo={
              matchMode === 'bot'
                ? {
                    difficulty: botDifficulty,
                    points: botPoints,
                    pieceCount: blackPieceCount,
                    cooldownSec: botCooldownSec,
                    isSolving: botIsSolving,
                    puzzleDifficulty: botPuzzleDiff,
                    puzzleReward: botPuzzleReward,
                    nextSolveProgress: botSolveProgress,
                    worldStageLabel: activeWorldStage
                      ? `Màn ${activeWorldStage.stageNumber}: ${activeWorldStage.name}`
                      : undefined,
                    worldElo: activeWorldStage?.elo,
                    worldSniperCount: activeWorldStage
                      ? blackSniperCount
                      : undefined,
                    worldMaxSnipers: activeWorldStage?.maxBotSnipers,
                    worldHypnotistCount: activeWorldStage
                      ? blackHypnotistCount
                      : undefined,
                    worldMaxHypnotists: activeWorldStage?.maxBotHypnotists,
                  }
                : null
            }
          />

          {/* Right: Live Mini Board + Puzzle board + exit/history buttons */}
          <div className="w-full lg:w-auto flex flex-col items-start gap-3 shrink-0">
            <LiveMiniBoard
              pieces={pieces}
              lastMove={lastMove}
              themeId={themeId}
              orientation={orientation}
              playerColor={activePlayerColor}
            />

            <PuzzlePanel
              key={sessionKey}
              themeId={themeId}
              soundEnabled={soundEnabled}
              solvedCount={solvedCount}
              availablePoints={availablePoints}
              workerCount={activeWorkerCount}
              isWorldMode={Boolean(activeWorldStage)}
              onPuzzleSolved={handlePuzzleSolved}
            />

            <div className="w-full rounded-xl bg-[#1c1916] border border-white/[0.08] p-2.5 flex flex-col gap-2">
              <div className="w-full grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleResignClick}
                  disabled={Boolean(gameOverState)}
                  className="py-2 px-3 text-xs font-semibold rounded-lg border border-[#e06c5c]/40 bg-[#e06c5c]/10 text-[#f08b7d] hover:bg-[#e06c5c]/20 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-center"
                >
                  Đầu hàng
                </button>
                <button
                  type="button"
                  onClick={handleDrawClick}
                  disabled={Boolean(gameOverState)}
                  className="py-2 px-3 text-xs font-semibold rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed text-center"
                >
                  Hòa cờ
                </button>
              </div>

              <div className="w-full flex items-center justify-between gap-3 pt-1 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={handleRequestExit}
                  aria-label="Quay lại sảnh"
                  className="inline-flex items-center gap-1.5 text-xs text-[#8e867c] hover:text-[#e6dfd5] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Quay lại sảnh</span>
                </button>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowHelpModal(true)}
                    aria-label="Hướng dẫn cách chơi"
                    title="Cách chơi"
                    className="inline-flex items-center gap-1 text-xs text-[#a8a096] hover:text-[#e8c16d] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowSettingsModal(true)}
                    aria-label="Mở cài đặt"
                    title="Cài đặt"
                    className="inline-flex items-center gap-1 text-xs text-[#a8a096] hover:text-[#e8c16d] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <Settings className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Cài đặt</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openHistoryModal(null, false)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#a8a096] hover:text-[#e8c16d] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                  >
                    <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Lịch sử ({historyRecords.length})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
        )}

        <MatchDialogs
          pendingPromotion={pendingPromotion}
          onPromote={handleMovePiece}
          onCancelPromotion={() => setPendingPromotion(null)}
          showResignConfirm={showResignConfirm}
          onCancelResign={() => setShowResignConfirm(false)}
          onConfirmResign={handleConfirmResign}
          showDrawConfirm={showDrawConfirm}
          onCancelDraw={() => setShowDrawConfirm(false)}
          onConfirmDraw={handleConfirmDraw}
          opponentDrawOffered={opponentDrawOffered}
          onDeclineOpponentDraw={() => setOpponentDrawOffered(false)}
          onAcceptOpponentDraw={() => {
            setOpponentDrawOffered(false);
            if (onlineRoomId) {
              update(ref(rtdb, `rooms/${onlineRoomId}`), {
                status: 'draw_accepted',
              }).catch(() => {});
            }
            const drawReason = 'Hai bên đã đồng ý hòa cờ.';
            gameOverRef.current = true;
            setGameOverState({ winner: playerOnlineColor, reason: drawReason, isDraw: true });
            persistCurrentMatch('draw', drawReason, true);
            if (soundEnabled) playWoodTap('select');
          }}
          gameOverState={gameOverState}
          matchMode={matchMode}
          playerOnlineColor={playerOnlineColor}
          botDifficulty={botDifficulty}
          worldBotElo={activeWorldStage?.elo}
          solvedCount={solvedCount}
          moveCount={moveCountRef.current}
          whiteSummons={whiteSummonsRef.current}
          blackSummons={blackSummonsRef.current}
          matchId={matchIdRef.current}
          matchStartedAt={matchStartedAtRef.current}
          frames={framesRef.current}
          historyRecords={historyRecords}
          memorableIds={memorableIds}
          onOpenHistory={openHistoryModal}
          onQuickAnalysisComplete={handleMatchAnalysisComplete}
          onReplayOrNewMatch={() => {
            if (matchMode === 'online') {
              handleRequestExit();
              setShowPlayModal(true);
            } else if (activeWorldStage) {
              if (
                isAdmin ||
                (isWorldStageUnlocked(worldProgressRef.current, activeWorldStage, false) &&
                  worldProgressRef.current.attemptsLeft > 0)
              ) {
                handleStartWorldStage(activeWorldStage);
              } else {
                handleRequestExit();
                setShowWorldModal(true);
              }
            } else {
              beginMatch(matchMode, botDifficulty);
            }
          }}
          onToggleMemorable={handleToggleMemorableMatch}
          onRequestExit={handleRequestExit}
          showExitConfirm={showExitConfirm}
          onCancelExit={handleCancelExit}
          onConfirmExit={handleConfirmExit}
        />

        <Suspense fallback={null}>
          {showHistoryModal && (
            <MatchHistoryModal
              records={historyModalRecords}
              themeId={themeId}
              initialSelectedId={historyInitialId}
              autoAnalyze={historyAutoAnalyze}
              onClose={closeHistoryModal}
              onDelete={handleDeleteHistory}
              onClearAll={handleClearHistory}
              onAnalysisComplete={handleMatchAnalysisComplete}
              memorableIds={memorableIds}
              onToggleMemorable={handleToggleMemorableMatch}
            />
          )}

          {showSettingsModal && (
            <SettingsModal
              mobileMode={mobileMode}
              onToggleMobileMode={handleToggleMobileMode}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled((v) => !v)}
              themeId={themeId}
              onChangeTheme={handleSelectTheme}
              geniusUnlocked={geniusUnlocked}
              geniusDarkAvailable={geniusDarkAvailable}
              geniusMasterAvailable={geniusMasterAvailable}
              isAdmin={isAdmin}
              coordinateMode={coordinateMode}
              onChangeCoordinateMode={setCoordinateMode}
              showCenterGuide={showCenterGuide}
              onToggleCenterGuide={() => setShowCenterGuide((v) => !v)}
              showLineGuides={showLineGuides}
              onToggleLineGuides={() => setShowLineGuides((v) => !v)}
              onClose={() => setShowSettingsModal(false)}
            />
          )}

          {showHelpModal && (
            <HowToPlayModal onClose={() => setShowHelpModal(false)} />
          )}

          {showBoardThemeModal && (
            <BoardThemeModal
              themeId={themeId}
              pieceSetId={pieceSetId}
              geniusUnlocked={geniusUnlocked}
              brilliantMoveCount={brilliantMoveCount}
              geniusDarkExpanded={geniusDarkExpanded}
              isAdmin={isAdmin}
              onExpandGeniusDark={handleExpandGeniusDark}
              onChangeTheme={handleSelectTheme}
              onChangePieceSet={setPieceSetId}
              onClose={() => setShowBoardThemeModal(false)}
            />
          )}
        </Suspense>
      </div>
      </PieceSetContext.Provider>
    );
  }

  return (
    <PieceSetContext.Provider value={pieceSetId}>
    <div data-app-theme={themeId} className="min-h-screen flex flex-col app-theme-surface text-[#f3efe9]">
      <LobbyScreen
        mobileMode={mobileMode}
        themeId={themeId}
        pieceSetId={pieceSetId}
        coordinateMode={coordinateMode}
        onChangeCoordinateMode={setCoordinateMode}
        showCenterGuide={showCenterGuide}
        onToggleCenterGuide={() => setShowCenterGuide((v) => !v)}
        showLineGuides={showLineGuides}
        onToggleLineGuides={() => setShowLineGuides((v) => !v)}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        lobbySim={lobbySim}
        lobbyScrollTarget={lobbyScrollTarget}
        currentUser={currentUser}
        myRtdbProfile={myRtdbProfile}
        isAdmin={isAdmin}
        friendsList={friendsList}
        incomingRequests={incomingRequests}
        achievements={achievements}
        brilliantMatchesCount={brilliantMatches.length}
        memorableMatchesCount={memorableMatches.length}
        mobileLobbyTab={mobileLobbyTab}
        onChangeMobileLobbyTab={setMobileLobbyTab}
        activeCoord={activeCoord}
        activePiece={activePiece}
        kingsMoved={kingsMoved}
        hasAnnotations={hasAnnotations}
        markedSquaresCount={markedSquares.size}
        arrowsCount={arrows.length}
        whiteKingSq={whiteKingSq}
        blackKingSq={blackKingSq}
        onResetKings={handleResetKings}
        onClearAnnotations={handleClear}
        historyRecords={historyRecords}
        onOpenPlayModal={() => setShowPlayModal(true)}
        onOpenHelpModal={() => setShowHelpModal(true)}
        onOpenSettingsModal={() => setShowSettingsModal(true)}
        onOpenStudyModal={() => setShowStudyModal(true)}
        onOpenAchievementsModal={() => setShowAchievementsModal(true)}
        onOpenBrilliantModal={() => setShowBrilliantModal(true)}
        onOpenMemorableModal={() => setShowMemorableModal(true)}
        onOpenWorldModal={() => setShowWorldModal(true)}
        worldAttemptsLeft={worldProgress.attemptsLeft}
        onOpenEquipModal={() => setShowEquipModal(true)}
        onOpenAdminLab={isAdmin ? () => setShowAdminLabModal(true) : undefined}
        equippedSpecialCount={getEffectiveEquippedSpecialPieces(worldProgress, isAdmin).length}
        onOpenBoardThemeModal={() => setShowBoardThemeModal(true)}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onOpenAddFriendModal={(tab) => {
          setAddFriendInitialTab(tab);
          setShowAddFriendModal(true);
        }}
        onSelectFriend={(fid) => setSelectedFriendUid(fid)}
        onOpenHistoryModal={openHistoryModal}
        onOpenInstallModal={() => setShowInstallAppModal(true)}
      />

      <Suspense fallback={null}>
        {showSettingsModal && (
          <SettingsModal
            mobileMode={mobileMode}
            onToggleMobileMode={handleToggleMobileMode}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            themeId={themeId}
            onChangeTheme={handleSelectTheme}
            geniusUnlocked={geniusUnlocked}
            geniusDarkAvailable={geniusDarkAvailable}
            geniusMasterAvailable={geniusMasterAvailable}
            isAdmin={isAdmin}
            coordinateMode={coordinateMode}
            onChangeCoordinateMode={setCoordinateMode}
            showCenterGuide={showCenterGuide}
            onToggleCenterGuide={() => setShowCenterGuide((v) => !v)}
            showLineGuides={showLineGuides}
            onToggleLineGuides={() => setShowLineGuides((v) => !v)}
            onClose={() => setShowSettingsModal(false)}
          />
        )}

        {showHelpModal && (
          <HowToPlayModal onClose={() => setShowHelpModal(false)} />
        )}

        {showAuthModal && (
          <AuthProfileModal onClose={() => setShowAuthModal(false)} />
        )}

        {showAddFriendModal && currentUser && (
          <AddFriendModal
            currentUserProfile={
              myRtdbProfile ||
              parsePlayerEntry(currentUser.uid, {
                uid: currentUser.uid,
                email: currentUser.email || '',
                displayName: currentUser.displayName || 'Kỳ thủ',
              })
            }
            friendUids={new Set(friendUids)}
            incomingRequests={incomingRequests}
            sentRequestUids={sentRequestUids}
            initialTab={addFriendInitialTab}
            onClose={() => setShowAddFriendModal(false)}
            onOpenFriend={(fid) => setSelectedFriendUid(fid)}
          />
        )}

        {selectedFriendUid && currentUser && (
          <FriendDetailModal
            currentUserUid={currentUser.uid}
            currentUserName={
              myRtdbProfile?.displayName ||
              currentUser.displayName ||
              'Kỳ thủ'
            }
            friendUid={selectedFriendUid}
            initialFriend={friendsList.find((f) => f.uid === selectedFriendUid) || null}
            onClose={() => setSelectedFriendUid(null)}
          />
        )}

        {showPlayModal && (
          <PlayModeModal
            onClose={() => setShowPlayModal(false)}
            onStartBot={(diff) => beginMatch('bot', diff)}
            onStartOnlineMatch={(roomCode, color, board) => {
              setShowPlayModal(false);
              startOnlineGame(roomCode, color, board);
            }}
          />
        )}

        {showHistoryModal && (
          <MatchHistoryModal
            records={historyModalRecords}
            themeId={themeId}
            initialSelectedId={historyInitialId}
            autoAnalyze={historyAutoAnalyze}
            onClose={closeHistoryModal}
            onDelete={handleDeleteHistory}
            onClearAll={handleClearHistory}
            onAnalysisComplete={handleMatchAnalysisComplete}
            memorableIds={memorableIds}
            onToggleMemorable={handleToggleMemorableMatch}
          />
        )}

        {showBoardThemeModal && (
          <BoardThemeModal
            themeId={themeId}
            pieceSetId={pieceSetId}
            geniusUnlocked={geniusUnlocked}
            brilliantMoveCount={brilliantMoveCount}
            geniusDarkExpanded={geniusDarkExpanded}
            isAdmin={isAdmin}
            onExpandGeniusDark={handleExpandGeniusDark}
            onChangeTheme={handleSelectTheme}
            onChangePieceSet={setPieceSetId}
            onClose={() => setShowBoardThemeModal(false)}
          />
        )}

        {showStudyModal && (
          <StudyModal
            isOpen={true}
            themeId={themeId}
            soundEnabled={soundEnabled}
            onClose={() => setShowStudyModal(false)}
            onStartOpeningGame={(id) => {
              setActiveStudyOpening(id);
              beginMatch('bot', 'medium');
            }}
          />
        )}

        {showAchievementsModal && (
          <AchievementsModal
            achievements={achievements}
            brilliantMoveCount={brilliantMoveCount}
            isAdmin={isAdmin}
            onClose={() => setShowAchievementsModal(false)}
          />
        )}

        {showBrilliantModal && (
          <BrilliantMatchesModal
            entries={brilliantMatches}
            memorableIds={memorableIds}
            onOpenMatch={handleOpenCollectionMatch}
            onToggleMemorable={handleToggleMemorableMatch}
            onDelete={handleDeleteBrilliantMatch}
            onClose={() => setShowBrilliantModal(false)}
          />
        )}

        {showMemorableModal && (
          <MemorableMatchesModal
            entries={memorableMatches}
            historyRecords={historyRecords}
            onSaveMatch={handleSaveMemorableMatch}
            onUpdateMeta={handleUpdateMemorableMeta}
            onDelete={handleDeleteMemorableMatch}
            onOpenMatch={handleOpenCollectionMatch}
            onClose={() => setShowMemorableModal(false)}
          />
        )}

        {showWorldModal && (
          <WorldModal
            isAdmin={isAdmin}
            progress={worldProgress}
            onStartStage={handleStartWorldStage}
            onClose={() => setShowWorldModal(false)}
          />
        )}

        {showEquipModal && (
          <EquipModal
            isAdmin={isAdmin}
            progress={worldProgress}
            onToggleEquip={handleToggleEquipSpecial}
            onClose={() => setShowEquipModal(false)}
          />
        )}

        {showAdminLabModal && isAdmin && (
          <AnalysisLabModal onClose={() => setShowAdminLabModal(false)} />
        )}

        {showInstallAppModal && (
          <InstallAppModal
            isOpen={showInstallAppModal}
            onClose={() => setShowInstallAppModal(false)}
          />
        )}
      </Suspense>

      {achievementToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] max-w-[92vw] px-4 py-3 rounded-2xl bg-[#241f18] border border-[#d4a853]/65 shadow-2xl flex items-center gap-3 text-[#f6f2eb]"
        >
          <div className="w-8 h-8 rounded-xl bg-[#d4a853] flex items-center justify-center text-[#141210] shrink-0">
            <Award className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#e8c16d]">
              Mở khóa thành tựu mới
            </p>
            <p className="text-xs font-semibold text-[#f6f2eb] truncate">
              {achievementToast.title}
            </p>
            {achievementToast.subtitle && (
              <p className="text-[11px] text-[#7ae6db] truncate">
                {achievementToast.subtitle}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
    </PieceSetContext.Provider>
  );
}
