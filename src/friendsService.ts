import { type User } from 'firebase/auth';
import { get, push, ref, set, update } from 'firebase/database';
import { rtdb } from './firebase';

export const STARTING_ELO = 500;
export const ONLINE_WIN_ELO_BONUS = 8;

export const ADMIN_ACCOUNT_UIDS = new Set<string>([
  'fyIPrRYeYsfvF7GHPCiZrUkvZpE3', // Thuan6589
  'Nt4TfaytPHZtUHd3rEc6keMVM3t2', // hheggehsh
]);

export const ADMIN_ACCOUNT_EMAILS = new Set<string>([
  'tanthuannguyentan@gmail.com',
  'benboideptrai@gmail.com',
]);

export function isAdminAccount(identity?: {
  uid?: string | null;
  email?: string | null;
  providerEmails?: Array<string | null | undefined>;
  role?: string | null;
} | null): boolean {
  if (!identity) return false;
  if (identity.role === 'admin') return true;
  if (identity.uid && ADMIN_ACCOUNT_UIDS.has(identity.uid)) return true;
  const email = (identity.email || '').trim().toLowerCase();
  if (email && ADMIN_ACCOUNT_EMAILS.has(email)) return true;
  if (Array.isArray(identity.providerEmails)) {
    for (const pEmail of identity.providerEmails) {
      const normalized = (pEmail || '').trim().toLowerCase();
      if (normalized && ADMIN_ACCOUNT_EMAILS.has(normalized)) return true;
    }
  }
  return false;
}

export interface FriendMatchRecord {
  id: string;
  result: 'win' | 'loss' | 'draw' | 'abandoned';
  opponent: string;
  date: string;
  eloChange: number;
  timestamp: number;
}

export interface PlayerDirectoryEntry {
  uid: string;
  email: string;
  displayName: string;
  role?: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  matches: FriendMatchRecord[];
}

export interface FriendRequestEntry {
  fromUid: string;
  fromName: string;
  fromEmail: string;
  fromElo: number;
  createdAt: number;
}

export interface PrivateChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export function getPrivateChatId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

export function parsePlayerEntry(uid: string, raw: any): PlayerDirectoryEntry {
  const data = raw && typeof raw === 'object' ? raw : {};
  const fallbackName = 'Kỳ thủ';

  let matches: FriendMatchRecord[] = [];
  if (data.matches && typeof data.matches === 'object') {
    matches = Object.entries(data.matches).map(([id, item]: [string, any]) => ({
      id,
      result: item?.result || 'draw',
      opponent: item?.opponent || 'Đối thủ',
      date: item?.date || '',
      eloChange: typeof item?.eloChange === 'number' ? item.eloChange : 0,
      timestamp: typeof item?.timestamp === 'number' ? item.timestamp : 0,
    }));
    matches.sort((a, b) => b.timestamp - a.timestamp);
  }

  return {
    uid,
    email: typeof data.email === 'string' ? data.email : '',
    displayName:
      typeof data.displayName === 'string' && data.displayName.trim()
        ? data.displayName.trim()
        : fallbackName,
    role: typeof data.role === 'string' ? data.role : undefined,
    elo: typeof data.elo === 'number' ? data.elo : STARTING_ELO,
    wins: typeof data.wins === 'number' ? data.wins : 0,
    losses: typeof data.losses === 'number' ? data.losses : 0,
    draws: typeof data.draws === 'number' ? data.draws : 0,
    matches,
  };
}

export async function ensureUserProfileInRtdb(user: User): Promise<void> {
  const userRef = ref(rtdb, `users/${user.uid}`);
  const fallbackName = user.displayName?.trim() || 'Kỳ thủ';

  try {
    const shouldBeAdmin = isAdminAccount({ uid: user.uid, email: user.email });
    const snap = await get(userRef);
    if (!snap.exists()) {
      await set(userRef, {
        uid: user.uid,
        email: user.email || '',
        displayName: fallbackName,
        ...(shouldBeAdmin ? { role: 'admin' } : {}),
        elo: STARTING_ELO,
        wins: 0,
        losses: 0,
        draws: 0,
      });
    } else {
      const data = snap.val() || {};
      const patch: Record<string, unknown> = {};
      if (!data.uid) patch.uid = user.uid;
      if (!data.email && user.email) patch.email = user.email;
      if (!data.displayName) patch.displayName = fallbackName;
      if (shouldBeAdmin && data.role !== 'admin') patch.role = 'admin';
      if (typeof data.elo !== 'number') patch.elo = STARTING_ELO;
      if (typeof data.wins !== 'number') patch.wins = 0;
      if (typeof data.losses !== 'number') patch.losses = 0;
      if (typeof data.draws !== 'number') patch.draws = 0;
      if (Object.keys(patch).length > 0) {
        await update(userRef, patch);
      }
    }
  } catch {
    // Bỏ qua lỗi mạng/quyền nếu offline tạm thời
  }
}

