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
import { RotateCcw, Trophy, ArrowLeft, Users, Wifi, Copy, CheckCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';
import { ChessPiece } from '@/components/game/ChessPiece';
import { gameWebSocket } from '@/lib/websocket';

type Player = 1 | 2;
type GameMode = 'casual' | 'conquest' | 'hardcore';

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
function isValidMoveForPlayer(from: Position, to: Position, ability: PieceType, player: Player, gridSize: number): boolean {
  if (ability !== 'P') {
    return isValidMove(from, to, ability);
  }

  // Pawn movement adjusted for each player - always move toward opponent
  const dr = to.row - from.row;
  const dc = Math.abs(to.col - from.col);

  if (player === 1) {
    // Player 1 starts at top-left (0,0), moves toward bottom-right
    // So pawns move down (increasing row) and can move diagonally
    return dr === 1 && dc <= 1;
  } else {
    // Player 2 starts at bottom-right, moves toward top-left
    // So pawns move up (decreasing row) and can move diagonally
    return dr === -1 && dc <= 1;
  }
}

// Get valid moves for a player
function getValidMovesForPlayer(
  board: BoardState,
  pos: Position,
  ability: PieceType,
  player: Player,
  gridSize: number
): Position[] {
  const moves: Position[] = [];
  const size = board.length;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isValidMoveForPlayer(pos, { row: r, col: c }, ability, player, gridSize)) {
        moves.push({ row: r, col: c });
      }
    }
  }
  return moves;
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
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [myPlayerNumber, setMyPlayerNumber] = useState<Player | null>(null);
  const [showRoomCreatedDialog, setShowRoomCreatedDialog] = useState(false);
  const [showRulesDialog, setShowRulesDialog] = useState(false);
  const [gameMode, setGameMode] = useState<GameMode>('conquest');
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [playingBot, setPlayingBot] = useState(false);
  const [error, setError] = useState<string | null>(null); // Added error state
  const [showBotDifficultyDialog, setShowBotDifficultyDialog] = useState(false);
  const [botDifficulty, setBotDifficulty] = useState(5);
  const [showGameSetupDialog, setShowGameSetupDialog] = useState(false);
  const [setupKingPosition, setSetupKingPosition] = useState<'bottom-right' | 'bottom-left' | 'top-left'>('bottom-right');
  const [setupBoardSize, setSetupBoardSize] = useState<4 | 6 | 8>(8);
  const [setupGameMode, setSetupGameMode] = useState<GameMode>('conquest');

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
                console.error('Failed to connect to server for auto-join after 2 minutes');
                clearInterval(autoJoinInterval);
              }
            }
          }, 2000); // 2 second interval between join attempts

          return () => clearInterval(autoJoinInterval);
        }
      }
    }
  }, []);

  useEffect(() => {
    startNewGame(gameMode);

    return () => {
      if (isOnline) {
        // Only clear cache if user deliberately left (not just switching apps)
        // Cache expires after 1 hour anyway
        gameWebSocket.disconnect();
      }
    };
  }, []);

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
    };

    const handleRoomCreated = (data: any) => {
      console.log('Room created:', data.roomId);
      setRoomId(data.roomId);
      setIsHost(true);
      setMyPlayerNumber(1);
      setShowRoomCreatedDialog(true);

      // Store room state for reconnection (cached for 1 hour)
      localStorage.setItem('activeRoomId', data.roomId);
      localStorage.setItem('isRoomHost', 'true');
      localStorage.setItem('roomCreatedAt', Date.now().toString());
    };

    const handleRoomJoined = (data: any) => {
      console.log('✓ Room joined successfully as guest:', data.roomId);
      setRoomId(data.roomId);
      setIsHost(false);
      setMyPlayerNumber(2);
      setOpponentConnected(true);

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
      setOpponentConnected(true);
    };

    const handleMatchFound = (data: any) => {
      console.log('Match found!', data);
      setIsSearchingMatch(false);
      setRoomId(data.roomId);
      setIsHost(data.isHost);
      setMyPlayerNumber(data.isHost ? 1 : 2);
      setIsOnline(true);

      // Silently track if opponent is a bot (for internal use only)
      if (data.opponent?.isBot) {
        setPlayingBot(true);
        // For bot games, immediately mark as connected
        setOpponentConnected(true);
        console.log(`Bot game ready in room ${data.roomId}`);
      } else {
        // For PvP, opponent will trigger connection
        setOpponentConnected(true);
        console.log(`PvP game ready in room ${data.roomId}`);
      }

      // Store room state
      if (data.isHost) {
        localStorage.setItem('activeRoomId', data.roomId);
        localStorage.setItem('isRoomHost', 'true');
        localStorage.setItem('roomCreatedAt', Date.now().toString());
      }
    };

    const handleError = (data: any) => {
      setError(data.message);
      setIsSearchingMatch(false);
    };

    const handleHostReconnected = (data: any) => {
      console.log('Host successfully reconnected to room:', data.roomId, 'Guest connected:', data.hasGuest);
      setRoomId(data.roomId);
      setIsHost(true);
      setMyPlayerNumber(1);
      setOpponentConnected(data.hasGuest || false);
    };

    const handleGameStateSync = (data: any) => {
      console.log('Received game state from host');
      if (data.state) {
        // Convert Sets from arrays
        const state = {
          ...data.state,
          player1Converted: new Set(data.state.player1Converted),
          player2Converted: new Set(data.state.player2Converted)
        };
        setGameState(state);

        // Check for winner
        if (data.state.winner) {
          setWinner(data.state.winner);
          setShowWinDialog(true);
        }
      }
    };

    const handleGuestMove = (data: any) => {
      console.log('Host received guest move from player 2');
      if (data.newState && isHost) {
        // Convert Sets from arrays
        const state = {
          ...data.newState,
          player1Converted: new Set(data.newState.player1Converted),
          player2Converted: new Set(data.newState.player2Converted)
        };
        setGameState(state);

        // Check for winner
        if (data.newState.winner) {
          setWinner(data.newState.winner);
          setShowWinDialog(true);
        }

        // Sync confirmed state back to guest
        syncGameState(state, data.newState.winner);
      }
    };

    const handleOpponentDisconnected = () => {
      setError('Opponent disconnected');
      setOpponentConnected(false);
    };

    gameWebSocket.on('connected', handleConnected);
    gameWebSocket.on('disconnected', handleDisconnected);
    gameWebSocket.on('room_created', handleRoomCreated);
    gameWebSocket.on('room_joined', handleRoomJoined);
    gameWebSocket.on('player_joined', handlePlayerJoined);
    gameWebSocket.on('match_found', handleMatchFound);
    gameWebSocket.on('error', handleError);
    gameWebSocket.on('opponent_disconnected', handleOpponentDisconnected);
    gameWebSocket.on('game_state_sync', handleGameStateSync); // Changed from state_sync
    gameWebSocket.on('guest_move', handleGuestMove); // Changed from state_sync
    // Removed reconnect_success as it's handled by handleConnected logic

    return () => {
      gameWebSocket.off('connected', handleConnected);
      gameWebSocket.off('disconnected', handleDisconnected);
      gameWebSocket.off('room_created', handleRoomCreated);
      gameWebSocket.off('room_joined', handleRoomJoined);
      gameWebSocket.off('player_joined', handlePlayerJoined);
      gameWebSocket.off('match_found', handleMatchFound);
      gameWebSocket.off('error', handleError);
      gameWebSocket.off('opponent_disconnected', handleOpponentDisconnected);
      gameWebSocket.off('game_state_sync', handleGameStateSync);
      gameWebSocket.off('guest_move', handleGuestMove);
    };
  }, [isOnline, isHost, roomId]); // Added roomId dependency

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
      gridSize
    );
    const moveSet = new Set(moves.map(m => `${m.row},${m.col}`));

    setValidMoves(moveSet);
  }, [gameState, winner, gridSize]);

  // Separate effect for bot moves to avoid dependency issues
  useEffect(() => {
    if (!gameState || winner || !playingBot) return;

    // Only make bot move if it's bot's turn (player 2)
    if (gameState.currentPlayer === 2) {
      console.log('Bot\'s turn - making move...');
      const timer = setTimeout(() => {
        makeBotMove();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [gameState?.currentPlayer, playingBot, winner]);

  const makeBotMove = () => {
    if (!gameState || winner) return;

    // Get all valid moves for bot (player 2)
    const botPos = gameState.player2Pos;
    const botAbility = gameState.player2Ability;
    const validMovesArray = getValidMovesForPlayer(
      gameState.board,
      botPos,
      botAbility,
      2,
      gridSize
    );

    // Filter out current position
    const availableMoves = validMovesArray.filter(
      move => !(move.row === botPos.row && move.col === botPos.col)
    );

    if (availableMoves.length === 0) {
      console.log('Bot has no valid moves');
      return;
    }

    // Simple bot: pick a random valid move
    // For harder difficulty, you could prioritize capturing player tiles
    let selectedMove;

    if (botDifficulty > 5) {
      // Harder bot: try to capture player tiles or move to valuable pieces
      const capturingMoves = availableMoves.filter(move => {
        const key = `${move.row},${move.col}`;
        return gameState.player1Converted.has(key);
      });

      const valuablePieces = ['Q', 'R', 'B', 'N'];
      const valuableMoves = availableMoves.filter(move => {
        const piece = gameState.board[move.row][move.col].type;
        return valuablePieces.includes(piece);
      });

      if (capturingMoves.length > 0) {
        selectedMove = capturingMoves[Math.floor(Math.random() * capturingMoves.length)];
      } else if (valuableMoves.length > 0) {
        selectedMove = valuableMoves[Math.floor(Math.random() * valuableMoves.length)];
      } else {
        selectedMove = availableMoves[Math.floor(Math.random() * availableMoves.length)];
      }
    } else {
      // Easy/medium bot: just pick random move
      selectedMove = availableMoves[Math.floor(Math.random() * availableMoves.length)];
    }

    console.log('Bot moving to:', selectedMove);
    // Execute the bot's move
    handleMove(selectedMove);
  };

  const startNewGame = (selectedMode: GameMode) => {
    const board = generateSymmetricalBoard(gridSize);
    const newState: TwoPlayerState = {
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
      gameMode: selectedMode
    };

    setGameState(newState);
    setGameMode(selectedMode);
    setWinner(null);
    setShowWinDialog(false);
    setShowRulesDialog(false);

    // If online and host, sync to guest
    if (isOnline && isHost && roomId && opponentConnected) {
      syncGameState(newState);
    }
  };

  const syncGameState = (state: TwoPlayerState, winnerPlayer?: Player) => {
    if (!isHost || !roomId) return;

    // Convert Sets to arrays for JSON
    const syncState = {
      ...state,
      player1Converted: Array.from(state.player1Converted),
      player2Converted: Array.from(state.player2Converted),
      winner: winnerPlayer
    };

    console.log('Host syncing state to guest');
    gameWebSocket.send('sync_state', { state: syncState });
  };

  const handleAutoMatch = () => {
    console.log('Starting auto-match...');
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
        // Send player info with match request
        const deviceId = localStorage.getItem('deviceId') || Math.random().toString(36).substring(7);
        localStorage.setItem('deviceId', deviceId);

        gameWebSocket.send('find_match', {
          deviceId,
          playerName: `Player ${deviceId.substring(0, 4)}`,
          rating: 1000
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

  const handleStartBotGame = () => {
    console.log('Starting bot game with difficulty:', botDifficulty);
    setShowBotDifficultyDialog(false);
    setPlayingBot(true);
    setOpponentConnected(true);
    setMyPlayerNumber(1); // Player is always player 1 vs bot

    // Just start a new local game - bot will be simulated locally
    startNewGame(gameMode);
  };

  const handleShowOnlineOptions = () => {
    setShowGameSetupDialog(true);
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

    // In bot mode, only allow player 1 to move
    if (playingBot && gameState.currentPlayer === 2) {
      console.log('Bot\'s turn - player cannot move');
      return;
    }

    // In online mode, strictly enforce that players can only move their own piece
    if (isOnline && !playingBot) {
      // Must have opponent connected
      if (!opponentConnected) {
        console.log('Waiting for opponent to connect');
        return;
      }

      // Host is ALWAYS Player 1, Guest is ALWAYS Player 2
      // Only allow move if current turn matches your player number
      if (myPlayerNumber !== gameState.currentPlayer) {
        console.log('Not your turn - current player:', gameState.currentPlayer, 'your player:', myPlayerNumber);
        return;
      }

      // Extra validation: Host (Player 1) cannot move when it's Player 2's turn
      if (isHost && gameState.currentPlayer === 2) {
        console.log('Host cannot move for Player 2');
        return;
      }

      // Guest (Player 2) cannot move when it's Player 1's turn
      if (!isHost && gameState.currentPlayer === 1) {
        console.log('Guest cannot move for Player 1');
        return;
      }
    }

    const currentPlayer = gameState.currentPlayer;
    const currentPos = currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;

    // HARDCORE MODE: Separate validation path for direct opponent king capture
    const isHardcoreMode = gameState.gameMode === 'hardcore';
    const isDirectKingCapture = isHardcoreMode && to.row === opponentPos.row && to.col === opponentPos.col;

    // Validate move
    if (isDirectKingCapture) {
      // In hardcore mode, clicking opponent's king is ALWAYS valid - instant win
      console.log('HARDCORE MODE: Direct opponent king capture at', opponentPos, '- instant win!');
    } else {
      // Normal move validation for all other moves
      if (!isValidMoveForPlayer(currentPos, to, currentAbility, currentPlayer, gridSize)) {
        console.log('Invalid move');
        return;
      }
    }

    // Get path based on whether this is a direct king capture
    const path = isDirectKingCapture ? [to] : getPath(currentPos, to, currentAbility);

    // Check if opponent king is in the path (for non-direct hardcore captures)
    let capturedOpponentKingInPath = false;
    if (isHardcoreMode && !isDirectKingCapture) {
      for (const pos of path) {
        if (pos.row === opponentPos.row && pos.col === opponentPos.col) {
          capturedOpponentKingInPath = true;
          console.log('HARDCORE MODE: Opponent king captured in path at', opponentPos);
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
          // Don't capture opponent tiles in casual mode
          if (!player2Converted.has(key)) {
            player1Converted.add(key);
          }
        } else {
          // Player 1 captures this tile in conquest/hardcore
          player1Converted.add(key);
          // Remove from opponent in Conquest and Hardcore modes
          player2Converted.delete(key);
        }
      } else {
        // In casual mode, only add if not already owned by opponent
        if (currentGameMode === 'casual') {
          // Don't capture opponent tiles in casual mode
          if (!player1Converted.has(key)) {
            player2Converted.add(key);
          }
        } else {
          // Player 2 captures this tile in conquest/hardcore
          player2Converted.add(key);
          // Remove from opponent in Conquest and Hardcore modes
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

    setGameState(newState);

    // Check win condition
    const totalTiles = gridSize * gridSize;
    const p1Score = newState.player1Converted.size;
    const p2Score = newState.player2Converted.size;

    let gameWinner: Player | null = null;

    // HARDCORE MODE: Instant win if opponent king was captured
    if (currentGameMode === 'hardcore' && (isDirectKingCapture || capturedOpponentKingInPath)) {
      gameWinner = currentPlayer;
      console.log('🎯 HARDCORE MODE WIN: Player', currentPlayer, 'captured opponent king!');
    }

    // Standard win condition: all tiles converted (if not already won via king capture)
    if (p1Score + p2Score >= totalTiles) {
      const gameWinner = p1Score > p2Score ? 1 : 2;
      setWinner(gameWinner);
      setShowWinDialog(true);

      // Update player stats only if playing against bot
      if (playingBot) {
        const savedStats = localStorage.getItem('playerStats');
        const stats = savedStats ? JSON.parse(savedStats) : {
          playerName: 'Player',
          gamesPlayed: 0,
          gamesWon: 0,
          rating: 1000
        };

        stats.gamesPlayed += 1;
        if (gameWinner === 1) {
          stats.gamesWon += 1;
          stats.rating += 10;
        } else {
          stats.rating = Math.max(0, stats.rating - 5);
        }

        localStorage.setItem('playerStats', JSON.stringify(stats));
      }

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    }

    // In online mode, sync the move
    if (isOnline && !playingBot && roomId && opponentConnected) {
      if (isHost) {
        // Host syncs full state to guest after their move
        console.log('Host syncing state after move');
        syncGameState(newState, gameWinner || undefined);
      } else {
        // Guest sends their move to host
        console.log('Guest sending move to host');
        gameWebSocket.send('guest_move', { 
          to,
          newState: {
            ...newState,
            player1Converted: Array.from(newState.player1Converted),
            player2Converted: Array.from(newState.player2Converted),
            winner: gameWinner || undefined
          }
        });
      }
    }

    // If playing bot and it's now bot's turn, make bot move after a short delay
    // This logic is now handled by the separate bot move useEffect
  };

  if (!gameState) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const tileSize = 40;
  const gap = 6;

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      {/* Bot Difficulty Dialog */}
      <Dialog open={showBotDifficultyDialog} onOpenChange={setShowBotDifficultyDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              🤖 Select Bot Difficulty
            </DialogTitle>
            <DialogDescription className="text-center text-accent pt-2">
              Choose difficulty level (1 = Easiest, 10 = Hardest)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex justify-center">
              <div className="text-4xl font-bold text-primary">{botDifficulty}</div>
            </div>
            <Slider
              value={[botDifficulty]}
              onValueChange={(values) => setBotDifficulty(values[0])}
              min={1}
              max={10}
              step={1}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-accent px-1">
              <span>Easy</span>
              <span>Medium</span>
              <span>Hard</span>
              <span>Expert</span>
            </div>
          </div>
          <DialogFooter className="sm:justify-center gap-2">
            <Button
              onClick={() => setShowBotDifficultyDialog(false)}
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              onClick={handleStartBotGame}
              className="bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Start Game
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Game Setup Dialog */}
      <Dialog open={showGameSetupDialog} onOpenChange={setShowGameSetupDialog}>
        <DialogContent className="sm:max-w-md bg-background border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Game Setup
            </DialogTitle>
            <DialogDescription className="text-center text-primary pt-2">
              Configure your online game
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <label className="text-sm text-primary mb-2 block font-semibold">Board Size</label>
              <div className="flex gap-2">
                {([4, 6, 8] as const).map((size) => (
                  <Button
                    key={size}
                    onClick={() => setSetupBoardSize(size)}
                    variant={setupBoardSize === size ? "default" : "outline"}
                    className="flex-1"
                  >
                    {size}x{size}
                  </Button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm text-primary mb-2 block font-semibold">King Starting Position</label>
              <div className="space-y-2">
                <Button
                  onClick={() => setSetupKingPosition('bottom-right')}
                  variant={setupKingPosition === 'bottom-right' ? "default" : "outline"}
                  className="w-full"
                >
                  Bottom Right (Standard)
                </Button>
                <Button
                  onClick={() => setSetupKingPosition('bottom-left')}
                  variant={setupKingPosition === 'bottom-left' ? "default" : "outline"}
                  className="w-full"
                >
                  Bottom Left
                </Button>
                <Button
                  onClick={() => setSetupKingPosition('top-left')}
                  variant={setupKingPosition === 'top-left' ? "default" : "outline"}
                  className="w-full"
                >
                  Top Left (Classic)
                </Button>
              </div>
            </div>

            <div>
              <label className="text-sm text-primary mb-2 block font-semibold">Game Mode</label>
              <div className="space-y-2">
                <Button
                  onClick={() => setSetupGameMode('casual')}
                  variant={setupGameMode === 'casual' ? "default" : "outline"}
                  className="w-full"
                >
                  🕊️ Casual Mode
                </Button>
                <Button
                  onClick={() => setSetupGameMode('conquest')}
                  variant={setupGameMode === 'conquest' ? "default" : "outline"}
                  className="w-full"
                >
                  ⚔️ Conquest Mode
                </Button>
                <Button
                  onClick={() => setSetupGameMode('hardcore')}
                  variant={setupGameMode === 'hardcore' ? "default" : "outline"}
                  className="w-full"
                >
                  💀 Hardcore Mode
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter className="sm:justify-center gap-2">
            <Button
              onClick={() => {
                setShowGameSetupDialog(false);
                setShowOnlineDialog(true);
              }}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Continue
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
          <div className="flex gap-2">
            <Button
              onClick={() => setLocation('/')}
              variant="outline"
              className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            {!isOnline && !playingBot && (
              <Button
                onClick={() => setShowBotDifficultyDialog(true)}
                variant="outline"
                className="border-primary/50 text-primary hover:bg-primary/10"
              >
                🤖 Play vs Bot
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
              Two Player Mode
            </h1>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => setShowRulesDialog(true)}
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

        {/* Connection status */}
        {isOnline && !playingBot && (
          <Card className="mb-4 p-4 bg-primary/10 border-primary/30">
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
        )}

        {/* Display error message if any */}
        {error && (
          <Card className="mb-4 p-4 bg-red-500/10 border-red-500/30">
            <p className="text-center text-red-500">{error}</p>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Player 2 Stats - Red in top-left */}
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-red-500/50">
            <h2 className="text-xl font-bold text-red-500 mb-2">
              Player 2 {isOnline && myPlayerNumber === 2 && '(You)'}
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
          <div className="flex items-center justify-center">
            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <div 
                className="grid w-fit bg-background/30 p-2 rounded-lg"
                style={{ 
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                  gap: `${gap}px`
                }}
              >
                {gameState.board.map((row, r) => (
                  row.map((tile, c) => {
                    const isP1 = r === gameState.player1Pos.row && c === gameState.player1Pos.col;
                    const isP2 = r === gameState.player2Pos.row && c === gameState.player2Pos.col;

                    // Determine if this is a valid move
                    let isValid = validMoves.has(`${r},${c}`);

                    // In non-hardcore modes, exclude both player positions
                    if (gameState.gameMode !== 'hardcore') {
                      isValid = isValid && !isP1 && !isP2;
                    } else {
                      // In hardcore mode, allow clicking opponent's king if it's a valid move
                      const isOpponentKing = (gameState.currentPlayer === 1 && isP2) || (gameState.currentPlayer === 2 && isP1);
                      const isOwnPosition = (gameState.currentPlayer === 1 && isP1) || (gameState.currentPlayer === 2 && isP2);

                      // Don't allow clicking your own position, but do allow opponent's position
                      isValid = isValid && !isOwnPosition;
                    }

                    const isP1Converted = gameState.player1Converted.has(`${r},${c}`);
                    const isP2Converted = gameState.player2Converted.has(`${r},${c}`);

                    return (
                      <button
                        key={`${r}-${c}`}
                        onClick={() => isValid && handleMove({ row: r, col: c })}
                        disabled={!isValid}
                        className={cn(
                          "rounded-md flex items-center justify-center relative overflow-hidden",
                          "transition-all duration-200 border-2",
                          "bg-card border-border/30",

                          isP1Converted && !isP1 && "bg-blue-500/10 border-blue-500/30",
                          isP2Converted && !isP2 && "bg-red-500/10 border-red-500/30",

                          isP1 && "bg-blue-500 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.6)] z-10 scale-110",
                          isP2 && "bg-red-500 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.6)] z-10 scale-110",

                          isValid && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                          !isValid && !isP1 && !isP2 && "opacity-80"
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
            <h2 className="text-xl font-bold text-blue-500 mb-2">
              Player 1 {isOnline && myPlayerNumber === 1 && '(You)'}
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

      {/* Rules Dialog - New Game Mode Selection */}
      <Dialog open={showRulesDialog} onOpenChange={setShowRulesDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Start New Game
            </DialogTitle>
            <DialogDescription className="text-center text-accent pt-2">
              Choose your game mode
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <button
              onClick={() => startNewGame('casual')}
              className="w-full p-4 rounded-lg border-2 transition-all text-left border-border/50 bg-background/50 hover:border-primary/50"
            >
              <div className="font-bold text-primary text-lg mb-1">🕊️ Casual Mode</div>
              <div className="text-sm text-accent">
                Tiles cannot be captured by either side. Each player's tiles remain theirs once converted.
              </div>
            </button>

            <button
              onClick={() => startNewGame('conquest')}
              className="w-full p-4 rounded-lg border-2 transition-all text-left border-border/50 bg-background/50 hover:border-primary/50"
            >
              <div className="font-bold text-primary text-lg mb-1">⚔️ Conquest Mode</div>
              <div className="text-sm text-accent">
                Tiles can be captured! Moving through an opponent's tile converts it to yours.
              </div>
            </button>

            <button
              onClick={() => startNewGame('hardcore')}
              className="w-full p-4 rounded-lg border-2 transition-all text-left border-border/50 bg-background/50 hover:border-primary/50"
            >
              <div className="font-bold text-primary text-lg mb-1">💀 Hardcore Mode</div>
              <div className="text-sm text-accent">
                Conquest rules + if your king's last position is captured, you lose immediately!
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>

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

      {/* Win Dialog */}
      <Dialog open={showWinDialog} onOpenChange={setShowWinDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <Trophy className="w-8 h-8" />
              Player {winner} Wins!
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              <div className="space-y-2">
                <div className="text-lg">
                  <span className={winner === 1 ? "text-blue-500 font-bold" : "text-red-500 font-bold"}>
                    Player {winner}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === 1 ? gameState.player1Converted.size : gameState.player2Converted.size}
                  </span> tiles
                </div>
                <div className="text-sm text-accent">
                  <span className="text-blue-500">Player 1: {gameState.player1Converted.size}</span>
                  {' - '}
                  <span className="text-red-500">Player 2: {gameState.player2Converted.size}</span>
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="sm:justify-center gap-2">
            <Button onClick={() => startNewGame(gameMode)} className="bg-primary text-primary-foreground">
              Play Again
            </Button>
            <Button onClick={() => setLocation('/')} variant="outline">
              Back to Menu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}