import { Plus, Radio, Users, ArrowRight } from 'lucide-react';
import type { ChatThread } from '../types/prism';
import { formatRelativeDay } from '../lib/mediaUtils';
import { Avatar } from './Avatar';

interface CommunitiesPanelProps {
  chats: ChatThread[];
  currentUid: string;
  onOpenChat: (chatId: string) => void;
  onJoinChannel: (chat: ChatThread) => Promise<void>;
  onOpenNewChatModal: () => void;
}

export function CommunitiesPanel({
  chats,
  currentUid,
  onOpenChat,
  onJoinChannel,
  onOpenNewChatModal,
}: CommunitiesPanelProps) {
  const groupsAndChannels = chats.filter(
    (c) => c.type === 'group' || c.type === 'channel' || c.type === 'community'
  );

  return (
    <div className="flex-1 h-full overflow-y-auto bg-zinc-50 dark:bg-[#09090B] p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              Communities &amp; Channels
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              WhatsApp-style multi-member groups and Instagram Broadcast Channels in one hub.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenNewChatModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            <span>New Group / Channel</span>
          </button>
        </div>

        {groupsAndChannels.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-12 text-center space-y-3">
            <p className="text-base font-semibold">No communities or channels yet</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Create a Broadcast Channel for creator updates or a Group for team messaging.
            </p>
            <button
              type="button"
              onClick={onOpenNewChatModal}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span>Create Space</span>
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {groupsAndChannels.map((space) => {
              const isMember = space.memberIds.includes(currentUid);
              return (
                <div
                  key={space.id}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <Avatar src={space.avatarUrl} name={space.name} size="lg" />
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-500">
                        {space.type === 'channel' ? (
                          <Radio className="w-3.5 h-3.5" />
                        ) : (
                          <Users className="w-3.5 h-3.5" />
                        )}
                        <span className="capitalize">{space.type}</span>
                      </span>
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold truncate">{space.name}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 mt-1">
                        {space.description || space.lastMessageText || 'Active space'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                    <span className="text-zinc-500 font-mono tabular-nums">
                      {space.memberIds.length} members · {formatRelativeDay(space.lastMessageAt)}
                    </span>
                    {isMember ? (
                      <button
                        type="button"
                        onClick={() => onOpenChat(space.id)}
                        className="inline-flex items-center gap-1 font-medium text-indigo-500 hover:text-indigo-400"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void onJoinChannel(space)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-medium"
                      >
                        Subscribe
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
