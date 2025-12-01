import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Board } from '@/components/game/Board';
import { GameStats } from '@/components/game/GameStats';
import { 
  generateBoard, 
  executeMove, 
  checkWin, 
  BoardState, 
  Position, 
  PieceType 
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { RotateCcw, Trophy, ArrowLeft } from 'lucide-react';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function Puzzle() {
  const [, setLocation] = useLocation();
  const [board, setBoard] = useState<BoardState>([]);
  const [currentPos, setCurrentPos] = useState<Position>({ row: 0, col: 0 });
  const [currentAbility, setCurrentAbility] = useState<PieceType>('K');
  const [moves, setMoves] = useState(0);
  const [time, setTime] = useState(0);
  const [isWon, setIsWon] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  // Initialize game
  const initGame = () => {
    const { board: newBoard, startPos } = generateBoard();
    setBoard(newBoard);
    setCurrentPos(startPos);
    setCurrentAbility('K');
    setMoves(0);
    setTime(0);
    setIsWon(false);
    setGameStarted(true);
  };

  useEffect(() => {
    initGame();
  }, []);

  // Timer
  useEffect(() => {
    if (!gameStarted || isWon) return;
    const timer = setInterval(() => setTime(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, [gameStarted, isWon]);

  // Handle Move
  const handleMove = (to: Position) => {
    if (isWon) return;

    const { newBoard, newAbility } = executeMove(board, currentPos, to, currentAbility);
    
    setBoard(newBoard);
    setCurrentPos(to);
    setCurrentAbility(newAbility);
    setMoves(m => m + 1);

    // Check Win
    if (checkWin(newBoard)) {
      setIsWon(true);
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#fbbf24', '#f59e0b', '#d97706', '#ffffff']
      });
    }
  };

  // Calculate converted count
  const convertedCount = board.flat().filter(t => t.isKing).length;
  const totalTiles = 36;

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      {/* Overlay for readability */}
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-4xl flex flex-col items-center">
        <div className="w-full flex justify-between items-center mb-6 max-w-2xl">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setLocation('/')}
            className="text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Home
          </Button>
          
          <h1 className="text-3xl font-display font-bold text-primary text-shadow-glow">
            King's Path
          </h1>

          <Button 
            variant="outline" 
            size="icon" 
            onClick={initGame}
            className="rounded-full hover:bg-primary/20 border-primary/30"
            title="Restart Puzzle"
          >
            <RotateCcw className="w-4 h-4" />
          </Button>
        </div>

        <GameStats 
          moves={moves} 
          time={time} 
          currentAbility={currentAbility}
          convertedCount={convertedCount}
          totalTiles={totalTiles}
        />

        <Board 
          board={board} 
          currentPos={currentPos} 
          currentAbility={currentAbility} 
          onMove={handleMove}
          isWon={isWon}
        />
      </div>

      {/* Win Dialog */}
      <Dialog open={isWon} onOpenChange={(open) => !open && initGame()}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex flex-col items-center gap-2">
              <Trophy className="w-12 h-12 text-yellow-500 animate-bounce" />
              Puzzle Solved!
            </DialogTitle>
            <DialogDescription className="text-center pt-2">
              The realm is united under one King.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="flex flex-col items-center p-3 bg-background/50 rounded-lg border border-border">
              <span className="text-xs text-muted-foreground uppercase tracking-wide">Total Moves</span>
              <span className="text-2xl font-mono font-bold">{moves}</span>
            </div>
            <div className="flex flex-col items-center p-3 bg-background/50 rounded-lg border border-border">
              <span className="text-xs text-muted-foreground uppercase tracking-wide">Time Taken</span>
              <span className="text-2xl font-mono font-bold">{Math.floor(time / 60)}:{(time % 60).toString().padStart(2, '0')}</span>
            </div>
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={initGame} className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90">
              Play Again
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
