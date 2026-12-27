import type { ActiveWeather, EquippedTool, PlacedStructure } from './types';

export interface RemotePlayerState {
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
  equippedTool: EquippedTool;
  boneArmor: boolean;
}

export interface MultiplayerChatMessage {
  id: string;
  sender: string;
  text: string;
  ts: number;
}

export interface RoomJoinedPayload {
  playerId: string;
  code: string;
  isHost: boolean;
  maxPlayers: number;
  worldSeed: number;
  crashX: number;
  crashZ: number;
  day: number;
  timeOfDay: number;
  weather: ActiveWeather;
  players: RemotePlayerState[];
  structures: PlacedStructure[];
  harvestedTreeIds: string[];
  harvestedNodeIds: string[];
  chat: MultiplayerChatMessage[];
}

export interface MultiplayerCallbacks {
  onJoined: (payload: RoomJoinedPayload) => void;
  onError: (message: string) => void;
  onLeft: () => void;
  onPlayerJoined: (player: RemotePlayerState, playerCount: number, chatEntry?: MultiplayerChatMessage) => void;
  onPlayerLeft: (playerId: string, hostId: string, playerCount: number) => void;
  onPlayerState: (player: RemotePlayerState) => void;
  onStructurePlaced: (structure: PlacedStructure) => void;
  onStructureUpdated: (id: string, lit: boolean, fuel: number) => void;
  onTreeHarvested: (treeId: string) => void;
  onNodeHarvested: (nodeId: string) => void;
  onTimeSynced: (day: number, timeOfDay: number, weather: ActiveWeather) => void;
  onChatMessage: (entry: MultiplayerChatMessage) => void;
}

export function getInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set('room', roomCode);
  return url.toString();
}

export function getRoomCodeFromUrl(): string | null {
  try {
    const raw = new URLSearchParams(window.location.search).get('room');
    if (!raw) return null;
    const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    return clean.length === 6 ? clean : null;
  } catch {
    return null;
  }
}

