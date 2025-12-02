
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
import { RotateCcw, Trophy, ArrowLeft, Users } from 'lucide-react';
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

type Player = 1 | 2;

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
}

// Generate horizontally symmetrical board
function generateSymmetricalBoard(size: number = 8): BoardState {
  const board: BoardState = [];
  const pieceTypes: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];
  
  for (let r = 0; r < size; r++) {
    const row: any[] = [];
    for (let c = 0; c < size; c++) {
      // Skip corners for kings
      if ((r === 0 && c === 0) || (r === size - 1 && c === size - 1)) {
        row.push({ row: r, col: c, type: 'K', isKing: false });
        continue;
      }
      
      // Generate piece for left half
      let piece: PieceType;
      if (c < size / 2) {
        // Random piece generation with constraints
        const hash = (r * 7 + c * 11) % 5;
        piece = pieceTypes[hash];
        
        // Pawns can't be on top or bottom row
        if ((r === 0 || r === size - 1) && piece === 'P') {
          piece = 'R';
        }
      } else {
        // Mirror from left side
        const mirrorCol = size - 1 - c;
        piece = pieceTypes[(r * 7 + mirrorCol * 11) % 5];
        if ((r === 0 || r === size - 1) && piece === 'P') {
          piece = 'R';
        }
      }
      
      row.push({ row: r, col: c, type: piece, isKing: false });
    }
    board.push(row);
  }
  
  // Set starting kings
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

  useEffect(() => {
    startNewGame();
  }, []);

  const startNewGame = () => {
    const board = generateSymmetricalBoard(gridSize);
    const newState: TwoPlayerState = {
      board,
      player1Pos: { row: 0, col: 0 },
      player2Pos: { row: gridSize - 1, col: gridSize - 1 },
      player1Ability: 'K',
      player2Ability: 'K',
      currentPlayer: 1,
      player1Moves: 0,
      player2Moves: 0,
      player1Converted: new Set(['0,0']),
      player2Converted: new Set([`${gridSize - 1},${gridSize - 1}`])
    };
    
    setGameState(newState);
    setWinner(null);
    setShowWinDialog(false);
  };

  useEffect(() => {
    if (!gameState || winner) {
      setValidMoves(new Set());
      return;
    }

    const currentPos = gameState.currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = gameState.currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    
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

  const handleMove = (to: Position) => {
    if (!gameState || winner) return;

    const currentPlayer = gameState.currentPlayer;
    const currentPos = currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;

    // Execute move
    const path = getPath(currentPos, to, currentAbility);
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));
    
    // Convert tiles along path
    const converted = currentPlayer === 1 ? new Set(gameState.player1Converted) : new Set(gameState.player2Converted);
    path.forEach(pos => {
      const key = `${pos.row},${pos.col}`;
      converted.add(key);
    });

    // Get new ability from landing tile
    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;
    
    // Only reset to King if landing on a tile that was already converted before this move
    // (not including tiles converted during this move's path)
    const opponentConverted = currentPlayer === 1 ? gameState.player2Converted : gameState.player1Converted;
    const ownConverted = currentPlayer === 1 ? gameState.player1Converted : gameState.player2Converted;
    const toKey = `${to.row},${to.col}`;
    
    // Check if this tile was already converted before this move
    const wasAlreadyConverted = ownConverted.has(toKey) || opponentConverted.has(toKey);
    
    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    // Update state
    const newState: TwoPlayerState = {
      ...gameState,
      board: newBoard,
      currentPlayer: currentPlayer === 1 ? 2 : 1,
    };

    if (currentPlayer === 1) {
      newState.player1Pos = to;
      newState.player1Ability = newAbility;
      newState.player1Moves = gameState.player1Moves + 1;
      newState.player1Converted = converted;
    } else {
      newState.player2Pos = to;
      newState.player2Ability = newAbility;
      newState.player2Moves = gameState.player2Moves + 1;
      newState.player2Converted = converted;
    }

    setGameState(newState);

    // Check win condition
    const totalTiles = gridSize * gridSize;
    const p1Score = newState.player1Converted.size;
    const p2Score = newState.player2Converted.size;
    
    if (p1Score + p2Score >= totalTiles) {
      const gameWinner = p1Score > p2Score ? 1 : 2;
      setWinner(gameWinner);
      setShowWinDialog(true);
      
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    }
  };

  if (!gameState) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  const tileSize = 40;
  const gap = 6;

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-6xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <Button 
            variant="ghost" 
            onClick={() => setLocation('/')}
            className="text-primary hover:text-primary/80"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h1 className="text-2xl font-display font-bold text-primary text-shadow-glow flex items-center gap-2">
            <Users className="w-6 h-6" />
            Two Player Mode
          </h1>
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
          {/* Player 1 Stats */}
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-blue-500/50">
            <h2 className="text-xl font-bold text-blue-400 mb-2">Player 1</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className="font-bold text-blue-400">{gameState.player1Converted.size}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className="font-bold text-blue-400">{gameState.player1Moves}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece type={gameState.player1Ability} isKing={false} isCurrent={false} />
              </div>
              {gameState.currentPlayer === 1 && (
                <div className="text-center mt-3 px-3 py-2 bg-blue-500/20 rounded-lg border border-blue-500/50">
                  <span className="font-bold text-blue-400">YOUR TURN</span>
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
                    const isValid = validMoves.has(`${r},${c}`) && !isP1 && !isP2;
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

          {/* Player 2 Stats */}
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-red-500/50">
            <h2 className="text-xl font-bold text-red-400 mb-2">Player 2</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className="font-bold text-red-400">{gameState.player2Converted.size}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className="font-bold text-red-400">{gameState.player2Moves}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece type={gameState.player2Ability} isKing={false} isCurrent={false} />
              </div>
              {gameState.currentPlayer === 2 && (
                <div className="text-center mt-3 px-3 py-2 bg-red-500/20 rounded-lg border border-red-500/50">
                  <span className="font-bold text-red-400">YOUR TURN</span>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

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
                  <span className={winner === 1 ? "text-blue-400" : "text-red-400"}>
                    Player {winner}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === 1 ? gameState.player1Converted.size : gameState.player2Converted.size}
                  </span> tiles
                </div>
                <div className="text-sm text-accent">
                  Final Score: {gameState.player1Converted.size} - {gameState.player2Converted.size}
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="sm:justify-center gap-2">
            <Button onClick={startNewGame} className="bg-primary text-primary-foreground">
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
