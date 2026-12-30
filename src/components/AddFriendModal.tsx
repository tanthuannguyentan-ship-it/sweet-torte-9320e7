import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  declineFriendRequest,
  fetchAllPlayers,
  sendFriendRequest,
  type FriendRequestEntry,
  type PlayerDirectoryEntry,
} from '../friendsService';

interface AddFriendModalProps {
  currentUserProfile: PlayerDirectoryEntry;
  friendUids: Set<string>;
  incomingRequests: FriendRequestEntry[];
  sentRequestUids: Set<string>;
  initialTab?: 'search' | 'requests';
  onClose: () => void;
  onOpenFriend: (friendUid: string) => void;
}

function normalizeSearchText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function AddFriendModal({
  currentUserProfile,
  friendUids,
  incomingRequests,
  sentRequestUids,
  initialTab = 'search',
  onClose,
  onOpenFriend,
}: AddFriendModalProps) {
  const [tab, setTab] = useState<'search' | 'requests'>(initialTab);
  const [queryText, setQueryText] = useState('');
  const [players, setPlayers] = useState<PlayerDirectoryEntry[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadPlayers = async () => {
    setLoadingList(true);
    setErrorMsg('');
    try {
      const list = await fetchAllPlayers();
      setPlayers(list.filter((p) => p.uid !== currentUserProfile.uid));
    } catch (err: any) {
      setErrorMsg('Không thể tải danh sách người chơi: ' + (err?.message || 'Lỗi Firebase'));
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadPlayers();
  }, [currentUserProfile.uid]);

  const incomingUidSet = useMemo(
    () => new Set(incomingRequests.map((r) => r.fromUid)),
    [incomingRequests]
  );

  const filteredPlayers = useMemo(() => {
    const q = normalizeSearchText(queryText);
    if (!q) return players;
    return players.filter((p) => {
      const haystack = normalizeSearchText(`${p.displayName} ${p.email} ${p.uid}`);
      return haystack.includes(q);
    });
  }, [players, queryText]);

  const handleSendRequest = async (target: PlayerDirectoryEntry) => {
    setBusyUid(target.uid);
    setErrorMsg('');
    setStatusMsg('');
    try {
      if (incomingUidSet.has(target.uid)) {
        await acceptFriendRequest(currentUserProfile.uid, target.uid);
        setStatusMsg(`Bạn và ${target.displayName} đã trở thành bạn bè!`);
      } else {
        await sendFriendRequest(currentUserProfile, target.uid);
        setStatusMsg(`Đã gửi lời mời kết bạn tới ${target.displayName}.`);
      }
    } catch (err: any) {
      setErrorMsg('Không thể gửi lời mời: ' + (err?.message || 'Lỗi Firebase'));
    } finally {
      setBusyUid(null);
    }
  };

  const handleCancelRequest = async (target: PlayerDirectoryEntry) => {
    setBusyUid(target.uid);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await cancelFriendRequest(currentUserProfile.uid, target.uid);
      setStatusMsg(`Đã thu hồi lời mời gửi tới ${target.displayName}.`);
    } catch (err: any) {
      setErrorMsg('Không thể hủy lời mời: ' + (err?.message || 'Lỗi Firebase'));
    } finally {
      setBusyUid(null);
    }
  };

  const handleAccept = async (fromUid: string, fromName: string) => {
    setBusyUid(fromUid);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await acceptFriendRequest(currentUserProfile.uid, fromUid);
      setStatusMsg(`Đã kết bạn với ${fromName}.`);
    } catch (err: any) {
      setErrorMsg('Không thể chấp nhận lời mời: ' + (err?.message || 'Lỗi Firebase'));
    } finally {
      setBusyUid(null);
    }
  };

  const handleDecline = async (fromUid: string) => {
    setBusyUid(fromUid);
    setErrorMsg('');
    setStatusMsg('');
    try {
      await declineFriendRequest(currentUserProfile.uid, fromUid);
    } catch (err: any) {
      setErrorMsg('Không thể từ chối lời mời: ' + (err?.message || 'Lỗi Firebase'));
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-friend-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel w-full max-w-[520px] rounded-2xl bg-[#1f1b17] border border-white/[0.14] p-5 sm:p-6 shadow-2xl text-[#f3efe9] flex flex-col max-h-[88vh]"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#d4a853]/20 border border-[#d4a853]/40 flex items-center justify-center text-[#e8c16d] shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 id="add-friend-title" className="font-display text-lg font-semibold text-[#f6f2eb]">
                Thêm bạn bè
              </h2>
              <p className="text-xs text-[#a8a096]">
                Tìm người chơi khác theo tên, email hoặc quản lý lời mời kết bạn
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="text-[#a8a096] hover:text-[#f3efe9] p-1.5 rounded-lg hover:bg-white/[0.06] transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex rounded-lg bg-white/[0.04] p-1 border border-white/[0.08] mb-4">
          <button
            type="button"
            onClick={() => {
              setTab('search');
              setErrorMsg('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'search' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Tìm người chơi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('requests');
              setErrorMsg('');
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'requests' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Lời mời kết bạn</span>
            {incomingRequests.length > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#d4a853] text-[#161412] tabular-nums">
                {incomingRequests.length}
              </span>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="mb-3 flex items-center gap-2 text-xs text-[#f08b7d] bg-[#e06c5c]/10 border border-[#e06c5c]/30 rounded-lg p-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="mb-3 flex items-center gap-2 text-xs text-[#7db580] bg-[#7db580]/10 border border-[#7db580]/30 rounded-lg p-2.5">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {tab === 'search' ? (
          <div className="flex flex-col min-h-0 flex-1">
            <div className="flex gap-2 mb-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8e867c] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="Nhập tên hiển thị, email hoặc mã UID..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#161412] border border-white/[0.12] text-sm text-[#f3efe9] placeholder:text-[#7e776e] focus:outline-none focus:border-[#d4a853]"
                />
              </div>
              <button
                type="button"
                onClick={loadPlayers}
                disabled={loadingList}
                title="Làm mới danh sách người chơi"
                className="px-3 py-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[#d5cdc2] transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="text-[11px] text-[#8e867c] mb-2 flex items-center justify-between">
              <span>
                {queryText.trim()
                  ? `Tìm thấy ${filteredPlayers.length} người chơi`
                  : `Người chơi đã đăng ký (${filteredPlayers.length})`}
              </span>
              <span className="font-mono text-[10px]">Bạn: {currentUserProfile.displayName}</span>
            </div>

            <div className="flex-1 min-h-[220px] max-h-[360px] overflow-y-auto space-y-2 pr-1">
              {loadingList ? (
                <div className="flex flex-col items-center justify-center py-12 text-[#8e867c] gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#d4a853]" />
                  <span className="text-xs">Đang tải danh sách kỳ thủ...</span>
                </div>
              ) : filteredPlayers.length === 0 ? (
                <div className="text-center py-10 px-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                  <p className="text-xs text-[#8e867c]">
                    {queryText.trim()
                      ? 'Không tìm thấy người chơi nào khớp với từ khóa này.'
                      : 'Chưa có người chơi nào khác đăng ký trên hệ thống.'}
                  </p>
                </div>
              ) : (
                filteredPlayers.map((player) => {
                  const isFriend = friendUids.has(player.uid);
                  const isSent = sentRequestUids.has(player.uid);
                  const isIncoming = incomingUidSet.has(player.uid);
                  const isBusy = busyUid === player.uid;

                  return (
                    <div
                      key={player.uid}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] hover:border-white/[0.14] transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#d4a853]/15 border border-[#d4a853]/30 flex items-center justify-center text-sm font-bold text-[#e8c16d] shrink-0">
                          {player.displayName[0]?.toUpperCase() || 'K'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[#f6f2eb] truncate">
                              {player.displayName}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-[#d4a853]/15 text-[#e8c16d] font-mono text-[10px] font-semibold shrink-0">
                              {player.elo} Elo
                            </span>
                          </div>
                          <div className="text-[11px] text-[#8e867c] truncate">
                            {`UID: ${player.uid.slice(0, 10)}...`}
                            {' · '}
                            {player.wins}T / {player.losses}B / {player.draws}H
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1.5">
                        {isFriend ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenFriend(player.uid);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7db580]/15 hover:bg-[#7db580]/25 border border-[#7db580]/35 text-[#8fd19e] text-xs font-semibold transition cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Bạn bè</span>
                          </button>
                        ) : isIncoming ? (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAccept(player.uid, player.displayName)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Chấp nhận</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDecline(player.uid)}
                              className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-red-500/20 border border-white/[0.1] text-[#b7afa4] hover:text-red-300 transition cursor-pointer disabled:opacity-50"
                              title="Từ chối"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : isSent ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleCancelRequest(player)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-red-500/15 border border-white/[0.12] hover:border-red-500/30 text-[#b7afa4] hover:text-red-300 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                          >
                            <span>{isBusy ? 'Đang hủy...' : 'Đã gửi · Hủy'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSendRequest(player)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <UserPlus className="w-3.5 h-3.5" />
                            )}
                            <span>Kết bạn</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-[220px] max-h-[400px] overflow-y-auto space-y-2 pr-1">
            {incomingRequests.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                <p className="text-xs text-[#8e867c]">
                  Hiện không có lời mời kết bạn nào đang chờ.
                </p>
              </div>
            ) : (
              incomingRequests.map((req) => {
                const isBusy = busyUid === req.fromUid;
                return (
                  <div
                    key={req.fromUid}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.035] border border-[#d4a853]/25"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#d4a853]/20 border border-[#d4a853]/40 flex items-center justify-center text-sm font-bold text-[#e8c16d] shrink-0">
                        {req.fromName[0]?.toUpperCase() || 'K'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#f6f2eb] truncate">
                            {req.fromName}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-[#d4a853]/15 text-[#e8c16d] font-mono text-[10px] font-semibold">
                            {req.fromElo} Elo
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8e867c] truncate">
                          {`UID: ${req.fromUid.slice(0, 10)}...`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAccept(req.fromUid, req.fromName)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Chấp nhận</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecline(req.fromUid)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-red-500/20 border border-white/[0.1] text-[#b7afa4] hover:text-red-300 text-xs font-medium transition cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Từ chối</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
