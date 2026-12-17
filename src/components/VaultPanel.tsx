import { useState } from 'react';
import { Bookmark, Film, MessageSquare, Star } from 'lucide-react';
import type { ChatMessage, FeedPost } from '../types/prism';
import { formatRelativeDay } from '../lib/mediaUtils';

interface VaultPanelProps {
  starredMessages: ChatMessage[];
  savedPosts: FeedPost[];
  onOpenChat: (chatId: string) => void;
  onOpenFeed: () => void;
}

export function VaultPanel({
  starredMessages,
  savedPosts,
  onOpenChat,
  onOpenFeed,
}: VaultPanelProps) {
  const [tab, setTab] = useState<'all' | 'messages' | 'posts'>('all');

  return (
    <div className="flex-1 h-full overflow-y-auto bg-zinc-50 dark:bg-[#09090B] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Saved Vault</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              All starred chat messages and bookmarked Reels in one searchable archive.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'messages', label: `Starred (${starredMessages.length})` },
                { id: 'posts', label: `Saved Reels (${savedPosts.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  tab === t.id
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                    : 'text-zinc-500'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {starredMessages.length === 0 && savedPosts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-12 text-center space-y-2">
            <Bookmark className="w-8 h-8 text-zinc-400 mx-auto" />
            <p className="text-base font-semibold">Your Vault is empty</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Star any message in a thread or bookmark posts from Feed &amp; Reels to keep them here.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {(tab === 'all' || tab === 'messages') && starredMessages.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-xs font-semibold tracking-wide text-zinc-500 dark:text-zinc-400">
                  Starred Messages
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {starredMessages.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onOpenChat(m.chatId)}
                      className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-4 text-left hover:border-indigo-500/60 transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold flex items-center gap-1.5">
                          <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />
                          <span>{m.senderName}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-zinc-400 font-mono tabular-nums">
                          <Star className="w-3 h-3 text-amber-500 fill-current" />
                          <span>{formatRelativeDay(m.createdAt)}</span>
                        </span>
                      </div>
                      <p className="text-sm text-zinc-700 dark:text-zinc-300 line-clamp-3">{m.text}</p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {(tab === 'all' || tab === 'posts') && savedPosts.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-xs font-semibold tracking-wide text-zinc-500 dark:text-zinc-400">
                  Bookmarked Feed &amp; Reels
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {savedPosts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={onOpenFeed}
                      className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] overflow-hidden text-left hover:border-indigo-500/60 transition-colors"
                    >
                      <div className="relative aspect-[4/3] bg-zinc-900">
                        <img
                          src={p.mediaUrl}
                          alt={p.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {p.kind === 'reel' && (
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/65 text-white text-[10px] font-medium inline-flex items-center gap-1">
                            <Film className="w-3 h-3" />
                            <span>Reel</span>
                          </span>
                        )}
                      </div>
                      <div className="p-3.5 space-y-1">
                        <p className="text-xs font-semibold">{p.authorName}</p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">{p.caption}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
