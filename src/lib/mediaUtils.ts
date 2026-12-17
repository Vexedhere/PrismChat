import type { Timestamp } from 'firebase/firestore';

export const ASSET_IMAGES = {
  mayaAvatar: '/src/assets/images/avatar_maya_lin_1797501461411.jpg',
  arjunAvatar: '/src/assets/images/avatar_arjun_mehta_1797501461980.jpg',
  elenaAvatar: '/src/assets/images/avatar_elena_rostova_1797501463691.jpg',
  tokyoRainStory: '/src/assets/images/story_tokyo_rain_1797501464260.jpg',
  alpineDawnReel: '/src/assets/images/reel_alpine_dawn_1797501462275.jpg',
  minimalStudioReel: '/src/assets/images/reel_minimal_studio_1797501465786.jpg',
} as const;

export const WALLPAPERS = [
  { id: 'obsidian', name: 'Obsidian Clean', className: 'bg-zinc-50 dark:bg-[#09090B]' },
  { id: 'indigo_mist', name: 'Indigo Mist', className: 'bg-gradient-to-br from-indigo-50/60 via-zinc-50 to-slate-100 dark:from-[#0f1021] dark:via-[#09090B] dark:to-[#0d0d14]' },
  { id: 'slate_grid', name: 'Architectural Grid', className: 'bg-zinc-100/70 dark:bg-[#0c0c10] [background-image:radial-gradient(rgba(113,113,122,0.16)_1px,transparent_1px)] [background-size:20px_20px]' },
  { id: 'warm_stone', name: 'Warm Stone', className: 'bg-stone-100/70 dark:bg-[#11100f]' },
] as const;

export const STORY_BACKGROUNDS = [
  { id: 'obsidian', label: 'Obsidian', className: 'bg-gradient-to-br from-zinc-900 via-zinc-950 to-black' },
  { id: 'indigo', label: 'Cobalt Dusk', className: 'bg-gradient-to-br from-indigo-600 via-indigo-900 to-zinc-950' },
  { id: 'emerald', label: 'Forest', className: 'bg-gradient-to-br from-emerald-700 via-teal-900 to-zinc-950' },
  { id: 'amber', label: 'Amber Gold', className: 'bg-gradient-to-br from-amber-600 via-orange-900 to-zinc-950' },
] as const;

export const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '🙏', '🔥', '👍'];

export function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (cleaned.length >= 2) return cleaned.slice(0, 32);
  return 'prism_member';
}

export function formatShortTime(ts?: Timestamp | number | null): string {
  if (!ts) return '';
  const date = typeof ts === 'number' ? new Date(ts) : ts.toDate();
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatRelativeDay(ts?: Timestamp | number | null): string {
  if (!ts) return 'Just now';
  const date = typeof ts === 'number' ? new Date(ts) : ts.toDate();
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Now';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24 && date.getDate() === now.getDate()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (diffHr < 48) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function parseReactions(reactions: string[] = []): { emoji: string; count: number; uids: string[] }[] {
  const map = new Map<string, string[]>();
  for (const entry of reactions) {
    const idx = entry.indexOf(':');
    if (idx === -1) continue;
    const uid = entry.slice(0, idx);
    const emoji = entry.slice(idx + 1);
    const list = map.get(emoji) ?? [];
    if (!list.includes(uid)) {
      list.push(uid);
    }
    map.set(emoji, list);
  }
  return Array.from(map.entries()).map(([emoji, uids]) => ({
    emoji,
    count: uids.length,
    uids,
  }));
}

export function toggleReactionEntry(reactions: string[] = [], uid: string, emoji: string): string[] {
  const key = `${uid}:${emoji}`;
  if (reactions.includes(key)) {
    return reactions.filter((item) => item !== key);
  }
  return [...reactions.slice(-49), key];
}

export function parsePollVotes(votes: string[] = [], optionCount: number): number[] {
  const counts = Array.from({ length: optionCount }, () => 0);
  for (const entry of votes) {
    const idx = entry.indexOf(':');
    if (idx === -1) continue;
    const optIdx = Number(entry.slice(idx + 1));
    if (Number.isInteger(optIdx) && optIdx >= 0 && optIdx < optionCount) {
      counts[optIdx] += 1;
    }
  }
  return counts;
}

export function getUserPollVote(votes: string[] = [], uid: string): number | null {
  for (const entry of votes) {
    if (entry.startsWith(`${uid}:`)) {
      const idx = Number(entry.slice(uid.length + 1));
      return Number.isInteger(idx) ? idx : null;
    }
  }
  return null;
}

export function setUserPollVote(votes: string[] = [], uid: string, optionIndex: number): string[] {
  const filtered = votes.filter((entry) => !entry.startsWith(`${uid}:`));
  return [...filtered.slice(-99), `${uid}:${optionIndex}`];
}

export async function compressImageToDataUrl(file: File, maxDim = 960, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let result = canvas.toDataURL('image/jpeg', quality);
        if (result.length > 260000) {
          result = canvas.toDataURL('image/jpeg', 0.52);
        }
        resolve(result);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function generateWaveform(bars = 28): number[] {
  return Array.from({ length: bars }, (_, idx) => {
    const wave = Math.sin(idx * 0.55) * 0.35 + Math.cos(idx * 1.15) * 0.25 + 0.5;
    return Math.max(0.18, Math.min(1, Number(wave.toFixed(2))));
  });
}
