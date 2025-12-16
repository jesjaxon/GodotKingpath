import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
  SolverResult,
  PIECE_NAMES
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { RotateCcw, Trophy, Eye, X, Settings, Calendar, Award, HelpCircle, Users, Wifi, Play, User, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

// Helper component for bot friend requests
function BotFriendRequests({ botId }: { botId: string }) {
  const [friendRequests, setFriendRequests] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    loadFriendRequests();
  }, [botId]);

  const loadFriendRequests = async () => {
    try {
      const response = await fetch(`/api/player/${botId}/friend-requests`);
      const data = await response.json();
      setFriendRequests(data);
    } catch (error) {
      console.error('Error loading friend requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const respondToRequest = async (friendshipId: string, status: 'accepted' | 'rejected') => {
    try {
      await fetch(`/api/friends/${friendshipId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      loadFriendRequests();
    } catch (error) {
      console.error('Error responding to friend request:', error);
    }
  };

  if (loading) return <div className="text-accent text-sm">Loading friend requests...</div>;
  if (friendRequests.length === 0) return null;

  return (
    <div className="pt-4 border-t border-border/30">
      <h3 className="text-sm font-semibold text-primary mb-2">Friend Requests ({friendRequests.length})</h3>
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {friendRequests.map((request) => (
          <Card key={request.id} className="p-3 bg-background/30 border-yellow-500/20">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-primary">{request.requester?.playerName}</div>
                <div className="text-xs text-accent">Rating: {request.requester?.rating}</div>
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => respondToRequest(request.id, 'accepted')}
                  size="sm"
                  className="bg-green-500/20 border-green-500/50 text-green-500 hover:bg-green-500/30"
                  variant="outline"
                >
                  Accept
                </Button>
                <Button
                  onClick={() => respondToRequest(request.id, 'rejected')}
                  size="sm"
                  className="bg-red-500/20 border-red-500/50 text-red-500 hover:bg-red-500/30"
                  variant="outline"
                >
                  Reject
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// Helper component for bot messages
function BotMessages({ botId }: { botId: string }) {
  const [messages, setMessages] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [replyTo, setReplyTo] = React.useState<string | null>(null);
  const [replyContent, setReplyContent] = React.useState('');

  React.useEffect(() => {
    loadMessages();
  }, [botId]);

  const loadMessages = async () => {
    try {
      const response = await fetch(`/api/player/${botId}/inbox`);
      const data = await response.json();
      setMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error loading messages:', error);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (messageId: string) => {
    try {
      await fetch(`/api/messages/${messageId}/read`, { method: 'PUT' });
      loadMessages();
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  const sendReply = async (receiverId: string) => {
    if (!replyContent.trim()) return;
    try {
      await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: botId,
          receiverId,
          content: replyContent.trim()
        })
      });
      setReplyContent('');
      setReplyTo(null);
      alert('Reply sent!');
    } catch (error) {
      console.error('Error sending reply:', error);
    }
  };

  if (loading) return <div className="text-accent text-sm">Loading messages...</div>;
  if (messages.length === 0) return null;

  return (
    <div className="pt-4 border-t border-border/30">
      <h3 className="text-sm font-semibold text-primary mb-2">Messages ({messages.length})</h3>
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {messages.map((msg) => (
          <Card
            key={msg.id}
            className={`p-3 ${msg.isRead ? 'bg-background/30 border-primary/20' : 'bg-primary/10 border-primary/40'}`}
          >
            <div className="flex justify-between items-start mb-2">
              <div className="font-semibold text-primary flex items-center gap-2">
                {msg.sender?.playerName || 'Unknown'}
                {!msg.isRead && <span className="w-2 h-2 bg-red-500 rounded-full" />}
              </div>
              <span className="text-xs text-accent">
                {new Date(msg.createdAt).toLocaleDateString()}
              </span>
            </div>
            <p className="text-sm text-accent mb-2">{msg.content}</p>
            <div className="flex gap-2">
              {!msg.isRead && (
                <Button
                  onClick={() => markAsRead(msg.id)}
                  size="sm"
                  variant="ghost"
                  className="text-primary hover:text-primary/80"
                >
                  Mark Read
                </Button>
              )}
              <Button
                onClick={() => setReplyTo(msg.senderId)}
                size="sm"
                variant="ghost"
                className="text-primary hover:text-primary/80"
              >
                Reply
              </Button>
            </div>
            {replyTo === msg.senderId && (
              <div className="mt-2 space-y-2">
                <textarea
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  placeholder="Type your reply..."
                  className="w-full min-h-[80px] p-2 bg-background/50 border border-primary/30 rounded text-primary text-sm resize-none"
                  maxLength={500}
                />
                <div className="flex gap-2">
                  <Button
                    onClick={() => setReplyTo(null)}
                    size="sm"
                    variant="outline"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => sendReply(msg.senderId)}
                    size="sm"
                    disabled={!replyContent.trim()}
                  >
                    Send Reply
                  </Button>
                </div>
              </div>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

interface LeaderboardEntry {
  id: string;
  playerName: string;
  moves: number;
  timeSeconds: number;
  createdAt: string;
}

export default function Puzzle() {
  const [, setLocation] = useLocation();
  const [board, setBoard] = useState<BoardState>([]);
  const [currentPos, setCurrentPos] = useState<Position>({ row: 0, col: 0 });
  const [currentAbility, setCurrentAbility] = useState<PieceType>('K');
  const [moves, setMoves] = useState(0);
  const [time, setTime] = useState(0);
  const [isWon, setIsWon] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  const [gridSize, setGridSize] = useState(8);
  const [solverResult, setSolverResult] = useState<SolverResult | null>(null);
  const [isSolving, setIsSolving] = useState(false);
  const [currentLevel, setCurrentLevel] = useState<any | null>(null);
  const [showLevelDatabase, setShowLevelDatabase] = useState(false);
  const [levels, setLevels] = useState<any[]>([]);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [showSolution, setShowSolution] = useState(false);
  const [solutionPieces, setSolutionPieces] = useState<PieceType[]>([]);
  const [isAutoSolving, setIsAutoSolving] = useState(false);

  const [showSettings, setShowSettings] = useState(false);
  const [initialBoard, setInitialBoard] = useState<BoardState>([]);

  // Daily puzzle and leaderboard states
  const [dailyPuzzle, setDailyPuzzle] = useState<any | null>(null);
  const [isDailyMode, setIsDailyMode] = useState(true);
  const [hasPlayedToday, setHasPlayedToday] = useState(false);
  const [showNameEntry, setShowNameEntry] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);

  // Dev calendar states
  const [showDevCalendar, setShowDevCalendar] = useState(false);
  const [showBotTools, setShowBotTools] = useState(false);
  const [botProfiles, setBotProfiles] = useState<any[]>([]);
  const [selectedBot, setSelectedBot] = useState<any>(null);
  const [loadingBots, setLoadingBots] = useState(false);
  const [showBotProfile, setShowBotProfile] = useState(false); // State to control bot profile dialog visibility

  const loadBotProfiles = async () => {
    setLoadingBots(true);
    try {
      // Ensure bots are initialized only if not already done or if explicitly requested
      // This avoids repeated POST requests if the dialog is opened and closed multiple times
      const responseStatus = await fetch('/api/bots/initialize', { method: 'POST' });
      // Check if the initialization was actually needed or performed.
      // A more robust check might involve a server-side flag or response.
      // For now, we assume initialize is idempotent or handles already initialized state.

      const response = await fetch('/api/bots/profiles');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const data = await response.json();
      setBotProfiles(data);
    } catch (error) {
      console.error('Error loading bot profiles:', error);
      // Optionally, set an error state to display to the user
    } finally {
      setLoadingBots(false);
    }
  };

  useEffect(() => {
    if (showBotTools) {
      loadBotProfiles();
    }
  }, [showBotTools]);


  const [devDate, setDevDate] = useState<Date | undefined>(new Date());
  const [currentDailyDate, setCurrentDailyDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showGameModes, setShowGameModes] = useState(false);

  // Tutorial demo states
  const [tutorialBoard, setTutorialBoard] = useState<BoardState>([]);
  const [tutorialPos, setTutorialPos] = useState<Position>({ row: 0, col: 0 });
  const [tutorialAbility, setTutorialAbility] = useState<PieceType>('K');
  const [tutorialMoves, setTutorialMoves] = useState(0);
  const [isTutorialSolving, setIsTutorialSolving] = useState(false);
  const [tutorialLevel, setTutorialLevel] = useState<any | null>(null);

  // Load daily puzzle on mount
  useEffect(() => {
    loadDailyPuzzle(currentDailyDate);
    loadLevels();
    loadRandomTutorialLevel();
  }, []);

  const loadRandomTutorialLevel = async () => {
    try {
      const res = await fetch('/api/levels');
      const allLevels = await res.json();
      if (allLevels.length > 0) {
        // Filter for smaller, easier puzzles (6x6 grid or smaller, low difficulty)
        const smallLevels = allLevels.filter((level: any) => 
          level.gridSize <= 6 && level.difficulty <= 2
        );
        const levelsToChooseFrom = smallLevels.length > 0 ? smallLevels : allLevels;
        const randomLevel = levelsToChooseFrom[Math.floor(Math.random() * levelsToChooseFrom.length)];
        setTutorialLevel(randomLevel);
        const loadedBoard = JSON.parse(JSON.stringify(randomLevel.boardState));
        setTutorialBoard(loadedBoard);
        setTutorialPos(randomLevel.startPos);
        setTutorialAbility('K');
        setTutorialMoves(0);
      }
    } catch (error) {
      console.error('Failed to load tutorial level:', error);
    }
  };

  const startTutorialAutoSolve = () => {
    if (!tutorialLevel || isTutorialSolving) return;

    setIsTutorialSolving(true);
    const initialBoard = JSON.parse(JSON.stringify(tutorialLevel.boardState));
    setTutorialBoard(initialBoard);
    setTutorialPos(tutorialLevel.startPos);
    setTutorialAbility('K');
    setTutorialMoves(0);

    const result = solveBoard(initialBoard, tutorialLevel.startPos);

    if (result?.path) {
      let currentBoardState = initialBoard;
      let currentPosition = tutorialLevel.startPos;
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

          setTutorialBoard(JSON.parse(JSON.stringify(newBoard)));
          setTutorialPos(step);
          setTutorialAbility(newAbility);
          setTutorialMoves(index + 1);

          if (index === result.path.length - 1) {
            setTimeout(() => {
              setIsTutorialSolving(false);
            }, 500);
          }
        }, index * 1200); // 1200ms delay between moves for slower, clearer visualization
      });
    } else {
      setIsTutorialSolving(false);
    }
  };

  const loadDailyPuzzle = async (date?: string) => {
    try {
      const targetDate = date || new Date().toISOString().split('T')[0];
      const url = date ? `/api/daily-puzzle?date=${date}` : '/api/daily-puzzle';
      const res = await fetch(url);
      let puzzle = await res.json();

      // Check if player already played this date
      const playedKey = `played_${targetDate}`;
      const playedToday = localStorage.getItem(playedKey);
      setHasPlayedToday(!!playedToday);

      if (!puzzle) {
        // Generate puzzle for this date
        puzzle = await generateAndSaveDailyPuzzle(targetDate);
      }

      setDailyPuzzle(puzzle);
      if (puzzle) {
        loadLevel(puzzle, true);
        loadLeaderboardForLevel(puzzle.id);
      }
    } catch (error) {
      console.error('Failed to load daily puzzle:', error);
    }
  };

  const generateAndSaveDailyPuzzle = async (date: string) => {
    const { board: newBoard, startPos } = generateBoard(8);
    const result = solveBoard(newBoard, startPos);

    if (result) {
      // Create seed with date variation
      const dateObj = new Date(date);
      const dayOfYear = Math.floor((dateObj.getTime() - new Date(dateObj.getFullYear(), 0, 0).getTime()) / 86400000);
      const seed = dateObj.getFullYear() * 1000 + dayOfYear;

      const nameRes = await fetch('/api/levels/generate-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          gridSize: 8, 
          optimalMoves: result.moves,
          seed: seed,
          boardState: newBoard
        })
      });
      const { name, difficulty } = await nameRes.json();

      const levelRes = await fetch('/api/daily-puzzle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Daily ${date}: ${name}`,
          gridSize: 8,
          boardState: newBoard,
          startPos,
          optimalMoves: result.moves,
          difficulty,
          date
        })
      });
      return await levelRes.json();
    }
    return null;
  };

  const handleDevDateChange = (selectedDate: Date | undefined) => {
    if (selectedDate) {
      setDevDate(selectedDate);
      const dateStr = selectedDate.toISOString().split('T')[0];
      setCurrentDailyDate(dateStr);
      loadDailyPuzzle(dateStr);
      setShowDevCalendar(false);
    }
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
      fetch(`/api/levels/${currentLevel.id}/play`, { method: 'POST' }).catch(console.error);
    }
  };

  const loadLevels = async () => {
    try {
      const res = await fetch('/api/levels');
      const data = await res.json();
      // Show all levels in practice mode, including past daily puzzles
      setLevels(data);
    } catch (error) {
      console.error('Failed to load levels:', error);
    }
  };

  // Timer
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
        fetch(`/api/levels/${currentLevel.id}/complete`, { method: 'POST' }).catch(console.error);
      }

      // Show name entry for daily puzzle (if not played today) or practice mode (always)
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

      // Only mark as played for daily puzzles
      if (isDailyMode) {
        localStorage.setItem(`played_${currentDailyDate}`, 'true');
        setHasPlayedToday(true);
      }

      setShowNameEntry(false);
      await loadLeaderboardForLevel(currentLevel.id);
      setShowLeaderboard(true);
    } catch (error) {
      console.error('Failed to submit score:', error);
    }
  };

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
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full h-full flex flex-col items-center px-1 sm:px-2">
        {/* Header */}
        <div className="w-full flex items-center justify-between mb-1 sm:mb-2">
          <h1 className="text-sm sm:text-lg font-display font-bold text-primary text-shadow-glow text-center flex-1 flex items-center justify-center gap-2">
            <Calendar className="w-4 h-4" />
            King's Path - {isDailyMode ? 'Daily Challenge' : 'Practice Mode'}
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

          <div className="flex items-center gap-0.5 whitespace-nowrap">
            <span className="font-bold text-accent">⭐⭐⭐</span>
            {isSolving ? (
              <Skeleton className="h-1.5 w-3 bg-primary/20" />
            ) : (
              <span className="font-bold text-primary">{solverResult ? `${solverResult.moves}` : "..."}</span>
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
              onClick={() => {
                setIsAutoSolving(true);
                const result = solveBoard(initialBoard, currentLevel.startPos);
                setSolverResult(result);
                if (result?.path) {
                  setBoard(initialBoard);
                  setCurrentPos(currentLevel.startPos);
                  setMoves(0); // Reset moves for auto-solve visualization
                  setTime(0); // Reset time for auto-solve visualization

                  result.path.forEach((step, index) => {
                    setTimeout(() => {
                      const { newBoard, newAbility } = executeMove(board, currentPos, step, currentAbility);
                      setBoard(newBoard);
                      setCurrentPos(step);
                      setCurrentAbility(newAbility);
                      setMoves(prevMoves => prevMoves + 1);
                      if (index === result.path.length - 1) {
                        setIsWon(true); // Mark as won after the last step
                        setIsAutoSolving(false);
                      }
                    }, index * 200); // Adjust delay for visualization
                  });
                } else {
                  setIsAutoSolving(false); // Ensure it's false if no path found
                }
              }}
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
                setDevDate(new Date());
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
                    setShowDevCalendar(true);
                  }}
                  className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                  variant="outline"
                  size="sm"
                >
                  <Calendar className="w-4 h-4 mr-2" />
                  Test Daily Puzzle Date
                </Button>
                <Button 
                  onClick={() => {
                    setShowSettings(false);
                    setLocation('/puzzle-creator');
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
                  <Button
                    onClick={() => {
                      setSelectedBot(bot);
                      setShowBotProfile(true);
                    }}
                    variant="outline"
                    className="w-full justify-start text-left hover:bg-primary/10 relative"
                  >
                    <div className="flex items-center gap-3 w-full">
                      <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                        <span className="text-lg font-bold text-primary">L{bot.level}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-primary truncate">{bot.playerName}</div>
                        <div className="text-xs text-accent">Rating: {bot.rating}</div>
                      </div>
                      {(bot.unreadMessages > 0 || bot.pendingRequests > 0) && (
                        <div className="absolute top-1 right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                          <span className="text-xs font-bold text-white">
                            {bot.unreadMessages + bot.pendingRequests}
                          </span>
                        </div>
                      )}
                    </div>
                  </Button>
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

      {/* Bot Detail Dialog */}
      <Dialog open={showBotProfile} onOpenChange={() => { setSelectedBot(null); setShowBotProfile(false); }}>
        <DialogContent className="sm:max-w-3xl bg-card border-primary/20 max-h-[90vh] overflow-y-auto">
          {selectedBot && (
            <>
              <DialogHeader>
                <DialogTitle className="text-primary flex items-center gap-2">
                  🤖 {selectedBot.playerName}
                  <span className="text-sm text-accent font-normal">Level {selectedBot.level || selectedBot.skillLevel}</span>
                </DialogTitle>
                <DialogDescription>
                  Detailed statistics, messages, and friend requests
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Card className="p-3 bg-background/50 border-primary/30">
                    <div className="text-sm text-accent">Rating</div>
                    <div className="text-2xl font-bold text-primary">{selectedBot.rating}</div>
                  </Card>
                  <Card className="p-3 bg-background/50 border-primary/30">
                    <div className="text-sm text-accent">Games</div>
                    <div className="text-2xl font-bold text-primary">{selectedBot.gamesPlayed}</div>
                  </Card>
                  <Card className="p-3 bg-background/50 border-primary/30">
                    <div className="text-sm text-accent">Wins</div>
                    <div className="text-2xl font-bold text-green-500">{selectedBot.gamesWon}</div>
                  </Card>
                  <Card className="p-3 bg-background/50 border-primary/30">
                    <div className="text-sm text-accent">Win Rate</div>
                    <div className="text-2xl font-bold text-primary">
                      {selectedBot.gamesPlayed > 0 ? Math.round((selectedBot.gamesWon / selectedBot.gamesPlayed) * 100) : 0}%
                    </div>
                  </Card>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-primary mb-2">Skill Level: {selectedBot.level || selectedBot.skillLevel}/10</h3>
                  <div className="w-full bg-background rounded-full h-3">
                    <div 
                      className="bg-gradient-to-r from-blue-500 to-purple-500 h-3 rounded-full transition-all"
                      style={{ width: `${((selectedBot.level || selectedBot.skillLevel) / 10) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Friend Requests Section */}
                <BotFriendRequests botId={selectedBot.id} />

                {/* Messages Section */}
                <BotMessages botId={selectedBot.id} />

                {/* Recent Matches */}
                {selectedBot.recentMatches && selectedBot.recentMatches.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-primary mb-2">Recent Matches</h3>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {selectedBot.recentMatches.slice(0, 10).map((match: any) => {
                        const isWin = match.winnerId === selectedBot.id;
                        const isDraw = !match.winnerId;
                        return (
                          <Card key={match.id} className="p-2 bg-background/30 border-primary/20">
                            <div className="flex justify-between text-sm">
                              <span className={isWin ? 'text-green-500' : isDraw ? 'text-yellow-500' : 'text-red-500'}>
                                {isWin ? 'Win' : isDraw ? 'Draw' : 'Loss'}
                              </span>
                              <span className="text-accent capitalize">{match.gameMode}</span>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Reset Bot Button */}
                <div className="pt-4 border-t border-primary/30">
                  <Button
                    onClick={async () => {
                      if (!confirm(`Reset ${selectedBot.playerName}? This will reset stats, name, and match history.`)) {
                        return;
                      }
                      try {
                        const response = await fetch(`/api/bots/profile/${selectedBot.id}/reset`, {
                          method: 'POST'
                        });
                        if (response.ok) {
                          const updated = await response.json();
                          alert(`Bot reset! New name: ${updated.playerName}`);
                          setSelectedBot(null);
                          setShowBotProfile(false);
                          loadBotProfiles();
                        } else {
                          throw new Error(`HTTP error! status: ${response.status}`);
                        }
                      } catch (error) {
                        console.error('Error resetting bot:', error);
                        alert('Failed to reset bot');
                      }
                    }}
                    variant="outline"
                    className="w-full border-red-500/50 text-red-500 hover:bg-red-500/10"
                  >
                    Reset Bot Profile
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Test Daily Puzzle Date Dialog */}
      <Dialog open={showDevCalendar} onOpenChange={setShowDevCalendar}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              Dev: Test Daily Puzzle Date
            </DialogTitle>
            <DialogDescription className="text-center pt-2">
              Select a date to load or generate that day's puzzle
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 flex justify-center">
            <CalendarComponent
              mode="single"
              selected={devDate}
              onSelect={handleDevDateChange}
              className="rounded-md border border-primary/20"
            />
          </div>

          <div className="text-center text-sm text-accent">
            Current: {currentDailyDate}
          </div>

          <DialogFooter className="sm:justify-center">
            <Button onClick={() => setShowDevCalendar(false)}>Close</Button>
          </DialogFooter>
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
            {/* Interactive Demo */}
            {tutorialLevel && tutorialBoard.length > 0 && (
              <div className="bg-background/50 p-2 rounded-lg border border-primary/30 mb-2">
                <h3 className="font-bold text-primary text-sm mb-0.5 text-center">Watch a Solution</h3>
                <p className="text-accent text-[10px] mb-0.5 text-center">
                  {tutorialLevel.name} - {tutorialMoves} moves
                </p>
                <div className="flex flex-col items-center gap-0">
                  <div className="inline-block scale-75 sm:scale-90 origin-center my-0">
                    <Board
                      board={tutorialBoard}
                      currentPos={tutorialPos}
                      currentAbility={tutorialAbility}
                      onMove={() => {}}
                      isWon={false}
                      gridSize={tutorialLevel.gridSize}
                    />
                  </div>
                  <Button
                    onClick={startTutorialAutoSolve}
                    disabled={isTutorialSolving}
                    className="bg-primary text-primary-foreground"
                    size="sm"
                  >
                    <Play className={cn("w-4 h-4 mr-2", isTutorialSolving && "animate-pulse")} />
                    {isTutorialSolving ? 'Solving...' : 'Watch Solution'}
                  </Button>
                </div>
              </div>
            )}
            {/* Game Objective */}
            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">Objective</h3>
              <p className="text-accent">
                Convert every tile on the board to a King piece by moving across them. Win when all tiles show the golden crown!
              </p>
            </div>

            {/* How to Move */}
            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">How to Move</h3>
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

            {/* Conversion Rules */}
            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">Conversion Rules</h3>
              <ul className="space-y-2 text-accent">
                <li>• Every tile you move through converts to a King piece</li>
                <li>• <span className="text-primary font-semibold">Exception:</span> Knights jump over tiles without converting them</li>
                <li>• Landing on a King resets your movement back to standard King movement</li>
              </ul>
            </div>

            {/* Daily Challenge */}
            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">Daily Challenge Mode</h3>
              <ul className="space-y-2 text-accent">
                <li>• A new puzzle is generated each day for everyone</li>
                <li>• Complete it to submit your score to the leaderboard</li>
                <li>• You can only submit your score once per day</li>
                <li>• Try to complete it in the fewest moves possible!</li>
                <li>• The <span className="text-primary font-semibold">⭐⭐⭐</span> number shows the optimal solution</li>
              </ul>
            </div>

            {/* Practice Mode */}
            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">Practice Mode</h3>
              <ul className="space-y-2 text-accent">
                <li>• Access all previous daily puzzles and custom levels</li>
                <li>• Use <span className="text-primary font-semibold">Auto-Solve</span> to watch the optimal solution</li>
                <li>• Submit scores as many times as you want</li>
                <li>• Open Settings → "Practice Previous Puzzles" to start</li>
              </ul>
            </div>

            {/* Tips */}
            <div className="bg-background/50 p-3 rounded-lg border border-primary/30">
              <h3 className="font-bold text-primary text-base mb-2">Tips</h3>
              <ul className="space-y-2 text-accent">
                <li>• Plan your route carefully to avoid getting stuck</li>
                <li>• Knights can jump to hard-to-reach areas</li>
                <li>• Queens and Rooks are powerful for covering long distances</li>
                <li>• Landing on a King can help you reset and change strategy</li>
                <li>• Watch for the difficulty rating (★) to gauge puzzle complexity</li>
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