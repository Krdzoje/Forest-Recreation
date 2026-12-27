import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MAX_ROOM_PLAYERS = 8;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface PlayerPoseState {
  id: string;
  name: string;
  isHost: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  moving: boolean;
  sprinting: boolean;
  crouching: boolean;
  swimming: boolean;
  grounded: boolean;
  swingActive: boolean;
  equippedTool: string | null;
  boneArmor: boolean;
}

interface SyncedStructure {
  id: string;
  type: string;
  x: number;
  y: number;
  z: number;
  rotation: number;
  lit?: boolean;
  fuel?: number;
}

interface ChatEntry {
  id: string;
  sender: string;
  text: string;
  ts: number;
}

interface RoomState {
  code: string;
  hostId: string;
  worldSeed: number;
  crashX: number;
  crashZ: number;
  day: number;
  timeOfDay: number;
  weather: string;
  players: Map<string, PlayerPoseState>;
  sockets: Map<string, WebSocket>;
  structures: SyncedStructure[];
  harvestedTreeIds: Set<string>;
  harvestedNodeIds: Set<string>;
  chat: ChatEntry[];
  createdAt: number;
  lastActivityAt: number;
}

interface ClientConnMeta {
  playerId: string;
  roomCode: string | null;
  msgWindowStart: number;
  msgCount: number;
}

const rooms = new Map<string, RoomState>();
const connMeta = new WeakMap<WebSocket, ClientConnMeta>();

