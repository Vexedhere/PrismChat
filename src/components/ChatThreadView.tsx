import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCheck,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Film,
  Forward,
  Image as ImageIcon,
  Info,
  MapPin,
  Mic,
  MoreHorizontal,
  Paperclip,
  Pause,
  Pencil,
  Phone,
  Pin,
  Play,
  Plus,
  Reply,
  Search,
  Send,
  Smile,
  Square,
  Star,
  Timer,
  Trash2,
  UserPlus,
  Video,
  Vote,
  X,
} from 'lucide-react';
import type { ChatMemberMeta, ChatMessage, ChatThread, MessageKind } from '../types/prism';
import {
  compressImageToDataUrl,
  formatDuration,
  formatShortTime,
  generateWaveform,
  getUserPollVote,
  parsePollVotes,
  parseReactions,
  QUICK_REACTIONS,
  WALLPAPERS,
} from '../lib/mediaUtils';
import { Avatar } from './Avatar';
import { PollModal } from './Modals';

interface ChatThreadViewProps {
  chat: ChatThread;
  memberMeta?: ChatMemberMeta;
  messages: ChatMessage[];
  currentUid: string;
  typingUsers: { uid: string; displayName: string }[];
  isPeerOnline: boolean;
  peerHasStory: boolean;
  onOpenStory: () => void;
  onBackMobile: () => void;
  onToggleInfo: () => void;
  onStartCall: (mode: 'audio' | 'video') => void;
  onTypingChange: (isTyping: boolean) => void;
  onSendMessage: (payload: {
    kind: MessageKind;
    text: string;
    mediaUrl?: string;
    mediaName?: string;
    voiceDurationSec?: number;
    waveform?: number[];
    replyTo?: ChatMessage | null;
    pollQuestion?: string;
    pollOptions?: string[];
    scheduledFor?: number;
  }) => Promise<void>;
  onReactMessage: (message: ChatMessage, emoji: string) => Promise<void>;
  onToggleStarMessage: (message: ChatMessage) => Promise<void>;
  onPinMessage: (message: ChatMessage | null) => Promise<void>;
  onVotePoll: (message: ChatMessage, optionIndex: number) => Promise<void>;
  onOpenViewOnce: (message: ChatMessage) => Promise<void>;
  onEditMessage: (message: ChatMessage, nextText: string) => Promise<void>;
  onDeleteMessage: (message: ChatMessage) => Promise<void>;
  onForwardMessage: (message: ChatMessage) => void;
  onOpenReelFromChat: () => void;
  onUpdateVanish: (seconds: number) => Promise<void>;
}

const STICKERS = ['✨ Launch Ready', '🔥 Pure Heat', '🫶 Appreciate You', '☕ Studio Break', '📸 Frame It', '🚀 Shipped'];

