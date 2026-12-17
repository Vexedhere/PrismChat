import { useState } from 'react';
import { X, Plus, Trash2, Users, Radio, MessageSquare, Sparkles, Send } from 'lucide-react';
import type { ChatThread, ChatType, UserPublic } from '../types/prism';
import { Avatar } from './Avatar';

interface NewChatModalProps {
  open: boolean;
  onClose: () => void;
  users: UserPublic[];
  currentUid: string;
  onCreateChat: (payload: {
    type: ChatType;
    name: string;
    description: string;
    selectedMemberIds: string[];
  }) => Promise<void>;
}

export function NewChatModal({
  open,
  onClose,
  users,
  currentUid,
  onCreateChat,
}: NewChatModalProps) {
  const [type, setType] = useState<ChatType>('dm');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const otherUsers = users.filter((u) => u.uid !== currentUid);

  const toggleUser = (uid: string) => {
    if (type === 'dm') {
      const target = otherUsers.find((u) => u.uid === uid);
      setSelectedIds([uid]);
      if (target) setName(target.displayName);
      return;
    }
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = name.trim() || (type === 'dm' ? 'Direct Thread' : 'New Space');
    setSubmitting(true);
    try {
      await onCreateChat({
        type,
        name: finalName,
        description: description.trim(),
        selectedMemberIds: selectedIds,
      });
      setName('');
      setDescription('');
      setSelectedIds([]);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-2xl animate-subtle-pop overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold">Start Conversation</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900">
            {(
              [
                { id: 'dm', label: 'Direct', icon: MessageSquare },
                { id: 'group', label: 'Group', icon: Users },
                { id: 'channel', label: 'Channel', icon: Radio },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setType(item.id);
                    setSelectedIds([]);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    type === item.id
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {type === 'dm' ? 'Thread Title' : type === 'group' ? 'Group Name' : 'Channel Name'}
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={type === 'channel' ? 'Design Weekly Dispatch' : 'Enter name...'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {type !== 'dm' && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Description
              </label>
              <input
                type="text"
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What is this space about?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              People on Prism ({otherUsers.length})
            </label>
            <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
              {otherUsers.length === 0 ? (
                <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
                  No other registered users online yet. Create a channel, group, or self-note thread right now, or open another browser tab with another account.
                </p>
              ) : (
                otherUsers.map((user) => {
                  const selected = selectedIds.includes(user.uid);
                  return (
                    <button
                      key={user.uid}
                      type="button"
                      onClick={() => toggleUser(user.uid)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'border-indigo-500 bg-indigo-500/10'
                          : 'border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar src={user.avatarUrl} name={user.displayName} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{user.displayName}</p>
                          <p className="text-xs text-zinc-500 truncate">@{user.handle}</p>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-indigo-500 shrink-0">
                        {selected ? 'Added' : 'Select'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium"
            >
              {submitting ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PollModalProps {
  open: boolean;
  onClose: () => void;
  onCreatePoll: (question: string, options: string[]) => Promise<void>;
}

export function PollModal({ open, onClose, onCreatePoll }: PollModalProps) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validOpts = options.map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || validOpts.length < 2) return;
    setSubmitting(true);
    try {
      await onCreatePoll(question.trim(), validOpts);
      setQuestion('');
      setOptions(['', '']);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-2xl animate-subtle-pop overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold">Create Live Poll</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close poll modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-500">Question</label>
            <input
              type="text"
              required
              maxLength={200}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask the group something..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-500">Options (up to 6)</label>
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  required={idx < 2}
                  maxLength={80}
                  value={opt}
                  onChange={(e) => {
                    const next = [...options];
                    next[idx] = e.target.value;
                    setOptions(next);
                  }}
                  placeholder={`Option ${idx + 1}`}
                  className="flex-1 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                    aria-label="Remove option"
                    className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            {options.length < 6 && (
              <button
                type="button"
                onClick={() => setOptions([...options, ''])}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-500 hover:text-indigo-400 pt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Option</span>
              </button>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-medium"
            >
              {submitting ? 'Sending...' : 'Send Poll'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface NoteModalProps {
  open: boolean;
  onClose: () => void;
  initialNote: string;
  initialMood: string;
  onSaveNote: (noteText: string, noteMood: string) => Promise<void>;
}

const MOOD_PRESETS = ['Focused', 'Listening to Lo-Fi', 'Out Shooting', 'Coffee Break', 'Deep Work'];

export function NoteModal({
  open,
  onClose,
  initialNote,
  initialMood,
  onSaveNote,
}: NoteModalProps) {
  const [noteText, setNoteText] = useState(initialNote);
  const [noteMood, setNoteMood] = useState(initialMood || 'Focused');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveNote(noteText.trim(), noteMood.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-2xl animate-subtle-pop overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-500" />
            <h3 className="font-display text-base font-semibold">Share a 24h Note</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close note modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-500">Quick thought (up to 80 chars)</label>
            <textarea
              rows={2}
              maxLength={80}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Share what's on your mind..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="text-right text-[11px] font-mono text-zinc-400 tabular-nums">
              {noteText.length}/80
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-500">Mood / Status</label>
            <div className="flex flex-wrap gap-1.5">
              {MOOD_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setNoteMood(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    noteMood === preset
                      ? 'bg-indigo-600 text-white'
                      : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center pt-2">
            {initialNote ? (
              <button
                type="button"
                onClick={async () => {
                  setSaving(true);
                  await onSaveNote('', '');
                  setSaving(false);
                  onClose();
                }}
                className="text-xs font-medium text-red-500 hover:text-red-400"
              >
                Clear Note
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium"
              >
                {saving ? 'Saving...' : 'Share Note'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ForwardModalProps {
  open: boolean;
  onClose: () => void;
  chats: ChatThread[];
  title: string;
  onSelectChat: (chatId: string) => Promise<void>;
}

export function ForwardModal({ open, onClose, chats, title, onSelectChat }: ForwardModalProps) {
  const [sendingTo, setSendingTo] = useState<string | null>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-2xl animate-subtle-pop overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close forward modal"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 max-h-80 overflow-y-auto space-y-1">
          {chats.length === 0 ? (
            <p className="text-xs text-zinc-500 p-4 text-center">No chats available yet.</p>
          ) : (
            chats.map((chat) => (
              <button
                key={chat.id}
                type="button"
                disabled={sendingTo === chat.id}
                onClick={async () => {
                  setSendingTo(chat.id);
                  await onSelectChat(chat.id);
                  setSendingTo(null);
                  onClose();
                }}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={chat.avatarUrl} name={chat.name} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{chat.name}</p>
                    <p className="text-xs text-zinc-500 capitalize">{chat.type}</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-500 shrink-0">
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingTo === chat.id ? 'Sent' : 'Send'}</span>
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
