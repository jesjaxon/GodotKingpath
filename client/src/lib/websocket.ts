
export class GameWebSocket {
  private ws: WebSocket | null = null;
  private listeners: Map<string, Set<Function>> = new Map();
  private reconnectTimeout: NodeJS.Timeout | null = null;
  private heartbeatTimeout: NodeJS.Timeout | null = null;
  private visibilityHandlerAdded: boolean = false;

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  private resetHeartbeat() {
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
    }
    // If we don't receive any message in 5 minutes, assume connection is dead (very long timeout for international connections)
    this.heartbeatTimeout = setTimeout(() => {
      console.log('No heartbeat received, reconnecting...');
      this.ws?.close();
    }, 300000);
  }

  private setupVisibilityHandler() {
    if (this.visibilityHandlerAdded || typeof document === 'undefined') {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        console.log('App became visible, checking connection...');
        // Wait a bit for the network to stabilize after app switch
        setTimeout(() => {
          if (!this.isConnected()) {
            console.log('Connection lost, reconnecting...');
            this.connect();
          }
        }, 500);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    this.visibilityHandlerAdded = true;
  }

  connect() {
    // Set up visibility handler once
    this.setupVisibilityHandler();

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
          console.error('WebSocket connection timeout after 60 seconds');
          this.ws.close();
        }
      }, 60000); // 60 second timeout for slow connections
      
      this.ws.onopen = () => {
        clearTimeout(connectionTimeout);
        console.log('WebSocket connected successfully');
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
      this.emit('disconnected');
      
      // Auto-reconnect on abnormal closure with longer delay for international connections
      // Code 1006 means abnormal closure, 1005 means no status received
      // Don't reconnect if connection was manually closed (code 1000)
      if ((event.code === 1006 || event.code === 1005) && !this.reconnectTimeout && event.code !== 1000) {
        console.log('Reconnecting in 3 seconds...');
        this.reconnectTimeout = setTimeout(() => {
          this.reconnectTimeout = null;
          this.connect();
        }, 3000);
      }
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      console.error('WebSocket URL was:', wsUrl);
      console.error('WebSocket readyState:', this.ws?.readyState);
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
