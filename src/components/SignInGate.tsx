import { ArrowRight, Film, Lock, MessageSquare, PhoneCall, Radio, Sun, Moon } from 'lucide-react';
import { ASSET_IMAGES } from '../lib/mediaUtils';

interface SignInGateProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
  themeMode: 'dark' | 'light';
  onToggleTheme: () => void;
}

export function SignInGate({
  onSignIn,
  loading,
  error,
  themeMode,
  onToggleTheme,
}: SignInGateProps) {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#09090B] text-zinc-950 dark:text-zinc-100 flex flex-col">
      {/* Top Bar Contract: Brand — Quiet links — 1 primary action */}
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8 border-b border-zinc-200/80 dark:border-zinc-800/80">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          Prism Chat
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-zinc-600 dark:text-zinc-400">
          <span className="whitespace-nowrap shrink-0">Direct Messaging</span>
          <span className="whitespace-nowrap shrink-0">Stories &amp; Notes</span>
          <span className="whitespace-nowrap shrink-0">Reels &amp; Channels</span>
          <span className="whitespace-nowrap shrink-0">HD Calls</span>
        </nav>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            {themeMode === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onSignIn}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
          >
            {loading ? 'Signing in...' : 'Open Workspace'}
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-medium tracking-wide text-indigo-600 dark:text-indigo-400">
            Messaging · Stories · Reels · Voice &amp; Video
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] text-zinc-950 dark:text-white"
            style={{ textWrap: 'balance' }}
          >
            Every conversation, story, and call in one quiet workspace.
          </h1>
          <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
            Prism Chat combines WhatsApp-grade threads, voice notes, polls, and view-once media with
            Instagram Notes, 24-hour Stories, Reels sharing, and Broadcast Channels.
          </p>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="inline-flex items-center gap-3 px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-medium text-sm transition-colors shadow-lg shadow-indigo-600/20"
            >
              <span>{loading ? 'Connecting account...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <Lock className="w-3.5 h-3.5" />
              <span>Synced via Firestore &amp; live WebSockets</span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-zinc-200 dark:border-zinc-800/80">
            <div className="space-y-1">
              <MessageSquare className="w-4 h-4 text-indigo-500" />
              <p className="text-sm font-medium">Threads &amp; Polls</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Replies, vanish mode, view-once</p>
            </div>
            <div className="space-y-1">
              <Film className="w-4 h-4 text-indigo-500" />
              <p className="text-sm font-medium">Stories &amp; Reels</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">24h status, notes &amp; feed shares</p>
            </div>
            <div className="space-y-1">
              <Radio className="w-4 h-4 text-indigo-500" />
              <p className="text-sm font-medium">Channels</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Broadcast updates &amp; groups</p>
            </div>
            <div className="space-y-1">
              <PhoneCall className="w-4 h-4 text-indigo-500" />
              <p className="text-sm font-medium">Audio &amp; Video</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Voice notes &amp; live call stage</p>
            </div>
          </div>
        </div>

        {/* Visual Editorial Preview */}
        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] overflow-hidden shadow-2xl shadow-black/10 dark:shadow-black/50">
            <div className="px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={ASSET_IMAGES.mayaAvatar}
                  alt="Maya Lin"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover"
                />
                <div>
                  <p className="text-sm font-semibold">Maya Lin</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Design Systems · Direct Thread</p>
                </div>
              </div>
              <span className="text-xs font-mono text-zinc-400 tabular-nums">14:20</span>
            </div>

            <div className="grid grid-cols-12">
              <div className="col-span-7 p-4 space-y-3 border-r border-zinc-200 dark:border-zinc-800">
                <div className="bg-zinc-100 dark:bg-zinc-900 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs leading-relaxed">
                  Shared the golden hour alpine reel to the studio channel. Ready for tomorrow&apos;s launch?
                </div>
                <div className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800">
                  <img
                    src={ASSET_IMAGES.alpineDawnReel}
                    alt="Alpine Dawn Reel"
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover"
                  />
                  <div className="px-3 py-2 bg-zinc-50 dark:bg-zinc-900/80 flex items-center justify-between text-[11px]">
                    <span className="font-medium truncate">Alpine Dawn · Reel</span>
                    <span className="text-indigo-500 shrink-0">Open</span>
                  </div>
                </div>
                <div className="ml-auto max-w-[85%] bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs">
                  Looks crisp. Let&apos;s pin the launch checklist and kick off a quick huddle.
                </div>
              </div>

              <div className="col-span-5 p-4 bg-zinc-50/70 dark:bg-zinc-950/60 flex flex-col justify-between">
                <div className="space-y-3">
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">24h Story</p>
                  <div className="relative rounded-xl overflow-hidden aspect-[3/4]">
                    <img
                      src={ASSET_IMAGES.tokyoRainStory}
                      alt="Tokyo rain story"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-2.5">
                      <p className="text-[11px] font-medium text-white">Shinjuku After Rain</p>
                      <p className="text-[10px] text-zinc-300">Elena Rostova · 18m ago</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
