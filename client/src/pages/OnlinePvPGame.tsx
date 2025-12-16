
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
import { RotateCcw, Trophy, ArrowLeft, Users, Wifi, User, UserPlus, Send } from 'lucide-react';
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
type GameMode = 'conquest' | 'hardcore' | 'casual';

interface GameState {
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

function isValidMoveForPlayer(from: Position, to: Position, ability: PieceType, player: Player, gridSize: number, gameState?: GameState, opponentPos?: Position): boolean {
  if (gameState && opponentPos && gameState.gameMode === 'hardcore') {
    if (to.row === opponentPos.row && to.col === opponentPos.col) {
      if (ability !== 'P') {
        return isValidMove(from, to, ability);
      }
      const dr = to.row - from.row;
      const dc = Math.abs(to.col - from.col);
      if (player === 1) {
        return dr === 1 && dc <= 1;
      } else {
        return dr === -1 && dc <= 1;
      }
    }
  }

  if (ability !== 'P') {
    return isValidMove(from, to, ability);
  }

  const dr = to.row - from.row;
  const dc = Math.abs(to.col - from.col);

  if (player === 1) {
    return dr === 1 && dc <= 1;
  } else {
    return dr === -1 && dc <= 1;
  }
}

function getValidMovesForPlayer(
  board: BoardState,
  pos: Position,
  ability: PieceType,
  player: Player,
  gridSize: number,
  gameState?: GameState,
  opponentPos?: Position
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

export default function OnlinePvPGame() {
  const [, setLocation] = useLocation();
  const [gridSize, setGridSize] = useState(8);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [winner, setWinner] = useState<Player | null>(null);
  const [showWinDialog, setShowWinDialog] = useState(false);
  const [showPlayerProfile, setShowPlayerProfile] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
  const [opponentName, setOpponentName] = useState('Anonymous0000');
  const [opponentRating, setOpponentRating] = useState(500);
  const [opponentProfileId, setOpponentProfileId] = useState<string | null>(null);
  const [isConnected] = useState(true);
  const [currentGameMode, setCurrentGameMode] = useState<GameMode>('conquest');
  const [player1Rating, setPlayer1Rating] = useState(500);
  const [player2Rating, setPlayer2Rating] = useState(500);
  const [player1TileCount, setPlayer1TileCount] = useState(0);
  const [player2TileCount, setPlayer2TileCount] = useState(0);
  const [validMoves, setValidMoves] = useState<string[]>([]);
  const [messagingPlayerId, setMessagingPlayerId] = useState<string | null>(null);
  const [messageContent, setMessageContent] = useState('');
  const [playerName, setPlayerName] = useState('You');
  const [myPlayerNumber, setMyPlayerNumber] = useState<number>(1);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);

  useEffect(() => {
    const loadPlayerName = async () => {
      try {
        const deviceId = localStorage.getItem('deviceId');
        const profileResponse = await fetch('/api/player/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId })
        });
        const profile = await profileResponse.json();
        if (profile.playerName) {
          setPlayerName(profile.playerName);
        }
        setPlayer1Rating(profile.rating || 500);
      } catch (error) {
        console.error('Failed to load player name:', error);
      }
    };
    loadPlayerName();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const settingsStr = params.get('settings') || localStorage.getItem('matchGameSettings');

    let initialMode: GameMode = 'conquest';

    if (settingsStr) {
      try {
        const settings = JSON.parse(settingsStr);
        console.log('📦 Loaded PvP match settings:', settings);

        setGridSize(8);

        if (settings.gameMode) {
          initialMode = settings.gameMode;
          setCurrentGameMode(settings.gameMode);
        }

        if (settings.opponentName) {
          setOpponentName(settings.opponentName);
        }
        if (settings.opponentRating) {
          setOpponentRating(settings.opponentRating);
          setPlayer2Rating(settings.opponentRating);
        }
        if (settings.opponentProfileId) {
          setOpponentProfileId(settings.opponentProfileId);
        }
        if (settings.roomId) {
          setRoomId(settings.roomId);
        }
        if (settings.isHost !== undefined) {
          setIsHost(settings.isHost);
        }
        if (settings.myPlayerNumber) {
          setMyPlayerNumber(settings.myPlayerNumber);
        }

        localStorage.removeItem('matchGameSettings');
      } catch (e) {
        console.error('Failed to parse game settings:', e);
      }
    }

    const board = generateSymmetricalBoard(8);
    const newState: GameState = {
      board,
      player1Pos: { row: 7, col: 7 },
      player2Pos: { row: 0, col: 0 },
      player1Ability: 'K',
      player2Ability: 'K',
      currentPlayer: 1,
      player1Moves: 0,
      player2Moves: 0,
      player1Converted: new Set(['7,7']),
      player2Converted: new Set(['0,0']),
      gameMode: initialMode
    };

    setGameState(newState);

    // Set up WebSocket listeners for online game
    const handleGameMove = (data: any) => {
      if (data.state) {
        const syncedState = {
          ...data.state,
          player1Converted: new Set(data.state.player1Converted),
          player2Converted: new Set(data.state.player2Converted)
        };
        setGameState(syncedState);
        
        if (data.state.winner) {
          setWinner(data.state.winner);
          setShowWinDialog(true);
        }
      }
    };

    gameWebSocket.on('sync_state', handleGameMove);

    return () => {
      gameWebSocket.off('sync_state', handleGameMove);
    };
  }, []);

