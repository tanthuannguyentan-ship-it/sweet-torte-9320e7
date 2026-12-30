import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useCallback,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Bot, Clock, Lock, Puzzle, Sparkles } from 'lucide-react';
import {
  BOARD_RANKS,
  MAX_WORKER_PAWNS,
  SUMMON_COSTS,
  SUMMON_GROUPS,
  WHITE_SUMMON_MAX_RANK,
  WHITE_SUMMON_MIN_RANK,
  canSummonAt,
  type BoardPiecesMap,
  type PieceColor,
  type PieceType,
  type SummonablePieceType,
} from '../boardConfig';
import { getBotConfig, type BotDifficultyId } from '../botEngine';
import { DIFFICULTY_LABELS, type PuzzleDifficulty } from '../chessEngine';
import { ChessPiece } from './ChessPiece';
import { playWoodTap } from '../sound';

interface SummonPanelProps {
  availablePoints: number;
  pieces: BoardPiecesMap;
  workerCount: number;
  selectedSummon: SummonablePieceType | null;
  onSelectSummon: (type: SummonablePieceType | null) => void;
  onSummonAt: (type: SummonablePieceType, coord: string) => boolean;
  onDragSummonStateChange: (
    state: { type: SummonablePieceType; hoverCoord: string | null } | null
  ) => void;
  onInvalidDrop: (coord: string) => void;
  getCoordAtClientPoint: (clientX: number, clientY: number) => string | null;
  soundEnabled: boolean;
  disabled?: boolean;
  inCheck?: boolean;
  sniperUnlocked?: boolean;
  sniperLockedHint?: string;
  hypnotistUnlocked?: boolean;
  hypnotistLockedHint?: string;
  botInfo?: {
    difficulty: BotDifficultyId;
    points: number;
    pieceCount: number;
    cooldownSec: number;
    isSolving: boolean;
    puzzleDifficulty: PuzzleDifficulty;
    puzzleReward: number;
    nextSolveProgress: number;
    worldStageLabel?: string;
    worldElo?: number;
    worldSniperCount?: number;
    worldMaxSnipers?: number;
    worldHypnotistCount?: number;
    worldMaxHypnotists?: number;
  } | null;
  playerColor?: PieceColor;
  mobileCompact?: boolean;
}

interface SummonDragSession {
  type: SummonablePieceType;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lifted: boolean;
}

