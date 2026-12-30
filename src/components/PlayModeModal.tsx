import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Bot,
  Globe,
  Play,
  X,
  Search,
  Loader2,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import { BOT_DIFFICULTIES, type BotDifficultyId } from '../botEngine';
import { rtdb, auth } from '../firebase';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  onDisconnect,
  runTransaction,
  type Unsubscribe,
} from 'firebase/database';
import { INITIAL_PIECES, type BoardPiecesMap, type PieceColor } from '../boardConfig';

interface PlayModeModalProps {
  onClose: () => void;
  onStartBot: (difficulty: BotDifficultyId) => void;
  onStartOnlineMatch: (roomCode: string, color: PieceColor, initialBoard: BoardPiecesMap) => void;
}

const QUEUE_STALE_MS = 5 * 60 * 1000;

export function PlayModeModal({ onClose, onStartBot, onStartOnlineMatch }: PlayModeModalProps) {
  const [step, setStep] = useState<'mode' | 'bot' | 'online'>('mode');
  const [selectedDifficulty, setSelectedDifficulty] = useState<BotDifficultyId>('easy');

  // Online match state
  const [onlineTab, setOnlineTab] = useState<'queue' | 'create' | 'join'>('queue');
  const [onlineStatus, setOnlineStatus] = useState<'idle' | 'searching' | 'in_room'>('idle');
  const [roomCode, setRoomCode] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [queueTimer, setQueueTimer] = useState(0);
  const [loadingAction, setLoadingAction] = useState(false);
  const [copied, setCopied] = useState(false);

  const [user, setUser] = useState<User | null>(() => auth.currentUser);
  const unsubsRef = useRef<Array<() => void>>([]);
  const activeWaitingRoomRef = useRef<string | null>(null);
  const activeQueueUidRef = useRef<string | null>(null);
  const matchStartedRef = useRef<boolean>(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsub();
  }, []);

  const cleanupListeners = () => {
    unsubsRef.current.forEach((fn) => {
      try {
        fn();
      } catch {
        // ignore
      }
    });
    unsubsRef.current = [];
  };

  const cleanupWaitingState = async () => {
    cleanupListeners();
    if (matchStartedRef.current) return;

    if (activeQueueUidRef.current) {
      const uid = activeQueueUidRef.current;
      activeQueueUidRef.current = null;
      remove(ref(rtdb, `matchmaking_queue/${uid}`)).catch(() => {});
    }
    if (activeWaitingRoomRef.current) {
      const rId = activeWaitingRoomRef.current;
      activeWaitingRoomRef.current = null;
      remove(ref(rtdb, `rooms/${rId}`)).catch(() => {});
    }
  };

  useEffect(() => {
    return () => {
      cleanupWaitingState();
    };
  }, []);

  useEffect(() => {
    let timer: number | null = null;
    if (onlineStatus === 'searching') {
      setQueueTimer(0);
      timer = window.setInterval(() => {
        setQueueTimer((t) => t + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [onlineStatus]);

  const resolvePlayerLabel = async (currentUser: User): Promise<string> => {
    if (currentUser.displayName?.trim()) return currentUser.displayName.trim();
    try {
      const snap = await get(ref(rtdb, `users/${currentUser.uid}/displayName`));
      if (snap.exists() && typeof snap.val() === 'string' && snap.val().trim()) {
        return snap.val().trim();
      }
    } catch {
      // ignore
    }
    return 'Kỳ thủ';
  };

  const tryClaimRoomAsBlack = async (
    targetRoomId: string,
    currentUser: User,
    playerLabel: string
  ): Promise<BoardPiecesMap | null> => {
    try {
      const roomSnap = await get(ref(rtdb, `rooms/${targetRoomId}`));
      if (!roomSnap.exists()) return null;
      const preVal = roomSnap.val();
      if (!preVal || preVal.white === currentUser.uid || preVal.black) {
        return null;
      }

      const txResult = await runTransaction(ref(rtdb, `rooms/${targetRoomId}`), (currentRoom) => {
        if (currentRoom === null) return currentRoom;
        if (currentRoom.black || currentRoom.white === currentUser.uid) {
          return; // abort
        }
        return {
          ...currentRoom,
          black: currentUser.uid,
          blackEmail: playerLabel,
          status: 'ready',
        };
      });

      if (txResult.committed && txResult.snapshot.exists()) {
        const finalData = txResult.snapshot.val();
        return finalData?.board || INITIAL_PIECES;
      }
    } catch {
      // ignore and allow fallback
    }
    return null;
  };

  const handleFindMatch = async () => {
    if (!user) {
      setErrorMsg('Vui lòng đăng nhập tài khoản ở mục "Tài khoản & Hồ sơ" để tìm trận online.');
      return;
    }
    if (loadingAction) return;

    setErrorMsg('');
    setLoadingAction(true);
    matchStartedRef.current = false;
    await cleanupWaitingState();
    setOnlineStatus('searching');

    try {
      const playerLabel = await resolvePlayerLabel(user);
      const now = Date.now();

      // 1. Kiểm tra hàng chờ matchmaking trong Realtime Database
      const qSnap = await get(ref(rtdb, 'matchmaking_queue'));
      const candidates: Array<{ uid: string; roomId: string; createdAt: number }> = [];

      if (qSnap.exists()) {
        qSnap.forEach((child) => {
          const data = child.val();
          if (!child.key || child.key === user.uid || !data?.roomId) return;
          const age = now - (typeof data.createdAt === 'number' ? data.createdAt : 0);
          if (age > QUEUE_STALE_MS) {
            // Dọn dẹp hàng chờ cũ bị treo
            remove(ref(rtdb, `matchmaking_queue/${child.key}`)).catch(() => {});
            return;
          }
          candidates.push({
            uid: child.key,
            roomId: data.roomId,
            createdAt: data.createdAt || 0,
          });
        });
      }

      // Thử ghép với đối thủ đang đợi hợp lệ
      for (const candidate of candidates) {
        const joinedBoard = await tryClaimRoomAsBlack(candidate.roomId, user, playerLabel);
        if (joinedBoard) {
          matchStartedRef.current = true;
          remove(ref(rtdb, `matchmaking_queue/${candidate.uid}`)).catch(() => {});
          remove(ref(rtdb, `matchmaking_queue/${user.uid}`)).catch(() => {});
          cleanupListeners();
          setOnlineStatus('in_room');
          setLoadingAction(false);
          onStartOnlineMatch(candidate.roomId, 'black', joinedBoard);
          return;
        } else {
          // Phòng không còn hợp lệ -> dọn khỏi hàng chờ
          remove(ref(rtdb, `matchmaking_queue/${candidate.uid}`)).catch(() => {});
        }
      }

      // 2. Chưa có đối thủ: Tạo phòng mới trên Realtime Database và đưa bản thân vào hàng chờ
      const newRoomId = `room_${user.uid.slice(0, 5)}_${Date.now()}`;
      const roomData = {
        roomId: newRoomId,
        white: user.uid,
        whiteEmail: playerLabel,
        status: 'waiting',
        board: INITIAL_PIECES,
        createdAt: Date.now(),
      };

      const queueData = {
        uid: user.uid,
        email: playerLabel,
        roomId: newRoomId,
        createdAt: Date.now(),
      };

      await set(ref(rtdb, `rooms/${newRoomId}`), roomData);
      await set(ref(rtdb, `matchmaking_queue/${user.uid}`), queueData);

      activeWaitingRoomRef.current = newRoomId;
      activeQueueUidRef.current = user.uid;
      setRoomCode(newRoomId);
      setLoadingAction(false);

      // Tự động xóa hàng chờ & phòng chờ nếu người chơi mất mạng / đóng tab
      const queueDisconnect = onDisconnect(ref(rtdb, `matchmaking_queue/${user.uid}`));
      queueDisconnect.remove().catch(() => {});

      const roomRef = ref(rtdb, `rooms/${newRoomId}`);
      const unsubRoom: Unsubscribe = onValue(
        roomRef,
        (snapshot) => {
          const val = snapshot.val();
          if (val && val.black && !matchStartedRef.current) {
            matchStartedRef.current = true;
            activeWaitingRoomRef.current = null;
            activeQueueUidRef.current = null;
            queueDisconnect.cancel().catch(() => {});
            remove(ref(rtdb, `matchmaking_queue/${user.uid}`)).catch(() => {});
            cleanupListeners();
            setOnlineStatus('in_room');
            onStartOnlineMatch(newRoomId, 'white', val.board || INITIAL_PIECES);
          }
        },
        (err) => {
          setErrorMsg('Lỗi kết nối Realtime Database: ' + err.message);
          setOnlineStatus('idle');
        }
      );
      unsubsRef.current.push(unsubRoom);

      // Lắng nghe hàng chờ để xử lý trường hợp 2 người bấm Tìm trận cùng một lúc
      let joiningSimultaneous = false;
      const unsubQueue: Unsubscribe = onValue(ref(rtdb, 'matchmaking_queue'), async (snap) => {
        if (matchStartedRef.current || joiningSimultaneous || !snap.exists()) return;
        let peerUid: string | null = null;
        let peerRoomId: string | null = null;

        snap.forEach((child) => {
          const data = child.val();
          if (
            child.key &&
            child.key !== user.uid &&
            data?.roomId &&
            user.uid > child.key && // Quy ước người có UID lớn hơn tự động qua ghép vào phòng người kia
            Date.now() - (data.createdAt || 0) < QUEUE_STALE_MS
          ) {
            peerUid = child.key;
            peerRoomId = data.roomId;
          }
        });

        if (peerUid && peerRoomId) {
          joiningSimultaneous = true;
          const joinedBoard = await tryClaimRoomAsBlack(peerRoomId, user, playerLabel);
          if (joinedBoard && !matchStartedRef.current) {
            matchStartedRef.current = true;
            queueDisconnect.cancel().catch(() => {});
            remove(ref(rtdb, `matchmaking_queue/${peerUid}`)).catch(() => {});
            remove(ref(rtdb, `matchmaking_queue/${user.uid}`)).catch(() => {});
            remove(ref(rtdb, `rooms/${newRoomId}`)).catch(() => {});
            activeWaitingRoomRef.current = null;
            activeQueueUidRef.current = null;
            cleanupListeners();
            setOnlineStatus('in_room');
            onStartOnlineMatch(peerRoomId, 'black', joinedBoard);
          } else {
            joiningSimultaneous = false;
          }
        }
      });
      unsubsRef.current.push(unsubQueue);
    } catch (err: any) {
      setErrorMsg('Không thể kết nối hàng chờ: ' + (err?.message || 'Lỗi Firebase Realtime Database'));
      setOnlineStatus('idle');
      setLoadingAction(false);
    }
  };

  const handleCancelSearch = async () => {
    await cleanupWaitingState();
    setOnlineStatus('idle');
    setLoadingAction(false);
  };

  const handleCreatePrivateRoom = async () => {
    if (!user) {
      setErrorMsg('Vui lòng đăng nhập tài khoản ở mục "Tài khoản & Hồ sơ" để tạo phòng.');
      return;
    }
    if (loadingAction) return;

    setErrorMsg('');
    setLoadingAction(true);
    matchStartedRef.current = false;
    await cleanupWaitingState();

    try {
      const playerLabel = await resolvePlayerLabel(user);
      const code = Math.random().toString(36).substring(2, 8).toUpperCase();
      const roomData = {
        roomId: code,
        white: user.uid,
        whiteEmail: playerLabel,
        board: INITIAL_PIECES,
        status: 'waiting',
        createdAt: Date.now(),
      };

      await set(ref(rtdb, `rooms/${code}`), roomData);

      activeWaitingRoomRef.current = code;
      setRoomCode(code);
      setOnlineStatus('in_room');
      setLoadingAction(false);

      const roomDisconnect = onDisconnect(ref(rtdb, `rooms/${code}`));
      roomDisconnect.remove().catch(() => {});

      const unsubRtdb: Unsubscribe = onValue(
        ref(rtdb, `rooms/${code}`),
        (snapshot) => {
          const val = snapshot.val();
          if (val && val.black && !matchStartedRef.current) {
            matchStartedRef.current = true;
            activeWaitingRoomRef.current = null;
            roomDisconnect.cancel().catch(() => {});
            cleanupListeners();
            onStartOnlineMatch(code, 'white', val.board || INITIAL_PIECES);
          }
        },
        (err) => {
          setErrorMsg('Lỗi lắng nghe phòng: ' + err.message);
          setOnlineStatus('idle');
        }
      );
      unsubsRef.current.push(unsubRtdb);
    } catch (err: any) {
      setErrorMsg('Lỗi tạo phòng Firebase: ' + (err?.message || 'Lỗi không xác định'));
      setLoadingAction(false);
    }
  };

  const handleCancelPrivateRoom = async () => {
    await cleanupWaitingState();
    setRoomCode('');
    setOnlineStatus('idle');
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleJoinPrivateRoom = async () => {
    if (!user) {
      setErrorMsg('Vui lòng đăng nhập tài khoản ở mục "Tài khoản & Hồ sơ" để vào phòng.');
      return;
    }
    const code = joinCodeInput.trim().toUpperCase();
    if (!code) {
      setErrorMsg('Vui lòng nhập mã phòng.');
      return;
    }
    if (loadingAction) return;

    setErrorMsg('');
    setLoadingAction(true);
    matchStartedRef.current = false;
    await cleanupWaitingState();

    try {
      const snap = await get(ref(rtdb, `rooms/${code}`));
      if (!snap.exists()) {
        setErrorMsg('Không tìm thấy phòng với mã này hoặc phòng đã đóng.');
        setLoadingAction(false);
        return;
      }

      const roomData = snap.val();
      if (roomData.white === user.uid) {
        setErrorMsg('Bạn đang là chủ phòng này. Hãy dùng tài khoản thứ 2 để vào phòng.');
        setLoadingAction(false);
        return;
      }
      if (roomData.black && roomData.black !== user.uid) {
        setErrorMsg('Phòng này đã đủ 2 người chơi.');
        setLoadingAction(false);
        return;
      }

      const playerLabel = await resolvePlayerLabel(user);
      const joinPayload = {
        black: user.uid,
        blackEmail: playerLabel,
        status: 'ready',
      };

      await update(ref(rtdb, `rooms/${code}`), joinPayload);

      matchStartedRef.current = true;
      setOnlineStatus('in_room');
      setLoadingAction(false);
      onStartOnlineMatch(code, 'black', roomData.board || INITIAL_PIECES);
    } catch (err: any) {
      setErrorMsg('Lỗi kết nối phòng: ' + (err?.message || 'Lỗi Firebase'));
      setLoadingAction(false);
    }
  };

  const handleSwitchOnlineTab = async (tab: 'queue' | 'create' | 'join') => {
    await cleanupWaitingState();
    setOnlineTab(tab);
    setOnlineStatus('idle');
    setRoomCode('');
    setErrorMsg('');
    setLoadingAction(false);
  };

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/72 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="play-mode-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel w-full max-w-[460px] rounded-2xl bg-[#1f1b17] border border-white/[0.12] p-6 shadow-2xl text-[#f3efe9]"
      >
        <div className="flex items-start justify-between gap-3 mb-5">
          <div>
            {step !== 'mode' && (
              <button
                type="button"
                onClick={async () => {
                  await cleanupWaitingState();
                  setStep('mode');
                  setOnlineStatus('idle');
                  setErrorMsg('');
                  setLoadingAction(false);
                }}
                className="inline-flex items-center gap-1 text-xs text-[#9c9489] hover:text-[#f3efe9] mb-2 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chọn chế độ</span>
              </button>
            )}
            <h2
              id="play-mode-title"
              className="font-display text-xl font-semibold text-[#f6f2eb]"
            >
              {step === 'mode' ? 'Chọn chế độ chơi' : step === 'bot' ? 'Chọn độ khó Bot' : 'Chơi trực tuyến'}
            </h2>
            <p className="text-xs text-[#a8a096] mt-1">
              {step === 'mode'
                ? 'Giải câu đố để triệu hồi quân và chiếu hết Vua đối phương.'
                : step === 'bot'
                  ? 'Bot cũng tuân theo đúng luật: giải đố triệu hồi quân, Vua giới hạn hàng 13–20, Xe/Hậu đi tối đa 4 ô.'
                  : 'Kết nối trực tiếp qua Firebase: tìm trận tự động hoặc tạo phòng mời bạn bè.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#8e867c] hover:text-[#f3efe9] hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {step === 'mode' ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setStep('bot')}
              className="w-full flex items-center gap-4 p-4 rounded-xl border border-[#d4a853]/45 bg-[#d4a853]/10 hover:bg-[#d4a853]/18 text-left transition-colors cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-[#d4a853]/20 border border-[#d4a853]/40 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-[#e8c16d]" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[#f6f2eb]">Chơi với Bot</div>
                <div className="text-xs text-[#b7afa4] mt-0.5">
                  4 mức Elo từ 100 (Easy) đến 1500 (Nightmare)
                </div>
              </div>
              <Play className="w-4 h-4 text-[#e8c16d] fill-current shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setStep('online')}
              className="w-full flex items-center gap-4 p-4 rounded-xl border border-[#17a89c]/45 bg-[#17a89c]/10 hover:bg-[#17a89c]/18 text-left transition-colors cursor-pointer"
            >
              <div className="w-11 h-11 rounded-xl bg-[#17a89c]/20 border border-[#17a89c]/40 flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5 text-[#1cb3a5]" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[#f6f2eb]">Chơi trực tuyến</div>
                <div className="text-xs text-[#b7afa4] mt-0.5">
                  Tìm trận tự động, tạo phòng riêng, đấu với bạn bè
                </div>
              </div>
              <Play className="w-4 h-4 text-[#1cb3a5] fill-current shrink-0" aria-hidden="true" />
            </button>
          </div>
        ) : step === 'bot' ? (
          <div className="flex flex-col gap-2.5">
            {BOT_DIFFICULTIES.map((diff) => {
              const active = selectedDifficulty === diff.id;
              const accentClass =
                diff.id === 'easy'
                  ? 'text-[#8fd19e]'
                  : diff.id === 'medium'
                    ? 'text-[#e8c16d]'
                    : diff.id === 'hard'
                      ? 'text-[#f0a26d]'
                      : 'text-[#f08b7d]';

              return (
                <button
                  key={diff.id}
                  type="button"
                  onClick={() => setSelectedDifficulty(diff.id)}
                  aria-pressed={active}
                  className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#d4a853]/14 border-[#d4a853]/70'
                      : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/[0.09]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#f6f2eb]">{diff.label}</span>
                    <span className={`font-mono text-xs font-semibold ${accentClass}`}>
                      {diff.subtitle}
                    </span>
                  </div>
                  <p className="text-xs text-[#a8a096] mt-1 leading-relaxed">
                    {diff.description}
                  </p>
                </button>
              );
            })}

            <div className="mt-3 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-white/[0.12] bg-white/[0.05] text-[#f3efe9] hover:bg-white/[0.1] transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => onStartBot(selectedDifficulty)}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                <span>Bắt đầu đấu</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {errorMsg && (
              <div className="flex items-center gap-2 text-xs text-[#f08b7d] bg-[#e06c5c]/10 border border-[#e06c5c]/30 rounded-lg p-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex rounded-lg bg-white/[0.04] p-1 border border-white/[0.08]">
              <button
                type="button"
                onClick={() => handleSwitchOnlineTab('queue')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                  onlineTab === 'queue' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
                }`}
              >
                Tìm trận tự động
              </button>
              <button
                type="button"
                onClick={() => handleSwitchOnlineTab('create')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                  onlineTab === 'create' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
                }`}
              >
                Tạo phòng riêng
              </button>
              <button
                type="button"
                onClick={() => handleSwitchOnlineTab('join')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                  onlineTab === 'join' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
                }`}
              >
                Vào bằng mã
              </button>
            </div>

            {onlineTab === 'queue' && (
              <div>
                {onlineStatus === 'idle' && (
                  <div className="text-center py-6 space-y-3">
                    <p className="text-xs text-[#a8a096]">
                      {user
                        ? (() => {
                            const raw = (user.displayName || '').trim();
                            const emailLower = (user.email || '').toLowerCase();
                            const prefix = emailLower.split('@')[0] || '';
                            const safeName =
                              !raw ||
                              raw.includes('@') ||
                              raw.toLowerCase() === emailLower ||
                              (prefix.length > 0 && raw.toLowerCase() === prefix)
                                ? 'Kỳ thủ'
                                : raw;
                            return `Đang đăng nhập: ${safeName}. Hệ thống sẽ kết nối bạn với người chơi khác đang tìm trận.`;
                          })()
                        : 'Vui lòng đăng nhập tài khoản trước khi tìm trận.'}
                    </p>
                    <button
                      type="button"
                      disabled={loadingAction}
                      onClick={handleFindMatch}
                      className="w-full py-3 rounded-xl bg-[#17a89c] hover:bg-[#1cb3a5] text-white font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer shadow-lg disabled:opacity-60"
                    >
                      {loadingAction ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Search className="w-4 h-4" />
                      )}
                      <span>{loadingAction ? 'Đang kết nối...' : 'Bắt đầu tìm trận'}</span>
                    </button>
                  </div>
                )}
                {onlineStatus === 'searching' && (
                  <div className="text-center py-6 space-y-3">
                    <Loader2 className="w-8 h-8 animate-spin text-[#17a89c] mx-auto" />
                    <div>
                      <h3 className="font-semibold text-sm text-[#f6f2eb]">Đang tìm đối thủ trực tuyến...</h3>
                      <p className="text-xs text-[#a8a096] mt-1 font-mono">Thời gian chờ: {queueTimer}s</p>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelSearch}
                      className="px-4 py-2 text-xs font-medium rounded-lg border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 transition cursor-pointer"
                    >
                      Hủy tìm kiếm
                    </button>
                  </div>
                )}
              </div>
            )}

            {onlineTab === 'create' && (
              <div className="text-center py-6 space-y-3">
                <p className="text-xs text-[#a8a096]">Tạo mã phòng riêng để gửi cho bạn bè cùng vào so tài.</p>
                {onlineStatus !== 'in_room' ? (
                  <button
                    type="button"
                    disabled={loadingAction}
                    onClick={handleCreatePrivateRoom}
                    className="w-full py-3 rounded-xl bg-[#17a89c] hover:bg-[#1cb3a5] text-white font-semibold text-sm transition cursor-pointer shadow-lg disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {loadingAction && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{loadingAction ? 'Đang tạo phòng...' : 'Tạo phòng ngay'}</span>
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-[#e8c16d]">Đã tạo phòng! Gửi mã phòng này cho bạn bè:</p>
                    <div className="flex items-center justify-center gap-2">
                      <div className="flex-1 font-mono text-xl font-bold bg-white/[0.05] py-2.5 px-4 rounded-lg border border-white/[0.1] text-[#f6f2eb] tracking-widest">
                        {roomCode}
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="px-3 py-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-[#f3efe9] transition cursor-pointer inline-flex items-center gap-1"
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-[#7db580]" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>Chép</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="flex items-center justify-center gap-2 text-[11px] text-[#a8a096]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#17a89c]" />
                      <span>Đang chờ đối thủ nhập mã vào phòng...</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelPrivateRoom}
                      className="px-4 py-1.5 text-xs font-medium rounded-lg border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 transition cursor-pointer"
                    >
                      Hủy phòng
                    </button>
                  </div>
                )}
              </div>
            )}

            {onlineTab === 'join' && (
              <div className="py-6 space-y-3">
                <p className="text-xs text-[#a8a096]">Nhập mã phòng do bạn bè cung cấp để tham gia ván đấu.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value)}
                    placeholder="Mã phòng..."
                    className="flex-1 px-3 py-2.5 rounded-lg bg-[#161412] border border-white/[0.12] text-sm uppercase font-mono tracking-wider focus:outline-none focus:border-[#17a89c]"
                  />
                  <button
                    type="button"
                    disabled={loadingAction}
                    onClick={handleJoinPrivateRoom}
                    className="px-5 py-2.5 rounded-lg bg-[#17a89c] hover:bg-[#1cb3a5] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                  >
                    {loadingAction ? 'Đang vào...' : 'Vào phòng'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
