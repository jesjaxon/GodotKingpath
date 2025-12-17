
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
import { RotateCcw, ArrowLeft, Eye, Settings, Calendar } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function GameMode4x4() {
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
  const [showSettings, setShowSettings] = useState(false);
  const [isDailyMode, setIsDailyMode] = useState(false);
  const [currentLevel, setCurrentLevel] = useState<any | null>(null);
  const [showLevelDatabase, setShowLevelDatabase] = useState(false);
  const [levels, setLevels] = useState<any[]>([]);

  const gridSize = 4;

  useEffect(() => {
    loadTodaysDaily();
  }, []);

  const loadTodaysDaily = async () => {
    const today = new Date().toISOString().split('T')[0];
    try {
      const res = await fetch(`/api/daily-puzzle/4?date=${today}`);
      let dailyPuzzle = await res.json();
      
      if (!dailyPuzzle) {
        // Generate new daily puzzle for today
        const { board: newBoard, startPos } = generateBoard(4);
        const result = solveBoard(newBoard, startPos);
        if (result) {
          // Generate unique seed based on date and grid size
          const dateObj = new Date(today);
          const dayOfYear = Math.floor((dateObj.getTime() - new Date(dateObj.getFullYear(), 0, 0).getTime()) / 86400000);
          const seed = dateObj.getFullYear() * 1000 + dayOfYear + 4; // +4 for 4x4 grid
          
          const nameRes = await fetch('/api/levels/generate-name', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ gridSize: 4, optimalMoves: result.moves, seed, boardState: newBoard })
          });
          const { name, difficulty } = await nameRes.json();
          
          const createRes = await fetch('/api/levels/4', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: `Daily ${today}: ${name}`,
              boardState: newBoard,
              startPos,
              optimalMoves: result.moves,
              difficulty,
              isDaily: true,
              dailyDate: today
            })
          });
          dailyPuzzle = await createRes.json();
        }
      }
      
      if (dailyPuzzle) {
        setCurrentLevel(dailyPuzzle);
        setIsDailyMode(true);
        setBoard(JSON.parse(JSON.stringify(dailyPuzzle.boardState)));
        setInitialBoard(JSON.parse(JSON.stringify(dailyPuzzle.boardState)));
        setCurrentPos(dailyPuzzle.startPos);
        setCurrentAbility('K');
        setMoves(0);
        setTime(0);
        setIsWon(false);
        setGameStarted(true);
        
        const result = solveBoard(dailyPuzzle.boardState, dailyPuzzle.startPos);
        setSolverResult(result);
      } else {
        startNewGame();
      }
    } catch (error) {
      console.error('Failed to load daily puzzle:', error);
      startNewGame();
    }
  };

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
            {isDailyMode && currentLevel ? currentLevel.name : '4x4 Grid Mode'}
          </h1>

          <div className="flex gap-2">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setShowSettings(true)}
              className="text-primary hover:text-primary/80"
            >
              <Settings className="w-5 h-5" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={startNewGame}
              className="text-primary hover:text-primary/80"
            >
              <RotateCcw className="w-5 h-5" />
            </Button>
          </div>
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

      {/* Level Database Dialog */}
      <Dialog open={showLevelDatabase} onOpenChange={setShowLevelDatabase}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              4x4 Puzzles Database
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 pr-2">
            <div className="space-y-2">
              {levels.length === 0 ? (
                <p className="text-center text-accent py-8">Loading puzzles...</p>
              ) : (
                levels.map((level) => (
                  <button
                    key={level.id}
                    onClick={() => {
                      setCurrentLevel(level);
                      setIsDailyMode(level.isDaily || false);
                      setBoard(JSON.parse(JSON.stringify(level.boardState)));
                      setInitialBoard(JSON.parse(JSON.stringify(level.boardState)));
                      setCurrentPos(level.startPos);
                      setCurrentAbility('K');
                      setMoves(0);
                      setTime(0);
                      setIsWon(false);
                      setGameStarted(true);
                      
                      const result = solveBoard(level.boardState, level.startPos);
                      setSolverResult(result);
                      setShowLevelDatabase(false);
                    }}
                    className="w-full p-3 bg-background/50 rounded-lg border border-border/50 hover:border-primary/50 hover:bg-background/80 active:scale-95 transition-all text-left cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <h3 className="font-bold text-primary text-sm">{level.name}</h3>
                        <div className="flex gap-3 mt-1 text-xs text-accent">
                          <span>Optimal: {level.optimalMoves}</span>
                          <span>Difficulty: {"★".repeat(level.difficulty)}</span>
                          {level.dailyDate && <span>Daily: {level.dailyDate}</span>}
                        </div>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={(open) => {
        setShowSettings(open);
        if (open) {
          // Load levels when settings dialog opens
          fetch('/api/levels/4')
            .then(r => r.json())
            .then(data => setLevels(data))
            .catch(err => console.error('Error loading levels:', err));
        }
      }}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              4x4 Mode Settings
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Button 
              onClick={() => {
                setShowSettings(false);
                setLocation('/puzzle-creator-4x4');
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              Create Custom Puzzle
            </Button>

            <Button 
              onClick={() => {
                setShowSettings(false);
                setShowLevelDatabase(true);
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              Browse 4x4 Puzzles Database
            </Button>

            <Button 
              onClick={() => {
                loadTodaysDaily();
                setShowSettings(false);
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              <Calendar className="w-4 h-4 mr-2" />
              Play Today's Daily Challenge
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
