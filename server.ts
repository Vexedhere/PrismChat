import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ClientInfo = {
  ws: WebSocket;
  uid: string;
  displayName: string;
  avatarUrl: string;
  lastActive: number;
};

type WsInbound =
  | { type: 'presence:join'; uid: string; displayName: string; avatarUrl: string }
  | { type: 'typing:update'; chatId: string; uid: string; displayName: string; isTyping: boolean }
  | { type: 'chat:signal'; chatId: string; action: string; senderUid: string }
  | {
      type: 'call:signal';
      callId: string;
      targetUid: string;
      callerUid: string;
      callerName: string;
      callerAvatar: string;
      mode: 'audio' | 'video';
      signalType: 'offer' | 'accept' | 'decline' | 'end';
    };

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: Date.now() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const clients = new Map<WebSocket, ClientInfo>();

  function broadcastPresence() {
    const uniqueUsers = new Map<string, { uid: string; displayName: string; avatarUrl: string; lastActive: number }>();
    for (const info of clients.values()) {
      if (info.uid) {
        uniqueUsers.set(info.uid, {
          uid: info.uid,
          displayName: info.displayName,
          avatarUrl: info.avatarUrl,
          lastActive: info.lastActive,
        });
      }
    }
    const payload = JSON.stringify({
      type: 'presence:list',
      users: Array.from(uniqueUsers.values()),
    });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  function broadcastAllExcept(sender: WebSocket, data: unknown) {
    const payload = JSON.stringify(data);
    for (const client of wss.clients) {
      if (client !== sender && client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  wss.on('connection', (ws) => {
    clients.set(ws, {
      ws,
      uid: '',
      displayName: '',
      avatarUrl: '',
      lastActive: Date.now(),
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as WsInbound;
        const current = clients.get(ws);
        if (!current) return;
        current.lastActive = Date.now();

        if (msg.type === 'presence:join') {
          current.uid = String(msg.uid || '').slice(0, 128);
          current.displayName = String(msg.displayName || '').slice(0, 60);
          current.avatarUrl = String(msg.avatarUrl || '').slice(0, 500);
          broadcastPresence();
          return;
        }

        if (msg.type === 'typing:update') {
          broadcastAllExcept(ws, {
            type: 'typing:update',
            chatId: msg.chatId,
            uid: msg.uid,
            displayName: msg.displayName,
            isTyping: Boolean(msg.isTyping),
          });
          return;
        }

        if (msg.type === 'chat:signal') {
          broadcastAllExcept(ws, {
            type: 'chat:signal',
            chatId: msg.chatId,
            action: msg.action,
            senderUid: msg.senderUid,
          });
          return;
        }

        if (msg.type === 'call:signal') {
          const payload = JSON.stringify(msg);
          for (const [sock, info] of clients.entries()) {
            if (sock !== ws && sock.readyState === WebSocket.OPEN) {
              if (!msg.targetUid || info.uid === msg.targetUid || info.uid === msg.callerUid) {
                sock.send(payload);
              }
            }
          }
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      broadcastPresence();
    });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Prism Chat server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
