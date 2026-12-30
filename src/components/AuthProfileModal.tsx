import { useState, useEffect } from 'react';
import { auth, rtdb } from '../firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  updateProfile,
  deleteUser,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import { ref, get, set, update } from 'firebase/database';
import { User as UserIcon, History, LogOut, Shield, Trash2, X } from 'lucide-react';
import { deleteAccountDataInRtdb, isAdminAccount, STARTING_ELO } from '../friendsService';

interface AuthModalProps {
  onClose: () => void;
}

interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role?: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
}

interface MatchHistoryItem {
  id: string;
  result: 'win' | 'loss' | 'draw';
  opponent: string;
  date: string;
  eloChange: number;
  timestamp?: number;
}

export function AuthProfileModal({ onClose }: AuthModalProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [matches, setMatches] = useState<MatchHistoryItem[]>([]);
  const [mode, setMode] = useState<'login' | 'register' | 'profile' | 'password'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        setMode('profile');
        const fallbackName = user.displayName || 'Kỳ thủ';
        const userRef = ref(rtdb, `users/${user.uid}`);

        try {
          const snap = await get(userRef);
          if (snap.exists()) {
            const data = snap.val();
            const resolvedProfile: UserProfile = {
              uid: user.uid,
              email: data.email || user.email || '',
              displayName: data.displayName || fallbackName,
              role: typeof data.role === 'string' ? data.role : undefined,
              elo: typeof data.elo === 'number' ? data.elo : STARTING_ELO,
              wins: typeof data.wins === 'number' ? data.wins : 0,
              losses: typeof data.losses === 'number' ? data.losses : 0,
              draws: typeof data.draws === 'number' ? data.draws : 0,
            };
            setProfile(resolvedProfile);
            setNewDisplayName(resolvedProfile.displayName);

            if (data.matches && typeof data.matches === 'object') {
              const list: MatchHistoryItem[] = Object.entries(data.matches).map(
                ([id, item]: [string, any]) => ({
                  id,
                  result: item.result || 'draw',
                  opponent: item.opponent || 'Đối thủ',
                  date: item.date || '',
                  eloChange: typeof item.eloChange === 'number' ? item.eloChange : 0,
                  timestamp: typeof item.timestamp === 'number' ? item.timestamp : 0,
                })
              );
              list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
              setMatches(list.slice(0, 15));
            } else {
              setMatches([]);
            }
          } else {
            const defaultProf: UserProfile = {
              uid: user.uid,
              email: user.email || '',
              displayName: fallbackName,
              elo: STARTING_ELO,
              wins: 0,
              losses: 0,
              draws: 0,
            };
            await set(userRef, defaultProf);
            setProfile(defaultProf);
            setNewDisplayName(defaultProf.displayName);
            setMatches([]);
          }
        } catch (err: any) {
          // Fallback hiển thị thông tin từ Firebase Auth nếu RTDB bị lỗi quyền
          const fallbackProf: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: fallbackName,
            elo: STARTING_ELO,
            wins: 0,
            losses: 0,
            draws: 0,
          };
          setProfile(fallbackProf);
          setNewDisplayName(fallbackProf.displayName);
          if (err?.message) {
            setErrorMsg('Không thể tải dữ liệu hồ sơ từ máy chủ: ' + err.message);
          }
        }
      } else {
        setProfile(null);
        setMatches([]);
        setMode('login');
      }
    });
    return () => unsub();
  }, []);

  function formatAuthError(err: any): string {
    const code = err?.code || '';
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return 'Email hoặc mật khẩu không chính xác.';
    }
    if (code === 'auth/email-already-in-use') {
      return 'Email này đã được sử dụng cho một tài khoản khác.';
    }
    if (code === 'auth/weak-password') {
      return 'Mật khẩu phải có độ dài từ 6 ký tự trở lên.';
    }
    if (code === 'auth/invalid-email') {
      return 'Địa chỉ email không đúng định dạng.';
    }
    if (code === 'auth/requires-recent-login') {
      return 'Vui lòng đăng xuất và đăng nhập lại trước khi thực hiện thao tác bảo mật này.';
    }
    if (code === 'auth/network-request-failed') {
      return 'Không thể kết nối máy chủ Firebase. Vui lòng kiểm tra lại kết nối mạng.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Quá nhiều lần thử thất bại. Vui lòng thử lại sau ít phút.';
    }
    return err?.message || 'Đã xảy ra lỗi xác thực Firebase.';
  }

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else if (mode === 'register') {
        const cleanEmail = email.trim();
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const initialName = 'Kỳ thủ';
        await updateProfile(cred.user, { displayName: initialName }).catch(() => {});
        const defaultProf: UserProfile = {
          uid: cred.user.uid,
          email: cleanEmail,
          displayName: initialName,
          elo: STARTING_ELO,
          wins: 0,
          losses: 0,
          draws: 0,
        };
        await set(ref(rtdb, `users/${cred.user.uid}`), defaultProf);
      }
    } catch (err: any) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const trimmedName = newDisplayName.trim();
    if (!trimmedName) {
      setErrorMsg('Tên hiển thị không được để trống.');
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await updateProfile(currentUser, { displayName: trimmedName });
      await update(ref(rtdb, `users/${currentUser.uid}`), {
        uid: currentUser.uid,
        email: currentUser.email || '',
        displayName: trimmedName,
      });
      setProfile((prev) =>
        prev
          ? { ...prev, displayName: trimmedName }
          : {
              uid: currentUser.uid,
              email: currentUser.email || '',
              displayName: trimmedName,
              elo: STARTING_ELO,
              wins: 0,
              losses: 0,
              draws: 0,
            }
      );
      setNewDisplayName(trimmedName);
      setSuccessMsg('Đã lưu tên hiển thị thành công!');
    } catch (err: any) {
      setErrorMsg('Không thể lưu tên: ' + formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await updatePassword(currentUser, newPassword);
      setSuccessMsg('Đổi mật khẩu thành công!');
      setNewPassword('');
    } catch (err: any) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setConfirmDelete(false);
    await signOut(auth);
    setMode('login');
  };

  const handleDeleteAccount = async () => {
    if (!currentUser) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    const uid = currentUser.uid;
    try {
      await deleteUser(currentUser);
      await deleteAccountDataInRtdb(uid).catch(() => {});
      setConfirmDelete(false);
      setProfile(null);
      setMatches([]);
      setMode('login');
    } catch (err: any) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="animate-modal-backdrop fixed inset-0 z-50 bg-black/75 backdrop-blur-[3px] flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="animate-modal-panel w-full max-w-[440px] rounded-2xl bg-[#1f1b17] border border-white/[0.14] p-6 shadow-2xl text-[#f3efe9] relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-[#a8a096] hover:text-[#f3efe9] p-1 rounded-lg hover:bg-white/[0.06] transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {!currentUser ? (
          <div>
            <div className="flex items-center gap-2 mb-5">
              <div className="w-9 h-9 rounded-xl bg-[#d4a853]/20 border border-[#d4a853]/40 flex items-center justify-center text-[#e8c16d]">
                <UserIcon className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-[#f6f2eb]">
                  {mode === 'login' ? 'Đăng nhập kỳ thủ' : 'Đăng ký tài khoản'}
                </h2>
                <p className="text-xs text-[#a8a096]">Quản lý Elo, hồ sơ và lịch sử trận đấu</p>
              </div>
            </div>

            <div className="flex rounded-lg bg-white/[0.04] p-1 border border-white/[0.08] mb-5">
              <button
                type="button"
                onClick={() => { setMode('login'); setErrorMsg(''); }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition cursor-pointer ${
                  mode === 'login' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setErrorMsg(''); }}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition cursor-pointer ${
                  mode === 'register' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
                }`}
              >
                Đăng ký mới
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#b7afa4] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#161412] border border-white/[0.12] text-sm focus:outline-none focus:border-[#d4a853]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#b7afa4] mb-1">Mật khẩu</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#161412] border border-white/[0.12] text-sm focus:outline-none focus:border-[#d4a853]"
                />
              </div>

              {errorMsg && (
                <p className="text-xs text-[#f08b7d] bg-[#e06c5c]/10 border border-[#e06c5c]/30 rounded-lg p-2.5">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] font-semibold text-sm transition cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Đang xử lý...' : mode === 'login' ? 'Đăng nhập ngay' : 'Đăng ký tài khoản'}
              </button>
            </form>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between mb-5 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                {(() => {
                  const emailVal = (currentUser.email || '').toLowerCase();
                  const emailPrefix = emailVal.split('@')[0] || '';
                  const rawName = (profile?.displayName || currentUser.displayName || '').trim();
                  const isEmailLike =
                    !rawName ||
                    rawName.includes('@') ||
                    rawName.toLowerCase() === emailVal ||
                    (emailPrefix.length > 0 && rawName.toLowerCase() === emailPrefix);
                  const visibleName = isEmailLike ? 'Kỳ thủ' : rawName;
                  return (
                    <>
                      <div className="w-11 h-11 rounded-2xl bg-[#d4a853]/20 border border-[#d4a853]/40 flex items-center justify-center text-[#e8c16d] text-lg font-bold">
                        {visibleName[0]?.toUpperCase() || 'K'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="font-display text-lg font-semibold text-[#f6f2eb]">
                            {visibleName}
                          </h2>
                          {isAdminAccount({
                            uid: currentUser.uid,
                            email: currentUser.email,
                            role: profile?.role,
                          }) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1cb3a5]/18 border border-[#2ad4c0]/45 text-[10px] font-semibold text-[#7ae6db]">
                              <Shield className="w-3 h-3" aria-hidden="true" />
                              <span>Quản trị viên</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#a8a096]">Đã đăng nhập</p>
                      </div>
                    </>
                  );
                })()}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Thoát</span>
              </button>
            </div>

            {/* Navigation sub-tabs */}
            <div className="flex rounded-lg bg-white/[0.04] p-1 border border-white/[0.08] mb-5">
              <button
                type="button"
                onClick={() => { setMode('profile'); setErrorMsg(''); setSuccessMsg(''); }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                  mode === 'profile' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
                }`}
              >
                Hồ sơ & Lịch sử
              </button>
              <button
                type="button"
                onClick={() => { setMode('password'); setErrorMsg(''); setSuccessMsg(''); }}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                  mode === 'password' ? 'bg-[#2a2520] text-[#f6f2eb] shadow-sm' : 'text-[#a8a096]'
                }`}
              >
                Đổi mật khẩu
              </button>
            </div>

            {mode === 'profile' ? (
              <div className="space-y-5">
                {/* Stats grid */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-2.5">
                    <div className="text-[10px] text-[#a8a096]">Elo</div>
                    <div className="text-base font-bold font-mono text-[#e8c16d] mt-0.5">
                      {profile?.elo ?? STARTING_ELO}
                    </div>
                  </div>
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-2.5">
                    <div className="text-[10px] text-[#a8a096]">Thắng</div>
                    <div className="text-base font-bold font-mono text-[#7db580] mt-0.5">
                      {profile?.wins || 0}
                    </div>
                  </div>
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-2.5">
                    <div className="text-[10px] text-[#a8a096]">Thua</div>
                    <div className="text-base font-bold font-mono text-[#f08b7d] mt-0.5">
                      {profile?.losses || 0}
                    </div>
                  </div>
                  <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-2.5">
                    <div className="text-[10px] text-[#a8a096]">Hòa</div>
                    <div className="text-base font-bold font-mono text-[#d4a853] mt-0.5">
                      {profile?.draws || 0}
                    </div>
                  </div>
                </div>

                {/* Update name form */}
                <form onSubmit={handleUpdateProfile} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#b7afa4] mb-1">Tên hiển thị</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={newDisplayName}
                        onChange={(e) => setNewDisplayName(e.target.value)}
                        className="flex-1 px-3 py-2 rounded-lg bg-[#161412] border border-white/[0.12] text-sm focus:outline-none focus:border-[#d4a853]"
                      />
                      <button
                        type="submit"
                        disabled={loading}
                        className="px-4 py-2 rounded-lg bg-[#2a2520] hover:bg-[#352f28] border border-white/[0.12] text-xs font-semibold transition cursor-pointer"
                      >
                        Lưu tên
                      </button>
                    </div>
                  </div>
                </form>

                {/* Match history list */}
                <div>
                  <div className="text-xs font-semibold text-[#f3efe9] mb-2 flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#d4a853]" />
                    <span>Lịch sử trận đấu gần đây</span>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                    {matches.length === 0 ? (
                      <p className="text-xs text-[#7e776e] text-center py-4 bg-white/[0.02] rounded-lg">
                        Chưa có lịch sử ván đấu nào.
                      </p>
                    ) : (
                      matches.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between p-2 rounded-lg bg-white/[0.03] border border-white/[0.06] text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                m.result === 'win'
                                  ? 'bg-[#7db580]'
                                  : m.result === 'loss'
                                    ? 'bg-[#f08b7d]'
                                    : 'bg-[#d4a853]'
                              }`}
                            />
                            <span className="font-medium capitalize">
                              {m.result === 'win' ? 'Thắng' : m.result === 'loss' ? 'Thua' : 'Hòa'} vs {m.opponent || 'Đối thủ'}
                            </span>
                          </div>
                          <span
                            className={`font-mono tabular-nums ${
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
            ) : (
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#b7afa4] mb-1">Mật khẩu mới</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#161412] border border-white/[0.12] text-sm focus:outline-none focus:border-[#d4a853]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-[#d4a853] hover:bg-[#e0b868] text-[#161412] font-semibold text-sm transition cursor-pointer"
                >
                  Cập nhật mật khẩu
                </button>

                <div className="pt-4 mt-4 border-t border-white/[0.08]">
                  {!confirmDelete ? (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setErrorMsg('');
                        setSuccessMsg('');
                        setConfirmDelete(true);
                      }}
                      className="w-full py-2 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-red-300 text-xs font-medium inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa tài khoản này vĩnh viễn</span>
                    </button>
                  ) : (
                    <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3 space-y-2.5">
                      <p className="text-xs text-red-200 leading-relaxed">
                        Bạn chắc chắn muốn xóa vĩnh viễn tài khoản{' '}
                        <strong>{currentUser.email}</strong>? Dữ liệu hồ sơ và bạn bè sẽ bị xóa khỏi hệ thống.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={handleDeleteAccount}
                          className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          {loading ? 'Đang xóa...' : 'Xác nhận xóa'}
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => setConfirmDelete(false)}
                          className="flex-1 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs font-medium text-[#e6dfd5] transition cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </form>
            )}

            {errorMsg && (
              <p className="mt-3 text-xs text-[#f08b7d] bg-[#e06c5c]/10 border border-[#e06c5c]/30 rounded-lg p-2.5">
                {errorMsg}
              </p>
            )}
            {successMsg && (
              <p className="mt-3 text-xs text-[#7db580] bg-[#7db580]/10 border border-[#7db580]/30 rounded-lg p-2.5">
                {successMsg}
              </p>
            )}

            <button
              type="button"
              onClick={onClose}
              className="mt-5 w-full py-2.5 rounded-lg border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium transition cursor-pointer"
            >
              Đóng cửa sổ
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