let playerSeq = 0;
let chatSeq = 0;

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Survivor';
  const cleaned = raw.replace(/[^\w\s.\-']/g, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : 'Survivor';
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function finiteNum(raw: unknown, fallback: number, min = -1e6, max = 1e6): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, raw));
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 32; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `F${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: RoomState, payload: Record<string, unknown>, excludePlayerId?: string): void {
  const raw = JSON.stringify(payload);
  for (const [pid, ws] of room.sockets.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(raw);
    }
  }
}

function removePlayerFromCurrentRoom(ws: WebSocket): void {
  const meta = connMeta.get(ws);
  if (!meta || !meta.roomCode) return;

  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) return;

  room.players.delete(meta.playerId);
  room.sockets.delete(meta.playerId);
  room.lastActivityAt = Date.now();

  if (room.players.size === 0) {
    rooms.delete(room.code);
    return;
  }

  let newHostId = room.hostId;
  if (room.hostId === meta.playerId) {
    const firstNext = room.players.values().next().value as PlayerPoseState | undefined;
    if (firstNext) {
      firstNext.isHost = true;
      room.hostId = firstNext.id;
      newHostId = firstNext.id;
    }
  }

  broadcastRoom(room, {
    type: 'room:player_left',
    playerId: meta.playerId,
    hostId: newHostId,
    playerCount: room.players.size,
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = sanitizeRoomCode(req.params.code);
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ ok: false, exists: false });
      return;
    }
    res.json({
      ok: true,
      exists: true,
      code: room.code,
      playerCount: room.players.size,
      maxPlayers: MAX_ROOM_PLAYERS,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 32 * 1024,
  });

  // Periodic stale room & socket cleanup
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      for (const [pid, sock] of room.sockets.entries()) {
        if (sock.readyState !== WebSocket.OPEN) {
          room.sockets.delete(pid);
          room.players.delete(pid);
        }
      }
      if (room.players.size === 0 || now - room.lastActivityAt > 30 * 60 * 1000) {
        rooms.delete(code);
      }
    }
  }, 60_000);
  cleanupTimer.unref();

  wss.on('connection', (ws) => {
    const playerId = `p_${++playerSeq}_${Math.random().toString(36).slice(2, 6)}`;
    connMeta.set(ws, {
      playerId,
      roomCode: null,
      msgWindowStart: Date.now(),
      msgCount: 0,
    });

    sendJson(ws, { type: 'welcome', playerId, maxPlayers: MAX_ROOM_PLAYERS });

    ws.on('message', (data) => {
      const meta = connMeta.get(ws);
      if (!meta) return;

      const now = Date.now();
      if (now - meta.msgWindowStart > 1000) {
        meta.msgWindowStart = now;
        meta.msgCount = 0;
      }
      meta.msgCount++;
      if (meta.msgCount > 65) return;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(data.toString()) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'room:create') {
        removePlayerFromCurrentRoom(ws);

        const code = generateRoomCode();
        const playerName = sanitizeName(msg.playerName);
        const worldSeed = finiteNum(msg.worldSeed, 133742, 1, 2147483647) >>> 0;
        const crashX = finiteNum(msg.crashX, -18, -500, 500);
        const crashZ = finiteNum(msg.crashZ, 22, -500, 500);
        const day = Math.max(1, Math.floor(finiteNum(msg.day, 1, 1, 9999)));
        const timeOfDay = finiteNum(msg.timeOfDay, 9.0, 0, 24);
        const weather = typeof msg.weather === 'string' ? msg.weather.slice(0, 20) : 'sunny';

        const initialStructures: SyncedStructure[] = Array.isArray(msg.structures)
          ? msg.structures.slice(0, 400).flatMap((raw) => {
              if (!raw || typeof raw !== 'object') return [];
              const r = raw as Record<string, unknown>;
              if (typeof r.id !== 'string' || typeof r.type !== 'string') return [];
              return [
                {
                  id: r.id.slice(0, 80),
                  type: r.type.slice(0, 32),
                  x: finiteNum(r.x, 0, -5000, 5000),
                  y: finiteNum(r.y, 0, -200, 500),
                  z: finiteNum(r.z, 0, -5000, 5000),
                  rotation: finiteNum(r.rotation, 0, -100, 100),
                  lit: Boolean(r.lit),
                  fuel: finiteNum(r.fuel, 45, 0, 100),
                },
              ];
            })
          : [];

        const harvestedTreeIds = new Set<string>(
          Array.isArray(msg.harvestedTreeIds)
            ? msg.harvestedTreeIds.filter((v): v is string => typeof v === 'string').slice(0, 2000)
            : [],
        );
        const harvestedNodeIds = new Set<string>(
          Array.isArray(msg.harvestedNodeIds)
            ? msg.harvestedNodeIds.filter((v): v is string => typeof v === 'string').slice(0, 3000)
            : [],
        );

        const selfPose: PlayerPoseState = {
          id: meta.playerId,
          name: playerName,
          isHost: true,
          x: finiteNum(msg.x, 0, -10000, 10000),
          y: finiteNum(msg.y, 2, -200, 500),
          z: finiteNum(msg.z, 0, -10000, 10000),
          yaw: finiteNum(msg.yaw, 0, -100, 100),
          pitch: 0,
          moving: false,
          sprinting: false,
          crouching: false,
          swimming: false,
          grounded: true,
          swingActive: false,
          equippedTool: null,
          boneArmor: Boolean(msg.boneArmor),
        };

        const room: RoomState = {
          code,
          hostId: meta.playerId,
          worldSeed,
          crashX,
          crashZ,
          day,
          timeOfDay,
          weather,
          players: new Map([[meta.playerId, selfPose]]),
          sockets: new Map([[meta.playerId, ws]]),
          structures: initialStructures,
          harvestedTreeIds,
          harvestedNodeIds,
          chat: [
            {
              id: `sys_${++chatSeq}`,
              sender: 'Forest Net',
              text: `${playerName} hosted room ${code}.`,
              ts: now,
            },
          ],
          createdAt: now,
          lastActivityAt: now,
        };
        rooms.set(code, room);
        meta.roomCode = code;

        sendJson(ws, {
          type: 'room:joined',
          playerId: meta.playerId,
          code,
          isHost: true,
          maxPlayers: MAX_ROOM_PLAYERS,
          worldSeed: room.worldSeed,
          crashX: room.crashX,
          crashZ: room.crashZ,
          day: room.day,
          timeOfDay: room.timeOfDay,
          weather: room.weather,
          players: Array.from(room.players.values()),
          structures: room.structures,
          harvestedTreeIds: Array.from(room.harvestedTreeIds),
          harvestedNodeIds: Array.from(room.harvestedNodeIds),
          chat: room.chat,
        });
        return;
      }

      if (msg.type === 'room:join') {
        const code = sanitizeRoomCode(msg.code);
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room "${code || '???'}" was not found.` });
          return;
        }
        if (room.players.size >= MAX_ROOM_PLAYERS) {
          sendJson(ws, { type: 'room:error', message: `Room ${code} is full (${MAX_ROOM_PLAYERS}/${MAX_ROOM_PLAYERS}).` });
          return;
        }

        removePlayerFromCurrentRoom(ws);

        const playerName = sanitizeName(msg.playerName);
        const joinPose: PlayerPoseState = {
          id: meta.playerId,
          name: playerName,
          isHost: false,
          x: room.crashX - 7,
          y: 2.5,
          z: room.crashZ + 7,
          yaw: 0,
          pitch: 0,
          moving: false,
          sprinting: false,
          crouching: false,
          swimming: false,
          grounded: true,
          swingActive: false,
          equippedTool: null,
          boneArmor: false,
        };
        room.players.set(meta.playerId, joinPose);
        room.sockets.set(meta.playerId, ws);
        room.lastActivityAt = now;
        meta.roomCode = code;

        const sysChat: ChatEntry = {
          id: `sys_${++chatSeq}`,
          sender: 'Forest Net',
          text: `${playerName} joined the expedition.`,
          ts: now,
        };
        room.chat = [...room.chat.slice(-39), sysChat];

        sendJson(ws, {
          type: 'room:joined',
          playerId: meta.playerId,
          code: room.code,
          isHost: false,
          maxPlayers: MAX_ROOM_PLAYERS,
          worldSeed: room.worldSeed,
          crashX: room.crashX,
          crashZ: room.crashZ,
          day: room.day,
          timeOfDay: room.timeOfDay,
          weather: room.weather,
          players: Array.from(room.players.values()),
          structures: room.structures,
          harvestedTreeIds: Array.from(room.harvestedTreeIds),
          harvestedNodeIds: Array.from(room.harvestedNodeIds),
          chat: room.chat,
        });

        broadcastRoom(
          room,
          {
            type: 'room:player_joined',
            player: joinPose,
            playerCount: room.players.size,
            chatEntry: sysChat,
          },
          meta.playerId,
        );
        return;
      }

      if (msg.type === 'room:leave') {
        removePlayerFromCurrentRoom(ws);
        sendJson(ws, { type: 'room:left' });
        return;
      }

      if (!meta.roomCode) return;
      const room = rooms.get(meta.roomCode);
      if (!room) {
        meta.roomCode = null;
        return;
      }
      room.lastActivityAt = now;

      if (msg.type === 'player:state') {
        const pose = room.players.get(meta.playerId);
        if (!pose) return;
        pose.x = finiteNum(msg.x, pose.x, -20000, 20000);
        pose.y = finiteNum(msg.y, pose.y, -200, 600);
        pose.z = finiteNum(msg.z, pose.z, -20000, 20000);
        pose.yaw = finiteNum(msg.yaw, pose.yaw, -100, 100);
        pose.pitch = finiteNum(msg.pitch, pose.pitch, -3.2, 3.2);
        pose.moving = Boolean(msg.moving);
        pose.sprinting = Boolean(msg.sprinting);
        pose.crouching = Boolean(msg.crouching);
        pose.swimming = Boolean(msg.swimming);
        pose.grounded = Boolean(msg.grounded);
        pose.swingActive = Boolean(msg.swingActive);
        pose.equippedTool = typeof msg.equippedTool === 'string' ? msg.equippedTool.slice(0, 32) : null;
        pose.boneArmor = Boolean(msg.boneArmor);

        broadcastRoom(room, { type: 'player:state', player: pose }, meta.playerId);
        return;
      }

      if (msg.type === 'world:structure:place') {
        const raw = msg.structure as Record<string, unknown> | undefined;
        if (!raw || typeof raw.id !== 'string' || typeof raw.type !== 'string') return;
        const st: SyncedStructure = {
          id: raw.id.slice(0, 80),
          type: raw.type.slice(0, 32),
          x: finiteNum(raw.x, 0, -20000, 20000),
          y: finiteNum(raw.y, 0, -200, 600),
          z: finiteNum(raw.z, 0, -20000, 20000),
          rotation: finiteNum(raw.rotation, 0, -100, 100),
          lit: Boolean(raw.lit),
          fuel: finiteNum(raw.fuel, 45, 0, 100),
        };
        if (room.structures.length < 400 && !room.structures.some((s) => s.id === st.id)) {
          room.structures.push(st);
          broadcastRoom(room, { type: 'world:structure:place', structure: st }, meta.playerId);
        }
        return;
      }

      if (msg.type === 'world:structure:update') {
        if (typeof msg.id !== 'string') return;
        const st = room.structures.find((s) => s.id === msg.id);
        if (st) {
          if (typeof msg.lit === 'boolean') st.lit = msg.lit;
          if (typeof msg.fuel === 'number') st.fuel = finiteNum(msg.fuel, st.fuel ?? 45, 0, 100);
          broadcastRoom(
            room,
            { type: 'world:structure:update', id: st.id, lit: st.lit, fuel: st.fuel },
            meta.playerId,
          );
        }
        return;
      }

      if (msg.type === 'world:tree:harvest') {
        if (typeof msg.treeId !== 'string') return;
        const treeId = msg.treeId.slice(0, 80);
        if (room.harvestedTreeIds.size < 2000 && !room.harvestedTreeIds.has(treeId)) {
          room.harvestedTreeIds.add(treeId);
          broadcastRoom(room, { type: 'world:tree:harvest', treeId }, meta.playerId);
        }
        return;
      }

      if (msg.type === 'world:node:harvest') {
        if (typeof msg.nodeId !== 'string') return;
        const nodeId = msg.nodeId.slice(0, 80);
        if (room.harvestedNodeIds.size < 3000 && !room.harvestedNodeIds.has(nodeId)) {
          room.harvestedNodeIds.add(nodeId);
          broadcastRoom(room, { type: 'world:node:harvest', nodeId }, meta.playerId);
        }
        return;
      }

      if (msg.type === 'world:time') {
        if (room.hostId !== meta.playerId) return;
        room.day = Math.max(1, Math.floor(finiteNum(msg.day, room.day, 1, 9999)));
        room.timeOfDay = finiteNum(msg.timeOfDay, room.timeOfDay, 0, 24);
        if (typeof msg.weather === 'string') room.weather = msg.weather.slice(0, 20);
        broadcastRoom(
          room,
          { type: 'world:time', day: room.day, timeOfDay: room.timeOfDay, weather: room.weather },
          meta.playerId,
        );
        return;
      }

      if (msg.type === 'chat:send') {
        if (typeof msg.text !== 'string') return;
        const text = msg.text.replace(/\s+/g, ' ').trim().slice(0, 160);
        if (!text) return;
        const player = room.players.get(meta.playerId);
        const entry: ChatEntry = {
          id: `msg_${++chatSeq}`,
          sender: player?.name || 'Survivor',
          text,
          ts: now,
        };
        room.chat = [...room.chat.slice(-39), entry];
        broadcastRoom(room, { type: 'chat:message', entry });
      }
    });

    ws.on('close', () => {
      removePlayerFromCurrentRoom(ws);
    });
    ws.on('error', () => {
      removePlayerFromCurrentRoom(ws);
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Forest Recreation] Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Forest Recreation] Failed to start server:', err);
  process.exit(1);
});
