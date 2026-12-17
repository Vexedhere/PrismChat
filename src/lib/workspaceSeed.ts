import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { ASSET_IMAGES, generateWaveform } from './mediaUtils';

export async function seedStarterWorkspace(
  uid: string,
  displayName: string,
  avatarUrl: string
): Promise<string> {
  const batch = writeBatch(db);
  const now = Date.now();

  const dmChatId = `dm_${uid.slice(0, 10)}_maya`;
  const groupChatId = `grp_${uid.slice(0, 10)}_studio`;
  const channelChatId = `chn_${uid.slice(0, 10)}_prism`;

  // 1. DM Chat
  batch.set(doc(db, 'chats', dmChatId), {
    id: dmChatId,
    type: 'dm',
    name: 'Maya Lin',
    description: 'Creative Director · Design Systems',
    avatarUrl: ASSET_IMAGES.mayaAvatar,
    ownerId: uid,
    memberIds: [uid, 'peer_maya'],
    lastMessageText: 'Which direction feels cleaner for Prism v2?',
    lastMessageSenderId: uid,
    lastMessageAt: serverTimestamp(),
    vanishSeconds: 0,
    wallpaperId: 'obsidian',
    pinnedMessageId: 'msg_dm_1',
    pinnedMessagePreview: 'Welcome to your Prism Direct thread with Maya Lin.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'chats', dmChatId, 'members', uid), {
    uid,
    role: 'admin',
    displayName,
    isPinned: true,
    isMuted: false,
    isArchived: false,
    unreadCount: 0,
    joinedAt: serverTimestamp(),
  });

  // DM Starter Messages (Text + Voice + Poll)
  batch.set(doc(db, 'chats', dmChatId, 'messages', 'msg_dm_1'), {
    id: 'msg_dm_1',
    chatId: dmChatId,
    senderId: uid,
    senderName: displayName,
    senderAvatar: avatarUrl,
    kind: 'text',
    text: 'Welcome to your Prism Direct thread. Try reactions, replies, voice notes, polls, and view-once media right from the composer.',
    isForwarded: false,
    isStarredBy: [uid],
    reactions: [`${uid}:🔥`],
    isDeleted: false,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'chats', dmChatId, 'messages', 'msg_dm_2'), {
    id: 'msg_dm_2',
    chatId: dmChatId,
    senderId: uid,
    senderName: displayName,
    senderAvatar: avatarUrl,
    kind: 'voice',
    text: 'Quick voice memo on the launch typography',
    voiceDurationSec: 18,
    waveform: generateWaveform(28),
    isDeleted: false,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'chats', dmChatId, 'messages', 'msg_dm_3'), {
    id: 'msg_dm_3',
    chatId: dmChatId,
    senderId: uid,
    senderName: displayName,
    senderAvatar: avatarUrl,
    kind: 'poll',
    text: 'Which direction feels cleaner for Prism v2?',
    pollQuestion: 'Which direction feels cleaner for Prism v2?',
    pollOptions: ['Obsidian Dark Minimal', 'Crisp Daylight Studio', 'Dual Adaptive Auto'],
    pollVotes: [`${uid}:0`],
    isDeleted: false,
    createdAt: serverTimestamp(),
  });

  // 2. Studio Group Chat
  batch.set(doc(db, 'chats', groupChatId), {
    id: groupChatId,
    type: 'group',
    name: 'Studio Launch Crew',
    description: 'Product, Photography & Motion Architecture',
    avatarUrl: ASSET_IMAGES.arjunAvatar,
    ownerId: uid,
    memberIds: [uid, 'peer_maya', 'peer_arjun', 'peer_elena'],
    lastMessageText: 'View-once studio lighting check',
    lastMessageSenderId: uid,
    lastMessageAt: serverTimestamp(),
    vanishSeconds: 86400,
    wallpaperId: 'indigo_mist',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'chats', groupChatId, 'members', uid), {
    uid,
    role: 'admin',
    displayName,
    isPinned: false,
    isMuted: false,
    isArchived: false,
    unreadCount: 0,
    joinedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'chats', groupChatId, 'messages', 'msg_grp_1'), {
    id: 'msg_grp_1',
    chatId: groupChatId,
    senderId: uid,
    senderName: displayName,
    senderAvatar: avatarUrl,
    kind: 'view_once',
    text: 'View-once studio lighting check',
    mediaUrl: ASSET_IMAGES.minimalStudioReel,
    viewOnceOpenedBy: [],
    isDeleted: false,
    createdAt: serverTimestamp(),
  });

  // 3. Broadcast Channel
  batch.set(doc(db, 'chats', channelChatId), {
    id: channelChatId,
    type: 'channel',
    name: 'Prism Design Dispatch',
    description: 'Official broadcast updates, field photography, and release notes.',
    avatarUrl: ASSET_IMAGES.elenaAvatar,
    ownerId: uid,
    memberIds: [uid],
    lastMessageText: 'Alpine Dawn · Golden Hour Field Reel',
    lastMessageSenderId: uid,
    lastMessageAt: serverTimestamp(),
    vanishSeconds: 0,
    wallpaperId: 'slate_grid',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'chats', channelChatId, 'members', uid), {
    uid,
    role: 'admin',
    displayName,
    isPinned: false,
    isMuted: false,
    isArchived: false,
    unreadCount: 0,
    joinedAt: serverTimestamp(),
  });

  // 4. Starter Stories (24h)
  batch.set(doc(db, 'stories', `story_${uid.slice(0, 8)}_1`), {
    id: `story_${uid.slice(0, 8)}_1`,
    authorId: uid,
    authorName: displayName,
    authorAvatar: avatarUrl,
    mediaUrl: ASSET_IMAGES.tokyoRainStory,
    bgTheme: 'obsidian',
    caption: 'Late night street walk in Shinjuku after the downpour.',
    musicTag: 'Midnight Echo · Lo-Fi',
    closeFriendsOnly: false,
    likedBy: [],
    viewedBy: [],
    createdAt: serverTimestamp(),
    expiresAt: now + 86400 * 1000,
  });

  // 5. Starter Feed Posts & Reels
  batch.set(doc(db, 'posts', `post_${uid.slice(0, 8)}_1`), {
    id: `post_${uid.slice(0, 8)}_1`,
    authorId: uid,
    authorName: displayName,
    authorHandle: 'prism_creator',
    authorAvatar: avatarUrl,
    kind: 'reel',
    mediaUrl: ASSET_IMAGES.alpineDawnReel,
    caption: 'First light hitting the Dolomites ridge before the mist cleared. Shot wide at dawn.',
    location: 'Dolomites, Italy',
    audioTrack: 'Original Audio · Field Ambience',
    likedBy: [uid],
    savedBy: [uid],
    commentsCount: 0,
    createdAt: serverTimestamp(),
  });

  batch.set(doc(db, 'posts', `post_${uid.slice(0, 8)}_2`), {
    id: `post_${uid.slice(0, 8)}_2`,
    authorId: uid,
    authorName: displayName,
    authorHandle: 'prism_creator',
    authorAvatar: avatarUrl,
    kind: 'photo',
    mediaUrl: ASSET_IMAGES.minimalStudioReel,
    caption: 'Morning shadows across the oak desk. Analog film loaded for today’s architecture shoot.',
    location: 'Zurich Studio',
    audioTrack: 'Studio Silence',
    likedBy: [],
    savedBy: [],
    commentsCount: 0,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workspace_seed');
  }

  return dmChatId;
}
