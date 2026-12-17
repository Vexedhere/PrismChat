import { useRef, useState } from 'react';
import {
  Bookmark,
  Film,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Music2,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { ChatThread, FeedPost, PostComment } from '../types/prism';
import { ASSET_IMAGES, compressImageToDataUrl, formatRelativeDay } from '../lib/mediaUtils';
import { Avatar } from './Avatar';
import { ForwardModal } from './Modals';

interface FeedReelsPanelProps {
  posts: FeedPost[];
  commentsByPost: Record<string, PostComment[]>;
  chats: ChatThread[];
  currentUid: string;
  onCreatePost: (payload: {
    kind: 'photo' | 'reel';
    mediaUrl: string;
    caption: string;
    location?: string;
    audioTrack?: string;
  }) => Promise<void>;
  onToggleLikePost: (post: FeedPost) => Promise<void>;
  onToggleSavePost: (post: FeedPost) => Promise<void>;
  onLoadComments: (postId: string) => void;
  onAddComment: (post: FeedPost, text: string) => Promise<void>;
  onDeletePost: (post: FeedPost) => Promise<void>;
  onSharePostToChat: (post: FeedPost, chatId: string) => Promise<void>;
}

export function FeedReelsPanel({
  posts,
  commentsByPost,
  chats,
  currentUid,
  onCreatePost,
  onToggleLikePost,
  onToggleSavePost,
  onLoadComments,
  onAddComment,
  onDeletePost,
  onSharePostToChat,
}: FeedReelsPanelProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'reel' | 'photo'>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [kind, setKind] = useState<'photo' | 'reel'>('photo');
  const [mediaUrl, setMediaUrl] = useState<string>(ASSET_IMAGES.alpineDawnReel);
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [audioTrack, setAudioTrack] = useState('');
  const [creating, setCreating] = useState(false);

  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [sharePost, setSharePost] = useState<FeedPost | null>(null);
  const [heartFlashId, setHeartFlashId] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);

  const filteredPosts = posts.filter((p) => (filterKind === 'all' ? true : p.kind === filterKind));

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() || !mediaUrl) return;
    setCreating(true);
    try {
      await onCreatePost({
        kind,
        mediaUrl,
        caption: caption.trim(),
        location: location.trim() || undefined,
        audioTrack: audioTrack.trim() || undefined,
      });
      setCaption('');
      setLocation('');
      setAudioTrack('');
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
            const compressed = await compressImageToDataUrl(f);
            setMediaUrl(compressed);
          }
          e.target.value = '';
        }}
      />

      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Feed &amp; Reels</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Double-tap to appreciate, save to your Vault, or forward any Reel directly into chat.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-900">
              {(['all', 'reel', 'photo'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterKind(tab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                    filterKind === tab
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab === 'reel' ? 'Reels' : 'Photos'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Create Post</span>
            </button>
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-12 text-center space-y-3">
            <p className="text-base font-semibold">Your Feed is empty</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Publish a photo or Reel to start sharing visually across Prism Chat.
            </p>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Create First Post</span>
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {filteredPosts.map((post) => {
              const liked = post.likedBy.includes(currentUid);
              const saved = post.savedBy.includes(currentUid);
              const comments = commentsByPost[post.id] ?? [];
              const commentsOpen = openCommentsPostId === post.id;

              return (
                <article
                  key={post.id}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] overflow-hidden flex flex-col"
                >
                  {/* Author Header */}
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={post.authorAvatar} name={post.authorName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{post.authorName}</p>
                        <p className="text-xs text-zinc-500 truncate">
                          @{post.authorHandle}
                          {post.location ? ` · ${post.location}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-zinc-400 font-mono tabular-nums">
                        {formatRelativeDay(post.createdAt)}
                      </span>
                      {post.authorId === currentUid && (
                        <button
                          type="button"
                          onClick={() => void onDeletePost(post)}
                          aria-label="Delete post"
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Media Frame with Double-Tap Heart */}
                  <div
                    className="relative aspect-[4/3] bg-zinc-900 overflow-hidden cursor-pointer select-none"
                    onDoubleClick={() => {
                      if (!liked) void onToggleLikePost(post);
                      setHeartFlashId(post.id);
                      setTimeout(() => setHeartFlashId(null), 650);
                    }}
                  >
                    <img
                      src={post.mediaUrl}
                      alt={post.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {post.kind === 'reel' && (
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-white text-[11px] font-medium inline-flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5" />
                        <span>Reel</span>
                      </div>
                    )}
                    {post.audioTrack && (
                      <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-white text-[11px] inline-flex items-center gap-1.5 max-w-[80%] truncate">
                        <Music2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{post.audioTrack}</span>
                      </div>
                    )}
                    {heartFlashId === post.id && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <Heart className="w-16 h-16 text-rose-500 fill-rose-500 animate-ping" />
                      </div>
                    )}
                  </div>

                  {/* Action Bar */}
                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => void onToggleLikePost(post)}
                            className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${
                              liked ? 'text-rose-500' : 'text-zinc-600 dark:text-zinc-300 hover:text-rose-500'
                            }`}
                          >
                            <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
                            <span className="font-mono text-xs tabular-nums">{post.likedBy.length}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (commentsOpen) {
                                setOpenCommentsPostId(null);
                              } else {
                                onLoadComments(post.id);
                                setOpenCommentsPostId(post.id);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-indigo-500"
                          >
                            <MessageCircle className="w-5 h-5" />
                            <span className="font-mono text-xs tabular-nums">{post.commentsCount}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSharePost(post)}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-indigo-500"
                          >
                            <Send className="w-4 h-4" />
                            <span className="text-xs">Share to Chat</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => void onToggleSavePost(post)}
                          aria-label="Save post to vault"
                          className={`p-1.5 rounded-lg transition-colors ${
                            saved ? 'text-indigo-500' : 'text-zinc-500 hover:text-indigo-500'
                          }`}
                        >
                          <Bookmark className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                        <span className="font-semibold mr-1.5">{post.authorName}</span>
                        {post.caption}
                      </p>
                    </div>

                    {/* Comments Drawer */}
                    {commentsOpen && (
                      <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2.5">
                        <div className="max-h-36 overflow-y-auto space-y-2">
                          {comments.length === 0 ? (
                            <p className="text-xs text-zinc-400">No comments yet. Start the discussion.</p>
                          ) : (
                            comments.map((c) => (
                              <div key={c.id} className="text-xs flex items-start gap-2">
                                <span className="font-semibold shrink-0">{c.authorName}:</span>
                                <span className="text-zinc-600 dark:text-zinc-300">{c.text}</span>
                              </div>
                            ))
                          )}
                        </div>
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!commentText.trim()) return;
                            const txt = commentText.trim();
                            setCommentText('');
                            await onAddComment(post, txt);
                          }}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="text"
                            maxLength={500}
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder="Add a comment..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-medium"
                          >
                            Post
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Post / Reel Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-2xl animate-subtle-pop overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">Publish to Feed &amp; Reels</h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close post composer"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setKind('photo')}
                  className={`py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 ${
                    kind === 'photo' ? 'bg-white dark:bg-zinc-800 shadow-sm' : 'text-zinc-500'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photo Post</span>
                </button>
                <button
                  type="button"
                  onClick={() => setKind('reel')}
                  className={`py-2 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 ${
                    kind === 'reel' ? 'bg-white dark:bg-zinc-800 shadow-sm' : 'text-zinc-500'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Short Reel</span>
                </button>
              </div>

              <div className="relative rounded-xl overflow-hidden h-44 bg-zinc-900">
                <img
                  src={mediaUrl}
                  alt="Post media preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-black/70 hover:bg-black/85 text-white text-xs font-medium"
                >
                  Choose Image
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-500">Caption</label>
                <textarea
                  rows={2}
                  required
                  maxLength={1000}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Write a story behind this shot..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    <span>Location</span>
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Tokyo / Studio"
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-zinc-500 flex items-center gap-1">
                    <Music2 className="w-3 h-3" />
                    <span>Audio Track</span>
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={audioTrack}
                    onChange={(e) => setAudioTrack(e.target.value)}
                    placeholder="Original Audio"
                    className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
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
                  {creating ? 'Publishing...' : 'Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ForwardModal
        open={Boolean(sharePost)}
        onClose={() => setSharePost(null)}
        chats={chats}
        title="Share Reel / Post to Chat"
        onSelectChat={async (chatId) => {
          if (sharePost) {
            await onSharePostToChat(sharePost, chatId);
          }
        }}
      />
    </div>
  );
}