export function SummonPanel({
  availablePoints,
  pieces,
  workerCount,
  selectedSummon,
  onSelectSummon,
  onSummonAt,
  onDragSummonStateChange,
  onInvalidDrop,
  getCoordAtClientPoint,
  soundEnabled,
  disabled = false,
  inCheck = false,
  sniperUnlocked = false,
  sniperLockedHint = 'Phá Đảo 1',
  hypnotistUnlocked = false,
  hypnotistLockedHint = 'Phá Đảo 2',
  botInfo = null,
  playerColor = 'white',
  mobileCompact = false,
}: SummonPanelProps) {
  const [dragVisual, setDragVisual] = useState<{
    type: SummonablePieceType;
    x: number;
    y: number;
  } | null>(null);

  const floatingRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<SummonDragSession | null>(null);
  const suppressClickRef = useRef<boolean>(false);

  const piecesRef = useRef(pieces);
  const onSummonAtRef = useRef(onSummonAt);
  const onDragChangeRef = useRef(onDragSummonStateChange);
  const onInvalidDropRef = useRef(onInvalidDrop);
  const getCoordRef = useRef(getCoordAtClientPoint);
  const soundRef = useRef(soundEnabled);

  useEffect(() => {
    piecesRef.current = pieces;
    onSummonAtRef.current = onSummonAt;
    onDragChangeRef.current = onDragSummonStateChange;
    onInvalidDropRef.current = onInvalidDrop;
    getCoordRef.current = getCoordAtClientPoint;
    soundRef.current = soundEnabled;
  }, [
    pieces,
    onSummonAt,
    onDragSummonStateChange,
    onInvalidDrop,
    getCoordAtClientPoint,
    soundEnabled,
  ]);

  const stopDrag = useCallback(() => {
    dragRef.current = null;
    setDragVisual(null);
    onDragChangeRef.current(null);
    document.body.classList.remove('puzzle-dragging-cursor');
  }, []);

  useLayoutEffect(() => {
    const el = floatingRef.current;
    if (!el || !dragVisual) return;
    el.style.width = '54px';
    el.style.height = '54px';
    el.style.transform = `translate3d(${dragVisual.x - 27}px, ${dragVisual.y - 27}px, 0) scale(1.1)`;
  }, [dragVisual]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;

      if (!drag.lifted) {
        if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) return;
        drag.lifted = true;
        document.body.classList.add('puzzle-dragging-cursor');
        setDragVisual({ type: drag.type, x: e.clientX, y: e.clientY });
      }

      const fl = floatingRef.current;
      if (fl) {
        fl.style.transform = `translate3d(${e.clientX - 27}px, ${e.clientY - 27}px, 0) scale(1.1)`;
      }

      const hovered = getCoordRef.current(e.clientX, e.clientY);
      onDragChangeRef.current({ type: drag.type, hoverCoord: hovered });
    };

    const onPointerEnd = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      const wasLifted = drag.lifted;
      const type = drag.type;
      stopDrag();

      if (!wasLifted) return;

      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      if (e.type === 'pointercancel') return;

      const coord = getCoordRef.current(e.clientX, e.clientY);
      if (!coord) return;

      if (canSummonAt(piecesRef.current, coord, playerColor, type)) {
        onSummonAtRef.current(type, coord);
      } else {
        onInvalidDropRef.current(coord);
        if (soundRef.current) playWoodTap('error');
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);
    return () => {
      document.body.classList.remove('puzzle-dragging-cursor');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
    };
  }, [stopDrag]);

  const handlePiecePointerDown = (
    e: ReactPointerEvent<HTMLButtonElement>,
    type: SummonablePieceType,
    cost: number
  ) => {
    if (disabled || inCheck) {
      if (inCheck && soundEnabled) playWoodTap('error');
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (type === 'sniper' && !sniperUnlocked) {
      if (soundEnabled) playWoodTap('error');
      return;
    }
    if (type === 'hypnotist' && !hypnotistUnlocked) {
      if (soundEnabled) playWoodTap('error');
      return;
    }
    if (type === 'worker' && workerCount >= MAX_WORKER_PAWNS) {
      if (soundEnabled) playWoodTap('error');
      return;
    }
    if (availablePoints < cost) {
      if (soundEnabled) playWoodTap('error');
      return;
    }

    dragRef.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lifted: false,
    };
    onDragSummonStateChange({ type, hoverCoord: null });
  };

  const handlePieceClick = (type: SummonablePieceType, cost: number) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (disabled || inCheck || availablePoints < cost) return;
    if (type === 'sniper' && !sniperUnlocked) return;
    if (type === 'hypnotist' && !hypnotistUnlocked) return;
    if (type === 'worker' && workerCount >= MAX_WORKER_PAWNS) return;
    onSelectSummon(selectedSummon === type ? null : type);
    if (soundEnabled) playWoodTap('select');
  };

  const botCfg = botInfo ? getBotConfig(botInfo.difficulty) : null;
  const summonLocked = disabled || inCheck;

  return (
    <aside
      aria-label="Triệu hồi quân cờ"
      className={
        mobileCompact
          ? 'w-full flex flex-col gap-2.5'
          : 'w-full sm:w-[238px] lg:w-[228px] xl:w-[244px] shrink-0 flex flex-col gap-3'
      }
    >
      {/* Available puzzle points header */}
      <div className="rounded-xl bg-[#1f1b17] border border-white/[0.09] px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#d4a853]">
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Triệu hồi quân</span>
          </div>
          <p className="text-[11px] text-[#9c9489] mt-0.5 leading-snug">
            {mobileCompact
              ? `Chạm chọn quân rồi chạm ô hàng ${
                  playerColor === 'black' ? '18–20' : `${WHITE_SUMMON_MIN_RANK}–${WHITE_SUMMON_MAX_RANK}`
                }`
              : `Kéo vào hàng ${WHITE_SUMMON_MIN_RANK}–${WHITE_SUMMON_MAX_RANK}`}
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="font-mono text-2xl font-semibold text-[#f3efe9] leading-none tabular-nums">
            {availablePoints}
          </div>
          <div className="text-[10px] text-[#8e867c] mt-0.5">điểm đố</div>
        </div>
      </div>

      {inCheck && (
        <div className="px-3 py-2 rounded-lg bg-[#e06c5c]/14 border border-[#e06c5c]/40 text-[11px] text-[#f08b7d] font-medium leading-snug">
          Vua đang bị chiếu — bắt buộc đi Vua trước khi triệu hồi!
        </div>
      )}

      {/* 4 Summon Tables: Quân 1 điểm / Quân nhẹ / Quân nặng / Tốt Công Nhân */}
      <div className={mobileCompact ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : 'flex flex-col gap-2.5'}>
        {SUMMON_GROUPS.map((group) => (
          <div
            key={group.id}
            className="rounded-xl bg-[#1c1916] border border-white/[0.08] overflow-hidden"
          >
            <div className="px-3 py-1.5 bg-white/[0.03] border-b border-white/[0.07] flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#f3efe9] whitespace-nowrap">
                {group.title}
              </h3>
              <span className="text-[10px] text-[#8e867c] truncate">
                {group.id === 'worker' ? `${workerCount}/${MAX_WORKER_PAWNS} quân` : group.subtitle}
              </span>
            </div>

            <div className={mobileCompact ? 'p-1.5 grid grid-cols-2 gap-1.5' : 'p-2 flex flex-col gap-1.5'}>
              {group.items.map((item) => {
                const cost = SUMMON_COSTS[item.type];
                const cappedWorker = item.type === 'worker' && workerCount >= MAX_WORKER_PAWNS;
                const lockedSpecial =
                  (item.type === 'sniper' && !sniperUnlocked) ||
                  (item.type === 'hypnotist' && !hypnotistUnlocked);
                const specialLockedHint =
                  item.type === 'hypnotist' ? hypnotistLockedHint : sniperLockedHint;
                const affordable =
                  !summonLocked && !cappedWorker && !lockedSpecial && availablePoints >= cost;
                const isSelected = selectedSummon === item.type;
                const missing = Math.max(0, cost - availablePoints);

                return (
                  <div key={item.type} className="flex flex-col gap-1">
                    <button
                      type="button"
                      aria-label={`Triệu hồi ${item.label} (${cost} câu đố)`}
                      aria-pressed={isSelected}
                      disabled={summonLocked || cappedWorker || lockedSpecial}
                      onPointerDown={(e) => handlePiecePointerDown(e, item.type, cost)}
                      onClick={() => handlePieceClick(item.type, cost)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-all duration-150 touch-none select-none ${
                        isSelected
                          ? 'bg-[#d4a853]/18 border-[#d4a853]/70 text-[#f6f2eb] cursor-grab active:cursor-grabbing'
                          : affordable
                            ? 'bg-white/[0.04] hover:bg-white/[0.09] border-white/[0.1] text-[#f3efe9] cursor-grab active:cursor-grabbing'
                            : 'bg-white/[0.015] border-white/[0.05] text-[#7e776e] cursor-not-allowed opacity-70'
                      }`}
                    >
                      <div className="w-9 h-9 shrink-0 flex items-center justify-center rounded-md bg-[#2a241e] border border-white/[0.07]">
                        <ChessPiece type={item.type as PieceType} color={playerColor} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">{item.label}</span>
                          {!affordable && (
                            <Lock className="w-3 h-3 text-[#7e776e] shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <div className="text-[11px] tabular-nums mt-0.5 flex items-center justify-between gap-1">
                          <span className={affordable ? 'text-[#e8c16d] font-medium' : 'text-[#7e776e]'}>
                            {cost} điểm đố
                          </span>
                          {lockedSpecial ? (
                            <span className="text-[10px] text-[#f08b7d]">{specialLockedHint}</span>
                          ) : cappedWorker ? (
                            <span className="text-[10px] text-[#e8c16d]">tối đa 3/3</span>
                          ) : (
                            !affordable &&
                            !disabled && <span className="text-[10px] text-[#7e776e]">thiếu {missing}</span>
                          )}
                        </div>
                      </div>
                    </button>
                    {item.hint && (
                      <p className="text-[10px] text-[#9c9489] leading-snug px-1">
                        {item.type === 'worker' && botInfo?.worldStageLabel
                          ? 'World: 1q (2.5/4.5/9.5s) · 2q (1.5/3.5/8.5s) · 3q (1/3/8s)'
                          : item.hint}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Selected summon helper hint */}
      {selectedSummon && (
        <div className="px-3 py-2 rounded-lg bg-[#d4a853]/12 border border-[#d4a853]/35 text-[11px] text-[#e8c16d] leading-snug">
          {playerColor === 'black'
            ? 'Bấm một ô trống ở hàng 18–20 trên bàn cờ chính để đặt quân.'
            : 'Bấm một ô trống ở hàng 1–3 trên bàn cờ chính để đặt quân (không lên hàng 4+).'}
        </div>
      )}

      {/* Bot opponent live panel (strict solve-lock visibility) */}
      {botInfo && botCfg && (
        <div className="rounded-xl bg-[#1b1815] border border-white/[0.08] p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Bot className="w-4 h-4 text-[#f08b7d] shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#f3efe9] truncate">
                {botInfo.worldStageLabel
                  ? `${botInfo.worldStageLabel} (${botInfo.worldElo ?? botCfg.elo})`
                  : `Bot ${botCfg.elo} Elo`}
              </span>
            </div>
            <span className="text-[10px] text-[#a8a096] whitespace-nowrap">
              {typeof botInfo.worldMaxHypnotists === 'number' && botInfo.worldMaxHypnotists > 0
                ? `Thôi miên ${botInfo.worldHypnotistCount ?? 0}/${botInfo.worldMaxHypnotists}`
                : typeof botInfo.worldMaxSnipers === 'number' && botInfo.worldMaxSnipers > 0
                  ? `Bắn tỉa ${botInfo.worldSniperCount ?? 0}/${botInfo.worldMaxSnipers}`
                  : botInfo.worldStageLabel
                    ? 'Không có quân ĐB'
                    : botCfg.subtitle}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px] tabular-nums">
            <div className="rounded-md bg-white/[0.03] px-2 py-1.5 border border-white/[0.06]">
              <div className="text-[10px] text-[#8e867c]">Điểm Bot</div>
              <div className="font-mono font-semibold text-[#f3efe9]">{botInfo.points}</div>
            </div>
            <div className="rounded-md bg-white/[0.03] px-2 py-1.5 border border-white/[0.06]">
              <div className="text-[10px] text-[#8e867c]">Quân Đen</div>
              <div className="font-mono font-semibold text-[#f3efe9]">{botInfo.pieceCount}</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 text-[10px] tabular-nums">
            {botInfo.isSolving ? (
              <span className="inline-flex items-center gap-1 text-[#e8c16d] font-medium">
                <Puzzle className="w-3 h-3 shrink-0" aria-hidden="true" />
                Giải {DIFFICULTY_LABELS[botInfo.puzzleDifficulty]} (+{botInfo.puzzleReward}đ) · Khóa quân
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#9ec49f]">
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                {botInfo.cooldownSec > 0
                  ? `Điều quân · hồi ${botInfo.cooldownSec.toFixed(1)}s`
                  : 'Đang điều quân'}
              </span>
            )}
            <span className="text-[#8e867c]">Hàng {BOARD_RANKS - 2}–{BOARD_RANKS}</span>
          </div>

          <div
            aria-hidden="true"
            className="w-full h-1.5 rounded-full bg-white/[0.08] overflow-hidden"
          >
            <div
              className={`h-full transition-all duration-150 ${
                botInfo.isSolving ? 'bg-[#d4a853]' : 'bg-[#7db580]'
              }`}
              style={{ width: `${Math.max(4, Math.min(100, Math.round(botInfo.nextSolveProgress * 100)))}%` }}
            />
          </div>
          <div className="text-[10px] text-[#7e776e] leading-snug">
            {botInfo.isSolving
              ? 'Bot đang giải câu đố nên không được di chuyển quân trên bàn cờ.'
              : 'Bot vừa giải xong, đang triệu hồi & điều quân trên bàn cờ.'}
          </div>
        </div>
      )}

      {/* Floating dragged piece */}
      {dragVisual && (
        <div
          ref={floatingRef}
          aria-hidden="true"
          className="puzzle-drag-floating"
        >
          <ChessPiece type={dragVisual.type} color="white" />
        </div>
      )}
    </aside>
  );
}

