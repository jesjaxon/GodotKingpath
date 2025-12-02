import React, { useEffect, useState, useRef } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Board } from '@/components/game/Board';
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
import { RotateCcw, Trophy, BrainCircuit, Eye, X, Settings, ArrowLeft } from 'lucide-react';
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
  const [gridSize, setGridSize] = useState(8);
  const [solverResult, setSolverResult] = useState<SolverResult | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [currentLevel, setCurrentLevel] = useState<any | null>(null);
  const [showLevelDatabase, setShowLevelDatabase] = useState(false);
  const [levels, setLevels] = useState<any[]>([]);
  
  // Pre-generated next level (always have one ready)
  const [nextLevel, setNextLevel] = useState<any | null>(null);
  const [isGeneratingNext, setIsGeneratingNext] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  
  // Race Mode
  const [raceMode, setRaceMode] = useState(false);
  const [botProgress, setBotProgress] = useState(0);
  const [winner, setWinner] = useState<'Player' | 'Bot' | null>(null);
  
  // Solution Display
  const [showSolution, setShowSolution] = useState(false);
  const [solutionPieces, setSolutionPieces] = useState<PieceType[]>([]);
  const [isAutoSolving, setIsAutoSolving] = useState(false);
  
  // Settings Modal
  const [showSettings, setShowSettings] = useState(false);

  // Generate and save a new level in the background (doesn't switch to it)
  const generateNextLevel = async (size = gridSize) => {
    if (isGeneratingNext) return;
    setIsGeneratingNext(true);
    
    try {
      const { board: newBoard, startPos } = generateBoard(size);
      const result = solveBoard(newBoard, startPos);
      
      if (result) {
        const seed = Date.now() % 100000;
        const nameRes = await fetch('/api/levels/generate-name', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            gridSize: size, 
            optimalMoves: result.moves,
            seed 
          })
        });
        const { name, difficulty } = await nameRes.json();
        
        const levelRes = await fetch('/api/levels', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            gridSize: size,
            boardState: newBoard,
            startPos,
            optimalMoves: result.moves,
            difficulty
          })
        });
        const savedLevel = await levelRes.json();
        console.log('Next level generated:', savedLevel.name);
        setNextLevel(savedLevel);
        await loadLevels();
      }
    } catch (error) {
      console.error('Failed to generate next level:', error);
    } finally {
      setIsGeneratingNext(false);
    }
  };

  // Load a specific level (from database or nextLevel)
  const loadLevel = (level: any) => {
    setIsTransitioning(true);
    const loadedBoard = JSON.parse(JSON.stringify(level.boardState));
    setBoard(loadedBoard);
    setInitialBoard(loadedBoard);
    setCurrentPos(level.startPos);
    setCurrentAbility('K');
    setMoves(0);
    setTime(0);
    setIsWon(false);
    setWinner(null);
    setRaceMode(false);
    setBotProgress(0);
    setCurrentLevel(level);
    setGameStarted(true);
    
    // Solve the loaded level
    setSolverResult(null);
    setIsSolving(true);
    setTimeout(() => {
      const result = solveBoard(loadedBoard, level.startPos);
      setSolverResult(result);
      if (result?.path) {
        const pieces: PieceType[] = [loadedBoard[level.startPos.row][level.startPos.col].type];
        result.path.forEach(pos => {
          pieces.push(loadedBoard[pos.row][pos.col].type);
        });
        setSolutionPieces(pieces);
      }
      setIsSolving(false);
      setIsTransitioning(false);
    }, 100);
    
    // Track level played
    fetch(`/api/levels/${level.id}/play`, { method: 'POST' }).catch(console.error);
  };

  // Load the next level (uses pre-generated nextLevel or generates new one)
  const playNextLevel = async () => {
    // Guard against double-execution
    if (isTransitioning) return;
    
    // Store the current nextLevel before clearing it
    const levelToLoad = nextLevel;
    
    if (levelToLoad) {
      try {
        setNextLevel(null);
        loadLevel(levelToLoad);
        // Generate another one for the next time
        setTimeout(() => generateNextLevel(gridSize), 500);
      } catch (error) {
        console.error('Failed to load next level:', error);
        // Keep nextLevel intact if loading fails
        setNextLevel(levelToLoad);
        setIsTransitioning(false);
      }
    } else {
      // No next level ready, generate one and load it
      try {
        const { board: newBoard, startPos } = generateBoard(gridSize);
        const result = solveBoard(newBoard, startPos);
        
        if (result) {
          const seed = Date.now() % 100000;
          const nameRes = await fetch('/api/levels/generate-name', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              gridSize, 
              optimalMoves: result.moves,
              seed 
            })
          });
          const { name, difficulty } = await nameRes.json();
          
          const levelRes = await fetch('/api/levels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name,
              gridSize,
              boardState: newBoard,
              startPos,
              optimalMoves: result.moves,
              difficulty
            })
          });
          const savedLevel = await levelRes.json();
          loadLevel(savedLevel);
          
          // Start generating next level in background
          setTimeout(() => generateNextLevel(gridSize), 500);
        }
      } catch (error) {
        console.error('Failed to create level:', error);
      }
    }
  };

  // Initialize game (for manual new puzzle generation)
  const initGame = async (size = gridSize) => {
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
    
    setTimeout(async () => {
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
      
      // Save level to database
      if (result) {
        try {
          const seed = Date.now() % 100000;
          const nameRes = await fetch('/api/levels/generate-name', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              gridSize: size, 
              optimalMoves: result.moves,
              seed 
            })
          });
          const { name, difficulty } = await nameRes.json();
          
          const levelRes = await fetch('/api/levels', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name,
              gridSize: size,
              boardState: newBoard,
              startPos,
              optimalMoves: result.moves,
              difficulty
            })
          });
          const savedLevel = await levelRes.json();
          console.log('Level saved:', savedLevel);
          setCurrentLevel(savedLevel);
          
          // Track level played
          await fetch(`/api/levels/${savedLevel.id}/play`, { method: 'POST' });
          
          // Reload levels list
          await loadLevels();
          
          // Generate next level in background
          setTimeout(() => generateNextLevel(size), 500);
        } catch (error) {
          console.error('Failed to save level:', error);
        }
      }
    }, 100);
  };

  // Load levels on mount, but don't auto-generate a new puzzle
  useEffect(() => {
    loadLevels();
    // Check if we have any levels, if not, generate first one
    const checkAndInit = async () => {
      const res = await fetch('/api/levels');
      const existingLevels = await res.json();
      if (existingLevels.length === 0) {
        // No levels exist, generate first one
        initGame(gridSize);
      } else {
        // Load the most recent level
        const latestLevel = existingLevels[0];
        loadLevel(latestLevel);
        
        // Generate next level in background
        setTimeout(() => generateNextLevel(gridSize), 1000);
      }
    };
    checkAndInit();
  }, []);

  // Handle grid size changes - don't auto-generate, show option instead
  useEffect(() => {
    if (gameStarted && gridSize !== 8) {
      // Grid size changed during game - you could show a dialog
      // For now, just track the preference
    }
  }, [gridSize, gameStarted]);

  const loadLevels = async () => {
    try {
      const res = await fetch('/api/levels');
      const data = await res.json();
      setLevels(data);
    } catch (error) {
      console.error('Failed to load levels:', error);
    }
  };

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
      
      // Track level completion
      if (currentLevel?.id) {
        fetch(`/api/levels/${currentLevel.id}/complete`, { method: 'POST' }).catch(console.error);
      }
      
      // Pre-generate next level immediately on win (if we don't have one ready)
      if (!nextLevel && !isGeneratingNext) {
        generateNextLevel(gridSize);
      }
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
        
        // Track level completion
        if (currentLevel?.id) {
          fetch(`/api/levels/${currentLevel.id}/complete`, { method: 'POST' }).catch(console.error);
        }
        
        // Pre-generate next level immediately on win
        if (!nextLevel && !isGeneratingNext) {
          generateNextLevel(gridSize);
        }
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
        {/* Header - Title with Settings Icon */}
        <div className="w-full flex items-center justify-between mb-1 sm:mb-2">
          <h1 className="text-sm sm:text-lg font-display font-bold text-primary text-shadow-glow text-center flex-1">
            King's Path
          </h1>
          
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => setShowSettings(true)}
            className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
            title="Settings"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
          </Button>
        </div>

        {/* Stats and Controls Bar - Compact Horizontal */}
        <div className="mb-0.5 sm:mb-1 w-full flex flex-row items-center gap-1 sm:gap-2 bg-primary/10 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg border border-primary/20 text-[9px] sm:text-xs flex-wrap">
          <button 
            onClick={() => !isWon && setMoves(m => m + 1)}
            disabled={isWon}
            className="flex items-center gap-0.5 whitespace-nowrap px-2 py-1 rounded-md hover:bg-primary/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Click to add a move"
          >
            <span className="font-bold text-white uppercase tracking-wide">Moves:</span>
            <span className="font-black text-primary text-sm animate-pulse">{moves}</span>
          </button>
          
          <button 
            onClick={() => !isWon && setTime(t => t + 5)}
            disabled={isWon}
            className="flex items-center gap-0.5 whitespace-nowrap px-2 py-1 rounded-md hover:bg-primary/20 active:scale-95 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title="Click to speed up time"
          >
            <span className="font-bold text-white uppercase tracking-wide">Time:</span>
            <span className="font-black text-primary text-sm animate-pulse">{Math.floor(time / 60)}:{(time % 60).toString().padStart(2, '0')}</span>
          </button>
          
          <div className="flex items-center gap-0.5 whitespace-nowrap">
            <span className="font-bold text-white">⭐⭐⭐</span>
            {isSolving ? (
              <Skeleton className="h-1.5 w-3 bg-primary/20" />
            ) : (
              <span className="font-bold text-primary">{solverResult ? `${solverResult.moves}` : "..."}</span>
            )}
          </div>

          {currentLevel && (
            <div className="flex items-center gap-0.5 whitespace-nowrap">
              <span className="font-bold text-white">Diff:</span>
              <span className="font-bold text-primary">{"★".repeat(currentLevel.difficulty)}</span>
            </div>
          )}
          
          {!isSolving && solverResult && !isWon && (
            <Button 
              size="sm" 
              variant="ghost" 
              onClick={autoSolve}
              disabled={isAutoSolving || raceMode}
              className="text-primary hover:bg-primary/20 gap-0.5 text-xs h-6 px-1.5 py-0 font-semibold ml-auto flex-shrink-0"
              data-testid="button-auto-solve"
            >
              <Trophy className="w-2.5 h-2.5" />
              <span className="hidden sm:inline">Auto Solve</span>
            </Button>
          )}
        </div>

        <div className="flex-1 flex items-center justify-start sm:justify-center w-full overflow-hidden">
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

      {/* Settings Modal */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              Settings
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Level Database Button */}
            <Button 
              onClick={() => {
                setShowSettings(false);
                setShowLevelDatabase(true);
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              View Level Database
            </Button>

            {/* Grid Size Selection */}
            <div className="space-y-2">
              <label className="text-sm font-semibold text-primary uppercase tracking-wide">
                Grid Size
              </label>
              <Select 
                value={gridSize.toString()} 
                onValueChange={(val) => {
                  setGridSize(parseInt(val));
                  setShowSettings(false);
                }}
                disabled={isSolving || raceMode}
              >
                <SelectTrigger className="bg-card/50 border-primary/20 text-primary">
                  <SelectValue placeholder="Select size" />
                </SelectTrigger>
                <SelectContent className="bg-card border-primary/20">
                  <SelectItem value="3" className="text-primary focus:text-primary focus:bg-primary/10">3x3</SelectItem>
                  <SelectItem value="4" className="text-primary focus:text-primary focus:bg-primary/10">4x4</SelectItem>
                  <SelectItem value="5" className="text-primary focus:text-primary focus:bg-primary/10">5x5</SelectItem>
                  <SelectItem value="6" className="text-primary focus:text-primary focus:bg-primary/10">6x6</SelectItem>
                  <SelectItem value="7" className="text-primary focus:text-primary focus:bg-primary/10">7x7</SelectItem>
                  <SelectItem value="8" className="text-primary focus:text-primary focus:bg-primary/10">8x8</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Refresh Puzzle Button */}
            <Button 
              onClick={() => {
                initGameWithState(gridSize);
                setShowSettings(false);
              }}
              disabled={raceMode}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              New Puzzle
            </Button>

            </div>
        </DialogContent>
      </Dialog>

      {/* Level Database Dialog */}
      <Dialog open={showLevelDatabase} onOpenChange={setShowLevelDatabase}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Level Database
            </DialogTitle>
            <DialogDescription className="text-center pt-2 text-primary/80">
              All generated levels
            </DialogDescription>
          </DialogHeader>
          
          <div className="overflow-y-auto flex-1 pr-2">
            <div className="space-y-2">
              {levels.map((level) => (
                <button
                  key={level.id}
                  onClick={() => {
                    loadLevel(level);
                    setShowLevelDatabase(false);
                  }}
                  className="w-full p-3 bg-background/50 rounded-lg border border-border/50 hover:border-primary/50 hover:bg-background/80 active:scale-95 transition-all text-left cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <h3 className="font-bold text-primary text-sm">{level.name}</h3>
                      <div className="flex gap-3 mt-1 text-xs text-white/70">
                        <span>{level.gridSize}x{level.gridSize}</span>
                        <span>Optimal: {level.optimalMoves}</span>
                        <span>Difficulty: {"★".repeat(level.difficulty)}</span>
                      </div>
                      <div className="flex gap-3 mt-1 text-xs text-white/60">
                        <span>Played: {level.playedCount}</span>
                        <span>Completed: {level.completedCount}</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
              {levels.length === 0 && (
                <div className="text-center py-8 text-white/70">
                  No levels generated yet. Play to create levels!
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={() => setShowLevelDatabase(false)} className="w-full sm:w-auto">
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Win Dialog */}
      <Dialog open={isWon} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20" onInteractOutside={(e) => e.preventDefault()}>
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

          <DialogFooter className="sm:justify-center flex-col gap-2">
            <Button 
              onClick={() => {
                setIsWon(false);
                playNextLevel();
              }} 
              disabled={isTransitioning}
              className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isTransitioning ? 'Loading...' : (nextLevel ? 'Play Next Level' : 'New Puzzle')}
            </Button>
            <Button 
              onClick={() => {
                if (isTransitioning) return;
                setIsWon(false);
                if (currentLevel) {
                  loadLevel(currentLevel);
                }
              }} 
              disabled={isTransitioning}
              variant="outline" 
              className="w-full sm:w-auto border-primary/50 text-primary hover:bg-primary/10 disabled:opacity-50"
            >
              Replay This Level
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
