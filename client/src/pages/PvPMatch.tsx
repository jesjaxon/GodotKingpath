import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { RotateCcw, Trophy, ArrowLeft, Users, Wifi } from 'lucide-react';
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
type GameMode = 'casual' | 'conquest' | 'hardcore';

interface PvPGameState {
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

// Generate truly symmetrical board
function generateSymmetricalBoard(size: number = 8): BoardState {
  const board: BoardState = [];
  const pieceTypes: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];

  for (let r = 0; r < size; r++) {
    const row: any[] = [];
    for (let c = 0; c < size; c++) {
      row.push({ row: r, col: c, type: 'K', isKing: false });
    }
    board.push(row);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r === 0 && c === 0) || (r === size - 1 && c === size - 1)) {
        continue;
      }

      if (r <= c) {
        const hash = (r * 13 + c * 17) % 5;
        let piece = pieceTypes[hash];

        if ((r === 0 || r === size - 1) && piece === 'P') {
          piece = 'R';
        }

        if ((c === 0 || c === size - 1) && piece === 'P') {
          piece = 'B';
        }

        board[r][c].type = piece;

        if (r !== c) {
          board[c][r].type = piece;
        }
      }
    }
  }

  board[0][0] = { row: 0, col: 0, type: 'K', isKing: false };
  board[size - 1][size - 1] = { row: size - 1, col: size - 1, type: 'K', isKing: false };

  return board;
}

const isValidMoveForPlayer = (from: Position, to: Position, ability: PieceType, player: Player, size: number, gameState?: PvPGameState, opponentPos?: Position): boolean => {
    if (gameState && opponentPos && gameState.gameMode === 'hardcore') {
      if (to.row === opponentPos.row && to.col === opponentPos.col) {
        if (ability !== 'P') {
          return isValidMove(from, to, ability);
        }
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

    const dr = to.row - from.row;
    const dc = Math.abs(to.col - from.col);

    if (player === 1) {
      return dr === -1 && dc <= 1;
    } else {
      return dr === 1 && dc <= 1;
    }
};

function getValidMovesForPlayer(
  board: BoardState,
  pos: Position,
  ability: PieceType,
  player: Player,
  gridSize: number,
  gameState: PvPGameState,
  opponentPos: Position
): Position[] {
  const moves: Position[] = [];
  const size = board.length;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isValidMoveForPlayer(pos, { row: r, col: c }, ability, player, gridSize, gameState, opponentPos)) {
        moves.push({ row: r, col: c });
      }
    }
  }
  return moves;
}

function initializeGame(mode: GameMode, gridSize: number = 8): PvPGameState {
  const board = generateSymmetricalBoard(gridSize);
  return {
    board,
    player1Pos: { row: gridSize - 1, col: gridSize - 1 },
    player2Pos: { row: 0, col: 0 },
    player1Ability: 'K',
    player2Ability: 'K',
    currentPlayer: 1,
    player1Moves: 0,
    player2Moves: 0,
    player1Converted: new Set([`${gridSize - 1},${gridSize - 1}`]),
    player2Converted: new Set(['0,0']),
    gameMode: mode
  };
}

