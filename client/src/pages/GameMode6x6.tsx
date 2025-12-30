import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { RotateCcw, ArrowLeft, Eye, Settings, Calendar, Award, HelpCircle, Crown } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

interface LeaderboardEntry {
  id: string;
  playerName: string;
  moves: number;
  timeSeconds: number;
  createdAt: string;
}

// Tutorial Demo Board Component
function TutorialDemoBoard({ gridSize }: { gridSize: number }) {
  const [demoBoard, setDemoBoard] = useState<BoardState>([]);
  const [demoPos, setDemoPos] = useState<Position>({ row: gridSize - 1, col: 0 });
  const [demoAbility, setDemoAbility] = useState<PieceType>('K');
  const [isPlaying, setIsPlaying] = useState(false);

  // Simple demo puzzle - easy to solve
  const createDemoPuzzle = () => {
    const puzzle: BoardState = [];
    for (let row = 0; row < gridSize; row++) {
      puzzle[row] = [];
      for (let col = 0; col < gridSize; col++) {
        if (row === gridSize - 1 && col === 0) {
          puzzle[row][col] = { row, col, type: 'K', isKing: true };
        } else if (row === 0 || col === gridSize - 1) {
          puzzle[row][col] = { row, col, type: 'Q', isKing: false };
        } else {
          puzzle[row][col] = { row, col, type: 'P', isKing: false };
        }
      }
    }
    return puzzle;
  };

  useEffect(() => {
    setDemoBoard(createDemoPuzzle());
  }, [gridSize]);

  const playDemo = () => {
    if (isPlaying) return;
    setIsPlaying(true);

    const initialBoard = createDemoPuzzle();
    setDemoBoard(initialBoard);
    setDemoPos({ row: gridSize - 1, col: 0 });
    setDemoAbility('K');

    const result = solveBoard(initialBoard, { row: gridSize - 1, col: 0 });

    if (result?.path) {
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

          setDemoBoard(JSON.parse(JSON.stringify(newBoard)));
          setDemoPos(step);
          setDemoAbility(newAbility);

          if (index === result.path.length - 1) {
            setTimeout(() => setIsPlaying(false), 1000);
          }
        }, index * 400);
      });
    } else {
      setIsPlaying(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="scale-75 origin-center">
        <Board
          board={demoBoard}
          currentPos={demoPos}
          currentAbility={demoAbility}
          onMove={() => {}}
          isWon={false}
          gridSize={gridSize}
        />
      </div>
      <Button
        onClick={playDemo}
        disabled={isPlaying}
        className="bg-primary text-primary-foreground hover:bg-primary/90"
        size="sm"
      >
        {isPlaying ? 'Playing...' : 'Watch Solution'}
      </Button>
    </div>
  );
}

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
  const [showSettings, setShowSettings] = useState(false);
  const [isDailyMode, setIsDailyMode] = useState(true);
  const [currentLevel, setCurrentLevel] = useState<any | null>(null);
  const [showLevelDatabase, setShowLevelDatabase] = useState(false);
  const [levels, setLevels] = useState<any[]>([]);
  const [hasPlayedToday, setHasPlayedToday] = useState(false);
  const [showNameEntry, setShowNameEntry] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [currentDailyDate, setCurrentDailyDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showTutorial, setShowTutorial] = useState(false); // Added for tutorial dialog
  const [showGameModes, setShowGameModes] = useState(false);

  const gridSize = 6;

  const loadLevels = async () => {
    try {
      const res = await fetch('/api/levels/6');
      const data = await res.json();
      setLevels(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load levels:', error);
      setLevels([]);
    }
  };

  useEffect(() => {
    loadTodaysDaily();
    loadLevels();
  }, []);

  const loadTodaysDaily = async (date?: string) => {
    const targetDate = date || new Date().toISOString().split('T')[0];
    setCurrentDailyDate(targetDate);

    try {
      const res = await fetch(`/api/daily-puzzle/6?date=${targetDate}`);
      let dailyPuzzle = await res.json();

      // Check if player already played this date
      const playedKey = `played_6x6_${targetDate}`;
      const playedToday = localStorage.getItem(playedKey);
      setHasPlayedToday(!!playedToday);

      // Generate and save if doesn't exist
      if (!dailyPuzzle) {
        dailyPuzzle = await generateAndSaveDailyPuzzle(targetDate);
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

        if (dailyPuzzle.id) {
          loadLeaderboardForLevel(dailyPuzzle.id);
        }
      } else {
        startNewGame();
      }
    } catch (error) {
      console.error('Failed to load daily puzzle:', error);
      startNewGame();
    }
  };

  const generateAndSaveDailyPuzzle = async (date: string) => {
    const { board: newBoard, startPos } = generateBoard(6);
    const result = solveBoard(newBoard, startPos);

    if (result) {
      const dateObj = new Date(date);
      const dayOfYear = Math.floor((dateObj.getTime() - new Date(dateObj.getFullYear(), 0, 0).getTime()) / 86400000);
      const seed = dateObj.getFullYear() * 1000 + dayOfYear + 600;

      try {
        const nameRes = await fetch('/api/levels/generate-name', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            gridSize: 6, 
            optimalMoves: result.moves,
            seed,
            boardState: newBoard
          })
        });
        const { name, difficulty } = await nameRes.json();

        const levelRes = await fetch('/api/daily-puzzle/6', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: `Daily 6x6 ${date}: ${name}`,
            boardState: newBoard,
            startPos,
            optimalMoves: result.moves,
            difficulty,
            date
          })
        });

        if (!levelRes.ok) {
          console.error('Failed to save daily puzzle:', await levelRes.text());
          return null;
        }

        return await levelRes.json();
      } catch (error) {
        console.error('Error generating daily puzzle:', error);
        return null;
      }
    }
    return null;
  };

  const loadLeaderboardForLevel = async (levelId: string) => {
    try {
      const res = await fetch(`/api/leaderboard/${levelId}`);
      const scores = await res.json();
      setLeaderboard(scores);
    } catch (error) {
      console.error('Failed to load leaderboard:', error);
    }
  };

  const submitScore = async () => {
    if (!playerName.trim() || !currentLevel) return;

    try {
      await fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          levelId: currentLevel.id,
          playerName: playerName.trim(),
          moves: moves,
          timeSeconds: time
        })
      });

      if (isDailyMode) {
        localStorage.setItem(`played_6x6_${currentDailyDate}`, 'true');
        setHasPlayedToday(true);
      }

      setShowNameEntry(false);
      await loadLeaderboardForLevel(currentLevel.id);
      setShowLeaderboard(true);
    } catch (error) {
      console.error('Failed to submit score:', error);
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

      if (currentLevel?.id) {
        fetch(`/api/levels/6/${currentLevel.id}/complete`, { method: 'POST' }).catch(console.error);
      }

      // Show name entry for daily puzzle (if not played today) or practice mode (always)
      if ((isDailyMode && !hasPlayedToday) || !isDailyMode) {
        setShowNameEntry(true);
      }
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
        {/* Header */}
        <div className="w-full flex items-center justify-between mb-1 sm:mb-2">
          <h1 className="text-sm sm:text-lg font-display font-bold text-primary text-shadow-glow text-center flex-1 flex items-center justify-center gap-2">
            <Calendar className="w-4 h-4" />
            6x6 Mode - {isDailyMode ? 'Daily Challenge' : 'Practice'}
          </h1>

          <div className="flex gap-1">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setLocation('/home')}
              className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
              title="Home"
            >
              <Crown className="w-4 h-4 sm:w-5 sm:h-5" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setShowGameModes(true)}
              className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
              title="Game Modes"
            >
              <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 12h4"/>
                <path d="M8 10v4"/>
                <path d="M15 13h.01"/>
                <path d="M18 11h.01"/>
                <rect x="2" y="6" width="20" height="12" rx="2"/>
              </svg>
            </Button>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setShowLeaderboard(true)}
              className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
              title="Leaderboard"
            >
              <Award className="w-4 h-4 sm:w-5 sm:h-5" />
            </Button>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setShowTutorial(true)}
              className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
              title="How to Play"
            >
              <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5" />
            </Button>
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
        </div>

        {currentLevel && (
          <div className="text-xs sm:text-sm text-primary/90 font-semibold mt-1 text-center mb-2">
            {currentLevel.name}
          </div>
        )}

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
              6x6 Puzzles Database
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
                      setIsDailyMode(false); // Practice mode when loading from database
                      setBoard(JSON.parse(JSON.stringify(level.boardState)));
                      setInitialBoard(JSON.parse(JSON.stringify(level.boardState)));
                      setCurrentPos(level.startPos);
                      setCurrentAbility('K');
                      setMoves(0);
                      setTime(0);
                      setIsWon(false);
                      setGameStarted(true);
                      setHasPlayedToday(false); // Allow submitting scores in practice mode

                      const result = solveBoard(level.boardState, level.startPos);
                      setSolverResult(result);

                      if (level.id) {
                        loadLeaderboardForLevel(level.id);
                      }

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

      {/* Name Entry Dialog */}
      <Dialog open={showNameEntry} onOpenChange={setShowNameEntry}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              🎉 {isDailyMode ? '6x6 Daily Challenge' : '6x6 Puzzle'} Complete!
            </DialogTitle>
            <DialogDescription className="text-center pt-2">
              Enter your name for the leaderboard
            </DialogDescription>
          </DialogHeader>

          <div className="py-4">
            <Input
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Your name..."
              maxLength={20}
              autoFocus
              className="text-center text-primary placeholder:text-muted-foreground"
              onKeyPress={(e) => e.key === 'Enter' && submitScore()}
            />
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={submitScore} disabled={!playerName.trim()}>
              Submit Score
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Leaderboard Dialog */}
      <Dialog open={showLeaderboard} onOpenChange={setShowLeaderboard}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <Award className="w-6 h-6" />
              {currentLevel?.name || '6x6'} Leaderboard
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 pr-2">
            {leaderboard.length > 0 ? (
              <div className="space-y-2">
                {leaderboard.map((entry, idx) => (
                  <div key={entry.id} className="flex items-center gap-3 p-3 bg-background/50 rounded-lg border border-primary/30">
                    <span className="text-2xl font-bold text-primary w-8">#{idx + 1}</span>
                    <div className="flex-1">
                      <div className="font-bold text-primary text-lg">{entry.playerName}</div>
                      <div className="text-xs text-accent">
                        {entry.moves} moves · {Math.floor(entry.timeSeconds / 60)}:{(entry.timeSeconds % 60).toString().padStart(2, '0')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-accent">
                No scores yet. Be the first!
              </div>
            )}
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={() => setShowLeaderboard(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={(open) => {
        setShowSettings(open);
        if (open) {
          loadLevels(); // Load levels when settings dialog opens
        }
      }}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              6x6 Mode Settings
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Button 
              onClick={() => {
                const today = new Date().toISOString().split('T')[0];
                loadTodaysDaily(today);
                setShowSettings(false);
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              <Calendar className="w-4 h-4 mr-2" />
              Today's Daily Challenge
            </Button>

            <Button 
              onClick={() => {
                setShowSettings(false);
                setShowLevelDatabase(true);
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              Practice Previous Puzzles
            </Button>

            <Button 
              onClick={() => {
                setShowSettings(false);
                setLocation('/puzzle-creator-6x6');
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              Create Custom Puzzle
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Game Modes Dialog */}
      <Dialog open={showGameModes} onOpenChange={setShowGameModes}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 12h4"/>
                <path d="M8 10v4"/>
                <path d="M15 13h.01"/>
                <path d="M18 11h.01"/>
                <rect x="2" y="6" width="20" height="12" rx="2"/>
              </svg>
              Game Modes
            </DialogTitle>
            <DialogDescription className="text-center pt-2">
              Choose your grid size
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-4">
            <Button 
              onClick={() => {
                setShowGameModes(false);
                setLocation('/game-mode-4x4');
              }}
              className="w-full bg-primary/20 border-2 border-primary/50 text-primary hover:bg-primary/30 h-16 text-lg"
              variant="outline"
            >
              <span className="font-bold">4x4 Grid Mode</span>
            </Button>

            <Button 
              onClick={() => {
                setShowGameModes(false);
              }}
              className="w-full bg-primary/20 border-2 border-primary/50 text-primary hover:bg-primary/30 h-16 text-lg"
              variant="outline"
            >
              <span className="font-bold">6x6 Grid Mode (Current)</span>
            </Button>

            <Button 
              onClick={() => {
                setShowGameModes(false);
                setLocation('/');
              }}
              className="w-full bg-primary/20 border-2 border-primary/50 text-primary hover:bg-primary/30 h-16 text-lg"
              variant="outline"
            >
              <span className="font-bold">8x8 Grid Mode</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tutorial Dialog */}
      <Dialog open={showTutorial} onOpenChange={setShowTutorial}>
        <DialogContent className="sm:max-w-3xl bg-card border-primary/20 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              How to Play King's Path
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="text-primary space-y-3">
              <p className="font-semibold text-primary">Goal:</p>
              <p className="text-primary">Convert all pieces on the board to Kings (♔) by moving strategically. Start from the bottom-left corner.</p>

              <p className="font-semibold text-primary mt-4">Piece Abilities:</p>
              <ul className="space-y-2 list-disc list-inside text-primary">
                <li><span className="font-bold text-primary">King (♔):</span> Moves 1 square in any direction</li>
                <li><span className="font-bold text-primary">Queen (♕):</span> Moves any distance in straight lines or diagonals</li>
                <li><span className="font-bold text-primary">Rook (♖):</span> Moves any distance in straight lines (horizontal/vertical)</li>
                <li><span className="font-bold text-primary">Bishop (♗):</span> Moves any distance diagonally</li>
                <li><span className="font-bold text-primary">Knight (♘):</span> Moves in an L-shape (2+1 squares)</li>
                <li><span className="font-bold text-primary">Pawn (♙):</span> Moves 1 square forward or diagonally forward</li>
              </ul>

              <p className="font-semibold text-primary mt-4">How It Works:</p>
              <p className="text-primary">When you land on a piece, it converts to a King and you gain its movement ability. All pieces in your path also convert to Kings!</p>
            </div>

            {/* Demo Board */}
            <div className="bg-background/50 p-4 rounded-lg border border-primary/30">
              <p className="text-center text-primary font-semibold mb-2">Watch a Solution</p>
              <p className="text-center text-primary/80 text-xs mb-3">See how the game works with this demo puzzle</p>
              <TutorialDemoBoard gridSize={6} />
            </div>

            <div className="bg-background/50 p-4 rounded-lg border border-primary/20">
              <p className="text-center text-primary font-semibold mb-2">Basic Tutorial</p>
              <div className="space-y-2 text-sm text-primary">
                <p>• Click on highlighted squares to move</p>
                <p>• Each piece has unique movement patterns</p>
                <p>• Landing on a piece converts it to King and adopts its ability</p>
                <p>• Convert all pieces to win!</p>
              </div>
              <div className="flex justify-center mt-3">
                <Button 
                  onClick={() => setShowTutorial(false)}
                  className="bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
                >
                  Start Playing
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter className="sm:justify-center">
            <Button onClick={() => setShowTutorial(false)}>Got It!</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}