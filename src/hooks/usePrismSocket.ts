import { useEffect, useRef, useState, useCallback } from 'react';
import type { PresenceUser } from '../types/prism';

export interface IncomingCallSignal {
  callId: string;
  targetUid: string;
  callerUid: string;
  callerName: string;
  callerAvatar: string;
  mode: 'audio' | 'video';
  signalType: 'offer' | 'accept' | 'decline' | 'end';
}

interface UsePrismSocketProps {
  uid?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  onCallSignal?: (signal: IncomingCallSignal) => void;
}

export function usePrismSocket({ uid, displayName, avatarUrl, onCallSignal }: UsePrismSocketProps) {
  const wsRef = useRef<WebSocket | null>(null);
  const onCallSignalRef = useRef(onCallSignal);
  onCallSignalRef.current = onCallSignal;

  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const [typingByChat, setTypingByChat] = useState<Record<string, { uid: string; displayName: string }[]>>({});

  useEffect(() => {
    if (!uid) {
      setConnected(false);
      setOnlineUsers([]);
      return;
    }

    let disposed = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const socket = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = socket;

      socket.onopen = () => {
        setConnected(true);
        socket.send(
          JSON.stringify({
            type: 'presence:join',
            uid,
            displayName: displayName ?? 'Prism User',
            avatarUrl: avatarUrl ?? '',
          })
        );
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'presence:list' && Array.isArray(msg.users)) {
            setOnlineUsers(msg.users);
          } else if (msg.type === 'typing:update' && msg.chatId) {
            setTypingByChat((prev) => {
              const existing = prev[msg.chatId] ?? [];
              if (msg.isTyping) {
                if (existing.some((t) => t.uid === msg.uid)) return prev;
                return {
                  ...prev,
                  [msg.chatId]: [...existing, { uid: msg.uid, displayName: msg.displayName }],
                };
              }
              return {
                ...prev,
                [msg.chatId]: existing.filter((t) => t.uid !== msg.uid),
              };
            });
          } else if (msg.type === 'call:signal') {
            onCallSignalRef.current?.(msg as IncomingCallSignal);
          }
        } catch {
          // Ignore invalid socket frame
        }
      };

      socket.onclose = () => {
        setConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };

      socket.onerror = () => {
        socket.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [uid, displayName, avatarUrl]);

  const sendTyping = useCallback(
    (chatId: string, isTyping: boolean) => {
      if (!uid || wsRef.current?.readyState !== WebSocket.OPEN) return;
      wsRef.current.send(
        JSON.stringify({
          type: 'typing:update',
          chatId,
          uid,
          displayName: displayName ?? 'User',
          isTyping,
        })
      );
    },
    [uid, displayName]
  );

  const sendCallSignal = useCallback((signal: IncomingCallSignal) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'call:signal',
        ...signal,
      })
    );
  }, []);

  return {
    connected,
    onlineUsers,
    typingByChat,
    sendTyping,
    sendCallSignal,
  };
}
