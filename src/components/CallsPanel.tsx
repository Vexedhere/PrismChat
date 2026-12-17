import { Phone, PhoneIncoming, PhoneOutgoing, Video } from 'lucide-react';
import type { CallRecord, ChatThread } from '../types/prism';
import { formatDuration, formatRelativeDay } from '../lib/mediaUtils';
import { Avatar } from './Avatar';

interface CallsPanelProps {
  calls: CallRecord[];
  chats: ChatThread[];
  currentUid: string;
  onStartCallWithPeer: (payload: {
    peerId: string;
    peerName: string;
    peerAvatar: string;
    mode: 'audio' | 'video';
  }) => void;
}

export function CallsPanel({ calls, chats, currentUid, onStartCallWithPeer }: CallsPanelProps) {
  const quickPeers = chats.slice(0, 6).map((c) => ({
    id: c.memberIds.find((m) => m !== currentUid) || c.id,
    name: c.name,
    avatar: c.avatarUrl || '',
  }));

  return (
    <div className="flex-1 h-full overflow-y-auto bg-zinc-50 dark:bg-[#09090B] p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Calls &amp; Rooms</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Start encrypted audio or HD video calls and review recent sessions.
          </p>
        </div>

        {/* Quick Dial */}
        {quickPeers.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold tracking-wide text-zinc-500 dark:text-zinc-400">
              Quick Dial
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {quickPeers.map((peer) => (
                <div
                  key={peer.id}
                  className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={peer.avatar} name={peer.name} size="sm" />
                    <p className="text-sm font-medium truncate">{peer.name}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onStartCallWithPeer({
                          peerId: peer.id,
                          peerName: peer.name,
                          peerAvatar: peer.avatar,
                          mode: 'audio',
                        })
                      }
                      aria-label={`Audio call ${peer.name}`}
                      className="w-9 h-9 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-indigo-500 flex items-center justify-center"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onStartCallWithPeer({
                          peerId: peer.id,
                          peerName: peer.name,
                          peerAvatar: peer.avatar,
                          mode: 'video',
                        })
                      }
                      aria-label={`Video call ${peer.name}`}
                      className="w-9 h-9 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-indigo-500 flex items-center justify-center"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Call History */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold tracking-wide text-zinc-500 dark:text-zinc-400">
            Recent History
          </h2>
          {calls.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] p-10 text-center space-y-1.5">
              <p className="text-sm font-medium">No call history yet</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Use the audio or video icons in any chat header or Quick Dial above.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] divide-y divide-zinc-200 dark:divide-zinc-800">
              {calls.map((call) => {
                const outgoing = call.callerId === currentUid;
                const peerName = outgoing ? call.calleeName : call.callerName;
                const peerAvatar = outgoing ? call.calleeAvatar : call.callerAvatar;
                const peerId = outgoing ? call.calleeId : call.callerId;

                return (
                  <div
                    key={call.id}
                    className="px-4 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={peerAvatar} name={peerName} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{peerName}</p>
                        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                          {outgoing ? (
                            <PhoneOutgoing className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <PhoneIncoming className="w-3.5 h-3.5 text-indigo-500" />
                          )}
                          <span className="capitalize">{call.mode}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {call.durationSec > 0 ? formatDuration(call.durationSec) : call.status}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatRelativeDay(call.createdAt)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onStartCallWithPeer({
                          peerId,
                          peerName,
                          peerAvatar: peerAvatar || '',
                          mode: call.mode,
                        })
                      }
                      aria-label={`Call ${peerName} again`}
                      className="w-10 h-10 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-indigo-500 flex items-center justify-center shrink-0"
                    >
                      {call.mode === 'video' ? (
                        <Video className="w-4 h-4" />
                      ) : (
                        <Phone className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