  const startNewGame = () => {
    const board = generateSymmetricalBoard(gridSize);
    const newState: GameState = {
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
      gameMode: currentGameMode
    };

    setGameState(newState);
    setWinner(null);
    setShowWinDialog(false);
  };

  useEffect(() => {
    if (!gameState) return;
    setPlayer1TileCount(gameState.player1Converted.size);
    setPlayer2TileCount(gameState.player2Converted.size);
  }, [gameState?.player1Converted, gameState?.player2Converted]);

  useEffect(() => {
    if (!gameState || winner !== null) {
      setValidMoves([]);
      return;
    }

    const isMyTurn = gameState.currentPlayer === myPlayerNumber;
    if (!isMyTurn) {
      setValidMoves([]);
      return;
    }

    const currentPos = myPlayerNumber === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = myPlayerNumber === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = myPlayerNumber === 1 ? gameState.player2Pos : gameState.player1Pos;
    const opponentConverted = myPlayerNumber === 1 ? gameState.player2Converted : gameState.player1Converted;

    let moves = getValidMovesForPlayer(
      gameState.board,
      currentPos,
      currentAbility,
      myPlayerNumber as Player,
      gridSize,
      gameState,
      opponentPos
    );

    if (gameState.gameMode === 'casual') {
      moves = moves.filter(move => {
        const path = getPath(currentPos, move, currentAbility);
        return !path.some(pos => opponentConverted.has(`${pos.row},${pos.col}`));
      });
    }

    const moveSet: string[] = moves.map(m => `${m.row},${m.col}`);

    if (gameState.gameMode === 'hardcore') {
      for (const move of moves) {
        const path = getPath(currentPos, move, currentAbility);
        for (const pathPos of path) {
          if (pathPos.row === opponentPos.row && pathPos.col === opponentPos.col) {
            const kingKey = `${opponentPos.row},${opponentPos.col}`;
            if (!moveSet.includes(kingKey)) {
              moveSet.push(kingKey);
            }
            break;
          }
        }
      }
    }

    setValidMoves(moveSet);
  }, [gameState, winner, gridSize, myPlayerNumber]);

