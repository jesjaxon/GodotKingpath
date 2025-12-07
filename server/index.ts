
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { gameRoomManager, INSTANCE_ID } from "./game-rooms";

interface WebSocketMessage {
  type: string;
  [key: string]: any;
}

const app = express();
const httpServer = createServer(app);

// Create WebSocket server with proper configuration for global access
const wss = new WebSocketServer({ 
  server: httpServer,
  path: '/game-ws',
  clientTracking: true,
  perMessageDeflate: false,
  maxPayload: 100 * 1024 * 1024,
  skipUTF8Validation: true,
  verifyClient: (info: { origin?: string; req: { headers: Record<string, unknown> } }) => {
    console.log('WebSocket connection attempt from:', info.origin || 'unknown origin');
    return true;
  }
});

// Handle WebSocket connections
wss.on('connection', (ws: WebSocket, req) => {
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const userAgent = req.headers['user-agent'];
  const origin = req.headers['origin'];
  const timestamp = new Date().toISOString();
  
  console.log(`\n=== [${timestamp}] NEW WEBSOCKET CONNECTION ===`);
  console.log(`Client IP: ${clientIp}`);
  console.log(`User-Agent: ${userAgent}`);
  console.log(`Origin: ${origin}`);
  console.log(`Socket ID: ${ws.url || 'N/A'}`);
  console.log(`Active connections: ${wss.clients.size}`);
  console.log('============================================\n');

  // Setup heartbeat to keep connection alive - send ping message every 30 seconds
  let heartbeat: NodeJS.Timeout | null = null;
  heartbeat = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'ping' }));
    } else {
      if (heartbeat) clearInterval(heartbeat);
    }
  }, 30000); // 30 seconds

  ws.on('message', async (data: Buffer) => {
    const timestamp = new Date().toISOString();
    try {
      const message: WebSocketMessage = JSON.parse(data.toString());
      console.log(`\n[${timestamp}] WS Message: ${message.type}`);

      switch (message.type) {
        case 'create_room': {
          console.log('\n=== CREATE ROOM REQUEST ===');
          console.log(`Timestamp: ${timestamp}`);
          console.log(`Client IP: ${clientIp}`);
          console.log(`Active WS connections: ${wss.clients.size}`);
          
          const roomId = await gameRoomManager.createRoom(ws);
          console.log(`✅ Room created: ${roomId}`);
          ws.send(JSON.stringify({ 
            type: 'room_created', 
            roomId 
          }));
          console.log(`📤 Sent room_created confirmation`);
          console.log('=========================\n');
          break;
        }

        case 'join_room': {
          const { roomId } = message;
          console.log('\n=== JOIN ROOM ATTEMPT ===');
          console.log(`Timestamp: ${timestamp}`);
          console.log(`Requested room ID: ${roomId}`);
          console.log(`Client IP: ${clientIp}`);
          console.log(`WebSocket ready state: ${ws.readyState}`);
          console.log(`Active WS connections: ${wss.clients.size}`);
          
          if (!roomId) {
            console.log('❌ ERROR: Room ID is required');
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Room ID is required' 
            }));
            return;
          }

          try {
            console.log(`Calling gameRoomManager.joinRoom("${roomId}")...`);
            const result = await gameRoomManager.joinRoom(roomId, ws);
            console.log(`Join result: ${JSON.stringify(result)}`);
            
            if (result.success) {
              console.log(`✅ SUCCESS: Player joined room: ${roomId}`);
              
              // Send confirmation to guest
              ws.send(JSON.stringify({ 
                type: 'room_joined', 
                roomId 
              }));
              console.log('📤 Sent room_joined confirmation to guest');

              // Notify host that guest joined
              gameRoomManager.broadcastToRoom(roomId, {
                type: 'player_joined'
              }, ws);
              console.log('📤 Notified host that guest joined');
              console.log('=========================\n');
            } else {
              console.log(`❌ FAILED: Could not join room: ${result.error}`);
              ws.send(JSON.stringify({ 
                type: 'error', 
                message: result.error || 'Failed to join room' 
              }));
              console.log('=========================\n');
            }
          } catch (error) {
            console.error('❌ EXCEPTION during join_room:', error);
            console.error('Stack trace:', (error as Error).stack);
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Server error during join' 
            }));
            console.log('=========================\n');
          }
          break;
        }

        case 'sync_state': {
          console.log(`[${INSTANCE_ID}] 📤 sync_state received`);
          const roomEntry = Array.from(gameRoomManager.getSockets().entries())
            .find(([, r]: any) => r.hostSocket === ws);

          if (roomEntry) {
            const [roomId] = roomEntry;
            console.log(`[${INSTANCE_ID}] Relaying sync_state for room ${roomId}`);
            await gameRoomManager.relayGameMessage(roomId, {
              type: 'game_state_sync',
              state: message.state
            }, ws);
          }
          break;
        }

        case 'guest_move': {
          console.log(`[${INSTANCE_ID}] 📤 guest_move received`);
          const roomEntry = Array.from(gameRoomManager.getSockets().entries())
            .find(([, r]: any) => r.guestSocket === ws);

          if (roomEntry) {
            const [roomId] = roomEntry;
            console.log(`[${INSTANCE_ID}] Relaying guest_move for room ${roomId}`);
            await gameRoomManager.relayGameMessage(roomId, {
              type: 'guest_move',
              newState: message.newState
            }, ws);
          }
          break;
        }

        case 'ping': {
          // Respond to ping with pong
          ws.send(JSON.stringify({ type: 'pong' }));
          break;
        }

        case 'pong': {
          // Client acknowledged our ping
          break;
        }

        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error handling WebSocket message:', error);
      ws.send(JSON.stringify({ 
        type: 'error', 
        message: 'Invalid message format' 
      }));
    }
  });

  ws.on('close', async (code, reason) => {
    const timestamp = new Date().toISOString();
    console.log(`\n[${timestamp}] ❌ CLIENT DISCONNECTED`);
    console.log(`Close code: ${code}`);
    console.log(`Close reason: ${reason.toString() || 'None'}`);
    console.log(`Client IP: ${clientIp}`);
    console.log(`Remaining connections: ${wss.clients.size - 1}`);
    
    if (heartbeat) {
      clearInterval(heartbeat);
      heartbeat = null;
    }
    await gameRoomManager.removePlayer(ws);
    console.log('=========================\n');
  });

  ws.on('error', (error) => {
    const timestamp = new Date().toISOString();
    console.error(`\n[${timestamp}] ❌ WEBSOCKET ERROR`);
    console.error(`Error message: ${error.message}`);
    console.error(`Error stack: ${error.stack}`);
    console.error(`Client IP: ${clientIp}`);
    console.error(`WebSocket state: ${ws.readyState}`);
    console.error('=========================\n');
  });

  ws.on('unexpected-response', (req, res) => {
    console.error('WebSocket unexpected response:', res.statusCode, res.statusMessage);
    console.error('Response headers:', res.headers);
  });
});

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

// Add CORS headers for all requests including WebSocket upgrades
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  next();
});

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
