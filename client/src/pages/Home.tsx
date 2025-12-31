import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import {
  Crown,
  ArrowRight,
  MousePointerClick,
  Shield,
  Zap,
  Users,
  HelpCircle,
  Settings,
  User,
  Trophy,
  Loader2,
  Calendar, // Ensure Calendar is imported if used
} from 'lucide-react';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';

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

// Placeholder for getDeviceId function
const getDeviceId = () => {
  // In a real application, this would generate or retrieve a unique device ID.
  // For demonstration, we'll return a dummy ID.
  return 'dummy-device-id';
};

// Placeholder for PlayerProfile type
interface PlayerProfile {
  deviceId: string;
  // other profile fields
}

// Placeholder for BotProfile type
interface BotProfile {
  id: string;
  playerName: string;
  level: number;
  rating: number;
  gamesPlayed: number;
  gamesWon: number;
  recentMatches?: Match[];
}

// Placeholder for Match type
interface Match {
  id: string;
  winnerId: string | null;
  player1Id: string;
  player2Id: string;
  player1Rating: number;
  player2Rating: number;
  player1RatingChange: number;
  player2RatingChange: number;
  gameMode: string;
  movesPlayed: number;
  durationSeconds: number;
  createdAt: string;
}

// Daily Challenges Grid Component
function DailyChallengesGrid() {
  const [, setLocation] = useLocation();
  const [dailyChallenges, setDailyChallenges] = useState<{
    '4x4': any | null;
    '6x6': any | null;
    '8x8': any | null;
  }>({
    '4x4': null,
    '6x6': null,
    '8x8': null
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDailyChallenges();

    // Set up midnight refresh
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    const msUntilMidnight = tomorrow.getTime() - now.getTime();

    const midnightTimer = setTimeout(() => {
      loadDailyChallenges();
      // Set up daily interval after first midnight
      const dailyInterval = setInterval(loadDailyChallenges, 24 * 60 * 60 * 1000);
      return () => clearInterval(dailyInterval);
    }, msUntilMidnight);

    return () => clearTimeout(midnightTimer);
  }, []);

  const loadDailyChallenges = async () => {
    setLoading(true);
    const today = new Date().toISOString().split('T')[0];

    try {
      const [puzzle4x4, puzzle6x6, puzzle8x8] = await Promise.all([
        fetch(`/api/daily-puzzle/4?date=${today}`).then(r => r.json()),
        fetch(`/api/daily-puzzle/6?date=${today}`).then(r => r.json()),
        fetch(`/api/daily-puzzle/8?date=${today}`).then(r => r.json())
      ]);

      setDailyChallenges({
        '4x4': puzzle4x4,
        '6x6': puzzle6x6,
        '8x8': puzzle8x8
      });
    } catch (error) {
      console.error('Error loading daily challenges:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map(i => (
          <Card key={i} className="p-6 bg-card/30 border-border/30 backdrop-blur-sm">
            <div className="animate-pulse space-y-3">
              <div className="h-6 bg-primary/20 rounded w-3/4"></div>
              <div className="h-4 bg-primary/10 rounded w-full"></div>
              <div className="h-10 bg-primary/10 rounded"></div>
            </div>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <DailyChallengeCard
        gridSize={4}
        puzzle={dailyChallenges['4x4']}
        onClick={() => setLocation('/game-mode-4x4')}
      />
      <DailyChallengeCard
        gridSize={6}
        puzzle={dailyChallenges['6x6']}
        onClick={() => setLocation('/game-mode-6x6')}
      />
      <DailyChallengeCard
        gridSize={8}
        puzzle={dailyChallenges['8x8']}
        onClick={() => setLocation('/puzzle')}
      />
    </div>
  );
}

// Daily Challenge Card Component
function DailyChallengeCard({ gridSize, puzzle, onClick }: { gridSize: number; puzzle: any; onClick: () => void }) {
  const difficultyStars = puzzle ? '★'.repeat(Math.min(puzzle.difficulty || 1, 5)) : '';

  return (
    <Card className="p-6 bg-card/30 border-border/30 backdrop-blur-sm hover:bg-card/50 transition-colors cursor-pointer" onClick={onClick}>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-bold text-primary flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            {gridSize}x{gridSize}
          </h3>
          <Trophy className="w-6 h-6 text-yellow-500" />
        </div>

        {puzzle ? (
          <>
            <p className="text-sm text-accent line-clamp-1">{puzzle.name}</p>
            <div className="flex items-center justify-between text-xs">
              <span className="text-accent">Optimal: {puzzle.optimalMoves} moves</span>
              <span className="text-yellow-500">{difficultyStars}</span>
            </div>
            <Button className="w-full bg-gradient-to-r from-primary to-yellow-500 hover:from-yellow-600 hover:to-primary text-white">
              Play Now
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-accent">Loading daily challenge...</p>
            <Button className="w-full bg-primary/20 text-primary" disabled>
              Loading...
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

export default function Home() {
  const [, setLocation] = useLocation();
  const [showRulesDialog, setShowRulesDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null); // Added playerProfile state
  const [showBotTools, setShowBotTools] = useState(false);
  const [showGameModes, setShowGameModes] = useState(false); // State for game modes dialog
  const [botProfiles, setBotProfiles] = useState<BotProfile[]>([]);
  const [selectedBot, setSelectedBot] = useState<BotProfile | null>(null);
  const [loadingBots, setLoadingBots] = useState(false);
  const [showDevCalendar, setShowDevCalendar] = useState(false);
  const [showOriginStory, setShowOriginStory] = useState(false);


  useEffect(() => {
    const checkProfile = async () => {
      try {
        const deviceId = getDeviceId();
        const response = await fetch('/api/player/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId })
        });
        const data = await response.json();
        setPlayerProfile(data);
      } catch (error) {
        console.error('Error loading player profile:', error);
      }
    };
    checkProfile();

    // Show origin story on first visit
    const hasSeenStory = localStorage.getItem('hasSeenOriginStory');
    if (!hasSeenStory) {
      setTimeout(() => setShowOriginStory(true), 1500);
      localStorage.setItem('hasSeenOriginStory', 'true');
    }
  }, []);

  useEffect(() => {
    if (showBotTools) {
      loadBotProfiles();
    }
  }, [showBotTools]);

  const loadBotProfiles = async () => {
    setLoadingBots(true);
    try {
      // Initialize bots if needed
      await fetch('/api/bots/initialize', { method: 'POST' });

      // Load all bot profiles
      const response = await fetch('/api/bots/profiles');
      const data = await response.json();
      setBotProfiles(data);
    } catch (error) {
      console.error('Error loading bot profiles:', error);
    } finally {
      setLoadingBots(false);
    }
  };


  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      {/* Dark Overlay */}
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 max-w-4xl mx-auto px-4 py-8">

        <div className="space-y-4">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary/10 border border-primary/20 mb-4 ring-1 ring-primary/30 shadow-[0_0_30px_rgba(234,179,8,0.2)]">
            <Crown className="w-16 h-16 text-primary" />
          </div>
          <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight text-foreground drop-shadow-xl">
            King's Path
          </h1>
          <p className="text-xl md:text-2xl text-accent font-light max-w-2xl mx-auto">
            A strategic chess conversion puzzle. Conquer the board, one tile at a time.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-4xl text-left">
          <FeatureCard
            icon={<MousePointerClick className="w-6 h-6 text-accent" />}
            title="Move & Convert"
            desc="Every tile you pass converts to a King. Fill the board to win."
          />
          <FeatureCard
            icon={<Zap className="w-6 h-6 text-accent" />}
            title="Adopt Abilities"
            desc="Your movement changes based on the piece you land on."
          />
          <FeatureCard
            icon={<Shield className="w-6 h-6 text-accent" />}
            title="Strategic Reset"
            desc="Landing on a King resets you to standard movement."
          />
        </div>

        <div className="pt-8 space-y-4">
          {/* Game Mode Selection */}
          <div>
            <h2 className="text-2xl font-display font-bold text-primary mb-4 text-center">Choose Your Challenge</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card 
                className="p-6 bg-card/30 border-border/30 backdrop-blur-sm hover:bg-card/50 transition-colors cursor-pointer"
                onClick={() => setLocation('/game-mode-4x4')}
              >
                <div className="text-center space-y-3">
                  <div className="text-4xl font-bold text-primary">4x4</div>
                  <h3 className="text-lg font-bold text-primary">Quick Game</h3>
                  <p className="text-sm text-accent">Perfect for beginners</p>
                  <Button className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white">
                    Play Now
                  </Button>
                </div>
              </Card>

              <Card 
                className="p-6 bg-card/30 border-border/30 backdrop-blur-sm hover:bg-card/50 transition-colors cursor-pointer"
                onClick={() => setLocation('/game-mode-6x6')}
              >
                <div className="text-center space-y-3">
                  <div className="text-4xl font-bold text-primary">6x6</div>
                  <h3 className="text-lg font-bold text-primary">Medium Game</h3>
                  <p className="text-sm text-accent">Balanced challenge</p>
                  <Button className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white">
                    Play Now
                  </Button>
                </div>
              </Card>

              <Card 
                className="p-6 bg-card/30 border-border/30 backdrop-blur-sm hover:bg-card/50 transition-colors cursor-pointer"
                onClick={() => setLocation('/puzzle')}
              >
                <div className="text-center space-y-3">
                  <div className="text-4xl font-bold text-primary">8x8</div>
                  <h3 className="text-lg font-bold text-primary">Full Board</h3>
                  <p className="text-sm text-accent">Ultimate challenge</p>
                  <Button className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white">
                    Play Now
                  </Button>
                </div>
              </Card>
            </div>
          </div>

          {/* Daily Challenges Section */}
          <div>
            <h2 className="text-2xl font-display font-bold text-primary mb-4 text-center">Daily Challenges</h2>
            <DailyChallengesGrid />
          </div>

          {/* Multiplayer and Chess Labyrinth Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Button
              onClick={() => setLocation('/two-player')}
              className="h-16 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white"
            >
              <Users className="w-6 h-6 mr-3" />
              <span className="text-lg font-semibold">Multiplayer</span>
            </Button>

            <Button
              onClick={() => setLocation('/chess-labyrinth')}
              className="h-16 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
            >
              <span className="text-2xl mr-3">🏰</span>
              <span className="text-lg font-semibold">Chess Labyrinth</span>
            </Button>
          </div>
        </div>

      </div>

      {/* Bottom Navigation */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-20 flex gap-4">
        <Button
          onClick={() => setShowOriginStory(true)}
          variant="outline"
          className="bg-card/90 backdrop-blur-sm border-primary/30 text-primary hover:bg-card/100"
        >
          <Crown className="w-5 h-5 mr-2" />
          Origin Story
        </Button>
        <Button
          onClick={() => setShowRulesDialog(true)}
          variant="outline"
          className="bg-card/90 backdrop-blur-sm border-primary/30 text-primary hover:bg-card/100"
        >
          <HelpCircle className="w-5 h-5 mr-2" />
          How to Play
        </Button>
        <Button
          onClick={() => setShowSettingsDialog(true)}
          variant="outline"
          className="bg-card/90 backdrop-blur-sm border-primary/30 text-primary hover:bg-card/100"
        >
          <Settings className="w-5 h-5 mr-2" />
          Settings
        </Button>
      </div>

      {/* Rules Dialog */}
      <Dialog open={showRulesDialog} onOpenChange={setShowRulesDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-primary text-center">
              How to Play
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-accent">
              The goal is to convert all tiles on the board to Kings. You start at a random
              position. Each tile you land on converts to a King. Your movement changes
              based on the tile you land on. Landing on a King piece resets your movement
              to the standard King's Path movement.
            </p>
            <div className="flex items-center justify-between">
              <Button
                onClick={() => setShowRulesDialog(false)}
                className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white"
              >
                Got it!
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettingsDialog} onOpenChange={setShowSettingsDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-primary text-center">
              Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-primary">Account</label>
              <Button
                onClick={() => {
                  setShowSettingsDialog(false);
                  setLocation('/account');
                }}
                variant="outline"
                className="w-full border-primary/30 text-primary hover:bg-primary/10"
              >
                <User className="w-4 h-4 mr-2" />
                Manage Account
              </Button>
            </div>
            <div className="border-t border-primary/20 pt-4 mt-4">
              <p className="text-xs text-white/50 mb-2 uppercase tracking-wide">Dev Tools</p>
              <div className="space-y-2">
                <Button
                  onClick={() => {
                    setShowSettingsDialog(false);
                    setShowBotTools(true);
                  }}
                  className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                  variant="outline"
                  size="sm"
                >
                  🤖 Bot Tools
                </Button>
                <Button
                  onClick={() => {
                    setShowSettingsDialog(false);
                    setShowGameModes(true);
                  }}
                  className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                  variant="outline"
                  size="sm"
                >
                  🎮 Game Modes
                </Button>
                <Button
                  onClick={() => {
                    setShowSettingsDialog(false);
                    setLocation('/chess-labyrinth');
                  }}
                  className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                  variant="outline"
                  size="sm"
                >
                  🏰 Chess Labyrinth
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-accent">Sound Effects</label>
              <div className="flex items-center justify-between">
                <span className="text-sm text-accent">Enable sound effects</span>
                <Switch />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-accent">Music</label>
              <div className="flex items-center justify-between">
                <span className="text-sm text-accent">Enable background music</span>
                <Switch />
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
                {botProfiles.map((bot) => (
                  <Card
                    key={bot.id}
                    className="p-4 bg-background/50 border-primary/30 cursor-pointer hover:bg-primary/5 transition-colors"
                    onClick={() => setSelectedBot(bot)}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-primary flex items-center gap-2">
                          🤖 {bot.playerName}
                          <span className="text-xs text-accent font-normal">Level {bot.level}</span>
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
                            style={{ width: `${(bot.level / 10) * 100}%` }}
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

      {/* Game Modes Dialog */}
      <Dialog open={showGameModes} onOpenChange={setShowGameModes}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-primary text-center">
              Game Modes
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Button
              onClick={() => {
                setLocation('/game-mode-4x4');
                setShowGameModes(false);
              }}
              className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
              variant="outline"
            >
              4x4 Mode
            </Button>
            <Button
              onClick={() => {
                setLocation('/game-mode-6x6');
                setShowGameModes(false);
              }}
              className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
              variant="outline"
            >
              6x6 Mode
            </Button>
            <Button
              onClick={() => {
                setLocation('/puzzle');
                setShowGameModes(false);
              }}
              className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
              variant="outline"
            >
              8x8 Puzzle Mode
            </Button>
            <Button
              onClick={() => setShowGameModes(false)}
              variant="outline"
              className="w-full border-red-500/50 text-red-500 hover:bg-red-500/10"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bot Detail Dialog */}
      <Dialog open={!!selectedBot} onOpenChange={() => setSelectedBot(null)}>
        <DialogContent className="sm:max-w-3xl bg-card border-primary/20 max-h-[90vh] overflow-y-auto">
          {selectedBot && (
            <>
              <DialogHeader>
                <DialogTitle className="text-primary flex items-center gap-2">
                  🤖 {selectedBot.playerName}
                  <span className="text-sm text-accent font-normal">Level {selectedBot.level}</span>
                </DialogTitle>
                <DialogDescription>
                  Detailed statistics, friend requests, and messages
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

                {/* Friend Requests Section */}
                <BotFriendRequests botId={selectedBot.id} />

                {/* Messages Section */}
                <BotMessages botId={selectedBot.id} />

                <div>
                  <h3 className="text-lg font-bold text-primary mb-2">Skill Level: {selectedBot.level}/10</h3>
                  <div className="w-full bg-background rounded-full h-3">
                    <div
                      className="bg-gradient-to-r from-blue-500 to-purple-500 h-3 rounded-full transition-all"
                      style={{ width: `${(selectedBot.level / 10) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Recent Matches */}
                {selectedBot.recentMatches && selectedBot.recentMatches.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold text-primary mb-2">Recent Matches</h3>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {selectedBot.recentMatches.slice(0, 10).map((match: Match) => {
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
                          loadBotProfiles();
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
            <DialogTitle className="text-2xl font-display text-primary text-center">
              Set Test Date
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center space-y-4 py-4">
            {/* Date picker component would go here */}
            <p className="text-accent">Date picker UI not implemented.</p>
            <Button onClick={() => setShowDevCalendar(false)} className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white">
              Set Date
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Origin Story Dialog */}
      <Dialog open={showOriginStory} onOpenChange={setShowOriginStory}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-3xl font-display text-primary text-center flex items-center justify-center gap-3">
              <Crown className="w-8 h-8" />
              The Fall of Chess & Rise of King's Path
              <Crown className="w-8 h-8" />
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4 text-accent leading-relaxed">
            <p className="text-lg font-semibold text-primary">
              Chess is dead.
            </p>
            
            <p>
              Not in the literal sense—people still play it, engines still calculate it, grandmasters still memorize it. But the <span className="text-primary font-semibold">soul</span> of chess? That died long ago, suffocated under the weight of opening theory, engine analysis, and the tyranny of perfect play.
            </p>

            <p>
              Modern chess isn't a battle of minds anymore. It's a <span className="text-primary font-semibold">memory contest</span>. Who studied the Najdorf better? Who analyzed the Berlin Defense deeper? Who spent more hours with Stockfish? The first 20 moves are pre-programmed. The middle game is a calculation race. The endgame is tablebase territory.
            </p>

            <p className="italic text-primary">
              Where is the creativity? Where is the strategy? Where is the triumph of human ingenuity over robotic precision?
            </p>

            <div className="border-l-4 border-primary pl-4 bg-primary/5 p-4 rounded">
              <p className="font-semibold text-primary mb-2">Chess has become:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>A game of preparation, not adaptation</li>
                <li>A test of memory, not imagination</li>
                <li>A battleground where computers reign supreme</li>
              </ul>
            </div>

            <p>
              But what if there was a game that kept the <span className="text-primary font-semibold">tactical depth</span> of chess while destroying the crutch of memorization? What if every game started fresh, with no opening books to lean on? What if <span className="text-primary font-semibold">adaptability</span> and <span className="text-primary font-semibold">strategic vision</span> mattered more than who studied harder?
            </p>

            <p className="text-xl font-bold text-primary text-center py-4">
              Enter King's Path.
            </p>

            <p>
              King's Path is chess <span className="text-primary font-semibold">reimagined</span>. Every piece matters. Every move is a puzzle. There are no openings to memorize because <span className="text-primary font-semibold">the game is the opening</span>. Your movement changes with each tile you touch. Landing on a knight? You move like a knight. Touch a queen? Suddenly you command the board.
            </p>

            <p>
              But land on a king, and you reset—back to the fundamental movement that gives this game its name. It's dynamic. It's unpredictable. It's a <span className="text-primary font-semibold">pure test of strategic thinking</span>.
            </p>

            <div className="border-l-4 border-primary pl-4 bg-primary/5 p-4 rounded">
              <p className="font-semibold text-primary mb-2">In King's Path:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>The better strategist wins—not the better memorizer</li>
                <li>Adaptation trumps preparation</li>
                <li>Creativity is rewarded, not punished</li>
                <li>Every game is unique, every puzzle fresh</li>
              </ul>
            </div>

            <p>
              No engines have solved it. No databases dictate your moves. No grandmaster can memorize their way to victory. It's just you, the board, and your ability to <span className="text-primary font-semibold">think</span>.
            </p>

            <p className="text-lg font-semibold text-primary text-center">
              This is strategy in its purest form.
            </p>

            <p className="text-center italic">
              Welcome to King's Path. Where the best strategist wins.
            </p>
          </div>
          <DialogFooter>
            <Button 
              onClick={() => setShowOriginStory(false)}
              className="w-full bg-gradient-to-r from-primary to-yellow-500 hover:from-yellow-600 hover:to-primary text-white text-lg py-6"
            >
              Begin Your Journey
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Card className="p-6 bg-card/30 border-border/30 backdrop-blur-sm hover:bg-card/50 transition-colors">
      <div className="mb-3">{icon}</div>
      <h3 className="text-lg font-bold mb-2 font-serif text-primary">{title}</h3>
      <p className="text-sm text-primary leading-relaxed">{desc}</p>
    </Card>
  );
}

// Placeholder for game logic and state management - these would be in separate files
// and imported where needed.

// Function to simulate winning a game
export const recordWin = (stats: { playerName: string; gamesPlayed: number; gamesWon: number; rating: number }) => {
  const updatedStats = {
    ...stats,
    gamesPlayed: stats.gamesPlayed + 1,
    gamesWon: stats.gamesWon + 1,
    rating: stats.rating + 10, // Example: increase rating on win
  };
  return updatedStats;
};

// Function to simulate losing a game
export const recordLoss = (stats: { playerName: string; gamesPlayed: number; gamesWon: number; rating: number }) => {
  const updatedStats = {
    ...stats,
    gamesPlayed: stats.gamesPlayed + 1,
    rating: Math.max(0, stats.rating - 5), // Example: decrease rating on loss, minimum 0
  };
  return updatedStats;
};

// This function would be called after a game ends, updating the playerStats state.
// For example, in a game component:
// const [playerStats, setPlayerStats] = useState(initialStats);
// ... game ends ...
// if (won) {
//   setPlayerStats(recordWin(playerStats));
// } else {
//   setPlayerStats(recordLoss(playerStats));
// }

// Placeholder for the actual game board component (e.g., ChessBoard.tsx)
// This would handle game logic, moves, turns, win/loss conditions etc.

// Placeholder for the bot move logic
export const getBotMove = (boardState: any) => {
  console.log('Bot is thinking...');
  // Replace with actual bot move logic
  // For demonstration, let's simulate a simple move if player is bot and no move has been made
  // This is a very basic placeholder and needs to be integrated with actual game logic.
  if (boardState && boardState.currentPlayer === 'bot' && !boardState.lastMove) {
    // Simulate a move if it's the bot's turn and no move has been made.
    // In a real scenario, this would involve complex AI.
    // For now, let's just log and return null to avoid infinite loops in this placeholder.
    return null;
  }
  return null; // No move made yet
};

// Placeholder for the two-player mode setup
// This component would handle rendering the board and managing turns for two human players.
// It would also need to correctly orient the board based on player color.

// Example of how board orientation might be handled in a two-player component:
/*
function TwoPlayerGame() {
  const [boardOrientation, setBoardOrientation] = useState<'white' | 'black'>('white'); // Or determine based on player selection

  return (
    <ChessBoard
      orientation={boardOrientation}
      // ... other props
    />
  );
}
*/

// The actual fix for the bot movement issue would be within the TwoPlayer.tsx or BotGame.tsx component.
// It likely involves ensuring the game loop or turn management correctly allows the bot to move
// even when playing against itself or when the player logic might incorrectly skip the bot's turn.

// For example, in a game loop, ensure that if player === 'bot', the bot's move function is called.

// Example of a simplified game loop structure:
/*
function GameLoop({ board, currentPlayer, setBoard, winner }:) {
  useEffect(() => {
    if (winner) return;

    if (currentPlayer === 'bot') {
      // Ensure bot move is processed directly, not through handleMove
      const botMove = getBotMove(board);
      if (botMove) {
        // Apply bot move to board
        // setBoard(newBoardState);
        // Switch to next player
      }
    } else {
      // Handle human player moves
      // ...
    }
  }, [currentPlayer, board, winner]);

  // ... rest of the game rendering and player move handling ...
}
*/