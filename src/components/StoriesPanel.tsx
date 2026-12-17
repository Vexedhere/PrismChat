import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Image as ImageIcon,
  Music2,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { StoryItem } from '../types/prism';
import { compressImageToDataUrl, formatRelativeDay, STORY_BACKGROUNDS } from '../lib/mediaUtils';
import { Avatar } from './Avatar';

interface StoriesPanelProps {
  stories: StoryItem[];
  currentUid: string;
  currentName: string;
  currentAvatar: string;
  activeStoryIndex: number | null;
  onSelectStoryIndex: (idx: number | null) => void;
  onCreateStory: (payload: {
    mediaUrl?: string;
    bgTheme: string;
    caption: string;
    musicTag?: string;
    closeFriendsOnly: boolean;
  }) => Promise<void>;
  onToggleLikeStory: (story: StoryItem) => Promise<void>;
  onMarkViewedStory: (story: StoryItem) => Promise<void>;
  onReplyToStory: (story: StoryItem, text: string) => Promise<void>;
  onDeleteStory: (story: StoryItem) => Promise<void>;
}

export function StoriesPanel({
  stories,
  currentUid,
  activeStoryIndex,
  onSelectStoryIndex,
  onCreateStory,
  onToggleLikeStory,
  onMarkViewedStory,
  onReplyToStory,
  onDeleteStory,
}: StoriesPanelProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [musicTag, setMusicTag] = useState('');
  const [bgTheme, setBgTheme] = useState('indigo');
  const [mediaUrl, setMediaUrl] = useState<string | undefined>(undefined);
  const [closeFriendsOnly, setCloseFriendsOnly] = useState(false);
  const [creating, setCreating] = useState(false);

  const [replyText, setReplyText] = useState('');
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const activeStories = stories.filter((s) => s.expiresAt > Date.now());
  const currentStory = activeStoryIndex !== null ? activeStories[activeStoryIndex] ?? null : null;

  useEffect(() => {
    if (!currentStory) {
      setProgress(0);
      return;
    }
    if (!currentStory.viewedBy.includes(currentUid)) {
      void onMarkViewedStory(currentStory);
    }
    setProgress(0);
  }, [currentStory?.id]);

  useEffect(() => {
    if (!currentStory || paused) return;
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (activeStoryIndex !== null && activeStoryIndex + 1 < activeStories.length) {
            onSelectStoryIndex(activeStoryIndex + 1);
          } else {
            onSelectStoryIndex(null);
          }
          return 0;
        }
        return prev + 2;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [currentStory?.id, paused, activeStoryIndex, activeStories.length, onSelectStoryIndex]);

  const handleSubmitStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !mediaUrl) return;
    setCreating(true);
    try {
      await onCreateStory({
        mediaUrl,
        bgTheme,
        caption: caption.trim() || 'Moment',
        musicTag: musicTag.trim() || undefined,
        closeFriendsOnly,
      });
      setCaption('');
      setMusicTag('');
      setMediaUrl(undefined);
      setCloseFriendsOnly(false);
      setComposerOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 h-full overflow-y-auto bg-zinc-50 dark:bg-[#09090B] p-6">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (f) {
            const url = await compressImageToDataUrl(f);
            setMediaUrl(url);
          }
          e.target.value = '';
        }}
      />

      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Stories &amp; Status</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              24-hour visual updates, Close Friends circles, and direct DM replies.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Story</span>
          </button>
        </div>

        {activeStories.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-12 text-center space-y-3">
            <p className="text-base font-semibold">No active 24h stories</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Share a photo or typography status update with your circle or Close Friends.
            </p>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Story</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {activeStories.map((story, idx) => {
              const bgClass =
                STORY_BACKGROUNDS.find((b) => b.id === story.bgTheme)?.className ??
                STORY_BACKGROUNDS[0].className;
              const viewed = story.viewedBy.includes(currentUid);

              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onSelectStoryIndex(idx)}
                  className="group relative aspect-[9/15] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 text-left transition-transform hover:-translate-y-0.5"
                >
                  {story.mediaUrl ? (
                    <img
                      src={story.mediaUrl}
                      alt={story.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className={`w-full h-full ${bgClass} p-4 flex items-center justify-center`}>
                      <p className="text-white font-display text-base font-semibold text-center leading-snug">
                        {story.caption}
                      </p>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/30 p-3 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <Avatar
                        src={story.authorAvatar}
                        name={story.authorName}
                        size="sm"
                        storyState={
                          story.closeFriendsOnly ? 'close_friends' : viewed ? 'viewed' : 'unseen'
                        }
                      />
                      {story.closeFriendsOnly && (
                        <span className="text-[11px] font-medium text-emerald-400 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Close Friends</span>
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-white truncate">{story.authorName}</p>
                      <p className="text-[11px] text-zinc-300 line-clamp-2">{story.caption}</p>
                      <p className="text-[10px] font-mono text-zinc-400 tabular-nums">
                        {formatRelativeDay(story.createdAt)} · {story.viewedBy.length} views
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Story Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] overflow-hidden shadow-2xl animate-subtle-pop">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">New 24h Story</h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close story composer"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitStory} className="p-5 space-y-4">
              {mediaUrl ? (
                <div className="relative rounded-xl overflow-hidden h-48">
                  <img
                    src={mediaUrl}
                    alt="Story preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setMediaUrl(undefined)}
                    className="absolute top-2 right-2 px-2.5 py-1 rounded-lg bg-black/70 text-white text-xs"
                  >
                    Remove Photo
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-500">Canvas Theme</span>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-500 hover:text-indigo-400"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>Upload Photo</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {STORY_BACKGROUNDS.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => setBgTheme(bg.id)}
                        className={`h-10 rounded-xl ${bg.className} ${
                          bgTheme === bg.id ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-[#111114]' : ''
                        }`}
                        title={bg.label}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500">Caption</label>
                <textarea
                  rows={2}
                  maxLength={280}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="What are you working on or seeing right now?"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500">Music / Mood Tag (optional)</label>
                <input
                  type="text"
                  maxLength={80}
                  value={musicTag}
                  onChange={(e) => setMusicTag(e.target.value)}
                  placeholder="e.g. Ambient Tape · Studio"
                  className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <label className="flex items-center justify-between py-2 cursor-pointer">
                <span className="text-sm font-medium">Close Friends Only</span>
                <input
                  type="checkbox"
                  checked={closeFriendsOnly}
                  onChange={(e) => setCloseFriendsOnly(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
                >
                  {creating ? 'Publishing...' : 'Publish Story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Story Viewer */}
      {currentStory && activeStoryIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
          <div
            className="relative w-full max-w-md h-[84vh] rounded-3xl overflow-hidden bg-zinc-950 border border-white/10 flex flex-col justify-between"
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
          >
            {currentStory.mediaUrl ? (
              <img
                src={currentStory.mediaUrl}
                alt={currentStory.caption}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            ) : (
              <div
                className={`absolute inset-0 ${
                  STORY_BACKGROUNDS.find((b) => b.id === currentStory.bgTheme)?.className ??
                  STORY_BACKGROUNDS[0].className
                } flex items-center justify-center p-8`}
              >
                <p className="text-white font-display text-2xl font-bold text-center leading-snug">
                  {currentStory.caption}
                </p>
              </div>
            )}

            <div className="relative z-10 bg-gradient-to-b from-black/80 via-black/30 to-transparent p-4 space-y-3">
              {/* Segment Progress Bars */}
              <div className="flex gap-1.5">
                {activeStories.map((s, idx) => (
                  <div key={s.id} className="h-1 flex-1 rounded-full bg-white/25 overflow-hidden">
                    <div
                      className="h-full bg-white transition-all duration-100"
                      style={{
                        width:
                          idx < activeStoryIndex
                            ? '100%'
                            : idx === activeStoryIndex
                            ? `${progress}%`
                            : '0%',
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between text-white">
                <div className="flex items-center gap-2.5">
                  <Avatar src={currentStory.authorAvatar} name={currentStory.authorName} size="sm" />
                  <div>
                    <p className="text-sm font-semibold">{currentStory.authorName}</p>
                    <p className="text-[11px] text-zinc-300 font-mono tabular-nums">
                      {formatRelativeDay(currentStory.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {currentStory.authorId === currentUid && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteStory(currentStory);
                        onSelectStoryIndex(null);
                      }}
                      aria-label="Delete story"
                      className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectStoryIndex(null)}
                    aria-label="Close story viewer"
                    className="w-9 h-9 rounded-full hover:bg-white/15 flex items-center justify-center"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {currentStory.musicTag && (
                <div className="inline-flex items-center gap-1.5 text-xs text-white/90">
                  <Music2 className="w-3.5 h-3.5" />
                  <span>{currentStory.musicTag}</span>
                </div>
              )}
            </div>

            {/* Tap Navigation Arrows */}
            <button
              type="button"
              aria-label="Previous story"
              onClick={() =>
                onSelectStoryIndex(activeStoryIndex > 0 ? activeStoryIndex - 1 : activeStoryIndex)
              }
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next story"
              onClick={() =>
                onSelectStoryIndex(
                  activeStoryIndex + 1 < activeStories.length ? activeStoryIndex + 1 : null
                )
              }
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/40 hover:bg-black/60 text-white flex items-center justify-center"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="relative z-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 space-y-3">
              {currentStory.mediaUrl && currentStory.caption && (
                <p className="text-sm text-white leading-snug">{currentStory.caption}</p>
              )}

              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Eye className="w-3.5 h-3.5" />
                  <span>{currentStory.viewedBy.length} viewed</span>
                </span>
                <button
                  type="button"
                  onClick={() => void onToggleLikeStory(currentStory)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${
                    currentStory.likedBy.includes(currentUid)
                      ? 'text-rose-400'
                      : 'text-white/80 hover:text-white'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      currentStory.likedBy.includes(currentUid) ? 'fill-current' : ''
                    }`}
                  />
                  <span className="font-mono tabular-nums">{currentStory.likedBy.length}</span>
                </button>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!replyText.trim()) return;
                  const txt = replyText.trim();
                  setReplyText('');
                  await onReplyToStory(currentStory, txt);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Reply directly to story..."
                  className="flex-1 px-3.5 py-2.5 rounded-full bg-white/15 text-white placeholder:text-zinc-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                />
                <button
                  type="submit"
                  aria-label="Send story reply"
                  className="w-10 h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