export function ChatThreadView({
  chat,
  messages,
  currentUid,
  typingUsers,
  isPeerOnline,
  peerHasStory,
  onOpenStory,
  onBackMobile,
  onToggleInfo,
  onStartCall,
  onTypingChange,
  onSendMessage,
  onReactMessage,
  onToggleStarMessage,
  onPinMessage,
  onVotePoll,
  onOpenViewOnce,
  onEditMessage,
  onDeleteMessage,
  onForwardMessage,
  onOpenReelFromChat,
  onUpdateVanish,
}: ChatThreadViewProps) {
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAttach, setShowAttach] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [pollOpen, setPollOpen] = useState(false);
  const [menuMsgId, setMenuMsgId] = useState<string | null>(null);
  const [viewOncePreview, setViewOncePreview] = useState<ChatMessage | null>(null);
  const [scheduleOffsetMin, setScheduleOffsetMin] = useState<number>(0);
  const [showScheduleMenu, setShowScheduleMenu] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Voice playback state
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.5 | 2>(1);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const viewOnceInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wallpaperClass =
    WALLPAPERS.find((w) => w.id === chat.wallpaperId)?.className ?? WALLPAPERS[0].className;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, chat.id]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      audioElRef.current?.pause();
    };
  }, []);

  const visibleMessages = useMemo(() => {
    const now = Date.now();
    return messages.filter((m) => {
      if (m.expiresAt && m.expiresAt < now) return false;
      if (m.scheduledFor && m.scheduledFor > now && m.senderId !== currentUid) return false;
      if (searchQuery.trim()) {
        return (
          m.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
          m.senderName.toLowerCase().includes(searchQuery.toLowerCase())
        );
      }
      return true;
    });
  }, [messages, searchQuery, currentUid]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    onTypingChange(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      onTypingChange(false);
    }, 1800);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    // Slash commands
    if (trimmed === '/poll') {
      setDraft('');
      setPollOpen(true);
      return;
    }
    if (trimmed === '/vanish') {
      setDraft('');
      await onUpdateVanish(chat.vanishSeconds > 0 ? 0 : 86400);
      return;
    }
    if (trimmed === '/location') {
      setDraft('');
      await onSendMessage({
        kind: 'location',
        text: 'Zurich Design District · 47.3769° N, 8.5417° E',
        replyTo,
      });
      setReplyTo(null);
      return;
    }

    onTypingChange(false);

    if (editingMsg) {
      await onEditMessage(editingMsg, trimmed);
      setEditingMsg(null);
      setDraft('');
      return;
    }

    const scheduledFor = scheduleOffsetMin > 0 ? Date.now() + scheduleOffsetMin * 60000 : undefined;
    setDraft('');
    setScheduleOffsetMin(0);
    await onSendMessage({
      kind: 'text',
      text: trimmed,
      replyTo,
      scheduledFor,
    });
    setReplyTo(null);
  };

  const handleImagePick = async (file: File | undefined, isViewOnce: boolean) => {
    if (!file) return;
    const dataUrl = await compressImageToDataUrl(file);
    await onSendMessage({
      kind: isViewOnce ? 'view_once' : 'image',
      text: isViewOnce ? 'View-once photo' : file.name.replace(/\.[^/.]+$/, ''),
      mediaUrl: dataUrl,
      mediaName: file.name.slice(0, 100),
      replyTo,
    });
    setReplyTo(null);
    setShowAttach(false);
  };

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    await onSendMessage({
      kind: 'file',
      text: `${file.name} · ${sizeKb} KB`,
      mediaName: file.name.slice(0, 120),
      replyTo,
    });
    setReplyTo(null);
    setShowAttach(false);
  };

  const startVoiceRecording = async () => {
    setRecordSec(0);
    setIsRecording(true);
    audioChunksRef.current = [];

    if (recordTimerRef.current) clearInterval(recordTimerRef.current);
    recordTimerRef.current = setInterval(() => {
      setRecordSec((s) => s + 1);
    }, 1000);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.start();
    } catch {
      // Fallback: timer-based voice memo if microphone permission unavailable
      mediaRecorderRef.current = null;
    }
  };

  const stopVoiceRecording = async (sendIt: boolean) => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const duration = Math.max(1, recordSec);
    setIsRecording(false);
    setRecordSec(0);

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
        recorder.stop();
        recorder.stream.getTracks().forEach((t) => t.stop());
      });
    }

    if (!sendIt) return;

    let audioDataUrl: string | undefined;
    if (audioChunksRef.current.length > 0) {
      const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      if (blob.size < 180000) {
        audioDataUrl = await new Promise<string>((res) => {
          const fr = new FileReader();
          fr.onload = () => res(String(fr.result));
          fr.readAsDataURL(blob);
        });
      }
    }

    await onSendMessage({
      kind: 'voice',
      text: `Voice memo (${formatDuration(duration)})`,
      mediaUrl: audioDataUrl,
      voiceDurationSec: duration,
      waveform: generateWaveform(28),
      replyTo,
    });
    setReplyTo(null);
  };

  const togglePlayVoice = (msg: ChatMessage) => {
    if (playingMsgId === msg.id) {
      audioElRef.current?.pause();
      setPlayingMsgId(null);
      return;
    }

    audioElRef.current?.pause();
    if (msg.mediaUrl && msg.mediaUrl.startsWith('data:audio')) {
      const audio = new Audio(msg.mediaUrl);
      audio.playbackRate = playbackSpeed;
      audio.onended = () => setPlayingMsgId(null);
      audioElRef.current = audio;
      void audio.play().catch(() => setPlayingMsgId(null));
      setPlayingMsgId(msg.id);
    } else {
      // Gentle timed visual playback for starter voice memos
      setPlayingMsgId(msg.id);
      const ms = Math.min(8000, Math.max(2000, ((msg.voiceDurationSec ?? 6) * 1000) / playbackSpeed));
      setTimeout(() => {
        setPlayingMsgId((curr) => (curr === msg.id ? null : curr));
      }, ms);
    }
  };

  const statusLine = useMemo(() => {
    if (typingUsers.length > 0) {
      return `${typingUsers.map((u) => u.displayName.split(' ')[0]).join(', ')} typing...`;
    }
    if (chat.type === 'channel') return `${chat.memberIds.length} subscribers · Broadcast Channel`;
    if (chat.type === 'group') return `${chat.memberIds.length} members · Encrypted Group`;
    if (isPeerOnline) return 'Online now · End-to-end encrypted';
    return chat.description || 'Direct Thread · End-to-end encrypted';
  }, [typingUsers, chat, isPeerOnline]);

  return (
    <div className="prism-thread flex-1 flex flex-col h-full min-w-0 relative">
      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleImagePick(e.target.files?.[0], false);
          e.target.value = '';
        }}
      />
      <input
        ref={viewOnceInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleImagePick(e.target.files?.[0], true);
          e.target.value = '';
        }}
      />
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          void handleFilePick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Thread Header */}
      <header className="prism-thread-header h-16 px-4 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/90 dark:bg-[#111114]/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackMobile}
            aria-label="Back to chat list"
            className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Avatar
            src={chat.avatarUrl}
            name={chat.name}
            size="md"
            storyState={peerHasStory ? 'unseen' : 'none'}
            isOnline={isPeerOnline}
            onClick={peerHasStory ? onOpenStory : undefined}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm sm:text-base font-semibold truncate">{chat.name}</h2>
              {chat.vanishSeconds > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-500 shrink-0">
                  <Timer className="w-3 h-3" />
                  <span>24h Vanish</span>
                </span>
              )}
            </div>
            <p className={`text-xs truncate ${typingUsers.length > 0 ? 'text-indigo-500 font-medium' : 'text-zinc-500 dark:text-zinc-400'}`}>
              {statusLine}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search messages"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              searchOpen
                ? 'bg-indigo-600 text-white'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onStartCall('audio')}
            aria-label="Start voice call"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Phone className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onStartCall('video')}
            aria-label="Start video call"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Video className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleInfo}
            aria-label="Conversation info"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Search Bar */}
      {searchOpen && (
        <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/70 flex items-center gap-2 shrink-0">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages in this thread..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Pinned Message Banner */}
      {chat.pinnedMessagePreview && (
        <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800/80 bg-white/75 dark:bg-[#111114]/75 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Pin className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <p className="text-xs text-zinc-600 dark:text-zinc-300 truncate">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">Pinned: </span>
              {chat.pinnedMessagePreview}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onPinMessage(null)}
            aria-label="Unpin message"
            className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Messages Canvas */}
      <div className={`prism-message-canvas flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3 ${wallpaperClass}`}>
        <div className="max-w-3xl mx-auto space-y-3">
          {visibleMessages.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {searchQuery ? 'No matching messages' : 'No messages in this thread yet'}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Send a message, record a voice memo, or type /poll to start a vote.
              </p>
            </div>
          ) : (
            visibleMessages.map((msg) => {
              const isMe = msg.senderId === currentUid;
              const groupedReactions = parseReactions(msg.reactions);
              const isStarred = msg.isStarredBy?.includes(currentUid);
              const isScheduledFuture = Boolean(msg.scheduledFor && msg.scheduledFor > Date.now());
              const viewOnceOpened = msg.viewOnceOpenedBy?.includes(currentUid);

              return (
                <div
                  key={msg.id}
                  id={`msg-${msg.id}`}
                  className={`group flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}
                >
                  {!isMe && <Avatar src={msg.senderAvatar} name={msg.senderName} size="xs" />}

                  <div className={`relative max-w-[82%] sm:max-w-[70%] space-y-1 ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                    {/* Hover Quick Actions */}
                    {!msg.isDeleted && (
                      <div
                        className={`hidden group-hover:flex items-center gap-0.5 px-1.5 py-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-lg absolute -top-9 z-20 ${
                          isMe ? 'right-0' : 'left-0'
                        }`}
                      >
                        {QUICK_REACTIONS.slice(0, 5).map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => void onReactMessage(msg, emoji)}
                            className="w-7 h-7 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm flex items-center justify-center transition-transform active:scale-90"
                          >
                            {emoji}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setReplyTo(msg)}
                          aria-label="Reply"
                          className="w-7 h-7 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 flex items-center justify-center"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMenuMsgId(menuMsgId === msg.id ? null : msg.id)}
                          aria-label="More options"
                          className="w-7 h-7 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 flex items-center justify-center"
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Context Dropdown Menu */}
                    {menuMsgId === msg.id && (
                      <div
                        className={`absolute top-1 z-30 w-44 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl py-1 text-xs ${
                          isMe ? 'right-0' : 'left-0'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setReplyTo(msg);
                            setMenuMsgId(null);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                        >
                          <Reply className="w-3.5 h-3.5" />
                          <span>Reply</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onToggleStarMessage(msg);
                            setMenuMsgId(null);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                        >
                          <Star className="w-3.5 h-3.5" />
                          <span>{isStarred ? 'Unstar' : 'Star to Vault'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onPinMessage(msg);
                            setMenuMsgId(null);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                        >
                          <Pin className="w-3.5 h-3.5" />
                          <span>Pin to Thread</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onForwardMessage(msg);
                            setMenuMsgId(null);
                          }}
                          className="w-full px-3 py-2 flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                        >
                          <Forward className="w-3.5 h-3.5" />
                          <span>Forward</span>
                        </button>
                        {isMe && msg.kind === 'text' && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsg(msg);
                              setDraft(msg.text);
                              setMenuMsgId(null);
                            }}
                            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-left"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                        )}
                        {isMe && (
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteMessage(msg);
                              setMenuMsgId(null);
                            }}
                            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-red-500/10 text-red-500 text-left"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete for everyone</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div
                      className={`prism-bubble ${isMe ? "prism-bubble-out" : "prism-bubble-in"} rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        msg.isDeleted
                          ? 'border border-zinc-200 dark:border-zinc-800 bg-transparent text-zinc-400 italic'
                          : isMe
                          ? 'bg-indigo-600 text-white rounded-br-sm'
                          : 'bg-white dark:bg-[#18181B] border border-zinc-200/80 dark:border-zinc-800/80 text-zinc-900 dark:text-zinc-100 rounded-bl-sm'
                      }`}
                    >
                      {!isMe && chat.type !== 'dm' && !msg.isDeleted && (
                        <p className="text-[11px] font-semibold text-indigo-500 mb-1">
                          {msg.senderName}
                        </p>
                      )}

                      {msg.isForwarded && !msg.isDeleted && (
                        <p className={`text-[11px] flex items-center gap-1 mb-1 ${isMe ? 'text-indigo-200' : 'text-zinc-400'}`}>
                          <Forward className="w-3 h-3" />
                          <span>Forwarded</span>
                        </p>
                      )}

                      {msg.replyToPreview && !msg.isDeleted && (
                        <div
                          className={`mb-2 px-2.5 py-1.5 rounded-lg text-xs border ${
                            isMe
                              ? 'bg-indigo-700/60 border-indigo-400/30 text-indigo-100'
                              : 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          <p className="font-semibold text-[11px]">{msg.replyToSender}</p>
                          <p className="truncate">{msg.replyToPreview}</p>
                        </div>
                      )}

                      {msg.isDeleted ? (
                        <span>This message was deleted</span>
                      ) : msg.kind === 'image' && msg.mediaUrl ? (
                        <div className="space-y-2">
                          <img
                            src={msg.mediaUrl}
                            alt={msg.text || 'Shared photo'}
                            referrerPolicy="no-referrer"
                            className="rounded-xl max-h-72 w-full object-cover"
                          />
                          {msg.text && <p className="text-xs opacity-90">{msg.text}</p>}
                        </div>
                      ) : msg.kind === 'view_once' ? (
                        <button
                          type="button"
                          disabled={viewOnceOpened}
                          onClick={async () => {
                            if (viewOnceOpened) return;
                            setViewOncePreview(msg);
                            await onOpenViewOnce(msg);
                          }}
                          className={`flex items-center gap-2.5 py-1 px-1 text-left transition-opacity ${
                            viewOnceOpened ? 'opacity-60 cursor-default' : 'hover:opacity-90'
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              isMe ? 'bg-indigo-500/40' : 'bg-indigo-500/15 text-indigo-500'
                            }`}
                          >
                            {viewOnceOpened ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </div>
                          <div>
                            <p className="text-xs font-semibold">
                              {viewOnceOpened ? 'Opened' : 'View-Once Photo'}
                            </p>
                            <p className="text-[11px] opacity-75">
                              {viewOnceOpened ? 'Media vanished after viewing' : 'Tap to reveal once'}
                            </p>
                          </div>
                        </button>
                      ) : msg.kind === 'voice' ? (
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <button
                            type="button"
                            onClick={() => togglePlayVoice(msg)}
                            aria-label={playingMsgId === msg.id ? 'Pause voice note' : 'Play voice note'}
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                              isMe
                                ? 'bg-white text-indigo-600'
                                : 'bg-indigo-600 text-white'
                            }`}
                          >
                            {playingMsgId === msg.id ? (
                              <Pause className="w-4 h-4" />
                            ) : (
                              <Play className="w-4 h-4 ml-0.5" />
                            )}
                          </button>
                          <div className="flex-1 space-y-1">
                            <div className="flex items-end gap-[2px] h-6">
                              {(msg.waveform ?? generateWaveform(24)).map((bar, idx) => (
                                <span
                                  key={idx}
                                  style={{ height: `${Math.round(bar * 22)}px` }}
                                  className={`w-1 rounded-full transition-opacity ${
                                    isMe ? 'bg-white/85' : 'bg-indigo-500/80'
                                  } ${playingMsgId === msg.id ? 'opacity-100' : 'opacity-65'}`}
                                />
                              ))}
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums opacity-80">
                              <span>{formatDuration(msg.voiceDurationSec ?? 12)}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setPlaybackSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))
                                }
                                className="hover:underline"
                              >
                                {playbackSpeed}x
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : msg.kind === 'poll' ? (
                        <div className="min-w-[240px] space-y-2.5">
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            <Vote className="w-4 h-4 shrink-0" />
                            <span>{msg.pollQuestion || msg.text}</span>
                          </div>
                          <div className="space-y-1.5">
                            {(msg.pollOptions ?? []).map((opt, idx) => {
                              const counts = parsePollVotes(msg.pollVotes, msg.pollOptions?.length ?? 0);
                              const totalVotes = counts.reduce((a, b) => a + b, 0);
                              const pct = totalVotes > 0 ? Math.round((counts[idx] / totalVotes) * 100) : 0;
                              const myVote = getUserPollVote(msg.pollVotes, currentUid);
                              const picked = myVote === idx;

                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => void onVotePoll(msg, idx)}
                                  className={`w-full relative overflow-hidden rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                                    isMe
                                      ? picked
                                        ? 'border-white bg-white/20'
                                        : 'border-white/25 hover:bg-white/10'
                                      : picked
                                      ? 'border-indigo-500 bg-indigo-500/10'
                                      : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                                  }`}
                                >
                                  <div
                                    style={{ width: `${pct}%` }}
                                    className={`absolute inset-y-0 left-0 transition-all ${
                                      isMe ? 'bg-white/15' : 'bg-indigo-500/15'
                                    }`}
                                  />
                                  <div className="relative flex items-center justify-between gap-2">
                                    <span className="font-medium truncate">{opt}</span>
                                    <span className="font-mono text-[11px] tabular-nums shrink-0">
                                      {pct}%
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : msg.kind === 'reel_share' ? (
                        <button
                          type="button"
                          onClick={onOpenReelFromChat}
                          className="w-60 rounded-xl overflow-hidden border border-black/10 dark:border-white/10 text-left block"
                        >
                          {msg.mediaUrl && (
                            <img
                              src={msg.mediaUrl}
                              alt="Shared reel"
                              referrerPolicy="no-referrer"
                              className="w-full h-36 object-cover"
                            />
                          )}
                          <div className={`p-2.5 flex items-center justify-between gap-2 ${isMe ? 'bg-indigo-700/80' : 'bg-zinc-50 dark:bg-zinc-900'}`}>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold flex items-center gap-1">
                                <Film className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{msg.mediaName || 'Shared Reel'}</span>
                              </p>
                              <p className="text-[11px] opacity-80 truncate">{msg.text}</p>
                            </div>
                            <ChevronRight className="w-4 h-4 shrink-0" />
                          </div>
                        </button>
                      ) : msg.kind === 'file' ? (
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-black/10 dark:bg-white/10 flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{msg.mediaName || 'Document'}</p>
                            <p className="text-[11px] opacity-75 truncate">{msg.text}</p>
                          </div>
                        </div>
                      ) : msg.kind === 'location' ? (
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold">Live Location Pin</p>
                            <p className="text-[11px] opacity-85 truncate">{msg.text}</p>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      )}

                      {/* Footer Metadata: Time + Edited + Star + Read Receipts */}
                      <div
                        className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] font-mono tabular-nums ${
                          isMe ? 'text-indigo-100/80' : 'text-zinc-400'
                        }`}
                      >
                        {isScheduledFuture && (
                          <span className="inline-flex items-center gap-0.5">
                            <Clock className="w-2.5 h-2.5" />
                            <span>Scheduled</span>
                          </span>
                        )}
                        {isStarred && <Star className="w-2.5 h-2.5 fill-current" />}
                        {msg.editedAt && <span>Edited</span>}
                        <span>{formatShortTime(msg.createdAt)}</span>
                        {isMe && !msg.isDeleted && (
                          isPeerOnline ? <CheckCheck className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />
                        )}
                      </div>
                    </div>

                    {/* Reactions Row */}
                    {groupedReactions.length > 0 && (
                      <div className="flex flex-wrap gap-1 px-1">
                        {groupedReactions.map((r) => {
                          const mine = r.uids.includes(currentUid);
                          return (
                            <button
                              key={r.emoji}
                              type="button"
                              onClick={() => void onReactMessage(msg, r.emoji)}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                                mine
                                  ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
                              }`}
                            >
                              <span>{r.emoji}</span>
                              <span className="font-mono text-[10px] tabular-nums">{r.count}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Composer Area */}
      <footer className="prism-composer border-t border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#111114] p-3 sm:px-5 shrink-0 relative">
        {/* Reply / Edit Banner */}
        {(replyTo || editingMsg) && (
          <div className="max-w-3xl mx-auto mb-2.5 px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-indigo-500">
                {editingMsg ? 'Editing message' : `Replying to ${replyTo?.senderName}`}
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 truncate">
                {editingMsg ? editingMsg.text : replyTo?.text}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReplyTo(null);
                setEditingMsg(null);
                if (editingMsg) setDraft('');
              }}
              aria-label="Cancel reply or edit"
              className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Attachment Tray */}
        {showAttach && (
          <div className="max-w-3xl mx-auto mb-3 p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 grid grid-cols-3 sm:grid-cols-6 gap-2 animate-subtle-pop">
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl hover:bg-white dark:hover:bg-zinc-800 text-xs"
            >
              <ImageIcon className="w-5 h-5 text-indigo-500" />
              <span>Photo</span>
            </button>
            <button
              type="button"
              onClick={() => viewOnceInputRef.current?.click()}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl hover:bg-white dark:hover:bg-zinc-800 text-xs"
            >
              <Eye className="w-5 h-5 text-amber-500" />
              <span>View Once</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAttach(false);
                setPollOpen(true);
              }}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl hover:bg-white dark:hover:bg-zinc-800 text-xs"
            >
              <Vote className="w-5 h-5 text-emerald-500" />
              <span>Poll</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl hover:bg-white dark:hover:bg-zinc-800 text-xs"
            >
              <FileText className="w-5 h-5 text-sky-500" />
              <span>Document</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAttach(false);
                void onSendMessage({
                  kind: 'location',
                  text: 'Studio HQ · 37.7749° N, 122.4194° W',
                  replyTo,
                });
                setReplyTo(null);
              }}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl hover:bg-white dark:hover:bg-zinc-800 text-xs"
            >
              <MapPin className="w-5 h-5 text-rose-500" />
              <span>Location</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAttach(false);
                void onSendMessage({
                  kind: 'contact',
                  text: 'Shared Contact · Elena Rostova (@elena_arch)',
                  replyTo,
                });
                setReplyTo(null);
              }}
              className="flex flex-col items-center gap-1.5 p-2.5 rounded-xl hover:bg-white dark:hover:bg-zinc-800 text-xs"
            >
              <UserPlus className="w-5 h-5 text-violet-500" />
              <span>Contact</span>
            </button>
          </div>
        )}

        {/* Emoji & Sticker Tray */}
        {showEmoji && (
          <div className="max-w-3xl mx-auto mb-3 p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 space-y-2.5 animate-subtle-pop">
            <div className="flex flex-wrap gap-1.5">
              {['😀', '😂', '🥹', '😍', '🔥', '🙌', '👏', '🎉', '🫶', '✨', '⚡', '☕', '📸', '🎧'].map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setDraft((prev) => prev + e)}
                  className="w-9 h-9 rounded-lg hover:bg-white dark:hover:bg-zinc-800 text-lg flex items-center justify-center"
                >
                  {e}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              {STICKERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={async () => {
                    setShowEmoji(false);
                    await onSendMessage({ kind: 'text', text: s, replyTo });
                    setReplyTo(null);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-medium hover:border-indigo-500"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Schedule Selector */}
        {showScheduleMenu && (
          <div className="max-w-3xl mx-auto mb-2.5 flex items-center justify-end gap-1.5 text-xs">
            <span className="text-zinc-500">Schedule send:</span>
            {[
              { label: 'Now', min: 0 },
              { label: '+1 min', min: 1 },
              { label: '+5 min', min: 5 },
            ].map((opt) => (
              <button
                key={opt.min}
                type="button"
                onClick={() => {
                  setScheduleOffsetMin(opt.min);
                  setShowScheduleMenu(false);
                }}
                className={`px-2.5 py-1 rounded-lg font-medium ${
                  scheduleOffsetMin === opt.min
                    ? 'bg-indigo-600 text-white'
                    : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Main Input Bar */}
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto flex items-center gap-2">
          {isRecording ? (
            <div className="flex-1 flex items-center justify-between px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/30">
              <div className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                <span className="text-sm font-medium text-red-500">Recording voice note</span>
                <span className="font-mono text-xs tabular-nums text-red-500">
                  {formatDuration(recordSec)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void stopVoiceRecording(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void stopVoiceRecording(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-medium"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Send</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowAttach((v) => !v);
                  setShowEmoji(false);
                }}
                aria-label="Attachments"
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  showAttach
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Plus className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowEmoji((v) => !v);
                  setShowAttach(false);
                }}
                aria-label="Emoji and stickers"
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  showEmoji
                    ? 'bg-indigo-600 text-white'
                    : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Smile className="w-5 h-5" />
              </button>

              <div className="flex-1 flex items-center rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3.5 py-2 focus-within:ring-2 focus-within:ring-indigo-500">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder="Message, or type /poll, /vanish, /location..."
                  className="flex-1 bg-transparent text-sm focus:outline-none min-w-0"
                />
                <button
                  type="button"
                  onClick={() => setShowScheduleMenu((v) => !v)}
                  aria-label="Schedule message"
                  title="Schedule message"
                  className={`ml-2 p-1 rounded-lg ${
                    scheduleOffsetMin > 0 ? 'text-indigo-500' : 'text-zinc-400 hover:text-zinc-600'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                </button>
              </div>

              {draft.trim() ? (
                <button
                  type="submit"
                  aria-label="Send message"
                  className="w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  <Send className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startVoiceRecording()}
                  aria-label="Record voice message"
                  className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-600 hover:text-white text-zinc-600 dark:text-zinc-300 flex items-center justify-center shrink-0 transition-colors"
                >
                  <Mic className="w-4 h-4" />
                </button>
              )}
            </>
          )}
        </form>
      </footer>

      {/* View-Once Media Modal */}
      {viewOncePreview && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-lg flex items-center justify-between text-white mb-4">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-medium">View-Once Photo · {viewOncePreview.senderName}</span>
            </div>
            <button
              type="button"
              onClick={() => setViewOncePreview(null)}
              className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-medium"
            >
              Close &amp; Lock
            </button>
          </div>
          {viewOncePreview.mediaUrl && (
            <img
              src={viewOncePreview.mediaUrl}
              alt="View once content"
              referrerPolicy="no-referrer"
              className="max-h-[75vh] rounded-2xl object-contain"
            />
          )}
        </div>
      )}

      <PollModal
        open={pollOpen}
        onClose={() => setPollOpen(false)}
        onCreatePoll={async (question, options) => {
          await onSendMessage({
            kind: 'poll',
            text: question,
            pollQuestion: question,
            pollOptions: options,
            replyTo,
          });
          setReplyTo(null);
        }}
      />
    </div>
  );
}
