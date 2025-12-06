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
    // If we don't receive any message in 90 seconds, assume connection is dead
    this.heartbeatTimeout = setTimeout(() => {
      console.log('No heartbeat received, reconnecting...');
      this.ws?.close();
    }, 90000);
  }

  connect() {
    const timestamp = new Date().toISOString();
    
    // Clean up existing connection first
    if (this.ws) {
      if (this.ws.readyState === WebSocket.CONNECTING || this.ws.readyState === WebSocket.OPEN) {
        console.log(`[${timestamp}] ⚠️ WebSocket already connected or connecting (state: ${this.ws.readyState})`);
        return;
      }
      // Clean up old connection
      this.ws = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/game-ws`;

    console.log(`\n[${timestamp}] 🔌 CONNECTING TO WEBSOCKET`);
    console.log(`  URL: ${wsUrl}`);
    console.log(`  Protocol: ${window.location.protocol}`);
    console.log(`  Host: ${window.location.host}`);
    console.log(`  Browser: ${navigator.userAgent}`);
    console.log('================================');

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
        const timestamp = new Date().toISOString();
        clearTimeout(connectionTimeout);
        console.log(`\n[${timestamp}] ✅ WEBSOCKET CONNECTED`);
        console.log(`  Ready state: ${this.ws?.readyState}`);
        console.log('================================');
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
      const timestamp = new Date().toISOString();
      this.resetHeartbeat(); // Reset heartbeat on any message
      try {
        const message = JSON.parse(event.data);
        
        // Handle ping/pong internally without logging
        if (message.type === 'ping') {
          this.ws?.send(JSON.stringify({ type: 'pong' }));
          return;
        }
        if (message.type === 'pong') {
          return; // Just reset heartbeat, already done above
        }
        
        console.log(`[${timestamp}] 📩 WS received: ${message.type}`, message);
        this.emit(message.type, message);
      } catch (error) {
        console.error(`[${timestamp}] ❌ Failed to parse WebSocket message:`, error);
        console.error('  Raw data:', event.data);
      }
    };

    this.ws.onclose = (event) => {
      const timestamp = new Date().toISOString();
      console.log(`\n[${timestamp}] ❌ WEBSOCKET DISCONNECTED`);
      console.log(`  Code: ${event.code}`);
      console.log(`  Clean: ${event.wasClean}`);
      console.log(`  Reason: ${event.reason || 'None'}`);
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
      const timestamp = new Date().toISOString();
      console.error(`\n[${timestamp}] ❌ WEBSOCKET ERROR`);
      console.error(`  URL: ${wsUrl}`);
      console.error(`  ReadyState: ${this.ws?.readyState}`);
      console.error(`  Error type: ${error.type}`);
      console.error(`  Error:`, error);
      console.error('================================');
      this.emit('error', { message: 'WebSocket connection error' });
    };
  }

  disconnect() {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] 🔌 Disconnecting WebSocket...`);
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = null;
    }
    if (this.ws) {
      // Remove all event listeners to prevent memory leaks
      this.ws.onopen = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.onmessage = null;
      
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        this.ws.close();
      }
      this.ws = null;
      console.log('  ✅ WebSocket closed');
    }
  }

  send(type: string, data: any = {}) {
    const timestamp = new Date().toISOString();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      console.log(`[${timestamp}] 📤 Sending: ${type}`, data);
      this.ws.send(JSON.stringify({ type, ...data }));
    } else {
      console.warn(`[${timestamp}] ⚠️ Cannot send ${type} - WebSocket not open (state: ${this.ws?.readyState || 'null'})`);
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