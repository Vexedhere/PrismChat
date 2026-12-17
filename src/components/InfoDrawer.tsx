import { useState } from 'react';
import {
  Archive,
  Bell,
  BellOff,
  FileText,
  Image as ImageIcon,
  Palette,
  Pin,
  Star,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatMemberMeta, ChatMessage, ChatThread } from '../types/prism';
import { formatShortTime, WALLPAPERS } from '../lib/mediaUtils';
import { Avatar } from './Avatar';

interface InfoDrawerProps {
  chat: ChatThread;
  memberMeta?: ChatMemberMeta;
  messages: ChatMessage[];
  currentUid: string;
  onClose: () => void;
  onTogglePin: () => Promise<void>;
  onToggleMute: () => Promise<void>;
  onToggleArchive: () => Promise<void>;
  onUpdateWallpaper: (wallpaperId: string) => Promise<void>;
  onUpdateVanish: (seconds: number) => Promise<void>;
  onDeleteChat: () => Promise<void>;
}

export function InfoDrawer({
  chat,
  memberMeta,
  messages,
  currentUid,
  onClose,
  onTogglePin,
  onToggleMute,
  onToggleArchive,
  onUpdateWallpaper,
  onUpdateVanish,
  onDeleteChat,
}: InfoDrawerProps) {
  const [tab, setTab] = useState<'media' | 'starred' | 'docs'>('media');

  const mediaMessages = messages.filter(
    (m) => !m.isDeleted && (m.kind === 'image' || m.kind === 'reel_share') && m.mediaUrl
  );
  const starredMessages = messages.filter(
    (m) => !m.isDeleted && m.isStarredBy?.includes(currentUid)
  );
  const docMessages = messages.filter((m) => !m.isDeleted && m.kind === 'file');

  return (
    <aside className="w-80 border-l border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-[#111114] h-full overflow-y-auto shrink-0 flex flex-col">
      <div className="h-16 px-4 border-b border-zinc-200 dark:border-zinc-800/80 flex items-center justify-between shrink-0">
        <h3 className="font-display text-sm font-semibold">Thread Details</h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close info drawer"
          className="w-9 h-9 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center text-zinc-500"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-6">
        {/* Profile Summary */}
        <div className="flex flex-col items-center text-center space-y-2">
          <Avatar src={chat.avatarUrl} name={chat.name} size="xl" />
          <div>
            <h4 className="font-display text-base font-bold">{chat.name}</h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {chat.description || `${chat.type.toUpperCase()} · ${chat.memberIds.length} participants`}
            </p>
          </div>
        </div>

        {/* Quick Thread Controls */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => void onTogglePin()}
            className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-colors ${
              memberMeta?.isPinned
                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Pin className="w-4 h-4" />
            <span>{memberMeta?.isPinned ? 'Pinned' : 'Pin'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onToggleMute()}
            className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-colors ${
              memberMeta?.isMuted
                ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
            }`}
          >
            {memberMeta?.isMuted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
            <span>{memberMeta?.isMuted ? 'Muted' : 'Mute'}</span>
          </button>

          <button
            type="button"
            onClick={() => void onToggleArchive()}
            className={`p-2.5 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 transition-colors ${
              memberMeta?.isArchived
                ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
            }`}
          >
            <Archive className="w-4 h-4" />
            <span>{memberMeta?.isArchived ? 'Archived' : 'Archive'}</span>
          </button>
        </div>

        {/* Disappearing Messages Timer */}
        <div className="space-y-2 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Timer className="w-4 h-4 text-indigo-500" />
            <span>Disappearing / Vanish Mode</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { label: 'Off', val: 0 },
              { label: '24 Hours', val: 86400 },
              { label: '7 Days', val: 604800 },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => void onUpdateVanish(opt.val)}
                className={`py-2 rounded-xl text-xs font-medium border transition-colors ${
                  chat.vanishSeconds === opt.val
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Per-Chat Wallpaper Theme */}
        <div className="space-y-2 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Palette className="w-4 h-4 text-indigo-500" />
            <span>Thread Canvas Theme</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {WALLPAPERS.map((wp) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => void onUpdateWallpaper(wp.id)}
                className={`px-3 py-2 rounded-xl text-xs font-medium border text-left transition-colors ${
                  chat.wallpaperId === wp.id
                    ? 'border-indigo-500 bg-indigo-500/10 text-indigo-500'
                    : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                {wp.name}
              </button>
            ))}
          </div>
        </div>

        {/* Shared Media, Starred & Docs */}
        <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
            {(
              [
                { id: 'media', label: `Media (${mediaMessages.length})` },
                { id: 'starred', label: `Starred (${starredMessages.length})` },
                { id: 'docs', label: `Files (${docMessages.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1.5 rounded-lg text-[11px] font-medium truncate transition-colors ${
                  tab === t.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'media' && (
            mediaMessages.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">No shared photos or reels yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-1.5">
                {mediaMessages.map((m) => (
                  <div key={m.id} className="aspect-square rounded-lg overflow-hidden bg-zinc-900">
                    <img
                      src={m.mediaUrl}
                      alt={m.text}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'starred' && (
            starredMessages.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">No starred messages in this thread.</p>
            ) : (
              <div className="space-y-2">
                {starredMessages.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span className="font-medium text-zinc-700 dark:text-zinc-200">{m.senderName}</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Star className="w-3 h-3 text-amber-500 fill-current" />
                        <span>{formatShortTime(m.createdAt)}</span>
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2">{m.text}</p>
                  </div>
                ))}
              </div>
            )
          )}

          {tab === 'docs' && (
            docMessages.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">No shared documents yet.</p>
            ) : (
              <div className="space-y-2">
                {docMessages.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center gap-2.5"
                  >
                    <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span className="text-xs truncate">{m.mediaName || m.text}</span>
                  </div>
                ))}
              </div>
            )
          )}
        </div>

        {chat.ownerId === currentUid && (
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => void onDeleteChat()}
              className="w-full py-2.5 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Thread</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
