import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import type { ActiveCallSession } from '../types/prism';
import { formatDuration } from '../lib/mediaUtils';
import { Avatar } from './Avatar';

interface CallOverlayProps {
  session: ActiveCallSession | null;
  onAcceptIncoming: () => void;
  onEndCall: (durationSec: number) => Promise<void>;
  onToggleMinimize: () => void;
}

export function CallOverlay({
  session,
  onAcceptIncoming,
  onEndCall,
  onToggleMinimize,
}: CallOverlayProps) {
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [screenSharing, setScreenSharing] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!session) {
      setElapsedSec(0);
      setMicMuted(false);
      setCamOff(false);
      setScreenSharing(false);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      return;
    }

    const timer = setInterval(() => {
      if (session.status === 'connected') {
        setElapsedSec((s) => s + 1);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [session?.callId, session?.status]);

  useEffect(() => {
    if (!session || session.mode !== 'video' || camOff) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      return;
    }

    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: true })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        // Headless or denied camera falls back gracefully to avatar stage
      });

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [session?.callId, session?.mode, camOff]);

  if (!session) return null;

  if (session.minimized) {
    return (
      <div className="fixed bottom-20 right-4 md:bottom-5 md:right-5 z-50 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111114] shadow-2xl px-4 py-3 flex items-center gap-3 animate-subtle-pop">
        <Avatar src={session.peerAvatar} name={session.peerName} size="sm" isOnline />
        <div className="min-w-0">
          <p className="text-xs font-semibold truncate max-w-[140px]">{session.peerName}</p>
          <p className="text-[11px] font-mono tabular-nums text-emerald-500">
            {session.status === 'ringing' ? 'Ringing...' : formatDuration(elapsedSec)}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleMinimize}
          aria-label="Expand call"
          className="w-9 h-9 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => void onEndCall(elapsedSec)}
          aria-label="End call"
          className="w-9 h-9 rounded-xl bg-red-600 hover:bg-red-500 text-white flex items-center justify-center"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/95 backdrop-blur-md flex flex-col justify-between p-6 text-white">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs text-zinc-400">
            {session.mode === 'video' ? 'Prism HD Video Call' : 'Prism Voice Call'}
          </p>
          <p className="font-mono text-xs tabular-nums text-emerald-400">
            {session.status === 'ringing'
              ? session.direction === 'incoming'
                ? 'Incoming Call'
                : 'Ringing...'
              : formatDuration(elapsedSec)}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleMinimize}
          aria-label="Minimize call"
          className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
        >
          <Minimize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Main Stage */}
      <div className="flex-1 flex flex-col items-center justify-center gap-6 relative my-4">
        <div className="relative w-full max-w-2xl aspect-video rounded-3xl overflow-hidden border border-white/10 bg-zinc-900 flex flex-col items-center justify-center gap-4">
          <Avatar src={session.peerAvatar} name={session.peerName} size="xl" isOnline />
          <div className="text-center space-y-1">
            <h2 className="font-display text-2xl font-bold">{session.peerName}</h2>
            <p className="text-sm text-zinc-400">
              {screenSharing
                ? 'Sharing screen preview'
                : session.status === 'ringing'
                ? 'Waiting for answer...'
                : 'Connected · End-to-end encrypted'}
            </p>
          </div>

          {session.mode === 'video' && !camOff && (
            <div className="absolute bottom-4 right-4 w-36 sm:w-44 aspect-video rounded-2xl overflow-hidden border border-white/20 bg-black shadow-xl">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3">
        {session.direction === 'incoming' && session.status === 'ringing' ? (
          <>
            <button
              type="button"
              onClick={() => void onEndCall(0)}
              className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center"
              aria-label="Decline call"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={onAcceptIncoming}
              className="w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-500 flex items-center justify-center"
              aria-label="Accept call"
            >
              <Phone className="w-6 h-6" />
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setMicMuted((m) => !m)}
              aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                micMuted ? 'bg-white text-zinc-950' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setCamOff((c) => !c)}
              aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                camOff ? 'bg-white text-zinc-950' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setScreenSharing((s) => !s)}
              aria-label="Toggle screen share"
              className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                screenSharing ? 'bg-indigo-600 text-white' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              <MonitorUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => void onEndCall(elapsedSec)}
              aria-label="End call"
              className="w-14 h-12 rounded-2xl bg-red-600 hover:bg-red-500 flex items-center justify-center"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
