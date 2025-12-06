export class GameWebSocket {
  private ws: WebSocket | null = null;
  private listeners: Map<string, Set<Function>> = new Map();
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private heartbeatTimeout: NodeJS.Timeout | null = null;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 10; // Set a maximum number of reconnect attempts

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private resetHeartbeat() {
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
    }
    // If we don't receive any message in 3 minutes, assume connection is dead (very long timeout for international connections)
    this.heartbeatTimeout = setTimeout(() => {
      console.log('No heartbeat received, reconnecting...');
      this.ws?.close();
    }, 180000);
  }

  connect() {
    // Don't create multiple connections
    if (this.ws && (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN)) {
      console.log('WebSocket already connected or connecting');
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/game-ws`;

    console.log('Connecting to WebSocket:', wsUrl);
    console.log('Current protocol:', window.location.protocol);
    console.log('Current host:', window.location.host);
    console.log('Browser:', navigator.userAgent);

    try {
      this.ws = new WebSocket(wsUrl);

      // Add connection timeout for very slow connections
      const connectionTimeout = setTimeout(() => {
        if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
          console.error('WebSocket connection timeout after 30 seconds');
          this.ws.close();
        }
      }, 30000); // 30 second timeout

      this.ws.onopen = () => {
        clearTimeout(connectionTimeout);
        console.log('WebSocket connected successfully');
        this.reconnectAttempts = 0; // Reset on successful connection
        if (this.reconnectTimeout) {
          clearTimeout(this.reconnectTimeout);
          this.reconnectTimeout = null;
        }
        this.resetHeartbeat();
        this.emit('connected');
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      this.emit('error', { message: 'Failed to create WebSocket connection' });
      return;
    }

    this.ws.onmessage = (event) => {
      this.resetHeartbeat(); // Reset heartbeat on any message
      try {
        const message = JSON.parse(event.data);
        console.log('WebSocket received:', message.type);
        this.emit(message.type, message);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    this.ws.onclose = (event) => {
      console.log('WebSocket disconnected, code:', event.code, 'clean:', event.wasClean);
      console.log('Close reason:', event.reason);
      if (this.heartbeatTimeout) {
        clearTimeout(this.heartbeatTimeout);
      }
      this.emit('disconnected');

      // Exponential backoff: 2^attempts * 1000ms, max 60 seconds
      this.reconnectAttempts++;
      if (this.reconnectAttempts > this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached. Please refresh the page.');
        this.emit('error', { message: 'Connection lost. Please refresh the page.' });
        return;
      }

      const backoffDelay = Math.min(Math.pow(2, this.reconnectAttempts) * 1000, 60000);
      console.log(`Reconnecting in ${backoffDelay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
      }
      this.reconnectTimeout = setTimeout(() => {
        console.log('Reconnecting...');
        this.connect();
      }, backoffDelay);
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      console.log('WebSocket URL was:', wsUrl);
      console.log('WebSocket readyState:', this.ws?.readyState);
      console.log('Error type:', error.type);
      console.log('Error target:', error.target);
      this.emit('error', { message: 'WebSocket connection error' });
    };
  }

  disconnect() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  send(type: string, data: any = {}) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, ...data }));
    }
  }

  on(event: string, callback: Function) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);
  }

  off(event: string, callback: Function) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(callback);
    }
  }

  private emit(event: string, data?: any) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(callback => callback(data));
    }
  }
}

export const gameWebSocket = new GameWebSocket();