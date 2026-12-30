import { useEffect, useRef, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import {
  AlertCircle,
  History,
  MessageCircle,
  Send,
  Trophy,
  UserMinus,
  X,
} from 'lucide-react';
import { rtdb } from '../firebase';
import {
  getPrivateChatId,
  parsePlayerEntry,
  removeFriendConnection,
  sendPrivateChatMessage,
  type PlayerDirectoryEntry,
  type PrivateChatMessage,
} from '../friendsService';

interface FriendDetailModalProps {
  currentUserUid: string;
  currentUserName: string;
  friendUid: string;
  initialFriend?: PlayerDirectoryEntry | null;
  onClose: () => void;
}

export function FriendDetailModal({
  currentUserUid,
  currentUserName,
  friendUid,
  initialFriend = null,
  onClose,
}: FriendDetailModalProps) {
  const [friendProfile, setFriendProfile] = useState<PlayerDirectoryEntry | null>(initialFriend);
  const [messages, setMessages] = useState<PrivateChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmUnfriend, setConfirmUnfriend] = useState(false);
  const [removingFriend, setRemovingFriend] = useState(false);
  const [mobileTab, setMobileTab] = useState<'profile' | 'chat'>('profile');

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Lắng nghe hồ sơ, Elo & lịch sử đấu của bạn bè theo thời gian thực
  useEffect(() => {
    const userRef = ref(rtdb, `users/${friendUid}`);
    const unsub = onValue(
      userRef,
      (snap) => {
        if (snap.exists()) {
          setFriendProfile(parsePlayerEntry(friendUid, snap.val()));
        }
      },
      (err) => {
        setErrorMsg('Không thể tải hồ sơ bạn bè: ' + err.message);
      }
    );
    return () => unsub();
  }, [friendUid]);

  // Lắng nghe cuộc trò chuyện riêng 1-1 theo thời gian thực
  useEffect(() => {
    const chatId = getPrivateChatId(currentUserUid, friendUid);
    const chatRef = ref(rtdb, `privateChats/${chatId}/messages`);
    const unsub = onValue(
      chatRef,
      (snap) => {
        if (!snap.exists()) {
          setMessages([]);
          return;
        }
        const raw = snap.val();
        if (!raw || typeof raw !== 'object') {
          setMessages([]);
          return;
        }
        const list: PrivateChatMessage[] = Object.entries(raw)
          .map(([id, item]: [string, any]) => ({
            id,
            senderUid: item?.senderUid || '',
            senderName: item?.senderName || 'Kỳ thủ',
            text: item?.text || '',
            timestamp: typeof item?.timestamp === 'number' ? item.timestamp : 0,
          }))
          .filter((m) => m.text.length > 0)
          .sort((a, b) => a.timestamp - b.timestamp);

        setMessages(list.slice(-120));
      },
      (err) => {
        setErrorMsg('Không thể tải tin nhắn riêng: ' + err.message);
      }
    );
    return () => unsub();
  }, [currentUserUid, friendUid]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, mobileTab]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || sending) return;

    setSending(true);
    setErrorMsg('');
    try {
      await sendPrivateChatMessage(currentUserUid, currentUserName, friendUid, clean);
      setDraft('');
    } catch (err: any) {
      setErrorMsg('Không thể gửi tin nhắn: ' + (err?.message || 'Lỗi Firebase'));
    } finally {
      setSending(false);
    }
  };

  const handleUnfriend = async () => {
    setRemovingFriend(true);
    setErrorMsg('');
    try {
      await removeFriendConnection(currentUserUid, friendUid);
      onClose();
    } catch (err: any) {
      setErrorMsg('Không thể xóa kết bạn: ' + (err?.message || 'Lỗi Firebase'));
      setRemovingFriend(false);
    }
  };

  const displayName = friendProfile?.displayName || 'Kỳ thủ';
  const totalGames =
    (friendProfile?.wins || 0) + (friendProfile?.losses || 0) + (friendProfile?.draws || 0);
  const winRate =
    totalGames > 0 ? Math.round(((friendProfile?.wins || 0) / totalGames) * 100) : 0;

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="friend-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-panel w-full max-w-[820px] rounded-2xl bg-[#1f1b17] border border-white/[0.14] shadow-2xl text-[#f3efe9] flex flex-col max-h-[90vh] overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#1a1714]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#d4a853]/20 border border-[#d4a853]/45 flex items-center justify-center text-lg font-bold text-[#e8c16d] shrink-0">
              {displayName[0]?.toUpperCase() || 'K'}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="friend-detail-title"
                  className="font-display text-lg font-semibold text-[#f6f2eb] truncate"
                >
                  {displayName}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#d4a853]/18 border border-[#d4a853]/35 text-[#e8c16d] font-mono text-xs font-semibold">
                  <Trophy className="w-3 h-3" />
                  <span>{friendProfile?.elo ?? 500} Elo</span>
                </span>
              </div>
              <p className="text-xs text-[#8e867c] truncate">
                {`UID: ${friendUid.slice(0, 10)}...`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!confirmUnfriend ? (
              <button
                type="button"
                onClick={() => setConfirmUnfriend(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] hover:bg-red-500/15 hover:border-red-500/30 text-xs text-[#b7afa4] hover:text-red-300 transition cursor-pointer"
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Hủy kết bạn</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={removingFriend}
                  onClick={handleUnfriend}
                  className="px-2.5 py-1.5 rounded-lg bg-[#d95f50] hover:bg-[#e56e5f] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {removingFriend ? 'Đang xóa...' : 'Xác nhận xóa'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmUnfriend(false)}
                  className="px-2 py-1.5 rounded-lg bg-white/[0.06] text-xs text-[#c7bfb4] hover:text-white cursor-pointer"
                >
                  Giữ
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="text-[#a8a096] hover:text-[#f3efe9] p-1.5 rounded-lg hover:bg-white/[0.08] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 flex items-center gap-2 text-xs text-[#f08b7d] bg-[#e06c5c]/10 border border-[#e06c5c]/30 rounded-lg p-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Mobile switcher */}
        <div className="md:hidden px-5 pt-3">
          <div className="flex rounded-lg bg-white/[0.04] p-1 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMobileTab('profile')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mobileTab === 'profile' ? 'bg-[#2a2520] text-[#f6f2eb]' : 'text-[#a8a096]'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Hồ sơ & Lịch sử</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('chat')}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
                mobileTab === 'chat' ? 'bg-[#2a2520] text-[#f6f2eb]' : 'text-[#a8a096]'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Trò chuyện riêng</span>
            </button>
          </div>
        </div>

        {/* Main 2-column body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[310px_minmax(0,1fr)] divide-y md:divide-y-0 md:divide-x divide-white/[0.08] overflow-hidden">
          {/* Left: Elo Stats & Match History */}
          <div
            className={`p-5 flex flex-col gap-4 overflow-y-auto ${
              mobileTab === 'chat' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-[#f3efe9] mb-2.5">
                <span className="flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-[#d4a853]" />
                  <span>Chỉ số Elo & Thành tích</span>
                </span>
                <span className="text-[11px] font-normal text-[#8e867c] tabular-nums">
                  {totalGames} trận · {winRate}% thắng
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-2">
                  <div className="text-[10px] text-[#a8a096]">Elo</div>
                  <div className="text-sm font-bold font-mono text-[#e8c16d] mt-0.5 tabular-nums">
                    {friendProfile?.elo ?? 500}
                  </div>
                </div>
                <div className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-2">
                  <div className="text-[10px] text-[#a8a096]">Thắng</div>
                  <div className="text-sm font-bold font-mono text-[#7db580] mt-0.5 tabular-nums">
                    {friendProfile?.wins ?? 0}
                  </div>
                </div>
                <div className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-2">
                  <div className="text-[10px] text-[#a8a096]">Thua</div>
                  <div className="text-sm font-bold font-mono text-[#f08b7d] mt-0.5 tabular-nums">
                    {friendProfile?.losses ?? 0}
                  </div>
                </div>
                <div className="bg-white/[0.03] border border-white/[0.07] rounded-xl p-2">
                  <div className="text-[10px] text-[#a8a096]">Hòa</div>
                  <div className="text-sm font-bold font-mono text-[#d4a853] mt-0.5 tabular-nums">
                    {friendProfile?.draws ?? 0}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
              <div className="text-xs font-semibold text-[#f3efe9] mb-2 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#d4a853]" />
                <span>Lịch sử ván đấu</span>
              </div>

              <div className="flex-1 min-h-[180px] max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
                {!friendProfile || friendProfile.matches.length === 0 ? (
                  <div className="text-xs text-[#7e776e] text-center py-8 bg-white/[0.02] rounded-xl border border-white/[0.05]">
                    Người chơi này chưa có ván đấu nào được ghi nhận.
                  </div>
                ) : (
                  friendProfile.matches.slice(0, 25).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              m.result === 'win'
                                ? 'bg-[#7db580]'
                                : m.result === 'loss'
                                  ? 'bg-[#f08b7d]'
                                  : 'bg-[#d4a853]'
                            }`}
                          />
                          <span className="font-medium text-[#f3efe9] truncate">
                            {m.result === 'win'
                              ? 'Thắng'
                              : m.result === 'loss'
                                ? 'Thua'
                                : m.result === 'abandoned'
                                  ? 'Thoát'
                                  : 'Hòa'}{' '}
                            vs {m.opponent}
                          </span>
                        </div>
                        {m.date && (
                          <div className="text-[10px] text-[#7e776e] pl-4 mt-0.5">{m.date}</div>
                        )}
                      </div>

                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
                          m.eloChange > 0
                            ? 'text-[#7db580]'
                            : m.eloChange < 0
                              ? 'text-[#f08b7d]'
                              : 'text-[#8e867c]'
                        }`}
                      >
                        {m.eloChange > 0 ? `+${m.eloChange}` : m.eloChange} Elo
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right: Private 1-on-1 Chat */}
          <div
            className={`flex flex-col min-h-[380px] max-h-[500px] bg-[#171411] ${
              mobileTab === 'profile' ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="px-5 py-3 border-b border-white/[0.07] flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#f3efe9]">
                <MessageCircle className="w-4 h-4 text-[#d4a853]" />
                <span>Trò chuyện riêng với {displayName}</span>
              </div>
              <span className="text-[10px] text-[#8e867c]">Đồng bộ trực tiếp</span>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6 py-10 text-[#7e776e]">
                  <MessageCircle className="w-8 h-8 mb-2 opacity-40" />
                  <p className="text-xs">
                    Chưa có tin nhắn nào. Hãy gửi lời chào để trò chuyện riêng với {displayName}!
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderUid === currentUserUid;
                  const timeLabel = msg.timestamp
                    ? new Date(msg.timestamp).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs sm:text-[13px] leading-relaxed break-words ${
                          isMine
                            ? 'bg-[#d4a853] text-[#161412] rounded-br-sm font-medium'
                            : 'bg-[#28231e] text-[#f3efe9] border border-white/[0.08] rounded-bl-sm'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-[10px] text-[#7e776e] mt-1 px-1 tabular-nums">
                        {isMine ? 'Bạn' : msg.senderName || displayName}
                        {timeLabel ? ` · ${timeLabel}` : ''}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-3 border-t border-white/[0.08] bg-[#1b1814] flex items-center gap-2"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={500}
                placeholder={`Nhắn tin cho ${displayName}...`}
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#141210] border border-white/[0.12] text-xs sm:text-sm text-[#f3efe9] placeholder:text-[#7e776e] focus:outline-none focus:border-[#d4a853]"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                aria-label="Gửi tin nhắn"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] text-xs font-semibold transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Gửi</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
