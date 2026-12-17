import { useState } from 'react';

interface AvatarProps {
  src?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  storyState?: 'none' | 'unseen' | 'viewed' | 'close_friends';
  isOnline?: boolean;
  onClick?: () => void;
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
} as const;

export function Avatar({
  src,
  name,
  size = 'md',
  storyState = 'none',
  isOnline = false,
  onClick,
}: AvatarProps) {
  const [imgError, setImgError] = useState(false);
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'P';

  const ringClass =
    storyState === 'unseen'
      ? 'p-[2px] bg-gradient-to-tr from-amber-500 via-rose-500 to-indigo-600'
      : storyState === 'close_friends'
      ? 'p-[2px] bg-emerald-500'
      : storyState === 'viewed'
      ? 'p-[2px] bg-zinc-300 dark:bg-zinc-700'
      : '';

  const content = (
    <div className={`relative inline-flex shrink-0 rounded-full ${ringClass}`}>
      <div
        className={`${SIZE_MAP[size]} rounded-full overflow-hidden flex items-center justify-center font-semibold bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 ${
          storyState !== 'none' ? 'ring-2 ring-white dark:ring-[#111114]' : ''
        }`}
      >
        {src && !imgError ? (
          <img
            src={src}
            alt={name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      {isOnline && (
        <span
          aria-label="Live online"
          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#111114]"
        />
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        {content}
      </button>
    );
  }

  return content;
}
