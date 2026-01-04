import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  executeMove,
  checkWin,
  BoardState,
  Position,
  PieceType,
  isValidMove,
  getPath
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { RotateCcw, Trophy, ArrowLeft, Users, Wifi, WifiOff, Copy, CheckCircle, X, UserPlus, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';
import { ChessPiece } from '@/components/game/ChessPiece';
import { gameWebSocket } from '@/lib/websocket';

type Player = 1 | 2;
type GameMode = 'casual' | 'conquest' | 'hardcore' | 'maze';
type MazePhase = 'piece' | 'wall';

interface TwoPlayerState {
  board: BoardState;
  player1Pos: Position;
  player2Pos: Position;
  player1Ability: PieceType;
  player2Ability: PieceType;
  currentPlayer: Player;
  player1Moves: number;
  player2Moves: number;
  player1Converted: Set<string>;
  player2Converted: Set<string>;
  gameMode: GameMode;
  mazePhase?: MazePhase;
  player2MovesThisTurn?: number;
  walls?: Set<string>;
  selectedWallTile?: Position | null;
}

function createWallKey(pos1: Position, pos2: Position): string {
  const key1 = `${pos1.row},${pos1.col}`;
  const key2 = `${pos2.row},${pos2.col}`;
  return key1 < key2 ? `${key1}|${key2}` : `${key2}|${key1}`;
}

function isWallBlocking(walls: Set<string>, from: Position, to: Position): boolean {
  const wallKey = createWallKey(from, to);
  return walls.has(wallKey);
}

function getPathWithWalls(from: Position, to: Position, ability: PieceType, walls: Set<string>): Position[] | null {
  const path = getPath(from, to, ability);
  
  // Knights jump over walls - they don't step through adjacent tiles
  if (ability === 'N') {
    return path;
  }
  
  // For all other pieces, check each step of the path for walls
  // First check from starting position to first step
  if (path.length > 0 && isWallBlocking(walls, from, path[0])) {
    return null;
  }
  
  // Then check between each consecutive position in the path
  for (let i = 0; i < path.length - 1; i++) {
    if (isWallBlocking(walls, path[i], path[i + 1])) {
      return null;
    }
  }
  
  return path;
}

function getValidWallPlacements(pos: Position, gridSize: number, existingWalls: Set<string>): Position[] {
  const placements: Position[] = [];
  const directions = [
    { row: -1, col: 0 },
    { row: 1, col: 0 },
    { row: 0, col: -1 },
    { row: 0, col: 1 },
  ];
  
  for (const dir of directions) {
    const adjacent: Position = { row: pos.row + dir.row, col: pos.col + dir.col };
    if (adjacent.row >= 0 && adjacent.row < gridSize && adjacent.col >= 0 && adjacent.col < gridSize) {
      const wallKey = createWallKey(pos, adjacent);
      if (!existingWalls.has(wallKey)) {
        placements.push(adjacent);
      }
    }
  }
  
  return placements;
}

// Generate truly symmetrical board - mirrored diagonally from top-left to bottom-right
function generateSymmetricalBoard(size: number = 8): BoardState {
  const board: BoardState = [];
  const pieceTypes: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];

  // Initialize empty board
  for (let r = 0; r < size; r++) {
    const row: any[] = [];
    for (let c = 0; c < size; c++) {
      row.push({ row: r, col: c, type: 'K', isKing: false });
    }
    board.push(row);
  }

  // Fill upper triangle (and automatically mirror to lower triangle)
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // Skip corners for starting kings (top-left and bottom-right)
      if ((r === 0 && c === 0) || (r === size - 1 && c === size - 1)) {
        continue;
      }

      // Only process upper triangle (r <= c)
      if (r <= c) {
        // Generate piece for this position
        const hash = (r * 13 + c * 17) % 5;
        let piece = pieceTypes[hash];

        // Pawns can't be on top or bottom row
        if ((r === 0 || r === size - 1) && piece === 'P') {
          piece = 'R';
        }

        // Pawns can't be on leftmost or rightmost column
        if ((c === 0 || c === size - 1) && piece === 'P') {
          piece = 'B';
        }

        // Set piece in upper triangle
        board[r][c].type = piece;

        // Mirror to lower triangle (swap row and col)
        if (r !== c) {
          board[c][r].type = piece;
        }
      }
    }
  }

  // Set starting kings - Player 1 (Blue) bottom-right, Player 2 (Red) top-left
  board[0][0] = { row: 0, col: 0, type: 'K', isKing: false };
  board[size - 1][size - 1] = { row: size - 1, col: size - 1, type: 'K', isKing: false };

  return board;
}

// Check if move is valid for specific player (handles pawn direction)
const isValidMoveForPlayer = (from: Position, to: Position, ability: PieceType, player: Player, size: number, gameState?: TwoPlayerState, opponentPos?: Position): boolean => {
    // In hardcore mode, allow moving to opponent's king position (instant win)
    if (gameState && opponentPos && gameState.gameMode === 'hardcore') {
      if (to.row === opponentPos.row && to.col === opponentPos.col) {
        // Check if the move would be valid to reach that position
        if (ability !== 'P') {
          return isValidMove(from, to, ability);
        }
        // For pawns, check direction
        const dr = to.row - from.row;
        const dc = Math.abs(to.col - from.col);
        if (player === 1) {
          return dr === -1 && dc <= 1;
        } else {
          return dr === 1 && dc <= 1;
        }
      }
    }

    if (ability !== 'P') {
      return isValidMove(from, to, ability);
    }

    // Pawn movement adjusted for each player - always move toward opponent
    const dr = to.row - from.row;
    const dc = Math.abs(to.col - from.col);

    if (player === 1) {
      // Player 1 (Blue) starts at bottom-right (7,7), moves toward top-left (0,0)
      // So pawns move up (decreasing row) and can move diagonally
      return dr === -1 && dc <= 1;
    } else {
      // Player 2 (Red) starts at top-left (0,0), moves toward bottom-right (7,7)
      // So pawns move down (increasing row) and can move diagonally
      return dr === 1 && dc <= 1;
    }
};

// Get valid moves for a player
function getValidMovesForPlayer(
  board: BoardState,
  pos: Position,
  ability: PieceType,
  player: Player,
  gridSize: number,
  gameState: TwoPlayerState,
  opponentPos: Position
): Position[] {
  const moves: Position[] = [];
  const size = board.length;
  const walls = gameState.walls || new Set<string>();

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const target = { row: r, col: c };
      if (isValidMoveForPlayer(pos, target, ability, player, gridSize, gameState, opponentPos)) {
        // In maze mode, check if walls block this path
        if (gameState.gameMode === 'maze' && walls.size > 0) {
          const pathWithWalls = getPathWithWalls(pos, target, ability, walls);
          if (pathWithWalls !== null) {
            moves.push(target);
          }
        } else {
          moves.push(target);
        }
      }
    }
  }
  return moves;
}

// Helper to initialize a new game state
function initializeGame(mode: GameMode, gridSize: number = 8): TwoPlayerState {
  const board = generateSymmetricalBoard(gridSize);
  const baseState: TwoPlayerState = {
    board,
    player1Pos: { row: gridSize - 1, col: gridSize - 1 }, // Blue starts bottom-right
    player2Pos: { row: 0, col: 0 }, // Red starts top-left
    player1Ability: 'K',
    player2Ability: 'K',
    currentPlayer: 1, // Blue (Player 1) moves first
    player1Moves: 0,
    player2Moves: 0,
    player1Converted: new Set([`${gridSize - 1},${gridSize - 1}`]), // Blue bottom-right
    player2Converted: new Set(['0,0']), // Red top-left
    gameMode: mode
  };
  
  // Initialize maze mode specific fields
  if (mode === 'maze') {
    baseState.mazePhase = 'piece';
    baseState.player2MovesThisTurn = 0;
    baseState.walls = new Set<string>();
    baseState.selectedWallTile = null;
  }
  
  return baseState;
}

