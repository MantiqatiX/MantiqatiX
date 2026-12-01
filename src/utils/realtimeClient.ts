export interface RealtimeEnvelope {
  eventType: string;
  timestamp: string;
  room?: string;
  payload: any;
}

export type RealtimeConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'sse_fallback';

type EventHandler = (event: RealtimeEnvelope) => void;
type StatusHandler = (status: RealtimeConnectionStatus, onlineCount: number) => void;

class PlatformRealtimeClient {
  private ws: WebSocket | null = null;
  private sse: EventSource | null = null;
  private listeners = new Set<EventHandler>();
  private statusListeners = new Set<StatusHandler>();
  private joinedRooms = new Set<string>(['global']);
  private status: RealtimeConnectionStatus = 'connecting';
  private onlineCount = 1;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private started = false;

  public start() {
    if (typeof window === 'undefined') return;
    if (this.started) return;
    this.started = true;
    this.connectWebSocket();
  }

  public subscribe(handler: EventHandler): () => void {
    this.start();
    this.listeners.add(handler);
    return () => {
      this.listeners.delete(handler);
    };
  }

  public subscribeStatus(handler: StatusHandler): () => void {
    this.start();
    this.statusListeners.add(handler);
    handler(this.status, this.onlineCount);
    return () => {
      this.statusListeners.delete(handler);
    };
  }

  public joinRoom(roomId: string) {
    if (!roomId) return;
    this.joinedRooms.add(roomId);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'join_room', room: roomId }));
    }
  }

  public leaveRoom(roomId: string) {
    if (!roomId || roomId === 'global') return;
    this.joinedRooms.delete(roomId);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'leave_room', room: roomId }));
    }
  }

  public getStatus(): { status: RealtimeConnectionStatus; onlineCount: number } {
    return { status: this.status, onlineCount: this.onlineCount };
  }

  public getOnlineCount(): number {
    return this.onlineCount;
  }

  private setStatus(next: RealtimeConnectionStatus, onlineCount?: number) {
    this.status = next;
    if (typeof onlineCount === 'number' && onlineCount >= 0) {
      this.onlineCount = onlineCount;
    }
    this.statusListeners.forEach((fn) => fn(this.status, this.onlineCount));
  }

  private dispatch(envelope: RealtimeEnvelope) {
    if (
      envelope.eventType === 'connected' ||
      envelope.eventType === 'presence:updated' ||
      envelope.eventType === 'pong'
    ) {
      const count = Number(
        envelope.payload?.onlineCount ??
          envelope.payload?.onlineClients ??
          envelope.payload?.activeClients
      );
      if (Number.isFinite(count) && count >= 1) {
        this.setStatus(this.status, count);
      }
    }
    this.listeners.forEach((fn) => {
      try {
        fn(envelope);
      } catch {
        // isolate subscriber errors
      }
    });
  }

  private connectWebSocket() {
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') {
      this.connectSseFallback();
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/realtime`;

    try {
      this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');
      const socket = new WebSocket(wsUrl);
      this.ws = socket;

      socket.onopen = () => {
        this.reconnectAttempts = 0;
        this.closeSseFallback();
        this.setStatus('connected');
        // Re-join all active rooms on connect/reconnect
        this.joinedRooms.forEach((room) => {
          try {
            socket.send(JSON.stringify({ type: 'join_room', room }));
          } catch {
            // ignore
          }
        });
        if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            try {
              socket.send(JSON.stringify({ type: 'ping' }));
            } catch {
              // ignore
            }
          }
        }, 25000);
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data || '{}'));
          if (parsed && typeof parsed.eventType === 'string') {
            this.dispatch(parsed as RealtimeEnvelope);
          }
        } catch {
          // ignore non-JSON frames
        }
      };

      socket.onclose = () => {
        if (this.heartbeatTimer) {
          clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = null;
        }
        this.ws = null;
        this.scheduleReconnect();
      };

      socket.onerror = () => {
        // onclose will handle reconnect / fallback
      };
    } catch {
      this.connectSseFallback();
    }
  }

  private scheduleReconnect() {
    this.reconnectAttempts += 1;
    if (this.reconnectAttempts >= 3 && !this.sse) {
      this.connectSseFallback();
    } else {
      this.setStatus('reconnecting');
    }
    const delayMs = Math.min(15000, 1000 * Math.pow(1.6, Math.min(this.reconnectAttempts, 6)));
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.connectWebSocket();
    }, delayMs);
  }

  private connectSseFallback() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined' || this.sse) return;
    try {
      const es = new EventSource('/api/realtime/stream');
      this.sse = es;
      es.onopen = () => {
        this.setStatus('sse_fallback');
      };
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed && typeof parsed.eventType === 'string') {
            this.dispatch(parsed as RealtimeEnvelope);
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore
    }
  }

  private closeSseFallback() {
    if (this.sse) {
      this.sse.close();
      this.sse = null;
    }
  }
}

export const realtimeClient = new PlatformRealtimeClient();
