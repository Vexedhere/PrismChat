import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Bookmark,
  CircleDot,
  Film,
  MessageSquare,
  Moon,
  Phone,
  Plus,
  Radio,
  Search,
  Settings,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import {
  formatRelativeDay,
  sanitizeHandle,
  setUserPollVote,
  toggleReactionEntry,
} from './lib/mediaUtils';
import { seedStarterWorkspace } from './lib/workspaceSeed';
import { usePrismSocket, type IncomingCallSignal } from './hooks/usePrismSocket';
import type {
  ActiveCallSession,
  CallRecord,
  ChatFilter,
  ChatMemberMeta,
  ChatMessage,
  ChatThread,
  ChatType,
  FeedPost,
  MessageKind,
  NavSection,
  PostComment,
  StoryItem,
  UserPrivate,
  UserPublic,
} from './types/prism';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Avatar } from './components/Avatar';
import { SignInGate } from './components/SignInGate';
import { ChatThreadView } from './components/ChatThreadView';
import { StoriesPanel } from './components/StoriesPanel';
import { FeedReelsPanel } from './components/FeedReelsPanel';
import { CallsPanel } from './components/CallsPanel';
import { CallOverlay } from './components/CallOverlay';
import { InfoDrawer } from './components/InfoDrawer';
import { VaultPanel } from './components/VaultPanel';
import { CommunitiesPanel } from './components/CommunitiesPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { ForwardModal, NewChatModal, NoteModal } from './components/Modals';

function PrismWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [themeMode, setThemeMode] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('prism_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [navSection, setNavSection] = useState<NavSection>('chats');
  const [chatFilter, setChatFilter] = useState<ChatFilter>('all');
  const [chatSearch, setChatSearch] = useState('');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);

  // Modals
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Firestore synced state
  const [usersPublic, setUsersPublic] = useState<UserPublic[]>([]);
  const [userPrivate, setUserPrivate] = useState<UserPrivate | null>(null);
  const [myChats, setMyChats] = useState<ChatThread[]>([]);
  const [publicChannels, setPublicChannels] = useState<ChatThread[]>([]);
  const [memberMetaByChat, setMemberMetaByChat] = useState<Record<string, ChatMemberMeta>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, PostComment[]>>({});
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);

  // Apply Tailwind v4 `.dark` class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('prism_theme', themeMode);
  }, [themeMode]);

  const toggleTheme = useCallback(async () => {
    const next = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
    if (firebaseUser) {
      try {
        await updateDoc(doc(db, 'users_private', firebaseUser.uid), {
          themeMode: next,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-critical theme sync
      }
    }
  }, [themeMode, firebaseUser]);

  // Bootstrap user public & private records on sign-in
  const ensureUserProfiles = useCallback(async (u: User) => {
    const publicRef = doc(db, 'users_public', u.uid);
    const privateRef = doc(db, 'users_private', u.uid);

    try {
      const [pubSnap, privSnap] = await Promise.all([getDoc(publicRef), getDoc(privateRef)]);
      if (!pubSnap.exists()) {
        await setDoc(publicRef, {
          uid: u.uid,
          displayName: (u.displayName || 'Prism Creator').slice(0, 60),
          handle: sanitizeHandle((u.email || u.displayName || u.uid).split('@')[0]),
          avatarUrl: (u.photoURL || '').slice(0, 500),
          bio: 'Creating on Prism Chat',
          statusText: 'Available on Prism',
          noteText: '',
          noteMood: '',
          isVerified: Boolean(u.emailVerified),
          updatedAt: serverTimestamp(),
        });
      }
      if (!privSnap.exists()) {
        await setDoc(privateRef, {
          uid: u.uid,
          email: (u.email || '').slice(0, 120),
          themeMode: 'light',
          readReceiptsEnabled: true,
          lastSeenVisible: true,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users_public/${u.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      if (u) {
        void ensureUserProfiles(u);
      }
    });
    return unsub;
  }, [ensureUserProfiles]);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const uid = firebaseUser?.uid ?? null;
  const currentUserPublic = useMemo(
    () => usersPublic.find((u) => u.uid === uid) ?? null,
    [usersPublic, uid]
  );

  // WebSocket Call Signaling handler
  const handleIncomingCallSignal = useCallback(
    (sig: IncomingCallSignal) => {
      if (!uid) return;
      if (sig.signalType === 'offer' && sig.targetUid === uid) {
        setActiveCall({
          callId: sig.callId,
          peerId: sig.callerUid,
          peerName: sig.callerName,
          peerAvatar: sig.callerAvatar,
          mode: sig.mode,
          direction: 'incoming',
          status: 'ringing',
          startedAt: Date.now(),
          minimized: false,
        });
      } else if (sig.signalType === 'accept') {
        setActiveCall((curr) =>
          curr && curr.callId === sig.callId ? { ...curr, status: 'connected' } : curr
        );
      } else if (sig.signalType === 'decline' || sig.signalType === 'end') {
        setActiveCall((curr) => (curr && curr.callId === sig.callId ? null : curr));
      }
    },
    [uid]
  );

  const { connected: wsConnected, onlineUsers, typingByChat, sendTyping, sendCallSignal } =
    usePrismSocket({
      uid,
      displayName: currentUserPublic?.displayName ?? firebaseUser?.displayName,
      avatarUrl: currentUserPublic?.avatarUrl ?? firebaseUser?.photoURL,
      onCallSignal: handleIncomingCallSignal,
    });

  // Firestore Real-time Subscriptions (strictly gated on authReady && uid)
  useEffect(() => {
    if (!authReady || !uid) return;

    const unsubUsers = onSnapshot(
      query(collection(db, 'users_public'), limit(40)),
      (snap) => {
        setUsersPublic(snap.docs.map((d) => d.data() as UserPublic));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users_public')
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users_private', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPrivate;
          setUserPrivate(data);
          if (data.themeMode === 'dark' || data.themeMode === 'light') {
            setThemeMode(data.themeMode);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users_private/${uid}`)
    );

    const unsubMyChats = onSnapshot(
      query(collection(db, 'chats'), where('memberIds', 'array-contains', uid), limit(30)),
      (snap) => {
        setMyChats(snap.docs.map((d) => d.data() as ChatThread));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );

    const unsubChannels = onSnapshot(
      query(collection(db, 'chats'), where('type', '==', 'channel'), limit(15)),
      (snap) => {
        setPublicChannels(snap.docs.map((d) => d.data() as ChatThread));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats')
    );

    const unsubStories = onSnapshot(
      query(collection(db, 'stories'), where('expiresAt', '>', Date.now()), limit(30)),
      (snap) => {
        setStories(snap.docs.map((d) => d.data() as StoryItem));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'stories')
    );

    const unsubPosts = onSnapshot(
      query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => {
        setPosts(snap.docs.map((d) => d.data() as FeedPost));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
    );

    const unsubCalls = onSnapshot(
      query(collection(db, 'calls'), where('participantIds', 'array-contains', uid), limit(30)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as CallRecord);
        list.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
        setCalls(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
    );

    return () => {
      unsubUsers();
      unsubPrivate();
      unsubMyChats();
      unsubChannels();
      unsubStories();
      unsubPosts();
      unsubCalls();
    };
  }, [authReady, uid]);

  // Combined sorted chat threads
  const allChats = useMemo(() => {
    const map = new Map<string, ChatThread>();
    for (const c of myChats) map.set(c.id, c);
    for (const c of publicChannels) {
      if (!map.has(c.id)) map.set(c.id, c);
    }
    const list = Array.from(map.values());
    list.sort((a, b) => {
      const aPinned = memberMetaByChat[a.id]?.isPinned ? 1 : 0;
      const bPinned = memberMetaByChat[b.id]?.isPinned ? 1 : 0;
      if (aPinned !== bPinned) return bPinned - aPinned;
      const aTime = a.lastMessageAt?.toMillis() ?? a.updatedAt?.toMillis() ?? 0;
      const bTime = b.lastMessageAt?.toMillis() ?? b.updatedAt?.toMillis() ?? 0;
      return bTime - aTime;
    });
    return list;
  }, [myChats, publicChannels, memberMetaByChat]);

  // Auto-select first chat on desktop when loaded
  useEffect(() => {
    if (!activeChatId && allChats.length > 0) {
      setActiveChatId(allChats[0].id);
    } else if (activeChatId && allChats.length > 0 && !allChats.some((c) => c.id === activeChatId)) {
      setActiveChatId(allChats[0].id);
    }
  }, [allChats, activeChatId]);

  // Active Chat Messages & Member Meta subscription
  useEffect(() => {
    if (!authReady || !uid || !activeChatId) {
      setMessages([]);
      return;
    }

    const msgPath = `chats/${activeChatId}/messages`;
    const unsubMsgs = onSnapshot(
      query(collection(db, 'chats', activeChatId, 'messages'), orderBy('createdAt', 'asc'), limit(80)),
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath)
    );

    const memberPath = `chats/${activeChatId}/members/${uid}`;
    const unsubMeta = onSnapshot(
      doc(db, 'chats', activeChatId, 'members', uid),
      (snap) => {
        if (snap.exists()) {
          setMemberMetaByChat((prev) => ({
            ...prev,
            [activeChatId]: snap.data() as ChatMemberMeta,
          }));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, memberPath)
    );

    return () => {
      unsubMsgs();
      unsubMeta();
    };
  }, [authReady, uid, activeChatId]);

  const activeChat = useMemo(
    () => allChats.find((c) => c.id === activeChatId) ?? null,
    [allChats, activeChatId]
  );

  // Filtered Sidebar Chats
  const filteredChats = useMemo(() => {
    return allChats.filter((chat) => {
      const meta = memberMetaByChat[chat.id];
      if (chatFilter === 'archived') {
        if (!meta?.isArchived) return false;
      } else if (meta?.isArchived) {
        return false;
      }

      if (chatFilter === 'unread' && !(meta?.unreadCount && meta.unreadCount > 0)) return false;
      if (chatFilter === 'groups' && chat.type !== 'group' && chat.type !== 'community') return false;
      if (chatFilter === 'channels' && chat.type !== 'channel') return false;

      if (chatSearch.trim()) {
        const q = chatSearch.toLowerCase();
        return (
          chat.name.toLowerCase().includes(q) ||
          (chat.lastMessageText ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allChats, chatFilter, chatSearch, memberMetaByChat]);

  const myName = currentUserPublic?.displayName || firebaseUser?.displayName || 'Prism User';
  const myAvatar = currentUserPublic?.avatarUrl || firebaseUser?.photoURL || '';

  // Handlers
  const handleSeedStarter = async () => {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      const firstId = await seedStarterWorkspace(uid, myName, myAvatar);
      setActiveChatId(firstId);
      setMobileThreadOpen(true);
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateChat = async (payload: {
    type: ChatType;
    name: string;
    description: string;
    selectedMemberIds: string[];
  }) => {
    if (!uid) return;
    const chatId = `${payload.type}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const memberIds = Array.from(new Set([uid, ...payload.selectedMemberIds])).slice(0, 20);
    const peer = payload.selectedMemberIds.length === 1
      ? usersPublic.find((u) => u.uid === payload.selectedMemberIds[0])
      : null;

    const batch = writeBatch(db);
    batch.set(doc(db, 'chats', chatId), {
      id: chatId,
      type: payload.type,
      name: payload.name,
      description: payload.description || (payload.type === 'dm' ? 'Direct Thread' : ''),
      avatarUrl: peer?.avatarUrl || myAvatar,
      ownerId: uid,
      memberIds,
      lastMessageText: 'Conversation started',
      lastMessageSenderId: uid,
      lastMessageAt: serverTimestamp(),
      vanishSeconds: 0,
      wallpaperId: 'obsidian',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'chats', chatId, 'members', uid), {
      uid,
      role: 'admin',
      displayName: myName,
      isPinned: false,
      isMuted: false,
      isArchived: false,
      unreadCount: 0,
      joinedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      setActiveChatId(chatId);
      setNavSection('chats');
      setMobileThreadOpen(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `chats/${chatId}`);
    }
  };

  const sendMessageToChat = async (
    targetChatId: string,
    payload: {
      kind: MessageKind;
      text: string;
      mediaUrl?: string;
      mediaName?: string;
      voiceDurationSec?: number;
      waveform?: number[];
      replyTo?: ChatMessage | null;
      isForwarded?: boolean;
      pollQuestion?: string;
      pollOptions?: string[];
      scheduledFor?: number;
    }
  ) => {
    if (!uid) return;
    const targetChat = allChats.find((c) => c.id === targetChatId);
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const expiresAt =
      targetChat && targetChat.vanishSeconds > 0
        ? Date.now() + targetChat.vanishSeconds * 1000
        : undefined;

    const msgDoc: Record<string, unknown> = {
      id: msgId,
      chatId: targetChatId,
      senderId: uid,
      senderName: myName,
      senderAvatar: myAvatar,
      kind: payload.kind,
      text: payload.text.slice(0, 4000),
      isDeleted: false,
      createdAt: serverTimestamp(),
    };

    if (payload.mediaUrl) msgDoc.mediaUrl = payload.mediaUrl;
    if (payload.mediaName) msgDoc.mediaName = payload.mediaName;
    if (payload.voiceDurationSec !== undefined) msgDoc.voiceDurationSec = payload.voiceDurationSec;
    if (payload.waveform) msgDoc.waveform = payload.waveform;
    if (payload.replyTo) {
      msgDoc.replyToId = payload.replyTo.id;
      msgDoc.replyToPreview = payload.replyTo.text.slice(0, 160);
      msgDoc.replyToSender = payload.replyTo.senderName.slice(0, 60);
    }
    if (payload.isForwarded) msgDoc.isForwarded = true;
    if (payload.pollQuestion) msgDoc.pollQuestion = payload.pollQuestion;
    if (payload.pollOptions) msgDoc.pollOptions = payload.pollOptions;
    if (payload.scheduledFor) msgDoc.scheduledFor = payload.scheduledFor;
    if (expiresAt) msgDoc.expiresAt = expiresAt;

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'chats', targetChatId, 'messages', msgId), msgDoc);
      batch.update(doc(db, 'chats', targetChatId), {
        lastMessageText: payload.text.slice(0, 240),
        lastMessageSenderId: uid,
        lastMessageAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `chats/${targetChatId}/messages/${msgId}`);
    }
  };

  const handleStartCall = async (payload: {
    peerId: string;
    peerName: string;
    peerAvatar: string;
    mode: 'audio' | 'video';
  }) => {
    if (!uid) return;
    const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const participantIds = [uid, payload.peerId === uid ? `${uid}_self` : payload.peerId];

    setActiveCall({
      callId,
      peerId: payload.peerId,
      peerName: payload.peerName,
      peerAvatar: payload.peerAvatar,
      mode: payload.mode,
      direction: 'outgoing',
      status: 'connected',
      startedAt: Date.now(),
      minimized: false,
    });

    sendCallSignal({
      callId,
      targetUid: payload.peerId,
      callerUid: uid,
      callerName: myName,
      callerAvatar: myAvatar,
      mode: payload.mode,
      signalType: 'offer',
    });

    try {
      await setDoc(doc(db, 'calls', callId), {
        id: callId,
        callerId: uid,
        callerName: myName,
        callerAvatar: myAvatar,
        calleeId: payload.peerId,
        calleeName: payload.peerName,
        calleeAvatar: payload.peerAvatar,
        participantIds,
        mode: payload.mode,
        status: 'connected',
        durationSec: 0,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `calls/${callId}`);
    }
  };

  const handleEndCall = async (durationSec: number) => {
    if (!activeCall || !uid) {
      setActiveCall(null);
      return;
    }
    const callId = activeCall.callId;
    sendCallSignal({
      callId,
      targetUid: activeCall.peerId,
      callerUid: uid,
      callerName: myName,
      callerAvatar: myAvatar,
      mode: activeCall.mode,
      signalType: 'end',
    });
    setActiveCall(null);

    try {
      await updateDoc(doc(db, 'calls', callId), {
        status: durationSec > 0 ? 'ended' : 'missed',
        durationSec,
      });
    } catch {
      // Call record might not exist on callee side if already closed
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-[#09090B] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <SignInGate
        onSignIn={handleSignIn}
        loading={authLoading}
        error={authError}
        themeMode={themeMode}
        onToggleTheme={() => void toggleTheme()}
      />
    );
  }

  const onlineUidSet = new Set(onlineUsers.map((u) => u.uid));
  const starredMessages = messages.filter((m) => !m.isDeleted && m.isStarredBy?.includes(firebaseUser.uid));
  const savedPosts = posts.filter((p) => p.savedBy.includes(firebaseUser.uid));

  const NAV_ITEMS: { id: NavSection; label: string; icon: typeof MessageSquare }[] = [
    { id: 'chats', label: 'Chats', icon: MessageSquare },
    { id: 'stories', label: 'Stories', icon: CircleDot },
    { id: 'feed', label: 'Reels', icon: Film },
    { id: 'communities', label: 'Spaces', icon: Radio },
    { id: 'calls', label: 'Calls', icon: Phone },
    { id: 'vault', label: 'Vault', icon: Bookmark },
  ];

  return (
    <div className="prism-shell h-screen w-screen overflow-hidden flex flex-col md:flex-row bg-zinc-50 dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100">
      {/* Desktop Left App Rail */}
      <aside className="prism-rail hidden md:flex w-[68px] border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#111114] flex-col items-center justify-between py-4 shrink-0">
        <div className="flex flex-col items-center gap-3 w-full">
          <button
            type="button"
            onClick={() => setNavSection('chats')}
            title="Prism Chat"
            className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-display font-bold text-base flex items-center justify-center shadow-md shadow-indigo-600/20"
          >
            P
          </button>

          <nav className="flex flex-col items-center gap-1.5 w-full px-2 pt-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = navSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNavSection(item.id)}
                  title={item.label}
                  className={`w-full py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                    active
                      ? 'bg-indigo-600/12 text-indigo-600 dark:text-indigo-400'
                      : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2.5 w-full px-2">
          <button
            type="button"
            onClick={() => void toggleTheme()}
            aria-label="Toggle color theme"
            title="Toggle Theme"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            {themeMode === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => setNavSection('settings')}
            aria-label="Settings"
            title="Profile & Privacy"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              navSection === 'settings'
                ? 'bg-indigo-600/12 text-indigo-500'
                : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
          <Avatar
            src={myAvatar}
            name={myName}
            size="sm"
            isOnline={wsConnected}
            onClick={() => setNavSection('settings')}
          />
        </div>
      </aside>

      {/* Chats Sidebar Column (visible in 'chats' section; full width on mobile when thread closed) */}
      {navSection === 'chats' && (
        <section
          className={`prism-inbox ${
            mobileThreadOpen ? 'hidden md:flex' : 'flex'
          } w-full md:w-[340px] border-r border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#111114] flex-col h-full shrink-0`}
        >
          {/* Sidebar Header */}
          <div className="prism-inbox-header h-16 px-4 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg font-bold tracking-tight">Prism Chat</h1>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setNavSection('settings')}
                aria-label="Settings"
                className="md:hidden w-9 h-9 rounded-xl flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                aria-label="New conversation"
                className="w-9 h-9 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div className="px-3.5 pt-3 pb-2 shrink-0">
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-transparent focus-within:border-indigo-500">
              <Search className="w-4 h-4 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Search threads or messages..."
                className="flex-1 bg-transparent text-sm focus:outline-none min-w-0"
              />
            </div>
          </div>

          {/* Instagram 24h Notes Strip */}
          <div className="px-3.5 py-2 border-b border-zinc-200/70 dark:border-zinc-800/70 shrink-0">
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1">
              <button
                type="button"
                onClick={() => setNoteModalOpen(true)}
                className="flex flex-col items-center gap-1 shrink-0 w-16 group"
              >
                <div className="relative">
                  <Avatar src={myAvatar} name={myName} size="md" isOnline={wsConnected} />
                  <span className="absolute -top-2 left-1/2 -translate-x-1/2 max-w-[74px] truncate px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[10px] font-medium shadow-sm">
                    {currentUserPublic?.noteText || 'Note...'}
                  </span>
                </div>
                <span className="text-[11px] text-zinc-500 truncate w-full text-center">
                  Your Note
                </span>
              </button>

              {usersPublic
                .filter((u) => u.uid !== firebaseUser.uid && u.noteText)
                .map((u) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => {
                      const existingDm = allChats.find(
                        (c) => c.type === 'dm' && c.memberIds.includes(u.uid)
                      );
                      if (existingDm) {
                        setActiveChatId(existingDm.id);
                        setMobileThreadOpen(true);
                      } else {
                        setNewChatOpen(true);
                      }
                    }}
                    className="flex flex-col items-center gap-1 shrink-0 w-16"
                  >
                    <div className="relative">
                      <Avatar
                        src={u.avatarUrl}
                        name={u.displayName}
                        size="md"
                        isOnline={onlineUidSet.has(u.uid)}
                      />
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 max-w-[74px] truncate px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px] font-medium shadow-sm">
                        {u.noteText}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-600 dark:text-zinc-300 truncate w-full text-center">
                      {u.displayName.split(' ')[0]}
                    </span>
                  </button>
                ))}
            </div>
          </div>

          {/* Segmented Filter Tabs */}
          <div className="px-3.5 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unread', label: 'Unread' },
                { id: 'groups', label: 'Groups' },
                { id: 'channels', label: 'Channels' },
                { id: 'archived', label: 'Archived' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setChatFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  chatFilter === f.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Thread List */}
          <div className="flex-1 overflow-y-auto px-2 pb-20 md:pb-3 space-y-0.5">
            {filteredChats.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-sm font-medium">No conversations yet</p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Start a new chat or load the starter workspace to explore polls, voice notes, and stories.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={() => void handleSeedStarter()}
                    className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{seeding ? 'Loading Workspace...' : 'Load Starter Workspace'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewChatOpen(true)}
                    className="w-full py-2.5 px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-medium"
                  >
                    Start Custom Thread
                  </button>
                </div>
              </div>
            ) : (
              filteredChats.map((chat) => {
                const isSelected = chat.id === activeChatId;
                const meta = memberMetaByChat[chat.id];
                const typing = typingByChat[chat.id] ?? [];
                const peerUid = chat.memberIds.find((m) => m !== firebaseUser.uid);
                const peerOnline = Boolean(peerUid && onlineUidSet.has(peerUid));
                const peerStory = stories.some((s) => s.authorId === (peerUid || chat.ownerId));

                return (
                  <button
                    key={chat.id}
                    type="button"
                    onClick={() => {
                      setActiveChatId(chat.id);
                      setMobileThreadOpen(true);
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-indigo-600/10 dark:bg-indigo-500/15'
                        : 'hover:bg-zinc-100 dark:hover:bg-zinc-900/70'
                    }`}
                  >
                    <Avatar
                      src={chat.avatarUrl}
                      name={chat.name}
                      size="md"
                      isOnline={peerOnline}
                      storyState={peerStory ? 'unseen' : 'none'}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">{chat.name}</p>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                          {formatRelativeDay(chat.lastMessageAt)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className={`text-xs truncate ${
                            typing.length > 0
                              ? 'text-indigo-500 font-medium'
                              : 'text-zinc-500 dark:text-zinc-400'
                          }`}
                        >
                          {typing.length > 0
                            ? 'Typing...'
                            : chat.lastMessageText || 'No messages yet'}
                        </p>
                        {meta?.isPinned && (
                          <span className="text-[10px] font-medium text-indigo-500 shrink-0">
                            Pinned
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Main Content Area */}
      <main
        className={`${
          navSection === 'chats' && !mobileThreadOpen ? 'hidden md:flex' : 'flex'
        } flex-1 h-full min-w-0 pb-16 md:pb-0`}
      >
        {navSection === 'chats' && (
          activeChat ? (
            <>
              <ChatThreadView
                chat={activeChat}
                memberMeta={memberMetaByChat[activeChat.id]}
                messages={messages}
                currentUid={firebaseUser.uid}
                typingUsers={(typingByChat[activeChat.id] ?? []).filter(
                  (t) => t.uid !== firebaseUser.uid
                )}
                isPeerOnline={Boolean(
                  activeChat.memberIds.find(
                    (m) => m !== firebaseUser.uid && onlineUidSet.has(m)
                  )
                )}
                peerHasStory={stories.some(
                  (s) =>
                    s.authorId ===
                    (activeChat.memberIds.find((m) => m !== firebaseUser.uid) ||
                      activeChat.ownerId)
                )}
                onOpenStory={() => {
                  const targetAuthor =
                    activeChat.memberIds.find((m) => m !== firebaseUser.uid) ||
                    activeChat.ownerId;
                  const idx = stories.findIndex((s) => s.authorId === targetAuthor);
                  setNavSection('stories');
                  if (idx >= 0) setActiveStoryIndex(idx);
                }}
                onBackMobile={() => setMobileThreadOpen(false)}
                onToggleInfo={() => setInfoDrawerOpen((v) => !v)}
                onStartCall={(mode) => {
                  const peerId =
                    activeChat.memberIds.find((m) => m !== firebaseUser.uid) ||
                    activeChat.ownerId;
                  void handleStartCall({
                    peerId,
                    peerName: activeChat.name,
                    peerAvatar: activeChat.avatarUrl || '',
                    mode,
                  });
                }}
                onTypingChange={(isTyping) => sendTyping(activeChat.id, isTyping)}
                onSendMessage={async (payload) => {
                  await sendMessageToChat(activeChat.id, payload);
                }}
                onReactMessage={async (msg, emoji) => {
                  const next = toggleReactionEntry(msg.reactions, firebaseUser.uid, emoji);
                  await updateDoc(doc(db, 'chats', activeChat.id, 'messages', msg.id), {
                    reactions: next,
                  });
                }}
                onToggleStarMessage={async (msg) => {
                  const curr = msg.isStarredBy ?? [];
                  const next = curr.includes(firebaseUser.uid)
                    ? curr.filter((x) => x !== firebaseUser.uid)
                    : [...curr.slice(-19), firebaseUser.uid];
                  await updateDoc(doc(db, 'chats', activeChat.id, 'messages', msg.id), {
                    isStarredBy: next,
                  });
                }}
                onPinMessage={async (msg) => {
                  await updateDoc(doc(db, 'chats', activeChat.id), {
                    pinnedMessageId: msg ? msg.id : '',
                    pinnedMessagePreview: msg ? msg.text.slice(0, 160) : '',
                    updatedAt: serverTimestamp(),
                  });
                }}
                onVotePoll={async (msg, optIdx) => {
                  const next = setUserPollVote(msg.pollVotes, firebaseUser.uid, optIdx);
                  await updateDoc(doc(db, 'chats', activeChat.id, 'messages', msg.id), {
                    pollVotes: next,
                  });
                }}
                onOpenViewOnce={async (msg) => {
                  const curr = msg.viewOnceOpenedBy ?? [];
                  if (curr.includes(firebaseUser.uid)) return;
                  await updateDoc(doc(db, 'chats', activeChat.id, 'messages', msg.id), {
                    viewOnceOpenedBy: [...curr.slice(-19), firebaseUser.uid],
                  });
                }}
                onEditMessage={async (msg, nextText) => {
                  await updateDoc(doc(db, 'chats', activeChat.id, 'messages', msg.id), {
                    text: nextText.slice(0, 4000),
                    editedAt: serverTimestamp(),
                  });
                }}
                onDeleteMessage={async (msg) => {
                  await updateDoc(doc(db, 'chats', activeChat.id, 'messages', msg.id), {
                    text: 'This message was deleted',
                    isDeleted: true,
                    editedAt: serverTimestamp(),
                  });
                }}
                onForwardMessage={(msg) => setForwardingMessage(msg)}
                onOpenReelFromChat={() => setNavSection('feed')}
                onUpdateVanish={async (seconds) => {
                  await updateDoc(doc(db, 'chats', activeChat.id), {
                    vanishSeconds: seconds,
                    updatedAt: serverTimestamp(),
                  });
                }}
              />

              {infoDrawerOpen && (
                <InfoDrawer
                  chat={activeChat}
                  memberMeta={memberMetaByChat[activeChat.id]}
                  messages={messages}
                  currentUid={firebaseUser.uid}
                  onClose={() => setInfoDrawerOpen(false)}
                  onTogglePin={async () => {
                    const curr = memberMetaByChat[activeChat.id]?.isPinned ?? false;
                    await setDoc(
                      doc(db, 'chats', activeChat.id, 'members', firebaseUser.uid),
                      {
                        uid: firebaseUser.uid,
                        role: activeChat.ownerId === firebaseUser.uid ? 'admin' : 'member',
                        displayName: myName,
                        isPinned: !curr,
                        isMuted: memberMetaByChat[activeChat.id]?.isMuted ?? false,
                        isArchived: memberMetaByChat[activeChat.id]?.isArchived ?? false,
                        unreadCount: 0,
                        joinedAt: memberMetaByChat[activeChat.id]?.joinedAt ?? serverTimestamp(),
                      },
                      { merge: true }
                    );
                  }}
                  onToggleMute={async () => {
                    const curr = memberMetaByChat[activeChat.id]?.isMuted ?? false;
                    await updateDoc(doc(db, 'chats', activeChat.id, 'members', firebaseUser.uid), {
                      isMuted: !curr,
                    });
                  }}
                  onToggleArchive={async () => {
                    const curr = memberMetaByChat[activeChat.id]?.isArchived ?? false;
                    await updateDoc(doc(db, 'chats', activeChat.id, 'members', firebaseUser.uid), {
                      isArchived: !curr,
                    });
                  }}
                  onUpdateWallpaper={async (wallpaperId) => {
                    await updateDoc(doc(db, 'chats', activeChat.id), {
                      wallpaperId,
                      updatedAt: serverTimestamp(),
                    });
                  }}
                  onUpdateVanish={async (vanishSeconds) => {
                    await updateDoc(doc(db, 'chats', activeChat.id), {
                      vanishSeconds,
                      updatedAt: serverTimestamp(),
                    });
                  }}
                  onDeleteChat={async () => {
                    await deleteDoc(doc(db, 'chats', activeChat.id));
                    setInfoDrawerOpen(false);
                    setActiveChatId(null);
                  }}
                />
              )}
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-600/12 text-indigo-500 flex items-center justify-center">
                <Users className="w-7 h-7" />
              </div>
              <div className="space-y-1 max-w-sm">
                <h2 className="font-display text-xl font-bold">Select or Start a Thread</h2>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Chat directly, launch a group poll, send view-once media, or load the starter workspace.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedStarter()}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium inline-flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{seeding ? 'Loading...' : 'Load Starter Workspace'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewChatOpen(true)}
                  className="px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-sm font-medium"
                >
                  New Conversation
                </button>
              </div>
            </div>
          )
        )}

        {navSection === 'stories' && (
          <StoriesPanel
            stories={stories}
            currentUid={firebaseUser.uid}
            currentName={myName}
            currentAvatar={myAvatar}
            activeStoryIndex={activeStoryIndex}
            onSelectStoryIndex={setActiveStoryIndex}
            onCreateStory={async (payload) => {
              const storyId = `story_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              const docData: Record<string, unknown> = {
                id: storyId,
                authorId: firebaseUser.uid,
                authorName: myName,
                authorAvatar: myAvatar,
                bgTheme: payload.bgTheme,
                caption: payload.caption,
                closeFriendsOnly: payload.closeFriendsOnly,
                likedBy: [],
                viewedBy: [],
                createdAt: serverTimestamp(),
                expiresAt: Date.now() + 86400 * 1000,
              };
              if (payload.mediaUrl) docData.mediaUrl = payload.mediaUrl;
              if (payload.musicTag) docData.musicTag = payload.musicTag;
              await setDoc(doc(db, 'stories', storyId), docData);
            }}
            onToggleLikeStory={async (story) => {
              const liked = story.likedBy.includes(firebaseUser.uid);
              const next = liked
                ? story.likedBy.filter((x) => x !== firebaseUser.uid)
                : [...story.likedBy.slice(-99), firebaseUser.uid];
              await updateDoc(doc(db, 'stories', story.id), { likedBy: next });
            }}
            onMarkViewedStory={async (story) => {
              if (story.viewedBy.includes(firebaseUser.uid)) return;
              await updateDoc(doc(db, 'stories', story.id), {
                viewedBy: [...story.viewedBy.slice(-99), firebaseUser.uid],
              });
            }}
            onReplyToStory={async (story, text) => {
              const target =
                allChats.find((c) => c.memberIds.includes(story.authorId)) ?? allChats[0];
              if (target) {
                await sendMessageToChat(target.id, {
                  kind: 'text',
                  text: `Story reply (${story.caption.slice(0, 30)}): ${text}`,
                });
                setActiveStoryIndex(null);
                setActiveChatId(target.id);
                setNavSection('chats');
                setMobileThreadOpen(true);
              }
            }}
            onDeleteStory={async (story) => {
              await deleteDoc(doc(db, 'stories', story.id));
            }}
          />
        )}

        {navSection === 'feed' && (
          <FeedReelsPanel
            posts={posts}
            commentsByPost={commentsByPost}
            chats={allChats}
            currentUid={firebaseUser.uid}
            onCreatePost={async (payload) => {
              const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              const docData: Record<string, unknown> = {
                id: postId,
                authorId: firebaseUser.uid,
                authorName: myName,
                authorHandle: currentUserPublic?.handle || 'prism_user',
                authorAvatar: myAvatar,
                kind: payload.kind,
                mediaUrl: payload.mediaUrl,
                caption: payload.caption,
                likedBy: [],
                savedBy: [],
                commentsCount: 0,
                createdAt: serverTimestamp(),
              };
              if (payload.location) docData.location = payload.location;
              if (payload.audioTrack) docData.audioTrack = payload.audioTrack;
              await setDoc(doc(db, 'posts', postId), docData);
            }}
            onToggleLikePost={async (post) => {
              const liked = post.likedBy.includes(firebaseUser.uid);
              const next = liked
                ? post.likedBy.filter((x) => x !== firebaseUser.uid)
                : [...post.likedBy.slice(-199), firebaseUser.uid];
              await updateDoc(doc(db, 'posts', post.id), { likedBy: next });
            }}
            onToggleSavePost={async (post) => {
              const saved = post.savedBy.includes(firebaseUser.uid);
              const next = saved
                ? post.savedBy.filter((x) => x !== firebaseUser.uid)
                : [...post.savedBy.slice(-199), firebaseUser.uid];
              await updateDoc(doc(db, 'posts', post.id), { savedBy: next });
            }}
            onLoadComments={(postId) => {
              onSnapshot(
                query(
                  collection(db, 'posts', postId, 'comments'),
                  orderBy('createdAt', 'asc'),
                  limit(40)
                ),
                (snap) => {
                  setCommentsByPost((prev) => ({
                    ...prev,
                    [postId]: snap.docs.map((d) => d.data() as PostComment),
                  }));
                },
                (err) => handleFirestoreError(err, OperationType.LIST, `posts/${postId}/comments`)
              );
            }}
            onAddComment={async (post, text) => {
              const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
              const batch = writeBatch(db);
              batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
                id: commentId,
                postId: post.id,
                authorId: firebaseUser.uid,
                authorName: myName,
                authorAvatar: myAvatar,
                text,
                createdAt: serverTimestamp(),
              });
              batch.update(doc(db, 'posts', post.id), {
                commentsCount: increment(1),
              });
              await batch.commit();
            }}
            onDeletePost={async (post) => {
              await deleteDoc(doc(db, 'posts', post.id));
            }}
            onSharePostToChat={async (post, chatId) => {
              await sendMessageToChat(chatId, {
                kind: 'reel_share',
                text: post.caption,
                mediaUrl: post.mediaUrl,
                mediaName: `${post.authorName} · ${post.kind === 'reel' ? 'Reel' : 'Post'}`,
              });
              setActiveChatId(chatId);
              setNavSection('chats');
              setMobileThreadOpen(true);
            }}
          />
        )}

        {navSection === 'communities' && (
          <CommunitiesPanel
            chats={allChats}
            currentUid={firebaseUser.uid}
            onOpenChat={(chatId) => {
              setActiveChatId(chatId);
              setNavSection('chats');
              setMobileThreadOpen(true);
            }}
            onJoinChannel={async (channel) => {
              const batch = writeBatch(db);
              batch.update(doc(db, 'chats', channel.id), {
                memberIds: arrayUnion(firebaseUser.uid),
                updatedAt: serverTimestamp(),
              });
              batch.set(doc(db, 'chats', channel.id, 'members', firebaseUser.uid), {
                uid: firebaseUser.uid,
                role: 'member',
                displayName: myName,
                isPinned: false,
                isMuted: false,
                isArchived: false,
                unreadCount: 0,
                joinedAt: serverTimestamp(),
              });
              await batch.commit();
            }}
            onOpenNewChatModal={() => setNewChatOpen(true)}
          />
        )}

        {navSection === 'calls' && (
          <CallsPanel
            calls={calls}
            chats={allChats}
            currentUid={firebaseUser.uid}
            onStartCallWithPeer={(p) => void handleStartCall(p)}
          />
        )}

        {navSection === 'vault' && (
          <VaultPanel
            starredMessages={starredMessages}
            savedPosts={savedPosts}
            onOpenChat={(chatId) => {
              setActiveChatId(chatId);
              setNavSection('chats');
              setMobileThreadOpen(true);
            }}
            onOpenFeed={() => setNavSection('feed')}
          />
        )}

        {navSection === 'settings' && (
          <SettingsPanel
            userPublic={currentUserPublic}
            userPrivate={userPrivate}
            themeMode={themeMode}
            onToggleTheme={() => void toggleTheme()}
            onUpdateProfile={async (payload) => {
              await updateDoc(doc(db, 'users_public', firebaseUser.uid), {
                displayName: payload.displayName,
                handle: payload.handle,
                bio: payload.bio,
                statusText: payload.statusText,
                updatedAt: serverTimestamp(),
              });
            }}
            onUpdatePrivacy={async (payload) => {
              await updateDoc(doc(db, 'users_private', firebaseUser.uid), {
                readReceiptsEnabled: payload.readReceiptsEnabled,
                lastSeenVisible: payload.lastSeenVisible,
                updatedAt: serverTimestamp(),
              });
            }}
            onSignOut={async () => {
              await signOut(auth);
            }}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb-Zone Tab Bar (<= 15% viewport height) */}
      {!(navSection === 'chats' && mobileThreadOpen) && (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-[#111114]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-6 items-center px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = navSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNavSection(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  active ? 'text-indigo-500' : 'text-zinc-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Global Modals & Overlays */}
      <NewChatModal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        users={usersPublic}
        currentUid={firebaseUser.uid}
        onCreateChat={handleCreateChat}
      />

      <NoteModal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        initialNote={currentUserPublic?.noteText ?? ''}
        initialMood={currentUserPublic?.noteMood ?? ''}
        onSaveNote={async (noteText, noteMood) => {
          await updateDoc(doc(db, 'users_public', firebaseUser.uid), {
            noteText,
            noteMood,
            noteUpdatedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }}
      />

      <ForwardModal
        open={Boolean(forwardingMessage)}
        onClose={() => setForwardingMessage(null)}
        chats={allChats}
        title="Forward Message"
        onSelectChat={async (targetChatId) => {
          if (!forwardingMessage) return;
          await sendMessageToChat(targetChatId, {
            kind: forwardingMessage.kind === 'view_once' ? 'image' : forwardingMessage.kind,
            text: forwardingMessage.text,
            mediaUrl: forwardingMessage.mediaUrl,
            mediaName: forwardingMessage.mediaName,
            isForwarded: true,
          });
          setActiveChatId(targetChatId);
          setMobileThreadOpen(true);
        }}
      />

      <CallOverlay
        session={activeCall}
        onAcceptIncoming={() => {
          if (!activeCall || !uid) return;
          setActiveCall((curr) => (curr ? { ...curr, status: 'connected' } : null));
          sendCallSignal({
            callId: activeCall.callId,
            targetUid: activeCall.peerId,
            callerUid: uid,
            callerName: myName,
            callerAvatar: myAvatar,
            mode: activeCall.mode,
            signalType: 'accept',
          });
        }}
        onEndCall={handleEndCall}
        onToggleMinimize={() =>
          setActiveCall((curr) => (curr ? { ...curr, minimized: !curr.minimized } : null))
        }
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PrismWorkspace />
    </ErrorBoundary>
  );
}
