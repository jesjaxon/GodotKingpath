
import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Board } from '@/components/game/Board';
import { 
  generateBoard, 
  executeMove, 
  checkWin, 
  solveBoard,
  BoardState, 
  Position, 
  PieceType,
  SolverResult
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { RotateCcw, ArrowLeft, Eye } from 'lucide-react';
import { Skeleton } from "@/components/ui/skeleton";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function GameMode6x6() {
  const [, setLocation] = useLocation();
  const [board, setBoard] = useState<BoardState>([]);
  const [currentPos, setCurrentPos] = useState<Position>({ row: 0, col: 0 });
  const [currentAbility, setCurrentAbility] = useState<PieceType>('K');
  const [moves, setMoves] = useState(0);
  const [time, setTime] = useState(0);
  const [isWon, setIsWon] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [solverResult, setSolverResult] = useState<SolverResult | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [isAutoSolving, setIsAutoSolving] = useState(false);
  const [initialBoard, setInitialBoard] = useState<BoardState>([]);

  const gridSize = 6;

  useEffect(() => {
    startNewGame();
  }, []);

  const startNewGame = () => {
    const { board: newBoard, startPos } = generateBoard(gridSize);
    setBoard(newBoard);
    setInitialBoard(JSON.parse(JSON.stringify(newBoard)));
    setCurrentPos(startPos);
    setCurrentAbility('K');
    setMoves(0);
    setTime(0);
    setIsWon(false);
    setGameStarted(true);

    setSolverResult(null);
    setIsSolving(true);
    setTimeout(() => {
      const result = solveBoard(newBoard, startPos);
      setSolverResult(result);
      setIsSolving(false);
    }, 100);
  };

  useEffect(() => {
    if (!gameStarted || isWon) return;
    const timer = setInterval(() => setTime(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, [gameStarted, isWon]);

  const handleMove = (to: Position) => {
    if (isWon) return;

    const { newBoard, newAbility } = executeMove(board, currentPos, to, currentAbility);

    setBoard(newBoard);
    setCurrentPos(to);
    setCurrentAbility(newAbility);
    setMoves(m => m + 1);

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

  const handleAutoSolve = () => {
    setIsAutoSolving(true);
    const result = solveBoard(initialBoard, { row: gridSize - 1, col: 0 });
    setSolverResult(result);
    
    if (result?.path) {
      setBoard(initialBoard);
      setCurrentPos({ row: gridSize - 1, col: 0 });
      setCurrentAbility('K');
      setMoves(0);
      setTime(0);

      let currentBoardState = initialBoard;
      let currentPosition = { row: gridSize - 1, col: 0 };
      let currentAbilityState: PieceType = 'K';

      result.path.forEach((step, index) => {
        setTimeout(() => {
          const { newBoard, newAbility } = executeMove(
            currentBoardState,
            currentPosition,
            step,
            currentAbilityState
          );

          currentBoardState = newBoard;
          currentPosition = step;
          currentAbilityState = newAbility;

          setBoard(JSON.parse(JSON.stringify(newBoard)));
          setCurrentPos(step);
          setCurrentAbility(newAbility);
          setMoves(index + 1);

          if (index === result.path.length - 1) {
            setIsWon(true);
            setIsAutoSolving(false);
          }
        }, index * 200);
      });
    } else {
      setIsAutoSolving(false);
    }
  };

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-center p-2 sm:p-3 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full h-full flex flex-col items-center px-1 sm:px-2">
        <div className="w-full flex items-center justify-between mb-2">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => setLocation('/')}
            className="text-primary hover:text-primary/80"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          
          <h1 className="text-lg sm:text-2xl font-display font-bold text-primary text-shadow-glow">
            6x6 Grid Mode
          </h1>

          <Button 
            variant="ghost" 
            size="icon"
            onClick={startNewGame}
            className="text-primary hover:text-primary/80"
          >
            <RotateCcw className="w-5 h-5" />
          </Button>
        </div>

        <div className="mb-2 w-full flex flex-row items-center gap-2 bg-primary/10 px-2 py-1 rounded-lg border border-primary/20 text-xs flex-wrap">
          <div className="flex items-center gap-1 whitespace-nowrap px-2 py-1">
            <span className="font-bold text-accent uppercase tracking-wide">Moves:</span>
            <span className="font-black text-primary text-sm">{moves}</span>
          </div>

          <div className="flex items-center gap-1 whitespace-nowrap px-2 py-1">
            <span className="font-bold text-accent uppercase tracking-wide">Time:</span>
            <span className="font-black text-primary text-sm">{Math.floor(time / 60)}:{(time % 60).toString().padStart(2, '0')}</span>
          </div>

          <div className="flex items-center gap-1 whitespace-nowrap px-2 py-1">
            {isSolving ? (
              <Skeleton className="h-1.5 w-16 bg-primary/20" />
            ) : (
              <>
                <span className="font-bold text-accent uppercase tracking-wide text-[10px]">AI solved in:</span>
                <span className="font-black text-primary text-sm">{solverResult ? `${solverResult.moves}` : "..."}</span>
                <span className="font-bold text-accent text-[10px]">moves</span>
              </>
            )}
          </div>

          <Button 
            variant="outline" 
            size="sm" 
            className="ml-auto border-secondary text-secondary hover:bg-secondary/10 hover:text-secondary"
            onClick={handleAutoSolve}
            disabled={isSolving || isWon || isAutoSolving}
          >
            <Eye className="w-4 h-4 mr-1" />
            Auto-Solve
          </Button>
        </div>

        <div className="flex-1 flex items-center justify-center w-full">
          <Board 
            board={board} 
            currentPos={currentPos} 
            currentAbility={currentAbility} 
            onMove={handleMove}
            isWon={isWon}
            gridSize={gridSize}
          />
        </div>
      </div>
    </div>
  );
}