export function clearRoomCodeFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // ignore URL update issues
  }
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private localPlayerId = '';
  private roomCode: string | null = null;
  private isHost = false;
  private maxPlayers = 8;
  private pendingAction: (() => void) | null = null;
  private lastPoseSentAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN && this.roomCode !== null;
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public getLocalPlayerId(): string {
    return this.localPlayerId;
  }

  public getIsHost(): boolean {
    return this.isHost;
  }

  public getMaxPlayers(): number {
    return this.maxPlayers;
  }

  private ensureSocket(onOpenAction: () => void): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      onOpenAction();
      return;
    }
    this.pendingAction = onOpenAction;
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      const act = this.pendingAction;
      this.pendingAction = null;
      act?.();
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'welcome': {
          if (typeof msg.playerId === 'string') this.localPlayerId = msg.playerId;
          if (typeof msg.maxPlayers === 'number') this.maxPlayers = msg.maxPlayers;
          break;
        }
        case 'room:joined': {
          this.localPlayerId = String(msg.playerId || this.localPlayerId);
          this.roomCode = String(msg.code || '');
          this.isHost = Boolean(msg.isHost);
          this.maxPlayers = typeof msg.maxPlayers === 'number' ? msg.maxPlayers : 8;
          this.callbacks.onJoined({
            playerId: this.localPlayerId,
            code: this.roomCode,
            isHost: this.isHost,
            maxPlayers: this.maxPlayers,
            worldSeed: Number(msg.worldSeed || 133742),
            crashX: Number(msg.crashX ?? -18),
            crashZ: Number(msg.crashZ ?? 22),
            day: Number(msg.day || 1),
            timeOfDay: Number(msg.timeOfDay ?? 9),
            weather: (msg.weather as ActiveWeather) || 'sunny',
            players: Array.isArray(msg.players) ? (msg.players as RemotePlayerState[]) : [],
            structures: Array.isArray(msg.structures) ? (msg.structures as PlacedStructure[]) : [],
            harvestedTreeIds: Array.isArray(msg.harvestedTreeIds) ? (msg.harvestedTreeIds as string[]) : [],
            harvestedNodeIds: Array.isArray(msg.harvestedNodeIds) ? (msg.harvestedNodeIds as string[]) : [],
            chat: Array.isArray(msg.chat) ? (msg.chat as MultiplayerChatMessage[]) : [],
          });
          break;
        }
        case 'room:error': {
          this.callbacks.onError(String(msg.message || 'Multiplayer connection error.'));
          break;
        }
        case 'room:left': {
          this.roomCode = null;
          this.isHost = false;
          this.callbacks.onLeft();
          break;
        }
        case 'room:player_joined': {
          if (msg.player && typeof msg.player === 'object') {
            this.callbacks.onPlayerJoined(
              msg.player as RemotePlayerState,
              Number(msg.playerCount || 1),
              msg.chatEntry as MultiplayerChatMessage | undefined,
            );
          }
          break;
        }
        case 'room:player_left': {
          const hostId = String(msg.hostId || '');
          if (hostId && hostId === this.localPlayerId) {
            this.isHost = true;
          }
          this.callbacks.onPlayerLeft(String(msg.playerId || ''), hostId, Number(msg.playerCount || 1));
          break;
        }
        case 'player:state': {
          if (msg.player && typeof msg.player === 'object') {
            this.callbacks.onPlayerState(msg.player as RemotePlayerState);
          }
          break;
        }
        case 'world:structure:place': {
          if (msg.structure && typeof msg.structure === 'object') {
            this.callbacks.onStructurePlaced(msg.structure as PlacedStructure);
          }
          break;
        }
        case 'world:structure:update': {
          if (typeof msg.id === 'string') {
            this.callbacks.onStructureUpdated(msg.id, Boolean(msg.lit), Number(msg.fuel ?? 45));
          }
          break;
        }
        case 'world:tree:harvest': {
          if (typeof msg.treeId === 'string') {
            this.callbacks.onTreeHarvested(msg.treeId);
          }
          break;
        }
        case 'world:node:harvest': {
          if (typeof msg.nodeId === 'string') {
            this.callbacks.onNodeHarvested(msg.nodeId);
          }
          break;
        }
        case 'world:time': {
          this.callbacks.onTimeSynced(
            Number(msg.day || 1),
            Number(msg.timeOfDay ?? 9),
            (msg.weather as ActiveWeather) || 'sunny',
          );
          break;
        }
        case 'chat:message': {
          if (msg.entry && typeof msg.entry === 'object') {
            this.callbacks.onChatMessage(msg.entry as MultiplayerChatMessage);
          }
          break;
        }
      }
    };

    ws.onerror = () => {
      this.callbacks.onError('Could not connect to multiplayer server.');
    };

    ws.onclose = () => {
      const wasInRoom = this.roomCode !== null;
      this.ws = null;
      this.roomCode = null;
      this.isHost = false;
      this.pendingAction = null;
      if (wasInRoom) {
        this.callbacks.onLeft();
      }
    };
  }

  public createRoom(params: {
    playerName: string;
    worldSeed: number;
    crashX: number;
    crashZ: number;
    day: number;
    timeOfDay: number;
    weather: ActiveWeather;
    structures: PlacedStructure[];
    harvestedTreeIds: string[];
    harvestedNodeIds: string[];
    x: number;
    y: number;
    z: number;
    yaw: number;
    boneArmor: boolean;
  }): void {
    this.ensureSocket(() => {
      this.send({ type: 'room:create', ...params });
    });
  }

  public joinRoom(code: string, playerName: string): void {
    this.ensureSocket(() => {
      this.send({ type: 'room:join', code, playerName });
    });
  }

  public leaveRoom(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.roomCode) {
      this.send({ type: 'room:leave' });
    }
    this.roomCode = null;
    this.isHost = false;
  }

  public sendPlayerState(state: Omit<RemotePlayerState, 'id' | 'name' | 'isHost'>): void {
    if (!this.isConnected()) return;
    const now = performance.now();
    if (now - this.lastPoseSentAt < 55) return; // ~18Hz smooth updates
    this.lastPoseSentAt = now;
    this.send({ type: 'player:state', ...state });
  }

  public sendStructurePlaced(structure: PlacedStructure): void {
    if (!this.isConnected()) return;
    this.send({ type: 'world:structure:place', structure });
  }

  public sendStructureUpdated(id: string, lit: boolean, fuel: number): void {
    if (!this.isConnected()) return;
    this.send({ type: 'world:structure:update', id, lit, fuel });
  }

  public sendTreeHarvested(treeId: string): void {
    if (!this.isConnected()) return;
    this.send({ type: 'world:tree:harvest', treeId });
  }

  public sendNodeHarvested(nodeId: string): void {
    if (!this.isConnected()) return;
    this.send({ type: 'world:node:harvest', nodeId });
  }

  public sendTimeSync(day: number, timeOfDay: number, weather: ActiveWeather): void {
    if (!this.isConnected() || !this.isHost) return;
    this.send({ type: 'world:time', day, timeOfDay, weather });
  }

  public sendChat(text: string): void {
    if (!this.isConnected()) return;
    this.send({ type: 'chat:send', text });
  }

  private send(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public dispose(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore close error
      }
      this.ws = null;
    }
    this.roomCode = null;
    this.isHost = false;
  }
}
