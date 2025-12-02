import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { gameRoomManager } from "./game-rooms";

interface WebSocketMessage {
  type: string;
  [key: string]: any;
}

const app = express();
const httpServer = createServer(app);

// Create WebSocket server
const wss = new WebSocketServer({ 
  server: httpServer,
  path: '/game-ws'
});

// Handle WebSocket connections
wss.on('connection', (ws: WebSocket) => {
  console.log('Client connected to WebSocket');

  ws.on('message', (data: Buffer) => {
    try {
      const message: WebSocketMessage = JSON.parse(data.toString());
      console.log('Received message:', message.type);

      switch (message.type) {
        case 'create_room': {
          const roomId = gameRoomManager.createRoom(ws);
          console.log('Room created:', roomId);
          ws.send(JSON.stringify({ 
            type: 'room_created', 
            roomId 
          }));
          break;
        }

        case 'join_room': {
          const { roomId } = message;
          if (!roomId) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Room ID is required' 
            }));
            return;
          }

          const result = gameRoomManager.joinRoom(roomId, ws);
          if (result.success) {
            console.log('Player joined room:', roomId);
            ws.send(JSON.stringify({ 
              type: 'room_joined', 
              roomId 
            }));

            // Notify host that a player joined
            gameRoomManager.broadcastToRoom(roomId, {
              type: 'player_joined'
            }, ws);
          } else {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: result.error || 'Failed to join room' 
            }));
          }
          break;
        }

        case 'move': {
          // Find which room this socket belongs to
          const room = Array.from(gameRoomManager.getRooms().values())
            .find((r: any) => r.hostSocket === ws || r.guestSocket === ws);

          if (room) {
            // If host makes a move, send to guest
            if (room.hostSocket === ws) {
              gameRoomManager.broadcastToRoom(room.id, {
                type: 'opponent_move',
                move: message.move,
                player: 1 // Host is player 1
              }, ws);
            } 
            // If guest makes a move, send to host
            else if (room.guestSocket === ws) {
              gameRoomManager.broadcastToRoom(room.id, {
                type: 'opponent_move',
                move: message.move,
                player: 2 // Guest is player 2
              }, ws);
            }
          }
          break;
        }

        case 'game_state': {
          // Find which room this socket belongs to
          const room = Array.from(gameRoomManager.getRooms().values())
            .find((r: any) => r.hostSocket === ws || r.guestSocket === ws);

          if (room) {
            // Only host can broadcast state and update game state
            if (room.hostSocket === ws) {
              gameRoomManager.updateGameState(room.id, message.state);
              // Broadcast to guest
              if (room.guestSocket && room.guestSocket.readyState === WebSocket.OPEN) {
                room.guestSocket.send(JSON.stringify({
                  type: 'game_state_update',
                  state: message.state
                }));
              }
            } else if (room.guestSocket === ws) {
              // Guest syncs to host's state
              if (room.hostSocket && room.hostSocket.readyState === WebSocket.OPEN) {
                room.hostSocket.send(JSON.stringify({
                  type: 'sync_state',
                  state: message.state
                }));
              }
            }
          }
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

  ws.on('close', () => {
    console.log('Client disconnected from WebSocket');
    gameRoomManager.removePlayer(ws);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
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