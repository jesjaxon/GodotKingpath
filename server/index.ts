import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { gameRoomManager } from "./game-rooms";
import { matchmakingQueue } from "./matchmaking";
import { BotAI } from "./bot-ai";
import { nanoid } from "nanoid";
import { db } from './db';
import { playerProfiles } from '../shared/schema';
import { eq } from 'drizzle-orm';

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
  // Very high timeouts for international connections (e.g., Hungary)
  handshakeTimeout: 120000, // 2 minutes for very high latency
  maxPayload: 100 * 1024 * 1024, // 100 MB
  skipUTF8Validation: true, // Skip validation for performance
  verifyClient: (info, callback) => {
    // Log all connection attempts for debugging
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔍 WebSocket Connection Attempt');
    console.log('   Origin:', info.origin);
    console.log('   Secure:', info.secure);
    console.log('   Request URL:', info.req.url);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    callback(true); // Accept all connections
  }
});

// Handle WebSocket connections
wss.on('connection', (ws: WebSocket, req) => {
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const userAgent = req.headers['user-agent'];
  const origin = req.headers['origin'];
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🔌 NEW WebSocket Connection');
  console.log('   IP:', clientIp);
  console.log('   User-Agent:', userAgent);
  console.log('   Origin:', origin);
  console.log('   Ready State:', ws.readyState);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  // Setup ping/pong heartbeat to keep connection alive
  let isAlive = true;
  let missedPings = 0;
  const MAX_MISSED_PINGS = 3;

  ws.on('pong', () => {
    isAlive = true;
    missedPings = 0;
  });

  // Send ping every 4 minutes to keep connection alive (very long interval for international connections)
  const heartbeat = setInterval(() => {
    if (!isAlive) {
      missedPings++;
      console.log(`Client missed ping ${missedPings}/${MAX_MISSED_PINGS}`);

      if (missedPings >= MAX_MISSED_PINGS) {
        console.log('Client not responding to pings, terminating connection');
        clearInterval(heartbeat);
        ws.terminate();
        return;
      }
    }
    isAlive = false;
    ws.ping();
  }, 240000);

  ws.on('message', async (data: Buffer) => {
    try {
      const message: WebSocketMessage = JSON.parse(data.toString());

      switch (message.type) {
        case 'join_matchmaking': {
          const { playerId, playerName, rating } = message;
          console.log(`Player joining matchmaking: ${playerName} (${rating})`);
          matchmakingQueue.addToQueue({
            playerId,
            playerName: playerName || 'Anonymous',
            rating: rating || 1000,
            socket: ws,
            queuedAt: new Date()
          });
          break;
        }

        case 'leave_matchmaking': {
          const { playerId } = message;
          matchmakingQueue.removeFromQueue(playerId);
          break;
        }

        case 'create_room': {
          const roomId = await gameRoomManager.createRoom(ws);
          console.log('Room created:', roomId);
          ws.send(JSON.stringify({
            type: 'room_created',
            roomId
          }));
          break;
        }

        case 'join_room': {
          const { roomId } = message;
          console.log('=== JOIN ROOM ATTEMPT ===');
          console.log('Timestamp:', new Date().toISOString());
          console.log('Requested room ID:', roomId);
          console.log('Client IP:', clientIp);
          console.log('WebSocket ready state:', ws.readyState);
          console.log('Available rooms:', Array.from(gameRoomManager.getRooms().keys()));

          if (!roomId) {
            console.log('ERROR: Room ID is required');
            ws.send(JSON.stringify({
              type: 'error',
              message: 'Room ID is required'
            }));
            return;
          }

          try {
            const result = await gameRoomManager.joinRoom(roomId, ws);
            console.log('Join result:', JSON.stringify(result));

            if (result.success) {
              console.log('SUCCESS: Player joined room:', roomId);

              // Send confirmation to guest
              ws.send(JSON.stringify({
                type: 'room_joined',
                roomId
              }));
              console.log('Sent room_joined to guest');

              // Notify host that guest joined
              gameRoomManager.broadcastToRoom(roomId, {
                type: 'player_joined'
              }, ws);
              console.log('Notified host that guest joined');
            } else {
              console.log('FAILED: Could not join room:', result.error);
              ws.send(JSON.stringify({
                type: 'error',
                message: result.error || 'Failed to join room'
              }));
            }
          } catch (error) {
            console.error('EXCEPTION during join_room:', error);
            ws.send(JSON.stringify({
              type: 'error',
              message: 'Server error during join'
            }));
          }
          break;
        }

        case 'sync_state': {
          // Only host can sync state
          const room = Array.from(gameRoomManager.getRooms().values())
            .find((r: any) => r.hostSocket === ws);

          if (room && room.guestSocket && room.guestSocket.readyState === WebSocket.OPEN) {
            room.guestSocket.send(JSON.stringify({
              type: 'game_state_sync',
              state: message.state
            }));
          }
          break;
        }

        case 'guest_move': {
          // Relay move from any player to their opponent
          const { roomId: moveRoomId, playerNumber } = message;

          console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
          console.log('📨 GUEST_MOVE RECEIVED');
          console.log('   Room ID:', moveRoomId);
          console.log('   Player Number:', playerNumber);
          console.log('   Message:', JSON.stringify(message, null, 2));

          if (!moveRoomId) {
            console.log('❌ ERROR: No roomId in guest_move');
            break;
          }

          if (!playerNumber) {
            console.log('❌ ERROR: No playerNumber in guest_move');
            break;
          }

          // Determine target player number (if sender is 1, target is 2, and vice versa)
          const targetPlayerNumber = playerNumber === 1 ? 2 : 1;
          const senderName = `Player ${playerNumber}`;
          const targetName = `Player ${targetPlayerNumber}`;

          console.log('   Target Player:', targetPlayerNumber);

          // Get target socket directly from player socket map
          const targetSocket = gameRoomManager.getPlayerSocket(moveRoomId, targetPlayerNumber);
          const senderSocket = gameRoomManager.getPlayerSocket(moveRoomId, playerNumber);

          console.log('   Sender socket found:', !!senderSocket);
          console.log('   Target socket found:', !!targetSocket);

          // Also check localSockets as fallback
          const localSockets = gameRoomManager.getRooms().get(moveRoomId);
          const hostSocket = localSockets?.hostSocket;
          const guestSocket = localSockets?.guestSocket;

          console.log(`📨 Received move from ${senderName} in room ${moveRoomId}`);
          console.log(`   PlayerSockets map - Sender: ${!!senderSocket}, Target: ${!!targetSocket}`);
          console.log(`   LocalSockets - Host: ${!!hostSocket}, Guest: ${!!guestSocket}`);
          console.log(`   Sender socket ready: ${senderSocket?.readyState === WebSocket.OPEN}`);
          console.log(`   Target socket ready: ${targetSocket?.readyState === WebSocket.OPEN}`);

          // Try playerSockets first, then fall back to localSockets
          let finalTargetSocket = targetSocket;
          
          if (!finalTargetSocket || finalTargetSocket.readyState !== WebSocket.OPEN) {
            console.log(`⚠️  PlayerSockets failed, trying localSockets fallback`);
            // Player 1 is host, Player 2 is guest
            finalTargetSocket = targetPlayerNumber === 1 ? hostSocket : guestSocket;
            console.log(`   Fallback socket found: ${!!finalTargetSocket}, ready: ${finalTargetSocket?.readyState === WebSocket.OPEN}`);
          }

          if (finalTargetSocket && finalTargetSocket.readyState === WebSocket.OPEN) {
            const moveData = {
              type: 'guest_move',
              newState: message.newState,
              winner: message.winner,
              isHardcoreWin: message.isHardcoreWin,
              capturedKingPos: message.capturedKingPos
            };
            
            console.log(`✅ Relaying move from ${senderName} to ${targetName}`);
            console.log(`   New currentPlayer: ${message.newState?.currentPlayer}`);
            
            finalTargetSocket.send(JSON.stringify(moveData));
          } else {
            console.log(`❌ FAILED to relay move from ${senderName} to ${targetName}`);
            console.log(`   No valid socket found for ${targetName}`);
            console.log(`   Room ${moveRoomId} exists: ${!!localSockets}`);
          }
          break;
        }

        case 'reconnect_player': {
          const { roomId, isPlayer1 } = message;
          console.log(`Player ${isPlayer1 ? '1' : '2'} attempting to reconnect to room:`, roomId);

          const result = await gameRoomManager.reconnectPlayer(roomId, ws, isPlayer1);

          if (result.success) {
            console.log(`Player ${isPlayer1 ? '1' : '2'} successfully reconnected to room:`, roomId);
            ws.send(JSON.stringify({
              type: 'player_reconnected',
              roomId,
              isPlayer1,
              hasOtherPlayer: result.hasOtherPlayer || false
            }));
          } else {
            console.log('Player reconnection failed:', result.error);
            ws.send(JSON.stringify({
              type: 'error',
              message: result.error || 'Failed to reconnect'
            }));
          }
          break;
        }

        case 'register_player': {
          const { roomId: regRoomId, playerNumber: regPlayerNumber } = message;
          
          if (regRoomId && regPlayerNumber) {
            gameRoomManager.registerPlayerSocket(regRoomId, regPlayerNumber, ws);
            console.log(`✅ Registered Player ${regPlayerNumber} socket for room ${regRoomId}`);
            
            ws.send(JSON.stringify({
              type: 'registration_confirmed',
              playerNumber: regPlayerNumber,
              roomId: regRoomId
            }));
          }
          break;
        }

        case 'find_match': {
          console.log('🎮 [WS] Player requesting auto-match');
          const deviceId = message.deviceId || nanoid();
          const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
          const playerName = message.playerName || `Anonymous${randomNum}`;
          const gameSettings = message.gameSettings || { boardSize: 8, gameMode: 'conquest', kingPosition: 'bottom-right' };

          // Get actual rating from database
          let rating = 1000; // Default rating
          try {
            const profile = await getOrCreatePlayerProfile(deviceId);
            rating = profile.rating || 1000;
          } catch (error) {
            console.error('Error getting player profile, using default rating:', error);
          }

          // Auto-match will try to find real player, then fall back to bot after 10s
          matchmakingQueue.addToQueue({
            playerId: deviceId,
            playerName: playerName,
            rating: rating,
            socket: ws,
            queuedAt: new Date()
          }, false, undefined, gameSettings); // forceBot = false (allows bot fallback)
          break;
        }

        case 'cancel_match': {
          console.log('❌ [WS] Player canceling match search');
          const deviceId = message.deviceId;
          if (deviceId) {
            matchmakingQueue.removeFromQueue(deviceId);
          }
          break;
        }

        // Add profile_info message handler
        case 'sync_state': {
          const { roomId: syncRoomId, state } = message;
          if (syncRoomId && state) {
            console.log(`🔄 Syncing state for room ${syncRoomId}`);
            await gameRoomManager.broadcastToRoom(syncRoomId, {
              type: 'game_state_sync',
              state: state
            }, ws);
          }
          break;
        }

        case 'profile_info':
          // Forward profile info to other player in room
          await gameRoomManager.broadcastToRoom(message.roomId, {
            type: 'profile_info',
            playerName: message.playerName,
            rating: message.rating,
            profileId: message.profileId
          }, ws);
          break;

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

  ws.on('close', (code, reason) => {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('❌ WebSocket Disconnected');
    console.log('   Code:', code);
    console.log('   Reason:', reason.toString() || 'No reason provided');
    console.log('   IP:', clientIp);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    if (heartbeat) {
      clearInterval(heartbeat);
    }

    // Add grace period for mobile users switching apps (30 seconds)
    setTimeout(() => {
      // Only remove if still disconnected (not reconnected)
      if (ws.readyState === WebSocket.CLOSED) {
        console.log('⏰ Grace period expired, removing player from room');
        gameRoomManager.removePlayer(ws);
      }
    }, 30000);
  });

  ws.on('error', (error) => {
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.error('❌ WebSocket Error:');
    console.error('   Message:', error.message);
    console.error('   Stack:', error.stack);
    console.error('   IP:', clientIp);
    console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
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

async function getOrCreatePlayerProfile(deviceId: string) {
  let profile = await db.select().from(playerProfiles)
    .where(eq(playerProfiles.deviceId, deviceId))
    .limit(1);

  if (profile.length === 0) {
    const newProfile = await db.insert(playerProfiles)
      .values({ deviceId, rating: 1000 })
      .returning();
    return newProfile[0];
  }

  return profile[0];
}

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