export async function fetchAllPlayers(): Promise<PlayerDirectoryEntry[]> {
  const snap = await get(ref(rtdb, 'users'));
  if (!snap.exists()) return [];
  const raw = snap.val();
  if (!raw || typeof raw !== 'object') return [];

  return Object.entries(raw)
    .map(([uid, data]) => parsePlayerEntry(uid, data))
    .sort((a, b) => b.elo - a.elo);
}

export async function sendFriendRequest(
  sender: PlayerDirectoryEntry,
  targetUid: string
): Promise<void> {
  const now = Date.now();
  await update(ref(rtdb), {
    [`friendRequests/${targetUid}/${sender.uid}`]: {
      fromUid: sender.uid,
      fromName: sender.displayName,
      fromEmail: sender.email,
      fromElo: sender.elo,
      createdAt: now,
    },
    [`sentFriendRequests/${sender.uid}/${targetUid}`]: {
      toUid: targetUid,
      createdAt: now,
    },
  });
}

export async function cancelFriendRequest(senderUid: string, targetUid: string): Promise<void> {
  await update(ref(rtdb), {
    [`friendRequests/${targetUid}/${senderUid}`]: null,
    [`sentFriendRequests/${senderUid}/${targetUid}`]: null,
  });
}

export async function acceptFriendRequest(myUid: string, fromUid: string): Promise<void> {
  const now = Date.now();
  await update(ref(rtdb), {
    [`friends/${myUid}/${fromUid}`]: { uid: fromUid, since: now },
    [`friends/${fromUid}/${myUid}`]: { uid: myUid, since: now },
    [`friendRequests/${myUid}/${fromUid}`]: null,
    [`sentFriendRequests/${fromUid}/${myUid}`]: null,
    [`friendRequests/${fromUid}/${myUid}`]: null,
    [`sentFriendRequests/${myUid}/${fromUid}`]: null,
  });
}

export async function declineFriendRequest(myUid: string, fromUid: string): Promise<void> {
  await update(ref(rtdb), {
    [`friendRequests/${myUid}/${fromUid}`]: null,
    [`sentFriendRequests/${fromUid}/${myUid}`]: null,
  });
}

export async function removeFriendConnection(myUid: string, friendUid: string): Promise<void> {
  await update(ref(rtdb), {
    [`friends/${myUid}/${friendUid}`]: null,
    [`friends/${friendUid}/${myUid}`]: null,
  });
}

export async function sendPrivateChatMessage(
  senderUid: string,
  senderName: string,
  friendUid: string,
  text: string
): Promise<void> {
  const cleanText = text.trim();
  if (!cleanText) return;
  const chatId = getPrivateChatId(senderUid, friendUid);
  const msgRef = push(ref(rtdb, `privateChats/${chatId}/messages`));
  await set(msgRef, {
    id: msgRef.key || `msg-${Date.now()}`,
    senderUid,
    senderName,
    text: cleanText,
    timestamp: Date.now(),
  });
}

export async function deleteAccountDataInRtdb(uid: string): Promise<void> {
  const updates: Record<string, null> = {
    [`users/${uid}`]: null,
    [`friends/${uid}`]: null,
    [`friendRequests/${uid}`]: null,
    [`sentFriendRequests/${uid}`]: null,
  };

  try {
    const friendsSnap = await get(ref(rtdb, `friends/${uid}`));
    if (friendsSnap.exists()) {
      const fMap = friendsSnap.val();
      if (fMap && typeof fMap === 'object') {
        for (const friendUid of Object.keys(fMap)) {
          updates[`friends/${friendUid}/${uid}`] = null;
        }
      }
    }
  } catch {
    // Ignore read failure; still purge own nodes
  }

  try {
    const sentSnap = await get(ref(rtdb, `sentFriendRequests/${uid}`));
    if (sentSnap.exists()) {
      const sMap = sentSnap.val();
      if (sMap && typeof sMap === 'object') {
        for (const targetUid of Object.keys(sMap)) {
          updates[`friendRequests/${targetUid}/${uid}`] = null;
        }
      }
    }
  } catch {
    // Ignore read failure
  }

  try {
    const incomingSnap = await get(ref(rtdb, `friendRequests/${uid}`));
    if (incomingSnap.exists()) {
      const iMap = incomingSnap.val();
      if (iMap && typeof iMap === 'object') {
        for (const fromUid of Object.keys(iMap)) {
          updates[`sentFriendRequests/${fromUid}/${uid}`] = null;
        }
      }
    }
  } catch {
    // Ignore read failure
  }

  await update(ref(rtdb), updates);
}