export default function TwoPlayer() {
  const [, setLocation] = useLocation();
  const [gridSize] = useState(8);
  const [gameState, setGameState] = useState<TwoPlayerState | null>(null);
  const [validMoves, setValidMoves] = useState<Set<string>>(new Set());
  const [winner, setWinner] = useState<Player | null>(null);
  const [showWinDialog, setShowWinDialog] = useState(false);

  // Online game states
  const [isOnline, setIsOnline] = useState(false);
  const [showOnlineDialog, setShowOnlineDialog] = useState(false);
  const [showJoinDialog, setShowJoinDialog] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [myPlayerNumber, setMyPlayerNumber] = useState<Player>(1);
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [opponentTemporarilyDisconnected, setOpponentTemporarilyDisconnected] = useState(false);
  const [showRoomCreatedDialog, setShowRoomCreatedDialog] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>('hardcore');
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingAutoMatch, setPendingAutoMatch] = useState(false);
  const [gameStartTime, setGameStartTime] = useState(Date.now());
  const [playerName, setPlayerName] = useState('You');
  const [opponentName, setOpponentName] = useState('Opponent');
  const [player1Rating, setPlayer1Rating] = useState(500);
  const [player2Rating, setPlayer2Rating] = useState(500);
  const [playerProfileId, setPlayerProfileId] = useState<string | null>(null);
  const [opponentProfileId, setOpponentProfileId] = useState<string | null>(null);
  const [showPlayerProfile, setShowPlayerProfile] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<any>(null);

  // Reconnection state
  const [reconnectionTimer, setReconnectionTimer] = useState(0);
  const reconnectionIntervalRef = React.useRef<NodeJS.Timeout | null>(null);
  const reconnectionTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  // Local state for match settings (used when navigating to /match-play)
  const [matchSettings, setMatchSettings] = useState<any>(null);

  // Helper to initialize board based on game mode settings
  const initializeBoard = (size: number, kingPosition: string): BoardState => {
    const board = generateSymmetricalBoard(size);
    // Adjust initial king positions based on kingPosition parameter
    if (kingPosition === 'top-left') {
      board[0][0] = { row: 0, col: 0, type: 'K', isKing: false };
      board[size - 1][size - 1] = { row: size - 1, col: size - 1, type: 'K', isKing: false }; // Keep other king
    } else { // Default to bottom-right
      board[size - 1][size - 1] = { row: size - 1, col: size - 1, type: 'K', isKing: false };
      board[0][0] = { row: 0, col: 0, type: 'K', isKing: false }; // Keep other king
    }
    return board;
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const onlineParam = params.get('online');
    const roomIdParam = params.get('roomId');
    const isHostParam = params.get('isHost');

    if (onlineParam === 'true') {
      setIsOnline(true);

      if (roomIdParam) {
        setRoomId(roomIdParam);
        const willBeHost = isHostParam === 'true';
        setIsHost(willBeHost);
        setMyPlayerNumber(willBeHost ? 1 : 2);

        // Auto-join room if not host (coming from shareable link)
        if (!willBeHost) {
          if (!gameWebSocket.isConnected()) {
            gameWebSocket.connect();
          }

          // Wait for connection then auto-join with retry logic
          let attempts = 0;
          let joinAttempts = 0;
          const maxAttempts = 120; // 2 minutes total for connection
          const maxJoinAttempts = 5; // Retry join 5 times

          const autoJoinInterval = setInterval(() => {
            if (gameWebSocket.isConnected()) {
              if (joinAttempts < maxJoinAttempts) {
                console.log(`Auto-joining room as guest (attempt ${joinAttempts + 1}/${maxJoinAttempts}):`, roomIdParam);
                gameWebSocket.send('join_room', { roomId: roomIdParam });
                joinAttempts++;

                // Stop retrying after we've sent the join request enough times
                if (joinAttempts >= maxJoinAttempts) {
                  clearInterval(autoJoinInterval);
                }
              }
            } else {
              attempts++;
              if (attempts >= maxAttempts) {
                console.log('Failed to connect to server for auto-join after 2 minutes');
                setError('Failed to connect to server. Please try again.');
                clearInterval(autoJoinInterval);
              }
            }
          }, 2000); // 2 second interval between join attempts

          return () => clearInterval(autoJoinInterval);
        }
      }
    }
  }, []);

  // Load player profile and initialize game if not online
  useEffect(() => {
    const loadPlayerProfile = async () => {
      try {
        const deviceId = localStorage.getItem('deviceId');
        const response = await fetch('/api/player/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId })
        });
        const data = await response.json();
        setPlayerName(data.playerName);
        setPlayer1Rating(data.rating);
        setPlayerProfileId(data.id);
      } catch (e) {
        console.error('Failed to load profile:', e);
      }
    };
    loadPlayerProfile();

    // If starting a new game (not online), initialize it.
    // For online, initialization happens in handleMatchFound.
    if (!isOnline) {
      startNewGame(gameMode);
    }

    return () => {
      if (isOnline) {
        // Only clear cache if user deliberately left (not just switching apps)
        // Cache expires after 1 hour anyway
        gameWebSocket.disconnect();
      }
    };
  }, [isOnline]); // Depend on isOnline to avoid re-initializing on every render

  useEffect(() => {
    if (!isOnline) return;

    if (!gameWebSocket.isConnected()) {
      gameWebSocket.connect();
    }

    const handleConnected = () => {
      console.log('WebSocket connected successfully');

      // Check if we need to reconnect to a room (mobile app resume or page reload)
      const cachedRoomId = localStorage.getItem('activeRoomId');
      const wasHost = localStorage.getItem('isRoomHost') === 'true';

      if (cachedRoomId && wasHost) {
        // Always try to reconnect as host when connection is established
        console.log('Attempting to reconnect as host to room:', cachedRoomId);

        // Update local state if needed
        if (!roomId) {
          setRoomId(cachedRoomId);
          setIsHost(true);
          setMyPlayerNumber(1);
        }

        // Send reconnect message to server
        setTimeout(() => {
          gameWebSocket.send('reconnect_host', { roomId: cachedRoomId });
        }, 100);
      }
    };

    const handleDisconnected = () => {
      console.log('WebSocket disconnected');
      setOpponentConnected(false);
      // If the game was active, assume opponent disconnected temporarily
      if (gameState && !winner && roomId) {
        setOpponentTemporarilyDisconnected(true);
        setReconnectionTimer(30); // 30 seconds for reconnection
        startReconnectionTimer();
      }
    };

    const handleRoomCreated = (data: any) => {
      console.log('Room created:', data.roomId);
      setRoomId(data.roomId);
      setIsHost(true);
      setMyPlayerNumber(1);
      setShowRoomCreatedDialog(true);

      // Initialize game state for host immediately
      if (!gameState) {
        console.log('Host initializing game state for new room');
        const newGameState = initializeGame(gameMode);
        setGameState(newGameState);
        setGameStartTime(Date.now());
      }

      // Store room state for reconnection (cached for 1 hour)
      localStorage.setItem('activeRoomId', data.roomId);
      localStorage.setItem('isRoomHost', 'true');
      localStorage.setItem('roomCreatedAt', Date.now().toString());
    };

    const handleRoomJoined = (data: any) => {
      console.log('✓ Room joined successfully as guest:', data.roomId);
      setRoomId(data.roomId);
      setIsHost(false);
      setMyPlayerNumber(2); // Guest is always Player 2
      setOpponentConnected(true);
      setOpponentProfileId(data.opponentProfileId || null);

      // Send profile info to host
      if (playerProfileId) {
        gameWebSocket.send('profile_info', {
          roomId: data.roomId,
          playerName: playerName,
          rating: player1Rating,
          profileId: playerProfileId
        });
      }

      // Guest should NOT initialize their own game state - they need to wait for host to sync
      console.log('Guest waiting for initial game state from host...');

      // Clear the URL parameters to prevent re-joining on refresh
      const url = new URL(window.location.href);
      url.searchParams.delete('online');
      url.searchParams.delete('roomId');
      url.searchParams.delete('isHost');
      window.history.replaceState({}, '', url.toString());

      // Store room state for potential reconnection
      localStorage.setItem('pendingRoomId', data.roomId);
      localStorage.setItem('isRoomHost', 'false');
    };

    const handlePlayerJoined = () => {
      console.log('Player joined the room');
      setOpponentConnected(true);
      setIsSearchingMatch(false);

      // Host sends profile info to guest
      if (isHost && playerProfileId) {
        gameWebSocket.send('profile_info', {
          roomId: roomId,
          playerName: playerName,
          rating: player1Rating,
          profileId: playerProfileId
        });
      }

      // Host starts the game
      if (isHost && !gameState) {
        console.log('Host starting new game');
        startNewGame(gameMode);
      }
    };

    const handleProfileInfo = (data: any) => {
      console.log('Received opponent profile info:', data);
      setOpponentName(data.playerName);
      setOpponentProfileId(data.profileId);
      if (myPlayerNumber === 1) {
        setPlayer2Rating(data.rating);
      } else {
        setPlayer1Rating(data.rating);
      }
    };

    // This is the modified handler for 'match_found'
    const handleMatchFound = (data: any) => {
      console.log('Match found:', data);
      setIsSearchingMatch(false);

      // If it's a bot match, redirect to match-play page
      if (data.opponent?.isBot) {
        console.log('Bot match - redirecting to match-play');
        
        const matchData = {
          roomId: null,
          playerNumber: 1,
          playerName: playerName,
          opponentName: data.opponent?.name || 'Bot',
          playerProfileId: playerProfileId,
          opponentProfileId: data.opponentProfileId || data.gameSettings?.botProfileId || null,
          playerRating: player1Rating,
          opponentRating: data.opponent?.rating || data.gameSettings?.botRating || 500,
          isBot: true,
          botLevel: data.gameSettings?.botLevel || 5,
          gameSettings: data.gameSettings || {
            boardSize: 8,
            gameMode: 'hardcore',
            kingPosition: 'bottom-right'
          }
        };

        // Store in sessionStorage for OnlineBotGame/match-play to read
        sessionStorage.setItem('pvpMatchData', JSON.stringify(matchData));

        // Navigate to match-play page
        setLocation('/match-play');
      } else {
        // PvP match - redirect to PvPMatch page with data
        console.log('PvP match found - redirecting to PvPMatch page');

        const pvpData = {
          roomId: data.roomId,
          playerNumber: data.playerNumber,
          playerName: data.playerName || playerName,
          opponentName: data.opponentName || data.opponent?.name || 'Opponent',
          playerProfileId: data.playerProfileId || playerProfileId,
          opponentProfileId: data.opponentProfileId || null,
          playerRating: data.playerRating || player1Rating,
          opponentRating: data.opponentRating || data.opponent?.rating || 1000,
          gameSettings: data.gameSettings || {
            boardSize: 8,
            gameMode: 'hardcore',
            kingPosition: 'bottom-right'
          }
        };

        // Store in sessionStorage for PvPMatch to read
        sessionStorage.setItem('pvpMatchData', JSON.stringify(pvpData));

        // Navigate to PvPMatch page
        setLocation('/pvp-match');
      }
    };

    const handleOpponentDisconnected = () => {
      setError('Opponent disconnected');
      setOpponentConnected(false);
      setOpponentTemporarilyDisconnected(true);
      startReconnectionTimer();
    };

    const handleError = (data: any) => {
      setError(data.message);
      setIsSearchingMatch(false);
    };

    const handleHostReconnected = (data: any) => {
      console.log('Host successfully reconnected to room:', data.roomId, 'Guest connected:', data.hasGuest);
      setRoomId(data.roomId);
      setIsHost(true);
      setMyPlayerNumber(1); // Host is always Player 1
      setOpponentConnected(data.hasGuest || false);
      // If host reconnected and opponent was disconnected, clear reconnection state
      if (opponentTemporarilyDisconnected && data.hasGuest) {
        setOpponentTemporarilyDisconnected(false);
        stopReconnectionTimer();
      }
    };

    const handleGameStateSync = (data: any) => {
      console.log('Guest received game state sync from host');
      const { state: receivedState, winner: receivedWinner } = data;

      // Convert arrays back to Sets
      const convertedState = {
        ...receivedState,
        player1Converted: new Set(receivedState.player1Converted),
        player2Converted: new Set(receivedState.player2Converted),
      };

      console.log('Guest updating game state:', {
        currentPlayer: convertedState.currentPlayer,
        myPlayerNumber,
        isMyTurn: convertedState.currentPlayer === myPlayerNumber
      });

      setGameState(convertedState);

      // Handle winner state (including hardcore mode instant wins)
      if (receivedWinner && !winner) {
        console.log('✅ Host declared winner:', receivedWinner, '(Hardcore mode:', receivedState.gameMode === 'hardcore', ')');

        // Set winner state immediately
        setTimeout(() => {
          setWinner(receivedWinner);
          setShowWinDialog(true);

          confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: receivedWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
          });
        }, 100);
      }
    };

    const handleGuestMove = (data: any) => {
      console.log('Host received guest move from guest');
      const { newState, winner: receivedWinner } = data;

      // Convert arrays back to Sets
      const convertedState = {
        ...newState,
        player1Converted: new Set(newState.player1Converted),
        player2Converted: new Set(newState.player2Converted),
      };

      console.log('Host updating game state after guest move');
      setGameState(convertedState);

      // Handle winner if one was declared
      if (receivedWinner && !winner) {
        console.log('Host acknowledging winner from guest:', receivedWinner);
        setTimeout(() => {
          setWinner(receivedWinner);
          setShowWinDialog(true);

          confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: receivedWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
          });
        }, 100);
      }

      // Always sync back to guest to confirm the move was received
      if (roomId && opponentConnected) {
        console.log('Host syncing confirmed state back to guest');
        syncGameState(convertedState, receivedWinner || undefined);
      }
    };

    gameWebSocket.on('connected', handleConnected);
    gameWebSocket.on('disconnected', handleDisconnected);
    gameWebSocket.on('room_created', handleRoomCreated);
    gameWebSocket.on('room_joined', handleRoomJoined);
    gameWebSocket.on('player_joined', handlePlayerJoined);
    gameWebSocket.on('profile_info', handleProfileInfo);
    gameWebSocket.on('match_found', handleMatchFound);
    gameWebSocket.on('error', handleError);
    gameWebSocket.on('opponent_disconnected', handleOpponentDisconnected);
    gameWebSocket.on('game_state_sync', handleGameStateSync);
    gameWebSocket.on('guest_move', handleGuestMove);

    return () => {
      gameWebSocket.off('connected', handleConnected);
      gameWebSocket.off('disconnected', handleDisconnected);
      gameWebSocket.off('room_created', handleRoomCreated);
      gameWebSocket.off('room_joined', handleRoomJoined);
      gameWebSocket.off('player_joined', handlePlayerJoined);
      gameWebSocket.off('profile_info', handleProfileInfo);
      gameWebSocket.off('match_found', handleMatchFound);
      gameWebSocket.off('error', handleError);
      gameWebSocket.off('opponent_disconnected', handleOpponentDisconnected);
      gameWebSocket.off('game_state_sync', handleGameStateSync);
      gameWebSocket.off('guest_move', handleGuestMove);
      stopReconnectionTimer(); // Clean up timer on unmount
    };
  }, [isOnline, isHost, roomId, gameState, winner, opponentTemporarilyDisconnected, opponentConnected, gameMode, playerName, player1Rating, playerProfileId, myPlayerNumber]); // Added dependencies

  // Reconnection timer logic
  const startReconnectionTimer = () => {
    stopReconnectionTimer(); // Clear any existing timer
    reconnectionIntervalRef.current = setInterval(() => {
      setReconnectionTimer((prevTimer) => {
        if (prevTimer <= 1) {
          stopReconnectionTimer();
          setError('Opponent took too long to reconnect. Game timed out.');
          setOpponentTemporarilyDisconnected(false);
          // Optionally, send a game timeout message to server
          return 0;
        }
        return prevTimer - 1;
      });
    }, 1000);
  };

  const stopReconnectionTimer = () => {
    if (reconnectionIntervalRef.current) {
      clearInterval(reconnectionIntervalRef.current);
      reconnectionIntervalRef.current = null;
    }
    if (reconnectionTimeoutRef.current) {
      clearTimeout(reconnectionTimeoutRef.current);
      reconnectionTimeoutRef.current = null;
    }
  };

  useEffect(() => {
    // Cleanup timer on unmount
    return () => stopReconnectionTimer();
  }, []);

  useEffect(() => {
    if (!gameState || winner) {
      setValidMoves(new Set());
      return;
    }

    const currentPos = gameState.currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = gameState.currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = gameState.currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;

    const moves = getValidMovesForPlayer(
      gameState.board,
      currentPos,
      currentAbility,
      gameState.currentPlayer,
      gridSize,
      gameState,
      opponentPos
    );
    const moveSet = new Set(moves.map(m => `${m.row},${m.col}`));

    // In hardcore mode, ALWAYS add opponent king position if reachable
    if (gameState.gameMode === 'hardcore') {
      // Check if opponent king is reachable with current ability (player-aware for pawns)
      if (isValidMoveForPlayer(currentPos, opponentPos, currentAbility, gameState.currentPlayer, gridSize, gameState, opponentPos)) {
        moveSet.add(`${opponentPos.row},${opponentPos.col}`);
        console.log('Hardcore: Added opponent king position to valid moves:', opponentPos);
      }
    }

    setValidMoves(moveSet);
  }, [gameState, winner, gridSize]);



  const startNewGame = (selectedMode: GameMode) => {
    const newState = initializeGame(selectedMode, gridSize);

    setGameState(newState);
    setGameMode(selectedMode);
    setWinner(null);
    setShowWinDialog(false);

    // Reset reconnection state
    setOpponentTemporarilyDisconnected(false);
    stopReconnectionTimer();

    // If online and host, sync to guest
    if (isOnline && isHost && roomId && opponentConnected) {
      syncGameState(newState);
    }
  };

  // Debounced state sync to prevent network spam
  const pendingSyncRef = React.useRef<NodeJS.Timeout | null>(null);
  const lastSyncedStateRef = React.useRef<string | null>(null);

  const syncGameState = React.useCallback((state: TwoPlayerState, winnerPlayer?: Player) => {
    if (!isHost || !roomId) return;

    // Convert Sets to arrays for JSON
    const syncState = {
      ...state,
      player1Converted: Array.from(state.player1Converted),
      player2Converted: Array.from(state.player2Converted),
      winner: winnerPlayer
    };

    // Create a hash of the state to check if it changed
    const stateHash = JSON.stringify(syncState);
    if (stateHash === lastSyncedStateRef.current && !winnerPlayer) {
      return; // Skip if state hasn't changed
    }

    // Clear any pending sync
    if (pendingSyncRef.current) {
      clearTimeout(pendingSyncRef.current);
    }

    // Debounce: batch rapid updates into 50ms intervals
    pendingSyncRef.current = setTimeout(() => {
      lastSyncedStateRef.current = stateHash;
      gameWebSocket.send('sync_state', { state: syncState });
      pendingSyncRef.current = null;
    }, winnerPlayer ? 0 : 50); // Immediate sync for win condition
  }, [isHost, roomId]);

  const handleAutoMatch = () => {
    console.log('Starting auto-match with hardcore mode');

    setIsSearchingMatch(true);
    setError(null);
    setIsOnline(true);

    if (!gameWebSocket.isConnected()) {
      console.log('WebSocket not connected, connecting...');
      gameWebSocket.connect();
    }

    let retryCount = 0;
    const maxRetries = 50;

    const tryAutoMatch = () => {
      if (gameWebSocket.isConnected()) {
        console.log('WebSocket connected, sending find_match request');
        const deviceId = localStorage.getItem('deviceId') || Math.random().toString(36).substring(7);
        localStorage.setItem('deviceId', deviceId);

        gameWebSocket.send('find_match', {
          deviceId,
          playerName: playerName,
          rating: player1Rating,
          gameSettings: {
            boardSize: 8,
            gameMode: 'hardcore',
            kingPosition: 'bottom-right'
          }
        });
      } else {
        retryCount++;
        if (retryCount < maxRetries) {
          setTimeout(tryAutoMatch, 100);
        } else {
          console.error('Failed to connect to matchmaking server');
          setError('Failed to connect to server. Please try again.');
          setIsSearchingMatch(false);
        }
      }
    };

    setTimeout(tryAutoMatch, 100);
  };

  const handleCancelMatch = () => {
    console.log('Canceling match search...');
    setIsSearchingMatch(false);
    gameWebSocket.send('cancel_match', {});
  };



  const handleShowOnlineOptions = () => {
    setShowOnlineDialog(true);
  };

  const handleCreateRoom = () => {
    console.log('Creating room...');
    setIsOnline(true);
    setShowOnlineDialog(false);
    setError(null); // Clear previous errors

    const tryCreateRoom = () => {
      if (gameWebSocket.isConnected()) {
        console.log('Sending create_room message');
        gameWebSocket.send('create_room', {});
      } else {
        console.log('Waiting for connection...');
        setTimeout(tryCreateRoom, 100);
      }
    };

    setTimeout(tryCreateRoom, 100);
  };

  const handleShowJoinDialog = () => {
    setShowOnlineDialog(false);
    setShowJoinDialog(true);
  };

  const handleJoinRoom = () => {
    if (!joinCode.trim()) return;

    console.log('Joining room:', joinCode);
    setIsOnline(true);
    setShowJoinDialog(false);
    setError(null); // Clear previous errors

    if (!gameWebSocket.isConnected()) {
      gameWebSocket.connect();
    }

    let attempts = 0;
    const tryJoinRoom = () => {
      if (gameWebSocket.isConnected()) {
        gameWebSocket.send('join_room', { roomId: joinCode.trim().toUpperCase() });
      } else if (attempts < 50) {
        attempts++;
        setTimeout(tryJoinRoom, 100);
      } else {
        console.error('Failed to connect to server');
        setIsOnline(false);
        setShowJoinDialog(true);
        setError('Failed to connect to the server. Please try again.');
      }
    };

    tryJoinRoom();
  };

  const handleCopyCode = () => {
    if (roomId) {
      navigator.clipboard.writeText(roomId);
    }
  };

  const handleCopyLink = () => {
    if (roomId) {
      const shareableLink = `${window.location.origin}/two-player?online=true&roomId=${roomId}&isHost=false`;
      navigator.clipboard.writeText(shareableLink);
    }
  };

  const handleMove = (to: Position) => {
    if (!gameState || winner) return;

    // If opponent is temporarily disconnected, block moves until they reconnect or timeout
    if (opponentTemporarilyDisconnected) {
      console.log('Opponent is disconnected. Cannot make a move.');
      return;
    }

    // In online mode, strictly enforce turn-based gameplay
    if (isOnline) {
      // Must have opponent connected
      if (!opponentConnected) {
        console.log('Waiting for opponent to connect');
        return;
      }

      // Simple check: Only allow move if it's your turn
      if (myPlayerNumber !== gameState.currentPlayer) {
        console.log('Not your turn - current player:', gameState.currentPlayer, 'your player:', myPlayerNumber);
        return;
      }
    }

    const currentPlayer = gameState.currentPlayer;
    const currentPos = currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;

    // HARDCORE MODE: Check if clicking on opponent's king position
    const isHardcoreMode = gameState.gameMode === 'hardcore';
    const isDirectKingCapture = isHardcoreMode && to.row === opponentPos.row && to.col === opponentPos.col;

    // Validate move - in hardcore mode, clicking opponent's king is ALWAYS valid
    if (isDirectKingCapture) {
      console.log('🎯 HARDCORE MODE: Direct opponent king capture - instant win!');
    } else {
      if (!isValidMoveForPlayer(currentPos, to, currentAbility, currentPlayer, gridSize)) {
        console.log('Invalid move');
        return;
      }
    }

    // Get path - use wall-aware path for maze mode
    let path: Position[];
    if (isDirectKingCapture) {
      path = [to];
    } else if (gameState.gameMode === 'maze' && gameState.walls && gameState.walls.size > 0) {
      const wallPath = getPathWithWalls(currentPos, to, currentAbility, gameState.walls);
      if (wallPath === null) {
        console.log('Move blocked by wall');
        return;
      }
      path = wallPath;
    } else {
      path = getPath(currentPos, to, currentAbility);
    }

    // Check if opponent king is in the path (for non-direct hardcore captures)
    let capturedOpponentKingInPath = false;
    if (isHardcoreMode && !isDirectKingCapture) {
      for (const pos of path) {
        if (pos.row === opponentPos.row && pos.col === opponentPos.col) {
          capturedOpponentKingInPath = true;
          console.log('🎯 HARDCORE MODE: Opponent king captured in path - instant win!');
          break;
        }
      }
    }

    // Execute move
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));

    // Convert tiles along path - capturing opponent's tiles based on game mode
    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);

    // Get current game mode from state
    const currentGameMode = gameState.gameMode || 'conquest';

    path.forEach(pos => {
      const key = `${pos.row},${pos.col}`;

      if (currentPlayer === 1) {
        // In casual mode, only add if not already owned by opponent
        if (currentGameMode === 'casual') {
          if (!player2Converted.has(key)) {
            player1Converted.add(key);
          }
        } else {
          // Player 1 captures this tile in conquest/hardcore
          player1Converted.add(key);
          player2Converted.delete(key);
        }
      } else {
        // In casual mode, only add if not already owned by opponent
        if (currentGameMode === 'casual') {
          if (!player1Converted.has(key)) {
            player2Converted.add(key);
          }
        } else {
          // Player 2 captures this tile in conquest/hardcore
          player2Converted.add(key);
          player1Converted.delete(key);
        }
      }
    });

    // Get new ability from landing tile
    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    // Only reset to King if landing on a tile that was already converted before this move
    const opponentConverted = currentPlayer === 1 ? gameState.player2Converted : gameState.player1Converted;
    const ownConverted = currentPlayer === 1 ? gameState.player1Converted : gameState.player2Converted;
    const toKey = `${to.row},${to.col}`;

    const wasAlreadyConverted = ownConverted.has(toKey) || opponentConverted.has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    // MAZE MODE: Special turn sequence
    if (gameState.gameMode === 'maze') {
      if (currentPlayer === 1) {
        if (gameState.mazePhase === 'piece') {
          // Player 1 just moved piece, now enters wall placement phase
          const newState: TwoPlayerState = {
            ...gameState,
            board: newBoard,
            player1Pos: to,
            player1Ability: newAbility,
            player1Converted,
            player2Converted,
            player1Moves: gameState.player1Moves + 1,
            mazePhase: 'wall',
            selectedWallTile: null
          };
          setGameState(newState);
          
          if (isOnline && roomId) {
            gameWebSocket.send('move', {
              roomId,
              newState: {
                ...newState,
                player1Converted: Array.from(newState.player1Converted),
                player2Converted: Array.from(newState.player2Converted),
                walls: newState.walls ? Array.from(newState.walls) : []
              }
            });
          }
          return;
        }
        // Wall phase is handled by handleWallClick
      } else {
        // Player 2's turn in maze mode - gets 4 moves
        const movesThisTurn = (gameState.player2MovesThisTurn || 0) + 1;
        const switchToPlayer1 = movesThisTurn >= 4;
        
        const mazeState: TwoPlayerState = {
          ...gameState,
          board: newBoard,
          player2Pos: to,
          player2Ability: newAbility,
          player2Converted,
          player1Converted,
          player2Moves: gameState.player2Moves + 1,
          currentPlayer: switchToPlayer1 ? 1 : 2,
          player2MovesThisTurn: switchToPlayer1 ? 0 : movesThisTurn,
          mazePhase: switchToPlayer1 ? 'piece' : undefined
        };
        setGameState(mazeState);
        
        if (isOnline && roomId) {
          gameWebSocket.send('move', {
            roomId,
            newState: {
              ...mazeState,
              player1Converted: Array.from(mazeState.player1Converted),
              player2Converted: Array.from(mazeState.player2Converted),
              walls: mazeState.walls ? Array.from(mazeState.walls) : []
            }
          });
        }
        return;
      }
    }

    // Update state
    const newState: TwoPlayerState = {
      ...gameState,
      board: newBoard,
      currentPlayer: currentPlayer === 1 ? 2 : 1,
      player1Converted,
      player2Converted,
    };

    if (currentPlayer === 1) {
      newState.player1Pos = to;
      newState.player1Ability = newAbility;
      newState.player1Moves = gameState.player1Moves + 1;
    } else {
      newState.player2Pos = to;
      newState.player2Ability = newAbility;
      newState.player2Moves = gameState.player2Moves + 1;
    }

    // Check win condition BEFORE updating state if we have a winner
    let gameWinner: Player | null = null;

    // HARDCORE MODE: Instant win if opponent king was captured (direct OR in path)
    if (currentGameMode === 'hardcore' && (isDirectKingCapture || capturedOpponentKingInPath)) {
      gameWinner = currentPlayer;
      console.log('🎯 HARDCORE MODE WIN: Player', currentPlayer, 'captured opponent king!');
    } else {
      // Standard win condition: all tiles converted
      const totalTiles = gridSize * gridSize;
      const p1Score = player1Converted.size;
      const p2Score = player2Converted.size;

      if (p1Score + p2Score >= totalTiles) {
        gameWinner = p1Score > p2Score ? 1 : 2;
        console.log('WIN by tile control - Player', gameWinner, 'controls more tiles!');
      }
    }

    // Trigger win BEFORE updating state if we have a winner
    if (gameWinner) {
      setWinner(gameWinner);
      setShowWinDialog(true);
      setGameState(newState);

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    } else {
      setGameState(newState);
    }

    // In online mode, sync the move with winner info
    if (isOnline && roomId && opponentConnected) {
      const isHardcoreWin = currentGameMode === 'hardcore' && (isDirectKingCapture || capturedOpponentKingInPath);

      if (isHost) {
        // Host syncs full state to guest after their move with winner
        console.log('Host syncing state after move, winner:', gameWinner, 'hardcore win:', isHardcoreWin);
        syncGameState(newState, gameWinner || undefined);
      } else {
        // Guest sends their move to host with winner info
        console.log('Guest (player 2) sending move to host, winner:', gameWinner, 'hardcore win:', isHardcoreWin);
        gameWebSocket.send('guest_move', {
          roomId,
          newState: {
            ...newState,
            player1Converted: Array.from(newState.player1Converted),
            player2Converted: Array.from(newState.player2Converted),
          },
          winner: gameWinner || undefined,
          isHardcoreWin,
          capturedKingPos: isHardcoreWin ? opponentPos : undefined
        });
      }
    }
  };

  // Handle wall placement click for Maze Runner mode
  const handleWallClick = (clickedPos: Position) => {
    if (!gameState || winner) return;
    if (gameState.gameMode !== 'maze') return;
    if (gameState.currentPlayer !== 1) return;
    if (gameState.mazePhase !== 'wall') return;
    
    const walls = gameState.walls || new Set<string>();
    const selectedTile = gameState.selectedWallTile;
    
    if (!selectedTile) {
      // First click: select the tile to place wall from
      // Valid tiles are any adjacent to the board (we'll use player's current position as anchor)
      setGameState({
        ...gameState,
        selectedWallTile: clickedPos
      });
    } else {
      // Second click: place wall between selectedTile and clickedPos
      // Check if clickedPos is adjacent to selectedTile
      const dr = Math.abs(clickedPos.row - selectedTile.row);
      const dc = Math.abs(clickedPos.col - selectedTile.col);
      const isAdjacent = (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
      
      if (!isAdjacent) {
        // Not adjacent, reset selection
        setGameState({
          ...gameState,
          selectedWallTile: null
        });
        return;
      }
      
      // Create wall between the two tiles
      const wallKey = createWallKey(selectedTile, clickedPos);
      
      if (walls.has(wallKey)) {
        // Wall already exists, reset selection
        setGameState({
          ...gameState,
          selectedWallTile: null
        });
        return;
      }
      
      // Add the wall
      const newWalls = new Set(walls);
      newWalls.add(wallKey);
      
      // Switch to Player 2's turn
      const newState: TwoPlayerState = {
        ...gameState,
        walls: newWalls,
        selectedWallTile: null,
        currentPlayer: 2,
        player2MovesThisTurn: 0,
        mazePhase: undefined
      };
      
      setGameState(newState);
      
      // Sync online if needed
      if (isOnline && roomId) {
        gameWebSocket.send('move', {
          roomId,
          newState: {
            ...newState,
            player1Converted: Array.from(newState.player1Converted),
            player2Converted: Array.from(newState.player2Converted),
            walls: Array.from(newState.walls || [])
          }
        });
      }
    }
  };

  const handleRematch = () => {
    setShowWinDialog(false);
    setWinner(null);
    startNewGame(gameMode); // Restart with the same game mode
  };

  const handleGameEnd = async (winnerPlayer: Player) => {
    setWinner(winnerPlayer);
    setShowWinDialog(true);

    // Record match result for online PvP matches
    if (isOnline && roomId && gameState) {
      try {
        const deviceId = localStorage.getItem('deviceId');
        if (!deviceId) {
          console.error('No device ID found');
          return;
        }

        // Get player profile to get the profile ID
        const profileResponse = await fetch('/api/player/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId })
        });
        const profile = await profileResponse.json();

        // Record the match result
        const matchResponse = await fetch('/api/match/result', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            player1Id: profile.id,
            player2Id: null, // We don't have opponent's profile ID in PvP
            isBot: false,
            winnerId: winnerPlayer === myPlayerNumber ? profile.id : null,
            gameMode: gameState.gameMode,
            movesPlayed: gameState.player1Moves + gameState.player2Moves,
            durationSeconds: Math.floor((Date.now() - gameStartTime) / 1000)
          })
        });

        if (matchResponse.ok) {
          const result = await matchResponse.json();
          console.log('Match result recorded:', result);
        }
      } catch (error) {
        console.error('Failed to record match result:', error);
      }
    }

    // If online and host, sync to guest
    if (isOnline && isHost && roomId && opponentConnected && gameState) {
      syncGameState(gameState, winnerPlayer);
    }
  };


  if (!gameState) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const tileSize = 40;
  const gap = 6;

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      {/* Auto-Match Dialog */}
      <Dialog open={isSearchingMatch} onOpenChange={(open) => !open && handleCancelMatch()}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Finding Match...
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="w-16 h-16 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
            <p className="text-sm text-accent">This may take a moment...</p>
          </div>
          <DialogFooter className="sm:justify-center">
            <Button
              onClick={handleCancelMatch}
              variant="outline"
              className="w-full"
            >
              Cancel Search
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Online Options Dialog */}
      <Dialog open={showOnlineDialog} onOpenChange={setShowOnlineDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Online Multiplayer
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <Button
              onClick={handleCreateRoom}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 h-12"
            >
              <Wifi className="w-5 h-5 mr-2" />
              Create Game Room
            </Button>
            <Button
              onClick={handleShowJoinDialog}
              variant="outline"
              className="w-full h-12 text-[#ffbf00]"
            >
              Join Game Room
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Join Room Dialog */}
      <Dialog open={showJoinDialog} onOpenChange={setShowJoinDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Join Game Room
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <Input
              placeholder="Enter room code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.replace(/[^A-Z0-9]/gi, '').toUpperCase())}
              maxLength={12}
              className="text-center text-lg font-mono tracking-wider text-[#ffbf00]"
            />
            <Button
              onClick={handleJoinRoom}
              disabled={!joinCode.trim()}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Join Room
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="relative z-10 w-full max-w-6xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => setLocation('/')}
              variant="outline"
              className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            {!isOnline && (
              <Button
                onClick={() => setLocation('/bot-game')}
                variant="outline"
                className="border-primary/50 text-primary hover:bg-primary/10"
              >
                🤖
              </Button>
            )}
          </div>
          <div className="flex flex-col items-center gap-2">
            {isOnline && roomId && (
              <div className="flex items-center gap-2 px-4 py-2 bg-primary/20 rounded-lg border border-primary/50">
                <span className="text-xs text-accent">Room Code:</span>
                <span className="text-lg font-mono font-bold text-primary tracking-wider">{roomId}</span>
                <Button
                  onClick={handleCopyCode}
                  variant="outline"
                  size="icon"
                  className="shrink-0 h-7 w-7 border-[#ffbf00]/50 hover:bg-[#ffbf00]/10"
                >
                  <Copy className="w-3 h-3 text-[#ffbf00]" />
                </Button>
              </div>
            )}
            <h1 className="text-2xl font-display font-bold text-primary text-shadow-glow flex items-center gap-2">
              <Users className="w-6 h-6" />
              Two Player
            </h1>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  if (isOnline && opponentConnected) {
                    startNewGame('hardcore');
                  } else if (!isOnline) {
                    startNewGame('hardcore');
                  }
                }}
                disabled={isOnline && !opponentConnected}
                className="border-primary text-primary hover:bg-primary/10"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                New Game
              </Button>
            </div>
            {!isOnline && (
              <div className="flex flex-col gap-2">
                <Button
                  onClick={handleAutoMatch}
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Users className="w-4 h-4 mr-2" />
                  Auto Match
                </Button>
                <Button
                  onClick={handleShowOnlineOptions}
                  variant="outline"
                  className="border-primary text-primary hover:bg-primary/10"
                >
                  <Wifi className="w-4 h-4 mr-2" />
                  Custom Room
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Connection status & Error messages */}
        <Card className="mb-4 p-4 bg-card/50 backdrop-blur-sm border border-border/50">
          <div className="flex items-center justify-center gap-2">
            <div className={cn(
              "w-2 h-2 rounded-full",
              opponentConnected ? "bg-green-500 animate-pulse" : "bg-yellow-500 animate-pulse"
            )} />
            <p className="text-center text-primary">
              {opponentConnected
                ? 'Both Players Connected - Game Ready!'
                : isHost
                  ? 'Waiting for opponent...'
                  : 'Connecting...'}
            </p>
          </div>
        </Card>

        {error && !opponentTemporarilyDisconnected && (
          <div className="mb-4 p-3 bg-primary/10 border border-primary/30 rounded-lg text-primary text-sm">
            {error}
          </div>
        )}

        {opponentTemporarilyDisconnected && (
          <div className="mb-4 p-3 bg-yellow-500/20 border border-yellow-500/50 rounded-lg text-yellow-200 text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <WifiOff className="w-4 h-4" />
              <span>Opponent disconnected. Waiting for reconnection...</span>
            </div>
            <div className="font-mono font-bold">{reconnectionTimer}s</div>
          </div>
        )}


        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Player 2 Stats - Red in top-left */}
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-red-500/50">
            <h2
              className="text-xl font-bold text-red-500 mb-2 cursor-pointer hover:underline"
              onClick={async () => {
                if (myPlayerNumber === 2) {
                  // Show own profile
                  try {
                    const deviceId = localStorage.getItem('deviceId');
                    const response = await fetch('/api/player/profile', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ deviceId })
                    });
                    const data = await response.json();
                    setSelectedPlayer(data);
                    setShowPlayerProfile(true);
                  } catch (e) {
                    console.error('Failed to load profile:', e);
                  }
                } else if (opponentProfileId && myPlayerNumber === 1) {
                  // Show opponent profile
                  try {
                    const response = await fetch(`/api/player/public/${opponentProfileId}`);
                    const data = await response.json();
                    setSelectedPlayer(data);
                    setShowPlayerProfile(true);
                  } catch (e) {
                    console.error('Failed to load opponent profile:', e);
                  }
                }
              }}
            >
              {myPlayerNumber === 2 ? `${playerName} (You)` : opponentName}
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className="font-bold text-red-500">{gameState.player2Converted.size}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className="font-bold text-red-500">{gameState.player2Moves}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece type={gameState.player2Ability} isKing={false} isCurrent={false} />
              </div>
              {gameState.currentPlayer === 2 && (
                <div className="text-center mt-3 px-3 py-2 bg-red-500/20 rounded-lg border border-red-500/50">
                  <span className="font-bold text-red-500">YOUR TURN</span>
                </div>
              )}
            </div>
          </Card>

          {/* Board */}
          <div className="flex flex-col items-center justify-center gap-2">
            {/* Maze Mode Phase Indicator */}
            {gameState.gameMode === 'maze' && gameState.currentPlayer === 1 && (
              <div className={cn(
                "px-4 py-2 rounded-lg text-sm font-bold text-center",
                gameState.mazePhase === 'piece' 
                  ? "bg-blue-500/20 border border-blue-500/50 text-blue-400"
                  : "bg-yellow-500/20 border border-yellow-500/50 text-yellow-400"
              )}>
                {gameState.mazePhase === 'piece' 
                  ? "Move your piece" 
                  : gameState.selectedWallTile 
                    ? "Click adjacent tile to place wall" 
                    : "Click a tile to start wall placement"}
              </div>
            )}
            {gameState.gameMode === 'maze' && gameState.currentPlayer === 2 && (
              <div className="px-4 py-2 rounded-lg text-sm font-bold text-center bg-red-500/20 border border-red-500/50 text-red-400">
                Player 2 moves: {(gameState.player2MovesThisTurn || 0) + 1}/4
              </div>
            )}
            
            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <div
                className="grid w-fit bg-background/30 p-2 rounded-lg relative"
                style={{
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                  gap: `${gap}px`
                }}
              >
                {gameState.board.map((row, r) => (
                  row.map((tile, c) => {
                    const isP1 = r === gameState.player1Pos.row && c === gameState.player1Pos.col;
                    const isP2 = r === gameState.player2Pos.row && c === gameState.player2Pos.col;

                    // Determine if this tile is valid to click - use validMoves as source of truth
                    const isValid = validMoves.has(`${r},${c}`)

                    const isP1Converted = gameState.player1Converted.has(`${r},${c}`);
                    const isP2Converted = gameState.player2Converted.has(`${r},${c}`);

                    // Check if in wall placement phase
                    const isWallPhase = gameState.gameMode === 'maze' && gameState.mazePhase === 'wall' && gameState.currentPlayer === 1;
                    const isWallSelected = gameState.selectedWallTile?.row === r && gameState.selectedWallTile?.col === c;
                    
                    // In wall phase, check if this tile is adjacent to selected tile
                    const canPlaceWallHere = isWallPhase && gameState.selectedWallTile && (
                      (Math.abs(r - gameState.selectedWallTile.row) === 1 && c === gameState.selectedWallTile.col) ||
                      (Math.abs(c - gameState.selectedWallTile.col) === 1 && r === gameState.selectedWallTile.row)
                    );

                    return (
                      <button
                        key={`${r}-${c}`}
                        onClick={() => {
                          if (isWallPhase) {
                            handleWallClick({ row: r, col: c });
                          } else if (isValid) {
                            handleMove({ row: r, col: c });
                          }
                        }}
                        disabled={!isValid && !isWallPhase}
                        className={cn(
                          "rounded-md flex items-center justify-center relative overflow-hidden",
                          "transition-all duration-200 border-2",
                          "bg-card border-border/30",

                          isP1Converted && !isP1 && "bg-blue-500/10 border-blue-500/30",
                          isP2Converted && !isP2 && "bg-red-500/10 border-red-500/30",

                          isP1 && "bg-blue-500 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.6)] z-10 scale-110",
                          isP2 && "bg-red-500 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.6)] z-10 scale-110",

                          isValid && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                          !isValid && !isP1 && !isP2 && !isWallPhase && "opacity-80",
                          
                          // Wall placement phase styling
                          isWallPhase && !isWallSelected && "cursor-pointer hover:border-yellow-500/50",
                          isWallSelected && "bg-yellow-500/30 border-yellow-500 shadow-[0_0_15px_rgba(234,179,8,0.5)]",
                          canPlaceWallHere && "bg-orange-500/20 border-orange-500/50 animate-pulse cursor-pointer"
                        )}
                        style={{
                          width: tileSize,
                          height: tileSize,
                          fontSize: '16px'
                        }}
                      >
                        {isValid && (
                          <div className="absolute w-2 h-2 rounded-full bg-accent animate-pulse z-50 top-1 left-1" />
                        )}
                        <ChessPiece
                          type={tile.type}
                          isKing={isP1Converted || isP2Converted}
                          isCurrent={isP1 || isP2}
                        />
                      </button>
                    );
                  })
                ))}
              </div>
            </Card>
          </div>

          {/* Player 1 Stats - Blue in bottom-right */}
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-blue-500/50">
            <h2
              className="text-xl font-bold text-blue-500 mb-2 cursor-pointer hover:underline"
              onClick={async () => {
                if (myPlayerNumber === 1) {
                  // Show own profile
                  try {
                    const deviceId = localStorage.getItem('deviceId');
                    const response = await fetch('/api/player/profile', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ deviceId })
                    });
                    const data = await response.json();
                    setSelectedPlayer(data);
                    setShowPlayerProfile(true);
                  } catch (e) {
                    console.error('Failed to load profile:', e);
                  }
                } else if (opponentProfileId && myPlayerNumber === 2) {
                  // Show opponent profile
                  try {
                    const response = await fetch(`/api/player/public/${opponentProfileId}`);
                    const data = await response.json();
                    setSelectedPlayer(data);
                    setShowPlayerProfile(true);
                  } catch (e) {
                    console.error('Failed to load opponent profile:', e);
                  }
                }
              }}
            >
              {myPlayerNumber === 1 ? `${playerName} (You)` : opponentName}
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className="font-bold text-blue-500">{gameState.player1Converted.size}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className="font-bold text-blue-500">{gameState.player1Moves}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece type={gameState.player1Ability} isKing={false} isCurrent={false} />
              </div>
              {gameState.currentPlayer === 1 && (
                <div className="text-center mt-3 px-3 py-2 bg-blue-500/20 rounded-lg border border-blue-500/50">
                  <span className="font-bold text-blue-500">YOUR TURN</span>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>



      {/* Room Created Dialog */}
      <Dialog open={showRoomCreatedDialog} onOpenChange={setShowRoomCreatedDialog}>
        <DialogContent className="w-[280px] max-w-[280px] bg-card border-primary/20 p-3 gap-2">
          <button
            onClick={() => setShowRoomCreatedDialog(false)}
            className="absolute right-3 top-3 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none z-10"
          >
            <X className="h-4 w-4 text-[#ffbf00]" />
            <span className="sr-only">Close</span>
          </button>

          <DialogHeader className="space-y-0">
            <DialogTitle className="text-center text-base font-display text-primary flex items-center justify-center gap-1.5">
              <CheckCircle className="w-4 h-4" />
              Room Created!
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-1.5">
            <div className="bg-background/50 p-1.5 rounded border border-primary/30">
              <p className="text-[10px] text-accent mb-0.5">Room Code:</p>
              <div className="flex gap-1.5">
                <div className="flex-1 bg-background/80 p-1.5 rounded border border-border/50 overflow-hidden">
                  <p className="text-sm font-mono font-bold text-primary text-center truncate">
                    {roomId}
                  </p>
                </div>
                <Button
                  onClick={handleCopyCode}
                  variant="outline"
                  size="icon"
                  className="shrink-0 h-7 w-7 border-[#ffbf00]/50 hover:bg-[#ffbf00]/10"
                >
                  <Copy className="w-3 h-3 text-[#ffbf00]" />
                </Button>
              </div>
            </div>

            <div className="bg-background/50 p-1.5 rounded border border-primary/30">
              <p className="text-[10px] text-accent mb-0.5">Share Link:</p>
              <div className="flex gap-1.5">
                <div className="flex-1 bg-background/80 p-1.5 rounded border border-border/50 overflow-hidden">
                  <p className="text-[10px] text-[#ffbf00] leading-tight break-all">
                    {roomId && `kings-path.com/two-player?online=true&roomId=${roomId}&isHost=false`}
                  </p>
                </div>
                <Button
                  onClick={handleCopyLink}
                  variant="outline"
                  size="icon"
                  className="shrink-0 h-7 w-7 border-[#ffbf00]/50 hover:bg-[#ffbf00]/10"
                >
                  <Copy className="w-3 h-3 text-[#ffbf00]" />
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter className="sm:justify-center pt-0">
            <Button
              onClick={() => setShowRoomCreatedDialog(false)}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 h-8 text-sm"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Player Profile Dialog */}
      <Dialog open={showPlayerProfile} onOpenChange={setShowPlayerProfile}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center gap-2">
              <User className="w-5 h-5" />
              {selectedPlayer?.playerName || 'Player Profile'}
            </DialogTitle>
          </DialogHeader>
          {selectedPlayer && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-background/50 rounded-lg border border-primary/30">
                  <div className="text-sm text-accent">Rating</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.rating}</div>
                </div>
                <div className="p-3 bg-background/50 rounded-lg border border-primary/30">
                  <div className="text-sm text-accent">Games</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.gamesPlayed}</div>
                </div>
                <div className="p-3 bg-background/50 rounded-lg border border-primary/30">
                  <div className="text-sm text-accent">Wins</div>
                  <div className="text-2xl font-bold text-green-500">{selectedPlayer.gamesWon}</div>
                </div>
                <div className="p-3 bg-background/50 rounded-lg border border-primary/30">
                  <div className="text-sm text-accent">Win Rate</div>
                  <div className="text-2xl font-bold text-primary">
                    {selectedPlayer.gamesPlayed > 0 
                      ? Math.round((selectedPlayer.gamesWon / selectedPlayer.gamesPlayed) * 100)
                      : 0}%
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setShowPlayerProfile(false)} className="w-full">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Win Dialog */}
      <Dialog open={showWinDialog} onOpenChange={setShowWinDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <Trophy className="w-8 h-8" />
              {winner === myPlayerNumber ? 'You Win!' : 'You Lose'}
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              <div className="space-y-2">
                <div className="text-lg">
                  {winner === myPlayerNumber ? (
                    <>
                      You defeated{' '}
                      <span className="font-bold text-primary">{opponentName}</span>
                    </>
                  ) : (
                    <>
                      You lost to{' '}
                      <span className="font-bold text-primary">{opponentName}</span>
                    </>
                  )}
                </div>
                <div className="text-lg">
                  <span className={winner === 1 ? "text-blue-500 font-bold" : "text-red-500 font-bold"}>
                    {winner === 1 ? (myPlayerNumber === 1 ? playerName : opponentName) : (myPlayerNumber === 2 ? playerName : opponentName)}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === 1 ? gameState?.player1Converted.size : gameState?.player2Converted.size}
                  </span> tiles
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Button
                onClick={handleRematch}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Rematch
              </Button>
              <Button
                onClick={() => setLocation('/')}
                variant="outline"
                className="flex-1"
              >
                Menu
              </Button>
            </div>
            {isOnline && opponentProfileId && (
              <Button
                onClick={async () => {
                  try {
                    const deviceId = localStorage.getItem('deviceId');
                    const profileResponse = await fetch('/api/player/profile', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ deviceId })
                    });
                    const myProfile = await profileResponse.json();

                    const response = await fetch('/api/friends/request', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        requesterId: myProfile.id,
                        addresseeId: opponentProfileId
                      })
                    });
                    if (response.ok) {
                      alert('Friend request sent!');
                    }
                  } catch (error) {
                    console.error('Error sending friend request:', error);
                  }
                }}
                variant="outline"
                className="w-full border-primary/50 text-primary hover:bg-primary/10"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Add Opponent as Friend
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}