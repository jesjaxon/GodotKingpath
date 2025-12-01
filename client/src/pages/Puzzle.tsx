import React, { useEffect, useState, useRef } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Board } from '@/components/game/Board';
import { GameStats } from '@/components/game/GameStats';
import { 
  generateBoard, 
  executeMove, 
  checkWin, 
  solveBoard,
  BoardState, 
  Position, 
  PieceType,
  SolverResult,
  PIECE_NAMES
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { RotateCcw, Trophy, ArrowLeft, BrainCircuit, Eye, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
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
  
  // New States
  const [gridSize, setGridSize] = useState(6);
  const [solverResult, setSolverResult] = useState<SolverResult | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  
  // Race Mode
  const [raceMode, setRaceMode] = useState(false);
  const [botProgress, setBotProgress] = useState(0);
  const [winner, setWinner] = useState<'Player' | 'Bot' | null>(null);
  
  // Solution Display
  const [showSolution, setShowSolution] = useState(false);
  const [solutionPieces, setSolutionPieces] = useState<PieceType[]>([]);
  const [isAutoSolving, setIsAutoSolving] = useState(false);

  // Initialize game
  const initGame = (size = gridSize) => {
    const { board: newBoard, startPos } = generateBoard(size);
    setBoard(newBoard);
    setCurrentPos(startPos);
    setCurrentAbility('K');
    setMoves(0);
    setTime(0);
    setIsWon(false);
    setWinner(null);
    setRaceMode(false);
    setBotProgress(0);
    setGameStarted(true);
    
    // Trigger solver
    setSolverResult(null);
    setIsSolving(true);
    
    setTimeout(() => {
      const result = solveBoard(newBoard, startPos);
      setSolverResult(result);
      
      // Store the piece types at each position from original board
      if (result?.path) {
        const pieces: PieceType[] = [newBoard[startPos.row][startPos.col].type];
        result.path.forEach(pos => {
          pieces.push(newBoard[pos.row][pos.col].type);
        });
        setSolutionPieces(pieces);
      }
      
      setIsSolving(false);
    }, 100);
  };

  useEffect(() => {
    initGame(gridSize);
  }, [gridSize]);

  // Timer
  useEffect(() => {
    if (!gameStarted || isWon || winner) return;
    const timer = setInterval(() => setTime(t => t + 1), 1000);
    return () => clearInterval(timer);
  }, [gameStarted, isWon, winner]);

  // Bot Logic
  useEffect(() => {
    if (!raceMode || !solverResult || winner) return;

    // Calculate bot duration: ~1 move per second or slightly faster
    const totalBotMoves = solverResult.moves;
    const moveDuration = 1000; // 1 second per move
    
    const botInterval = setInterval(() => {
      setBotProgress(prev => {
        const next = prev + (100 / totalBotMoves);
        if (next >= 100) {
          clearInterval(botInterval);
          if (!winner) {
            setWinner('Bot');
            setIsWon(true); // End game
          }
          return 100;
        }
        return next;
      });
    }, moveDuration);

    return () => clearInterval(botInterval);
  }, [raceMode, solverResult, winner]);

  // Handle Move
  const handleMove = (to: Position) => {
    if (isWon || winner) return;

    const { newBoard, newAbility } = executeMove(board, currentPos, to, currentAbility);
    
    setBoard(newBoard);
    setCurrentPos(to);
    setCurrentAbility(newAbility);
    setMoves(m => m + 1);

    // Check Win
    if (checkWin(newBoard)) {
      if (raceMode && !winner) {
        setWinner('Player');
      }
      setIsWon(true);
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#fbbf24', '#f59e0b', '#d97706', '#ffffff']
      });
    }
  };

  // Auto Solve - Play through solution automatically
  const autoSolve = async () => {
    if (!solverResult || isAutoSolving || isWon) return;
    
    setIsAutoSolving(true);
    let currentBoard = board;
    let currentPosition = currentPos;
    let currentAbility_ = currentAbility;
    let moveCount = moves;
    
    // Reset if player hasn't moved yet
    if (moves === 0 && initialBoard.length > 0) {
      currentBoard = JSON.parse(JSON.stringify(initialBoard));
      currentPosition = { row: gridSize - 1, col: 0 };
      currentAbility_ = 'K';
    }
    
    setBoard(currentBoard);
    setCurrentPos(currentPosition);
    setCurrentAbility(currentAbility_);
    setMoves(moveCount);
    
    // Execute each move in the solution with delay
    for (const nextPos of solverResult.path) {
      await new Promise(resolve => setTimeout(resolve, 400)); // 400ms delay between moves
      
      const { newBoard, newAbility } = executeMove(currentBoard, currentPosition, nextPos, currentAbility_);
      currentBoard = newBoard;
      currentPosition = nextPos;
      currentAbility_ = newAbility;
      moveCount += 1;
      
      setBoard(JSON.parse(JSON.stringify(newBoard)));
      setCurrentPos(nextPos);
      setCurrentAbility(newAbility);
      setMoves(moveCount);
      
      // Check if won
      if (checkWin(newBoard)) {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#fbbf24', '#f59e0b', '#d97706', '#ffffff']
        });
        setIsWon(true);
        break;
      }
    }
    
    setIsAutoSolving(false);
  };

  // Start Race
  const startRace = () => {
    if (!solverResult) return;
    setRaceMode(true);
    setMoves(0);
    setTime(0);
  };
  
  // We need to store initial board for reset
  const [initialBoard, setInitialBoard] = useState<BoardState>([]);
  useEffect(() => {
    if (board.length > 0 && moves === 0) {
       // This is a fresh board (or reset).
       // But `board` changes on move.
       // We need to capture it only on init.
       // `initGame` sets board. 
    }
  }, [board]);

  // Let's modify initGame to save initial board
  const initGameWithState = (size = gridSize) => {
    const { board: newBoard, startPos } = generateBoard(size);
    setBoard(newBoard);
    setInitialBoard(JSON.parse(JSON.stringify(newBoard))); // Deep copy
    setCurrentPos(startPos);
    setCurrentAbility('K');
    setMoves(0);
    setTime(0);
    setIsWon(false);
    setWinner(null);
    setRaceMode(false);
    setBotProgress(0);
    setGameStarted(true);
    
    setSolverResult(null);
    setIsSolving(true);
    
    setTimeout(() => {
      const result = solveBoard(newBoard, startPos);
      setSolverResult(result);
      
      // Store the piece types at each position from original board
      if (result?.path) {
        const pieces: PieceType[] = [newBoard[startPos.row][startPos.col].type];
        result.path.forEach(pos => {
          pieces.push(newBoard[pos.row][pos.col].type);
        });
        setSolutionPieces(pieces);
      }
      
      setIsSolving(false);
    }, 100);
  };

  // Override initGame
  useEffect(() => {
     initGameWithState(gridSize);
  }, [gridSize]);


  // Handle "Reset & Race"
  const handleRaceStart = () => {
    // Reset board to initial
    setBoard(JSON.parse(JSON.stringify(initialBoard)));
    setCurrentPos({ row: 0, col: 0 });
    setCurrentAbility('K');
    setMoves(0);
    setTime(0);
    setIsWon(false);
    setWinner(null);
    setBotProgress(0);
    setRaceMode(true);
  };

  // Calculate converted count
  const convertedCount = board.flat().filter(t => t.isKing).length;
  const totalTiles = gridSize * gridSize;

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-center p-2 sm:p-3 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      {/* Overlay for readability */}
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full h-full flex flex-col items-center px-1 sm:px-2">
        {/* Header - Responsive Mobile First */}
        <div className="w-full flex flex-col sm:flex-row sm:justify-between sm:items-center mb-1 sm:mb-2 gap-0.5 sm:gap-1">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setLocation('/')}
            className="text-primary hover:text-primary/80 text-[10px] sm:text-xs h-7 sm:h-8 font-medium"
          >
            <ArrowLeft className="w-2.5 h-2.5 sm:w-3 sm:h-3 mr-0.5 sm:mr-1" /> Home
          </Button>
          
          <h1 className="text-sm sm:text-lg font-display font-bold text-primary text-shadow-glow text-center order-2">
            King's Path
          </h1>

          <div className="flex items-center gap-0.5 sm:gap-1 justify-end">
             <Select 
               value={gridSize.toString()} 
               onValueChange={(val) => setGridSize(parseInt(val))}
               disabled={isSolving || raceMode}
             >
              <SelectTrigger className="w-[60px] sm:w-[80px] bg-card/50 border-primary/20 text-[10px] sm:text-xs h-7 sm:h-8 text-primary">
                <SelectValue placeholder="Size" />
              </SelectTrigger>
              <SelectContent className="bg-card border-primary/20">
                <SelectItem value="3" className="text-primary focus:text-primary focus:bg-primary/10">3x3</SelectItem>
                <SelectItem value="4" className="text-primary focus:text-primary focus:bg-primary/10">4x4</SelectItem>
                <SelectItem value="5" className="text-primary focus:text-primary focus:bg-primary/10">5x5</SelectItem>
                <SelectItem value="6" className="text-primary focus:text-primary focus:bg-primary/10">6x6</SelectItem>
                <SelectItem value="7" className="text-primary focus:text-primary focus:bg-primary/10">7x7</SelectItem>
                <SelectItem value="8" className="text-primary focus:text-primary focus:bg-primary/10">8x8</SelectItem>
                <SelectItem value="9" className="text-primary focus:text-primary focus:bg-primary/10">9x9</SelectItem>
              </SelectContent>
            </Select>

            <Button 
              variant="outline" 
              size="icon" 
              onClick={() => initGameWithState(gridSize)}
              className="rounded-full hover:bg-primary/20 border-primary/30 h-7 sm:h-8 w-7 sm:w-8"
              title="Restart Puzzle"
              disabled={raceMode}
            >
              <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </Button>
          </div>
        </div>

        {/* Optimal Moves Display & Show Solution Button - Mobile Responsive */}
        <div className="mb-1 sm:mb-1.5 w-full flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-1.5 bg-primary/10 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-full border border-primary/20 text-[10px] sm:text-xs">
          <div className="flex items-center gap-1">
            <BrainCircuit className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-primary flex-shrink-0" />
            <span className="text-[10px] sm:text-xs font-medium text-white">
              Best: 
            </span>
            {isSolving ? (
              <Skeleton className="h-2 w-4 bg-primary/20" />
            ) : (
              <span className="text-[10px] sm:text-xs font-bold text-primary">
                {solverResult ? `${solverResult.moves}` : "..."}
              </span>
            )}
          </div>
          
          {!isSolving && solverResult && !isWon && (
            <div className="flex gap-0.5 sm:gap-1 sm:ml-auto">
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={autoSolve}
                disabled={isAutoSolving || raceMode}
                className="text-primary hover:bg-primary/20 gap-0.5 text-[10px] sm:text-xs h-6 sm:h-7 px-1.5 sm:px-2"
                data-testid="button-auto-solve"
              >
                <Trophy className="w-2.5 h-2.5" />
                <span className="hidden sm:inline">Auto</span>
              </Button>
              <Button 
                size="sm" 
                variant="ghost" 
                onClick={() => setShowSolution(true)}
                className="text-primary hover:bg-primary/20 gap-0.5 text-[10px] sm:text-xs h-6 sm:h-7 px-1.5 sm:px-2"
              >
                <Eye className="w-2.5 h-2.5" />
                <span className="hidden sm:inline">View</span>
              </Button>
            </div>
          )}
        </div>

        <div className="w-full flex-1 flex flex-col items-center justify-center gap-2">
          <GameStats 
            moves={moves} 
            time={time} 
            currentAbility={currentAbility}
            convertedCount={convertedCount}
            totalTiles={totalTiles}
          />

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

      {/* Solution Side Panel - No Overlay */}
      {showSolution && (
        <div className="fixed right-0 top-0 bottom-0 w-96 bg-card border-l border-primary/20 shadow-2xl overflow-y-auto z-40 pointer-events-auto">
          <div className="p-4 sticky top-0 bg-card border-b border-primary/20 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-display text-primary flex items-center gap-2">
                <Eye className="w-5 h-5" />
                Solution Path
              </h2>
              <p className="text-sm text-white/80 mt-1">
                The optimal sequence of {solverResult?.moves} moves
              </p>
            </div>
            <button
              onClick={() => setShowSolution(false)}
              className="p-1 hover:bg-primary/10 rounded transition-colors flex-shrink-0"
            >
              <X className="w-5 h-5 text-primary" />
            </button>
          </div>
          
          <div className="p-4 space-y-2">
            {solverResult?.path && solverResult.path.length > 0 && solutionPieces.length > 0 ? (
              <div className="space-y-1">
                <div className="flex items-center gap-3 p-2 bg-primary/20 rounded border border-primary/30 text-sm">
                  <span className="font-mono font-bold text-primary w-8">#0</span>
                  <span className="text-primary font-medium">
                    Start: A{gridSize} - {PIECE_NAMES[solutionPieces[0]]}
                  </span>
                </div>
                {solverResult.path.map((pos, idx) => {
                  const fromPiece = solutionPieces[idx];
                  const toPiece = solutionPieces[idx + 1];
                  const prevPos = idx === 0 ? { row: gridSize - 1, col: 0 } : solverResult.path[idx - 1];
                  const fromName = fromPiece ? PIECE_NAMES[fromPiece] : 'Unknown';
                  const toName = toPiece ? PIECE_NAMES[toPiece] : 'Unknown';
                  
                  // Display coordinates with column as letter (A-F)
                  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
                  const fromCol = colLetters[prevPos.col] || prevPos.col;
                  const toCol = colLetters[pos.col] || pos.col;
                  const fromCoord = `${fromCol}${prevPos.row + 1}`;
                  const toCoord = `${toCol}${pos.row + 1}`;
                  
                  return (
                    <div key={idx} className="flex items-center gap-2 p-2 bg-background/50 rounded border border-border/50 text-sm">
                      <span className="font-mono font-bold text-primary w-8">#{idx + 1}</span>
                      <div className="flex flex-col flex-1">
                        <span className="text-primary font-medium">
                          {fromName} → {toName}
                        </span>
                        <span className="text-xs text-white/70">
                          {fromCoord} to {toCoord}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-white/70">
                No solution path available
              </div>
            )}
          </div>
        </div>
      )}

      {/* Win Dialog */}
      <Dialog open={isWon} onOpenChange={(open) => !open && initGameWithState(gridSize)}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex flex-col items-center gap-2">
              <Trophy className="w-12 h-12 text-yellow-500 animate-bounce" />
              Puzzle Solved!
            </DialogTitle>
            <DialogDescription className="text-center pt-2 text-primary/80">
              The realm is united under one King.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-3 gap-4 py-4">
            <div className="flex flex-col items-center p-3 bg-background/50 rounded-lg border border-border">
              <span className="text-xs text-primary/80 uppercase tracking-wide font-semibold">Moves</span>
              <span className="text-xl font-mono font-bold text-white">{moves}</span>
            </div>
             <div className="flex flex-col items-center p-3 bg-background/50 rounded-lg border border-border">
              <span className="text-xs text-primary/80 uppercase tracking-wide font-semibold">Best</span>
              <span className="text-xl font-mono font-bold text-primary">
                {solverResult?.moves || "?"}
              </span>
            </div>
            <div className="flex flex-col items-center p-3 bg-background/50 rounded-lg border border-border">
              <span className="text-xs text-primary/80 uppercase tracking-wide font-semibold">Time</span>
              <span className="text-xl font-mono font-bold text-white">{Math.floor(time / 60)}:{(time % 60).toString().padStart(2, '0')}</span>
            </div>
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={() => initGameWithState(gridSize)} className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90">
              Play Again
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