export default function PvPMatch() {
  const [, setLocation] = useLocation();
  const [gridSize] = useState(8);
  const [gameState, setGameState] = useState<PvPGameState | null>(null);
  const [validMoves, setValidMoves] = useState<Set<string>>(new Set());
  const [winner, setWinner] = useState<Player | null>(null);
  const [showWinDialog, setShowWinDialog] = useState(false);

  const [roomId, setRoomId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [myPlayerNumber, setMyPlayerNumber] = useState<Player>(1);
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [gameStartTime, setGameStartTime] = useState(Date.now());
  const [playerName, setPlayerName] = useState('You');
  const [opponentName, setOpponentName] = useState('Opponent');
  const [showPlayerProfile, setShowPlayerProfile] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
  const [opponentProfileId, setOpponentProfileId] = useState<string | null>(null);

  useEffect(() => {
    // Load player profile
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
      } catch (e) {
        console.error('Failed to load profile:', e);
      }
    };
    loadPlayerProfile();

    // Check if we have stored match data from auto-match
    const storedMatchData = localStorage.getItem('pvpMatchData');
    if (storedMatchData) {
      try {
        const data = JSON.parse(storedMatchData);
        console.log('📦 Loading stored PvP match data:', data);
        
        setRoomId(data.roomId);
        setIsHost(data.isHost);
        setMyPlayerNumber(data.playerNumber || (data.isHost ? 1 : 2));
        setOpponentConnected(true);
        setOpponentName(data.opponent?.name || 'Opponent');
        setOpponentProfileId(data.opponentProfileId || null);
        
        console.log('Initializing PvP game state from stored data');
        const newGameState = initializeGame(data.gameSettings?.gameMode || 'conquest');
        setGameState(newGameState);
        setGameStartTime(Date.now());
        
        // Clear the stored data
        localStorage.removeItem('pvpMatchData');
        
        if (data.isHost) {
          console.log('Host will sync initial state to guest');
          setTimeout(() => {
            syncGameState(newGameState);
          }, 500);
        }
      } catch (e) {
        console.error('Failed to parse stored match data:', e);
      }
    }
    
    gameWebSocket.connect();

    const handleMatchFound = (data: any) => {
      console.log('🎯 PvP Match found!', data);

      setRoomId(data.roomId);
      setIsHost(data.isHost);
      setMyPlayerNumber(data.playerNumber || (data.isHost ? 1 : 2));
      setOpponentConnected(true);

      setPlayerName(data.playerName || 'You');
      setOpponentName(data.opponent?.name || 'Opponent');

      console.log('Initializing PvP game state');
      const newGameState = initializeGame(data.gameSettings?.gameMode || 'conquest');
      setGameState(newGameState);
      setGameStartTime(Date.now());

      if (data.isHost) {
        console.log('Host will sync initial state to guest');
        setTimeout(() => {
          syncGameState(newGameState);
        }, 500);
      }
    };

    const handleGameStateSync = (data: any) => {
      console.log('📥 Received game state sync from opponent');

      const syncedState: PvPGameState = {
        ...data.state,
        player1Converted: new Set(data.state.player1Converted),
        player2Converted: new Set(data.state.player2Converted),
      };

      setGameState(syncedState);

      // Check if opponent declared a winner
      if (data.state.winner) {
        console.log('🏆 Opponent declared winner:', data.state.winner);
        setWinner(data.state.winner);
        setShowWinDialog(true);

        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: data.state.winner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
        });
      }
    };

    const handleGuestMove = (data: any) => {
      console.log('Host received guest move');
      const { newState, winner: receivedWinner } = data;

      const convertedState = {
        ...newState,
        player1Converted: new Set(newState.player1Converted),
        player2Converted: new Set(newState.player2Converted),
      };

      setGameState(convertedState);

      if (receivedWinner && !winner) {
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

      if (roomId && opponentConnected) {
        syncGameState(convertedState, receivedWinner || undefined);
      }
    };

    gameWebSocket.on('match_found', handleMatchFound);
    gameWebSocket.on('game_state_sync', handleGameStateSync);
    gameWebSocket.on('guest_move', handleGuestMove);

    return () => {
      gameWebSocket.off('match_found', handleMatchFound);
      gameWebSocket.off('game_state_sync', handleGameStateSync);
      gameWebSocket.off('guest_move', handleGuestMove);
    };
  }, [roomId, winner, opponentConnected]);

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

    if (gameState.gameMode === 'hardcore') {
      if (isValidMoveForPlayer(currentPos, opponentPos, currentAbility, gameState.currentPlayer, gridSize, gameState, opponentPos)) {
        moveSet.add(`${opponentPos.row},${opponentPos.col}`);
      }
    }

    setValidMoves(moveSet);
  }, [gameState, winner, gridSize]);

  const syncGameState = (state: PvPGameState, winnerPlayer?: Player) => {
    if (!isHost || !roomId) return;

    const syncState = {
      ...state,
      player1Converted: Array.from(state.player1Converted),
      player2Converted: Array.from(state.player2Converted),
      winner: winnerPlayer
    };

    gameWebSocket.send('sync_state', { state: syncState });
  };

  const handleMove = (to: Position) => {
    if (!gameState || winner || !opponentConnected) return;

    // Strict turn validation - only allow moves on your turn
    if (myPlayerNumber !== gameState.currentPlayer) {
      console.log(`❌ Not your turn! Current player: ${gameState.currentPlayer}, You are: ${myPlayerNumber}`);
      return;
    }

    const currentPlayer = gameState.currentPlayer;
    const currentPos = currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;

    const isHardcoreMode = gameState.gameMode === 'hardcore';
    const isDirectKingCapture = isHardcoreMode && to.row === opponentPos.row && to.col === opponentPos.col;

    if (!isDirectKingCapture) {
      if (!isValidMoveForPlayer(currentPos, to, currentAbility, currentPlayer, gridSize)) {
        return;
      }
    }

    const path = isDirectKingCapture ? [to] : getPath(currentPos, to, currentAbility);

    let capturedOpponentKingInPath = false;
    if (isHardcoreMode && !isDirectKingCapture) {
      for (const pos of path) {
        if (pos.row === opponentPos.row && pos.col === opponentPos.col) {
          capturedOpponentKingInPath = true;
          break;
        }
      }
    }

    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));
    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);
    const currentGameMode = gameState.gameMode || 'conquest';

    path.forEach(pos => {
      const key = `${pos.row},${pos.col}`;

      if (currentPlayer === 1) {
        if (currentGameMode === 'casual') {
          if (!player2Converted.has(key)) {
            player1Converted.add(key);
          }
        } else {
          player1Converted.add(key);
          player2Converted.delete(key);
        }
      } else {
        if (currentGameMode === 'casual') {
          if (!player1Converted.has(key)) {
            player2Converted.add(key);
          }
        } else {
          player2Converted.add(key);
          player1Converted.delete(key);
        }
      }
    });

    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    const opponentConverted = currentPlayer === 1 ? gameState.player2Converted : gameState.player1Converted;
    const ownConverted = currentPlayer === 1 ? gameState.player1Converted : gameState.player2Converted;
    const toKey = `${to.row},${to.col}`;
    const wasAlreadyConverted = ownConverted.has(toKey) || opponentConverted.has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    const newState: PvPGameState = {
      ...gameState,
      board: newBoard,
      player1Pos: currentPlayer === 1 ? to : gameState.player1Pos,
      player2Pos: currentPlayer === 2 ? to : gameState.player2Pos,
      player1Ability: currentPlayer === 1 ? newAbility : gameState.player1Ability,
      player2Ability: currentPlayer === 2 ? newAbility : gameState.player2Ability,
      player1Converted,
      player2Converted,
      currentPlayer: currentPlayer === 1 ? 2 : 1,
    };

    let gameWinner: Player | null = null;

    if (currentGameMode === 'hardcore' && (isDirectKingCapture || capturedOpponentKingInPath)) {
      gameWinner = currentPlayer;
    } else {
      const totalTiles = gridSize * gridSize;
      const p1Score = player1Converted.size;
      const p2Score = player2Converted.size;

      if (p1Score + p2Score >= totalTiles) {
        gameWinner = p1Score > p2Score ? 1 : 2;
      }
    }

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

    if (roomId && opponentConnected) {
      if (isHost) {
        syncGameState(newState, gameWinner || undefined);
      } else {
        gameWebSocket.send('guest_move', {
          roomId,
          newState: {
            ...newState,
            player1Converted: Array.from(newState.player1Converted),
            player2Converted: Array.from(newState.player2Converted),
          },
          winner: gameWinner || undefined
        });
      }
    }
  };

  if (!gameState) {
    return <div className="min-h-screen flex items-center justify-center">Loading match...</div>;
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

      <div className="relative z-10 w-full max-w-6xl">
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
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 rounded-lg border border-primary/50">
              <div className={cn(
                "w-2 h-2 rounded-full bg-green-500 animate-pulse"
              )} />
              <Wifi className="w-4 h-4 text-primary" />
              <span className="text-xs text-primary font-semibold">Online</span>
            </div>
          </div>
          <div className="w-20" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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
                } else if (opponentProfileId) {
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
              {myPlayerNumber === 2 ? playerName : opponentName}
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
              {gameState.currentPlayer === 2 && myPlayerNumber === 2 && (
                <div className="text-center mt-3 px-3 py-2 bg-red-500/20 rounded-lg border border-red-500/50">
                  <span className="font-bold text-red-500">YOUR TURN</span>
                </div>
              )}
              {gameState.currentPlayer === 2 && myPlayerNumber === 1 && (
                <div className="text-center mt-3 px-3 py-2 bg-gray-500/20 rounded-lg border border-gray-500/50">
                  <span className="font-bold text-gray-500">OPPONENT'S TURN</span>
                </div>
              )}
            </div>
          </Card>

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
                    const isValid = validMoves.has(`${r},${c}`)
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
                } else if (opponentProfileId) {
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
              {myPlayerNumber === 1 ? playerName : opponentName}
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
              {gameState.currentPlayer === 1 && myPlayerNumber === 1 && (
                <div className="text-center mt-3 px-3 py-2 bg-blue-500/20 rounded-lg border border-blue-500/50">
                  <span className="font-bold text-blue-500">YOUR TURN</span>
                </div>
              )}
              {gameState.currentPlayer === 1 && myPlayerNumber === 2 && (
                <div className="text-center mt-3 px-3 py-2 bg-gray-500/20 rounded-lg border border-gray-500/50">
                  <span className="font-bold text-gray-500">OPPONENT'S TURN</span>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Player Profile Dialog */}
      <Dialog open={showPlayerProfile} onOpenChange={setShowPlayerProfile}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center gap-2">
              <Users className="w-5 h-5" />
              {selectedPlayer?.playerName || selectedPlayer?.profile?.playerName}
            </DialogTitle>
          </DialogHeader>
          {selectedPlayer && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Rating</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.rating || selectedPlayer.profile?.rating}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Games</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.gamesPlayed || selectedPlayer.profile?.gamesPlayed}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Wins</div>
                  <div className="text-2xl font-bold text-green-500">{selectedPlayer.gamesWon || selectedPlayer.profile?.gamesWon}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Win Rate</div>
                  <div className="text-2xl font-bold text-primary">
                    {(selectedPlayer.gamesPlayed || selectedPlayer.profile?.gamesPlayed) > 0 
                      ? Math.round(((selectedPlayer.gamesWon || selectedPlayer.profile?.gamesWon) / (selectedPlayer.gamesPlayed || selectedPlayer.profile?.gamesPlayed)) * 100)
                      : 0}%
                  </div>
                </Card>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showWinDialog} onOpenChange={setShowWinDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <Trophy className="w-8 h-8" />
              {winner === myPlayerNumber ? 'You Win!' : 'Opponent Wins!'}
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              <div className="space-y-2">
                <div className="text-lg">
                  <span className={winner === 1 ? "text-blue-500 font-bold" : "text-red-500 font-bold"}>
                    {winner === 1 ? (myPlayerNumber === 1 ? playerName : opponentName) : (myPlayerNumber === 2 ? playerName : opponentName)}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === 1 ? gameState.player1Converted.size : gameState.player2Converted.size}
                  </span> tiles
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col gap-2">
            <Button
              onClick={() => setLocation('/')}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Back to Menu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}