  const handleMove = async (to: Position) => {
    if (!gameState || winner !== null || gameState.currentPlayer !== myPlayerNumber) return;

    const currentPos = myPlayerNumber === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = myPlayerNumber === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = myPlayerNumber === 1 ? gameState.player2Pos : gameState.player1Pos;

    if (!isValidMoveForPlayer(currentPos, to, currentAbility, myPlayerNumber as Player, gridSize, gameState, opponentPos)) {
      return;
    }

    const isHardcoreMode = gameState.gameMode === 'hardcore';

    if (isHardcoreMode && to.row === opponentPos.row && to.col === opponentPos.col) {
      setWinner(myPlayerNumber as Player);
      setShowWinDialog(true);
      
      // Sync win state
      if (isHost && roomId) {
        gameWebSocket.send('sync_state', { 
          state: { ...gameState, winner: myPlayerNumber } 
        });
      }

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: myPlayerNumber === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
      return;
    }

    const path = getPath(currentPos, to, currentAbility);
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));

    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);

    path.forEach(pos => {
      const key = `${pos.row},${pos.col}`;
      if (gameState.gameMode === 'casual') {
        if (myPlayerNumber === 1 && !player2Converted.has(key)) {
          player1Converted.add(key);
        } else if (myPlayerNumber === 2 && !player1Converted.has(key)) {
          player2Converted.add(key);
        }
      } else {
        if (myPlayerNumber === 1) {
          player1Converted.add(key);
          player2Converted.delete(key);
        } else {
          player2Converted.add(key);
          player1Converted.delete(key);
        }
      }
    });

    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    const toKey = `${to.row},${to.col}`;
    const wasAlreadyConverted = (myPlayerNumber === 1 ? player1Converted : player2Converted).has(toKey) || 
                                (myPlayerNumber === 1 ? player2Converted : player1Converted).has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    const newState: GameState = {
      ...gameState,
      board: newBoard,
      currentPlayer: (myPlayerNumber === 1 ? 2 : 1) as Player,
      player1Converted,
      player2Converted,
      ...(myPlayerNumber === 1 ? {
        player1Pos: to,
        player1Ability: newAbility,
        player1Moves: gameState.player1Moves + 1
      } : {
        player2Pos: to,
        player2Ability: newAbility,
        player2Moves: gameState.player2Moves + 1
      })
    };

    const totalTiles = gridSize * gridSize;
    const p1Score = player1Converted.size;
    const p2Score = player2Converted.size;

    if (p1Score + p2Score >= totalTiles) {
      const gameWinner = p1Score > p2Score ? 1 : 2;
      setWinner(gameWinner);
      setShowWinDialog(true);
      setGameState(newState);

      // Sync win state
      if (isHost && roomId) {
        gameWebSocket.send('sync_state', { 
          state: { ...newState, winner: gameWinner } 
        });
      }

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === myPlayerNumber ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    } else {
      setGameState(newState);
      
      // Sync state to opponent
      if (isHost && roomId) {
        gameWebSocket.send('sync_state', { state: newState });
      }
    }
  };

  if (!gameState) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const tileSize = 40;
  const gap = 6;

  const myColor = myPlayerNumber === 1 ? 'blue' : 'red';
  const opponentColor = myPlayerNumber === 1 ? 'red' : 'blue';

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

      <div className="relative z-10 w-full max-w-6xl">
        <div className="flex items-center justify-between mb-4">
          <Button
            onClick={() => setLocation('/two-player')}
            variant="outline"
            size="icon"
            className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
            title="Back to Menu"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 rounded-lg border border-primary/50">
              <div className={cn("w-2 h-2 rounded-full", isConnected ? "bg-green-500 animate-pulse" : "bg-yellow-500")} />
              <Wifi className="w-4 h-4 text-primary" />
              <span className="text-xs text-primary font-semibold">Online</span>
            </div>

            <div className="flex items-center gap-2 text-sm">
              {gameState && (
                <span className="text-xs text-accent">
                  ({gameState.gameMode === 'hardcore' ? '💀 Hardcore' : gameState.gameMode === 'conquest' ? '⚔️ Conquest' : '🕊️ Casual'})
                </span>
              )}
            </div>
          </div>

          <Button 
            variant="outline" 
            onClick={startNewGame}
            className="border-primary text-primary hover:bg-primary/10"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            New Game
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className={`p-4 bg-card/50 backdrop-blur-sm border-2 border-${opponentColor}-500/50`}>
            <h2 
              className={`text-xl font-bold text-${opponentColor}-500 mb-2 cursor-pointer hover:underline`}
              onClick={async () => {
                if (opponentProfileId) {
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
              {opponentName}
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Rating:</span>
                <span className={`font-bold text-${opponentColor}-500`}>{Math.round(opponentRating)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className={`font-bold text-${opponentColor}-500`}>
                  {myPlayerNumber === 1 ? gameState.player2Converted.size : gameState.player1Converted.size}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className={`font-bold text-${opponentColor}-500`}>
                  {myPlayerNumber === 1 ? gameState.player2Moves : gameState.player1Moves}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece 
                  type={myPlayerNumber === 1 ? gameState.player2Ability : gameState.player1Ability} 
                  isKing={false} 
                  isCurrent={false} 
                />
              </div>
              {gameState.currentPlayer !== myPlayerNumber && (
                <div className={`text-center mt-3 px-3 py-2 bg-${opponentColor}-500/20 rounded-lg border border-${opponentColor}-500/50`}>
                  <span className={`font-bold text-${opponentColor}-500`}>THEIR TURN</span>
                </div>
              )}
            </div>
          </Card>

          <div className="flex items-center justify-center">
            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <div 
                className="grid bg-background/30 p-2 rounded-lg"
                style={{ 
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                  gap: `${gap}px`
                }}
              >
                {gameState.board.map((row, r) => (
                  row.map((tile, c) => {
                    const isMyKing = myPlayerNumber === 1 
                      ? (r === gameState.player1Pos.row && c === gameState.player1Pos.col)
                      : (r === gameState.player2Pos.row && c === gameState.player2Pos.col);
                    const isOpponentKing = myPlayerNumber === 1
                      ? (r === gameState.player2Pos.row && c === gameState.player2Pos.col)
                      : (r === gameState.player1Pos.row && c === gameState.player1Pos.col);

                    const isValid = validMoves.includes(`${r},${c}`) && gameState.currentPlayer === myPlayerNumber;

                    const isMyConverted = myPlayerNumber === 1 
                      ? gameState.player1Converted.has(`${r},${c}`)
                      : gameState.player2Converted.has(`${r},${c}`);
                    const isOpponentConverted = myPlayerNumber === 1
                      ? gameState.player2Converted.has(`${r},${c}`)
                      : gameState.player1Converted.has(`${r},${c}`);

                    return (
                      <button
                        key={`${r}-${c}`}
                        onClick={() => isValid && handleMove({ row: r, col: c })}
                        disabled={!isValid || gameState.currentPlayer !== myPlayerNumber}
                        className={cn(
                          "rounded-md flex items-center justify-center relative overflow-hidden",
                          "transition-all duration-200 border-2",
                          "bg-card border-border/30",

                          isMyConverted && !isMyKing && `bg-${myColor}-500/10 border-${myColor}-500/30`,
                          isOpponentConverted && !isOpponentKing && `bg-${opponentColor}-500/10 border-${opponentColor}-500/30`,

                          isMyKing && `bg-${myColor}-500 border-${myColor}-500 shadow-[0_0_20px_rgba(59,130,246,0.6)] z-10 scale-110`,
                          isOpponentKing && `bg-${opponentColor}-500 border-${opponentColor}-500 shadow-[0_0_20px_rgba(239,68,68,0.6)] z-10 scale-110`,

                          isValid && gameState.currentPlayer === myPlayerNumber && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                          !isValid && !isMyKing && !isOpponentKing && "opacity-80"
                        )}
                        style={{
                          width: tileSize,
                          height: tileSize,
                          fontSize: '16px'
                        }}
                      >
                        {isValid && gameState.currentPlayer === myPlayerNumber && (
                          <div className="absolute w-2 h-2 rounded-full bg-accent animate-pulse z-50 top-1 left-1" />
                        )}
                        <ChessPiece 
                          type={tile.type} 
                          isKing={isMyConverted || isOpponentConverted} 
                          isCurrent={isMyKing || isOpponentKing} 
                        />
                      </button>
                    );
                  })
                ))}
              </div>
            </Card>
          </div>

          <Card className={`p-4 bg-card/50 backdrop-blur-sm border-2 border-${myColor}-500/50`}>
            <h2 className={`text-xl font-bold text-${myColor}-500 mb-2`}>
              {playerName}
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Rating:</span>
                <span className={`font-bold text-${myColor}-500`}>{Math.round(player1Rating)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className={`font-bold text-${myColor}-500`}>
                  {myPlayerNumber === 1 ? gameState.player1Converted.size : gameState.player2Converted.size}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className={`font-bold text-${myColor}-500`}>
                  {myPlayerNumber === 1 ? gameState.player1Moves : gameState.player2Moves}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece 
                  type={myPlayerNumber === 1 ? gameState.player1Ability : gameState.player2Ability} 
                  isKing={false} 
                  isCurrent={false} 
                />
              </div>
              {gameState.currentPlayer === myPlayerNumber && (
                <div className={`text-center mt-3 px-3 py-2 bg-${myColor}-500/20 rounded-lg border border-${myColor}-500/50`}>
                  <span className={`font-bold text-${myColor}-500`}>YOUR TURN</span>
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
              <User className="w-5 h-5" />
              {selectedPlayer?.profile.playerName}
            </DialogTitle>
          </DialogHeader>
          {selectedPlayer && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Rating</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.profile.rating}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Games</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.profile.gamesPlayed}</div>
                </Card>
              </div>

              <div className="flex gap-2 pt-4 border-t border-border/30">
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
                          addresseeId: selectedPlayer.profile.id
                        })
                      });
                      if (response.ok) {
                        alert('Friend request sent!');
                      } else {
                        const error = await response.json();
                        alert(error.error || 'Failed to send friend request');
                      }
                    } catch (error) {
                      console.error('Error sending friend request:', error);
                      alert('Failed to send friend request');
                    }
                  }}
                  variant="outline"
                  className="flex-1 border-primary/50 text-primary hover:bg-primary/10"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Friend
                </Button>
                <Button
                  onClick={() => {
                    setMessagingPlayerId(selectedPlayer.profile.id);
                    setShowPlayerProfile(false);
                  }}
                  variant="outline"
                  className="flex-1 border-primary/50 text-primary hover:bg-primary/10"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send Message
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Win Dialog */}
      <Dialog open={showWinDialog} onOpenChange={setShowWinDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <Trophy className="w-8 h-8" />
              {winner === myPlayerNumber ? 'You Win!' : `${opponentName} Wins!`}
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              <div className="space-y-3">
                <div className="text-lg">
                  <span className={winner === myPlayerNumber ? `text-${myColor}-500 font-bold` : `text-${opponentColor}-500 font-bold`}>
                    {winner === myPlayerNumber ? 'You' : opponentName}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === myPlayerNumber 
                      ? (myPlayerNumber === 1 ? player1TileCount : player2TileCount)
                      : (myPlayerNumber === 1 ? player2TileCount : player1TileCount)
                    }
                  </span> tiles
                </div>
                <div className="text-sm text-accent">
                  <span className={`text-${myColor}-500`}>You: {myPlayerNumber === 1 ? player1TileCount : player2TileCount}</span>
                  {' - '}
                  <span className={`text-${opponentColor}-500`}>{opponentName}: {myPlayerNumber === 1 ? player2TileCount : player1TileCount}</span>
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex flex-col gap-2">
            <div className="flex gap-2 w-full">
              <Button onClick={startNewGame} className="flex-1 bg-primary text-primary-foreground">
                Rematch
              </Button>
              <Button onClick={() => setLocation('/two-player')} variant="outline" className="flex-1">
                Back to Menu
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
