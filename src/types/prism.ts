import type { Timestamp } from 'firebase/firestore';

export type NavSection =
  | 'chats'
  | 'stories'
  | 'feed'
  | 'communities'
  | 'calls'
  | 'vault'
  | 'settings';

export type ChatFilter = 'all' | 'unread' | 'groups' | 'channels' | 'archived';

export type ChatType = 'dm' | 'group' | 'channel' | 'community';

export type MessageKind =
  | 'text'
  | 'image'
  | 'voice'
  | 'poll'
  | 'view_once'
  | 'reel_share'
  | 'file'
  | 'location'
  | 'contact'
  | 'system';

export interface UserPublic {
  uid: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  bio?: string;
  statusText?: string;
  noteText?: string;
  noteMood?: string;
  noteUpdatedAt?: Timestamp | null;
  isVerified?: boolean;
  updatedAt?: Timestamp | null;
}

export interface UserPrivate {
  uid: string;
  email: string;
  themeMode: 'dark' | 'light';
  readReceiptsEnabled: boolean;
  lastSeenVisible: boolean;
  updatedAt?: Timestamp | null;
}

export interface ChatThread {
  id: string;
  type: ChatType;
  name: string;
  description?: string;
  avatarUrl?: string;
  ownerId: string;
  memberIds: string[];
  lastMessageText?: string;
  lastMessageSenderId?: string;
  lastMessageAt?: Timestamp | null;
  vanishSeconds: number;
  wallpaperId: string;
  pinnedMessageId?: string;
  pinnedMessagePreview?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ChatMemberMeta {
  uid: string;
  role: 'admin' | 'member';
  displayName: string;
  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;
  unreadCount: number;
  joinedAt?: Timestamp | null;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  kind: MessageKind;
  text: string;
  mediaUrl?: string;
  mediaName?: string;
  voiceDurationSec?: number;
  waveform?: number[];
  replyToId?: string;
  replyToPreview?: string;
  replyToSender?: string;
  isForwarded?: boolean;
  isStarredBy?: string[];
  viewOnceOpenedBy?: string[];
  reactions?: string[];
  pollQuestion?: string;
  pollOptions?: string[];
  pollVotes?: string[];
  scheduledFor?: number;
  expiresAt?: number;
  editedAt?: Timestamp | null;
  isDeleted: boolean;
  createdAt?: Timestamp | null;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  mediaUrl?: string;
  bgTheme: string;
  caption: string;
  musicTag?: string;
  closeFriendsOnly: boolean;
  likedBy: string[];
  viewedBy: string[];
  createdAt?: Timestamp | null;
  expiresAt: number;
}

export interface FeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  kind: 'photo' | 'reel' | 'carousel';
  mediaUrl: string;
  caption: string;
  location?: string;
  audioTrack?: string;
  likedBy: string[];
  savedBy: string[];
  commentsCount: number;
  createdAt?: Timestamp | null;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  text: string;
  createdAt?: Timestamp | null;
}

export interface CallRecord {
  id: string;
  callerId: string;
  callerName: string;
  callerAvatar?: string;
  calleeId: string;
  calleeName: string;
  calleeAvatar?: string;
  participantIds: string[];
  mode: 'audio' | 'video';
  status: 'ringing' | 'connected' | 'ended' | 'missed';
  durationSec: number;
  createdAt?: Timestamp | null;
}

export interface PresenceUser {
  uid: string;
  displayName: string;
  avatarUrl: string;
  lastActive: number;
}

export interface ActiveCallSession {
  callId: string;
  peerId: string;
  peerName: string;
  peerAvatar: string;
  mode: 'audio' | 'video';
  direction: 'outgoing' | 'incoming';
  status: 'ringing' | 'connected';
  startedAt: number;
  minimized: boolean;
}
