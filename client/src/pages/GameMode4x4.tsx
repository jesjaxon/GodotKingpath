
import React, { useEffect, useState } from 'react';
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
  PIECE_NAMES,
  FILLED_PIECE_SYMBOLS
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { RotateCcw, Eye, Settings, Calendar, Award, HelpCircle, Users, User, Loader2, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Skeleton } from "@/components/ui/skeleton";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

interface LeaderboardEntry {
  id: string;
  playerName: string;
  moves: number;
  timeSeconds: number;
  createdAt: string;
}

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
  const [isDailyMode, setIsDailyMode] = useState(true);
  const [currentLevel, setCurrentLevel] = useState<any | null>(null);
  const [showLevelDatabase, setShowLevelDatabase] = useState(false);
  const [levels, setLevels] = useState<any[]>([]);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [solutionPieces, setSolutionPieces] = useState<PieceType[]>([]);
  const [hasPlayedToday, setHasPlayedToday] = useState(false);
  const [showNameEntry, setShowNameEntry] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showBotTools, setShowBotTools] = useState(false);
  const [botProfiles, setBotProfiles] = useState<any[]>([]);
  const [selectedBot, setSelectedBot] = useState<any>(null);
  const [loadingBots, setLoadingBots] = useState(false);
  const [currentDailyDate, setCurrentDailyDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showGameModes, setShowGameModes] = useState(false);

  const gridSize = 4;

  useEffect(() => {
    loadDailyPuzzle(currentDailyDate);
    loadLevels();
  }, []);

  const loadDailyPuzzle = async (date?: string) => {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      const url = `/api/daily-puzzle/4?date=${targetDate}`;
      const res = await fetch(url);
      let puzzle = await res.json();

      const playedKey = `played_4x4_${targetDate}`;
      const playedToday = localStorage.getItem(playedKey);
      setHasPlayedToday(!!playedToday);

      if (!puzzle) {
        puzzle = await generateAndSaveDailyPuzzle(targetDate);
      }

      if (puzzle) {
        loadLevel(puzzle, true);
        loadLeaderboardForLevel(puzzle.id);
      }
    } catch (error) {
      console.error('Failed to load daily puzzle:', error);
    }
  };

  const generateAndSaveDailyPuzzle = async (date: string) => {
    const { board: newBoard, startPos } = generateBoard(4);
    const result = solveBoard(newBoard, startPos);

    if (result) {
      const dateObj = new Date(date);
      const dayOfYear = Math.floor((dateObj.getTime() - new Date(dateObj.getFullYear(), 0, 0).getTime()) / 86400000);
      const seed = dateObj.getFullYear() * 1000 + dayOfYear + 4;

      const nameRes = await fetch('/api/levels/generate-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          gridSize: 4, 
          optimalMoves: result.moves,
          seed: seed,
          boardState: newBoard
        })
      });
      const { name, difficulty } = await nameRes.json();

      const levelRes = await fetch('/api/levels/4', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Daily ${date}: ${name}`,
          boardState: newBoard,
          startPos,
          optimalMoves: result.moves,
          difficulty,
          isDaily: true,
          dailyDate: date
        })
      });
      return await levelRes.json();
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

  const loadLevel = (level: any, isDaily = false) => {
    setIsTransitioning(true);
    const loadedBoard = JSON.parse(JSON.stringify(level.boardState));
    setBoard(loadedBoard);
    setInitialBoard(loadedBoard);
    setCurrentPos(level.startPos);
    setCurrentAbility('K');
    setMoves(0);
    setTime(0);
    setIsWon(false);
    setCurrentLevel(level);
    setGameStarted(true);
    setIsDailyMode(isDaily);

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

    if (!isDaily) {
      fetch(`/api/levels/4/${level.id}/play`, { method: 'POST' }).catch(console.error);
    }
  };

  const loadLevels = async () => {
    try {
      const res = await fetch('/api/levels/4');
      const data = await res.json();
      setLevels(data);
    } catch (error) {
      console.error('Failed to load levels:', error);
    }
  };

  const loadBotProfiles = async () => {
    setLoadingBots(true);
    try {
      await fetch('/api/bots/initialize', { method: 'POST' });
      const response = await fetch('/api/bots/profiles');
      const data = await response.json();
      setBotProfiles(data);
    } catch (error) {
      console.error('Error loading bot profiles:', error);
    } finally {
      setLoadingBots(false);
    }
  };

  useEffect(() => {
    if (showBotTools) {
      loadBotProfiles();
    }
  }, [showBotTools]);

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
        fetch(`/api/levels/4/${currentLevel.id}/complete`, { method: 'POST' }).catch(console.error);
      }

      if ((isDailyMode && !hasPlayedToday) || !isDailyMode) {
        setShowNameEntry(true);
      }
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
        localStorage.setItem(`played_4x4_${currentDailyDate}`, 'true');
        setHasPlayedToday(true);
      }

      setShowNameEntry(false);
      await loadLeaderboardForLevel(currentLevel.id);
      setShowLeaderboard(true);
    } catch (error) {
      console.error('Failed to submit score:', error);
    }
  };

  const handleAutoSolve = () => {
    setIsAutoSolving(true);
    const result = solveBoard(initialBoard, currentLevel.startPos);
    setSolverResult(result);
    
    if (result?.path) {
      setBoard(initialBoard);
      setCurrentPos(currentLevel.startPos);
      setCurrentAbility('K');
      setMoves(0);
      setTime(0);

      let currentBoardState = initialBoard;
      let currentPosition = currentLevel.startPos;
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
            King's Path - {isDailyMode ? (currentLevel?.dailyDate ? `Daily ${currentLevel.dailyDate}` : 'Daily Challenge') : 'Practice Mode'}
          </h1>

          <div className="flex gap-1">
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
              onClick={() => setShowTutorial(true)}
              className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
              title="How to Play"
            >
              <HelpCircle className="w-4 h-4 sm:w-5 sm:h-5" />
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
              onClick={() => setShowSettings(true)}
              className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
              title="Settings"
            >
              <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
            </Button>
          </div>
        </div>

        {currentLevel && (
          <div className="text-xs sm:text-sm text-accent/80 mt-1 text-center">
            {currentLevel.name}
            {isDailyMode && currentLevel.dailyDate && (
              <span className="ml-2 text-primary/60">• {currentLevel.dailyDate}</span>
            )}
          </div>
        )}

        {/* Stats Bar */}
        <div className="mb-0.5 sm:mb-1 w-full flex flex-row items-center gap-1 sm:gap-2 bg-primary/10 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg border border-primary/20 text-[9px] sm:text-xs flex-wrap">
          <div className="flex items-center gap-0.5 whitespace-nowrap px-2 py-1">
            <span className="font-bold text-accent uppercase tracking-wide">Moves:</span>
            <span className="font-black text-primary text-sm">{moves}</span>
          </div>

          <div className="flex items-center gap-0.5 whitespace-nowrap px-2 py-1">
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

          {currentLevel && (
            <div className="flex items-center gap-0.5 whitespace-nowrap">
              <span className="font-bold text-accent">Diff:</span>
              <span className="font-bold text-primary">{"★".repeat(currentLevel.difficulty)}</span>
            </div>
          )}

          {!isDailyMode && (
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

      {/* Name Entry Dialog */}
      <Dialog open={showNameEntry} onOpenChange={setShowNameEntry}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              🎉 {isDailyMode ? 'Daily Challenge' : 'Puzzle'} Complete!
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
              {isDailyMode ? "Today's" : currentLevel?.name} Leaderboard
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
              Choose your game size
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-4">
            <Button 
              onClick={() => {
                setShowGameModes(false);
              }}
              className="w-full bg-primary/20 border-2 border-primary/50 text-primary hover:bg-primary/30 h-16 text-lg"
              variant="outline"
            >
              <span className="font-bold">4x4 Grid Mode (Current)</span>
            </Button>

            <Button 
              onClick={() => {
                setShowGameModes(false);
                setLocation('/game-mode-6x6');
              }}
              className="w-full bg-primary/20 border-2 border-primary/50 text-primary hover:bg-primary/30 h-16 text-lg"
              variant="outline"
            >
              <span className="font-bold">6x6 Grid Mode</span>
            </Button>

            <Button 
              onClick={() => {
                setShowGameModes(false);
                setLocation('/puzzle');
              }}
              className="w-full bg-primary/20 border-2 border-primary/50 text-primary hover:bg-primary/30 h-16 text-lg"
              variant="outline"
            >
              <span className="font-bold">8x8 Grid Mode (Default)</span>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Modal */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              Settings
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <Button 
              onClick={() => {
                const today = new Date().toISOString().split('T')[0];
                setCurrentDailyDate(today);
                loadDailyPuzzle(today);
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
                setLocation('/two-player');
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              <Users className="w-4 h-4 mr-2" />
              Two Player Mode
            </Button>

            <Button 
              onClick={() => {
                setShowSettings(false);
                setLocation('/account');
              }}
              className="w-full bg-primary/20 border border-primary/50 text-primary hover:bg-primary/30"
              variant="outline"
            >
              <User className="w-4 h-4 mr-2" />
              My Account
            </Button>

            <div className="border-t border-primary/20 pt-4 mt-4">
              <p className="text-xs text-white/50 mb-2 uppercase tracking-wide">Dev Tools</p>
              <div className="space-y-2">
                <Button 
                  onClick={() => {
                    setShowSettings(false);
                    setLocation('/puzzle-creator-4x4');
                  }}
                  className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                  variant="outline"
                  size="sm"
                >
                  Create Custom Puzzle
                </Button>
                <Button 
                  onClick={() => {
                    setShowSettings(false);
                    setShowBotTools(true);
                  }}
                  className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                  variant="outline"
                  size="sm"
                >
                  🤖 Bot Tools
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bot Tools Dialog */}
      <Dialog open={showBotTools} onOpenChange={setShowBotTools}>
        <DialogContent className="sm:max-w-5xl bg-card border-primary/20 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center gap-2">
              🤖 Bot Management Tools
            </DialogTitle>
            <DialogDescription>
              View and manage all bot profiles, their stats, and ratings
            </DialogDescription>
          </DialogHeader>

          {loadingBots ? (
            <div className="flex items-center justify-center p-8">
              <div className="text-center">
                <Loader2 className="animate-spin h-12 w-12 text-primary mx-auto mb-4" />
                <p className="text-accent">Loading bot profiles...</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {botProfiles.map((bot: any) => (
                  <Card 
                    key={bot.id}
                    className="p-4 bg-background/50 border-primary/30 cursor-pointer hover:bg-primary/5 transition-colors"
                    onClick={() => setSelectedBot(bot)}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                          🤖 {bot.playerName}
                          <span className="text-xs text-accent font-normal">Level {bot.level || bot.skillLevel}</span>
                        </h3>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-accent">Rating:</span>
                          <span className="text-lg font-bold text-primary">{bot.rating}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-sm">
                        <div className="bg-primary/10 rounded p-2">
                          <div className="text-accent text-xs">Games</div>
                          <div className="text-primary font-bold">{bot.gamesPlayed}</div>
                        </div>
                        <div className="bg-green-500/10 rounded p-2">
                          <div className="text-accent text-xs">Wins</div>
                          <div className="text-green-500 font-bold">{bot.gamesWon}</div>
                        </div>
                        <div className="bg-primary/10 rounded p-2">
                          <div className="text-accent text-xs">Win Rate</div>
                          <div className="text-primary font-bold">
                            {bot.gamesPlayed > 0 ? Math.round((bot.gamesWon / bot.gamesPlayed) * 100) : 0}%
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border/30">
                        <div className="text-xs text-accent mb-1">Skill Level</div>
                        <div className="w-full bg-background rounded-full h-2">
                          <div 
                            className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all"
                            style={{ width: `${((bot.level || bot.skillLevel) / 10) * 100}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-xs text-accent mt-1">
                          <span>Beginner</span>
                          <span>Grandmaster</span>
                        </div>
                      </div>

                      {bot.recentMatches && bot.recentMatches.length > 0 && (
                        <div className="text-xs text-accent">
                          Last match: {new Date(bot.recentMatches[0].createdAt).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button 
                    onClick={loadBotProfiles}
                    variant="outline"
                    className="flex-1"
                  >
                    Refresh Profiles
                  </Button>
                  <Button 
                    onClick={async () => {
                      if (!confirm('Reset ALL bots? This will reset all bot stats, names, and match history.')) {
                        return;
                      }
                      try {
                        const response = await fetch('/api/bots/reset-all', {
                          method: 'POST'
                        });
                        if (response.ok) {
                          alert('All bots reset successfully!');
                          loadBotProfiles();
                        }
                      } catch (error) {
                        console.error('Error resetting all bots:', error);
                        alert('Failed to reset all bots');
                      }
                    }}
                    variant="outline"
                    className="flex-1 border-red-500/50 text-red-500 hover:bg-red-500/10"
                  >
                    Reset All Bots
                  </Button>
                </div>
                <Button 
                  onClick={() => setShowBotTools(false)}
                  className="w-full"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Tutorial Dialog */}
      <Dialog open={showTutorial} onOpenChange={setShowTutorial}>
        <DialogContent className="sm:max-w-3xl bg-card border-primary/20 max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <HelpCircle className="w-6 h-6" />
              How to Play King's Path
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 pr-2 space-y-3">
            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">🎯 Objective</h3>
              <p className="text-accent">
                Convert every tile on the board to a King piece by moving across them. Win when all tiles show the golden crown!
              </p>
            </div>

            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">🎮 How to Move</h3>
              <ul className="space-y-2 text-accent">
                <li>• <span className="text-primary font-semibold">Click any valid tile</span> to move your piece</li>
                <li>• Your movement pattern changes based on the piece you land on</li>
                <li>• <span className="text-primary font-semibold">King (♔):</span> Moves one square in any direction</li>
                <li>• <span className="text-primary font-semibold">Queen (♕):</span> Moves any distance in straight or diagonal lines</li>
                <li>• <span className="text-primary font-semibold">Rook (♖):</span> Moves any distance horizontally or vertically</li>
                <li>• <span className="text-primary font-semibold">Bishop (♗):</span> Moves any distance diagonally</li>
                <li>• <span className="text-primary font-semibold">Knight (♘):</span> Moves in an L-shape (2+1 squares)</li>
                <li>• <span className="text-primary font-semibold">Pawn (♙):</span> Moves one square forward only</li>
              </ul>
            </div>
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={() => setShowTutorial(false)} className="bg-primary text-primary-foreground">
              Got it!
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Level Database Dialog */}
      <Dialog open={showLevelDatabase} onOpenChange={setShowLevelDatabase}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Practice Puzzles
            </DialogTitle>
          </DialogHeader>

          <div className="overflow-y-auto flex-1 pr-2">
            <div className="space-y-2">
              {levels.map((level) => (
                <button
                  key={level.id}
                  onClick={() => {
                    loadLevel(level, false);
                    loadLeaderboardForLevel(level.id);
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
              ))}
            </div>
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={() => setShowLevelDatabase(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
