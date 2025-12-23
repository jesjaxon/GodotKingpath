import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ArrowLeft, User, Trophy, Target, TrendingUp, Swords, Users, Search, UserPlus, Check, X, Calendar, Mail, Send, Settings } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

interface PlayerProfile {
  id: string;
  deviceId: string;
  playerName: string | null;
  rating: number;
  gamesPlayed: number;
  gamesWon: number;
}

interface MatchRecord {
  id: string;
  player1Id: string;
  player2Id: string | null;
  isBot: boolean;
  winnerId: string | null;
  player1Rating: number;
  player2Rating: number | null;
  player1RatingChange: number;
  player2RatingChange: number | null;
  gameMode: string;
  movesPlayed: number;
  durationSeconds: number;
  createdAt: string;
  opponentName?: string; // Added for clarity
  playerRating?: number; // Added for clarity
  playerRatingChange?: number; // Added for clarity
}

function getDeviceId(): string {
  let deviceId = localStorage.getItem('deviceId');
  if (!deviceId) {
    deviceId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('deviceId', deviceId);
  }
  return deviceId;
}

function generateAnonymousName(): string {
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  return `Player${randomNum}`;
}

export default function Account() {
  const [, setLocation] = useLocation();
  const [playerName, setPlayerName] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [recentMatches, setRecentMatches] = useState<MatchRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dailyScores, setDailyScores] = useState<any[]>([]);
  const [friends, setFriends] = useState<any[]>([]);
  const [friendRequests, setFriendRequests] = useState<any[]>([]);
  const [showPlayerSearch, setShowPlayerSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<any | null>(null);
  const [showPlayerProfile, setShowPlayerProfile] = useState(false);
  const [inbox, setInbox] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showInbox, setShowInbox] = useState(false);
  const [messageContent, setMessageContent] = useState('');
  const [messagingPlayerId, setMessagingPlayerId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false); // Added state for settings dialog

  useEffect(() => {
    const deviceId = getDeviceId();

    async function loadProfile() {
      try {
        const response = await fetch('/api/player/profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ deviceId }),
        });

        if (!response.ok) {
          throw new Error('Failed to load profile');
        }

        const data = await response.json();
        setProfile(data);
        setPlayerName(data.playerName || `Anonymous${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`);

        // Load daily scores
        loadDailyScores(data.id);

        // Load friends
        loadFriends(data.id);

        // Load friend requests
        loadFriendRequests(data.id);

        // Load inbox
        loadInbox(data.id);

        // Load unread count
        loadUnreadCount(data.id);
      } catch (error) {
        console.error('Error loading profile:', error);
      } finally {
        setIsLoading(false);
      }
    }

    loadProfile();
  }, []);

  // Load match history when profile is available
  useEffect(() => {
    if (profile) {
      loadRecentMatches();
    }
  }, [profile]);

  const loadRecentMatches = async () => {
    if (!profile) {
      console.log('📊 No profile yet, skipping match history load');
      return;
    }
    try {
      console.log('📊 ========================================');
      console.log('📊 Loading match history for profile:', profile.id);
      console.log('📊 Profile name:', profile.playerName);
      console.log('📊 Games played (from profile):', profile.gamesPlayed);
      console.log('📊 ========================================');
      
      const response = await fetch(`/api/player/${profile.id}/match-history?limit=50`);
      if (!response.ok) {
        console.error('📊 Failed to fetch match history:', response.status, response.statusText);
        return;
      }
      
      const data = await response.json();
      console.log('📊 Loaded', data.length, 'matches from API');
      
      if (data.length > 0) {
        console.log('📊 First match:', data[0]);
        console.log('📊 Sample matches:', data.slice(0, 3).map((m: any) => ({
          id: m.id,
          opponent: m.opponentName,
          result: m.winnerId === profile.id ? 'WIN' : (m.winnerId ? 'LOSS' : 'DRAW'),
          gameMode: m.gameMode,
          date: m.createdAt
        })));
      }
      
      setRecentMatches(data);
    } catch (error) {
      console.error('Error loading recent matches:', error);
    }
  };


  const loadDailyScores = async (playerId: string) => {
    try {
      const response = await fetch(`/api/player/${playerId}/daily-scores?limit=5`);
      const data = await response.json();
      setDailyScores(data);
    } catch (error) {
      console.error('Error loading daily scores:', error);
    }
  };

  const loadFriends = async (playerId: string) => {
    try {
      const response = await fetch(`/api/player/${playerId}/friends`);
      const data = await response.json();
      setFriends(data);
    } catch (error) {
      console.error('Error loading friends:', error);
    }
  };

  const loadFriendRequests = async (playerId: string) => {
    try {
      const response = await fetch(`/api/player/${playerId}/friend-requests`);
      const data = await response.json();
      setFriendRequests(data);
    } catch (error) {
      console.error('Error loading friend requests:', error);
    }
  };

  const updatePlayerName = async (deviceId: string, name: string) => {
    await fetch(`/api/player/profile/${deviceId}/name`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerName: name })
    });
  };

  const handleSaveName = async () => {
    if (!playerName.trim()) {
      return;
    }

    try {
      const deviceId = getDeviceId();
      const response = await fetch(`/api/player/profile/${profile.id}/name`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ playerName: playerName.trim() }),
      });

      if (!response.ok) {
        throw new Error('Failed to update name');
      }

      const updatedProfile = await response.json();
      setProfile(updatedProfile);
      setIsEditing(false);
    } catch (error) {
      console.error('Error updating name:', error);
    }
  };

  const searchPlayers = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }

    try {
      const response = await fetch(`/api/players/search?query=${encodeURIComponent(query)}`);
      const data = await response.json();
      setSearchResults(data.filter((p: any) => p.id !== profile?.id));
    } catch (error) {
      console.error('Error searching players:', error);
    }
  };

  const sendFriendRequest = async (addresseeId: string) => {
    try {
      const response = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterId: profile?.id,
          addresseeId
        })
      });

      if (response.ok) {
        alert('Friend request sent!');
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to send friend request');
      }
    } catch (error) {
      console.error('Error sending friend request:', error);
    }
  };

  const respondToFriendRequest = async (friendshipId: string, status: 'accepted' | 'rejected') => {
    try {
      const response = await fetch(`/api/friends/${friendshipId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });

      if (response.ok) {
        if (profile) {
          loadFriends(profile.id);
          loadFriendRequests(profile.id);
        }
      }
    } catch (error) {
      console.error('Error responding to friend request:', error);
    }
  };

  const loadInbox = async (playerId: string) => {
    try {
      const response = await fetch(`/api/player/${playerId}/inbox`);
      const data = await response.json();
      setInbox(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error loading inbox:', error);
      setInbox([]);
    }
  };

  const loadUnreadCount = async (playerId: string) => {
    try {
      const response = await fetch(`/api/player/${playerId}/unread-count`);
      const data = await response.json();
      setUnreadCount(data.count || 0);
    } catch (error) {
      console.error('Error loading unread count:', error);
    }
  };

  const sendMessage = async (receiverId: string, content: string) => {
    if (!content.trim() || !profile) return;

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: profile.id,
          receiverId,
          content: content.trim()
        })
      });

      if (response.ok) {
        setMessageContent('');
        alert('Message sent!');
        setMessagingPlayerId(null);
      } else {
        alert('Failed to send message');
      }
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message');
    }
  };

  const markAsRead = async (messageId: string) => {
    try {
      await fetch(`/api/messages/${messageId}/read`, { method: 'PUT' });
      if (profile) {
        loadInbox(profile.id);
        loadUnreadCount(profile.id);
      }
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  };

  const viewPlayerProfile = async (playerId: string) => {
    if (!playerId) {
      console.error('No player ID provided');
      return;
    }
    try {
      const response = await fetch(`/api/player/public/${playerId}`);
      if (!response.ok) {
        throw new Error('Failed to load profile');
      }
      const data = await response.json();
      console.log('Loaded player profile:', data);
      setSelectedPlayer(data);
      setShowPlayerProfile(true);
    } catch (error) {
      console.error('Error loading player profile:', error);
      alert('Failed to load player profile');
    }
  };

  const handleResetAccount = async () => {
    if (!confirm('Are you sure you want to reset your account? This will reset your rating, stats, match history, and give you a new random name. This cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`/api/player/profile/${profile.id}/reset`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to reset account');
      }

      const resetProfile = await response.json();
      setProfile(resetProfile);
      setPlayerName(resetProfile.playerName);
      setRecentMatches([]);
    } catch (error) {
      console.error('Error resetting account:', error);
      alert('Failed to reset account. Please try again.');
    }
  };

  if (isLoading || !profile) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center">
        <div className="text-primary">Loading...</div>
      </div>
    );
  }

  const winRate = profile.gamesPlayed > 0
    ? Math.round((profile.gamesWon / profile.gamesPlayed) * 100)
    : 0;

  const losses = profile.gamesPlayed - profile.gamesWon;

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-2xl">
        <div className="flex items-center justify-between mb-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation('/home')}
            className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
            title="Back to Home"
          >
            <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          </Button>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-primary text-shadow-glow">
            Player Account
          </h1>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation('/two-player')}
            className="text-primary hover:text-primary/80 h-7 sm:h-8 w-7 sm:w-8"
            title="Two Player"
          >
            <Users className="w-4 h-4 sm:w-5 sm:h-5" />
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

        <Card className="p-6 bg-card/50 backdrop-blur-sm border border-border/50">
          <h1 className="text-3xl font-display font-bold text-primary text-center mb-6 flex items-center justify-center gap-2">
            <User className="w-8 h-8" />
            Player Account
          </h1>

          {/* Player Name Section */}
          <div className="mb-6 p-4 bg-background/50 rounded-lg border border-primary/30">
            <label className="text-sm text-primary font-semibold mb-2 block">Player Name</label>
            {isEditing ? (
              <div className="flex gap-2">
                <Input
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name"
                  className="flex-1"
                  maxLength={20}
                />
                <Button onClick={handleSaveName} className="bg-primary text-primary-foreground">
                  Save
                </Button>
                <Button onClick={() => {
                  setIsEditing(false);
                  setPlayerName(profile.playerName || '');
                }} variant="outline">
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold text-primary">{profile.playerName}</span>
                <Button onClick={() => setIsEditing(true)} variant="outline">
                  Edit
                </Button>
              </div>
            )}
          </div>

          {/* Statistics Grid */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <Card className="p-4 bg-background/50 border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <Trophy className="w-5 h-5 text-primary" />
                <span className="text-sm text-accent">Rating</span>
              </div>
              <div className="text-3xl font-bold text-primary">{profile.rating}</div>
            </Card>

            <Card className="p-4 bg-background/50 border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <Swords className="w-5 h-5 text-primary" />
                <span className="text-sm text-accent">Games Played</span>
              </div>
              <div className="text-3xl font-bold text-primary">{profile.gamesPlayed}</div>
            </Card>

            <Card className="p-4 bg-background/50 border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-5 h-5 text-green-500" />
                <span className="text-sm text-accent">Wins</span>
              </div>
              <div className="text-3xl font-bold text-green-500">{profile.gamesWon}</div>
            </Card>

            <Card className="p-4 bg-background/50 border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-5 h-5 text-red-500" />
                <span className="text-sm text-accent">Losses</span>
              </div>
              <div className="text-3xl font-bold text-red-500">{losses}</div>
            </Card>
          </div>

          {/* Win Rate */}
          <Card className="p-4 bg-background/50 border-primary/30 mb-6">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              <span className="text-sm text-accent">Win Rate</span>
            </div>
            <div className="text-3xl font-bold text-primary">{winRate}%</div>
          </Card>

          {/* Match History */}
          <div className="mt-6 pt-6 border-t border-primary/30">
            <h2 className="text-xl font-bold text-primary mb-4 flex items-center gap-2">
              <Swords className="w-5 h-5" />
              Match History ({recentMatches.length})
            </h2>
            {recentMatches.length === 0 ? (
              <p className="text-sm text-accent text-center py-4">No matches played yet</p>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {recentMatches.map((match: any) => {
                  const isWin = match.winnerId === profile?.id;
                  const isDraw = match.winnerId === null;
                  const isLoss = !isWin && !isDraw;
                  const matchDate = new Date(match.createdAt).toLocaleDateString('en-US', { 
                    month: 'short', 
                    day: 'numeric', 
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  });

                  // Determine if current player is player1 or player2
                  const isPlayer1 = match.player1Id === profile?.id;
                  const opponentId = isPlayer1 ? match.player2Id : match.player1Id;
                  const playerRating = isPlayer1 ? match.player1Rating : match.player2Rating;
                  const playerRatingChange = isPlayer1 ? match.player1RatingChange : match.player2RatingChange;
                  const newRating = playerRating + playerRatingChange;

                  // Get opponent name
                  let opponentName = 'Unknown';
                  if (match.isBot) {
                    opponentName = 'Bot';
                  } else if (match.opponentName) {
                    opponentName = match.opponentName;
                  }

                  return (
                    <Card key={match.id} className="p-3 bg-background/30 border-primary/20 hover:bg-background/40 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {isWin ? (
                            <Trophy className="w-4 h-4 text-green-500" />
                          ) : isDraw ? (
                            <Target className="w-4 h-4 text-yellow-500" />
                          ) : (
                            <Target className="w-4 h-4 text-red-500" />
                          )}
                          <span className={`font-semibold ${isWin ? 'text-green-500' : isDraw ? 'text-yellow-500' : 'text-red-500'}`}>
                            {isWin ? 'Win' : isDraw ? 'Draw' : 'Loss'}
                          </span>
                          <span 
                            className="text-sm text-accent hover:text-primary cursor-pointer hover:underline"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (opponentId && !match.isBot) {
                                viewPlayerProfile(opponentId);
                              }
                            }}
                          >
                            vs {opponentName}
                          </span>
                        </div>
                        <span className="text-xs text-accent whitespace-nowrap">{matchDate}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-accent">
                        <div className="flex items-center gap-3">
                          <span className="capitalize">{match.gameMode}</span>
                          <span>{match.isBot ? '🤖 Bot' : '👥 PvP'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-accent">New Rating:</span>
                          <span className="font-semibold text-primary">{newRating}</span>
                          <span className={`font-bold ${playerRatingChange >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            ({playerRatingChange >= 0 ? '+' : ''}{playerRatingChange})
                          </span>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Daily Puzzle Scores */}
          {dailyScores.length > 0 && (
            <div className="mt-6 pt-6 border-t border-primary/30">
              <h2 className="text-xl font-bold text-primary mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Best Daily Scores
              </h2>
              <div className="space-y-2">
                {dailyScores.map((score) => (
                  <Card key={score.id} className="p-3 bg-background/30 border-primary/20">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-accent">{score.dailyDate}</span>
                      <div className="flex items-center gap-4 text-sm">
                        <span className="text-primary font-semibold">{score.moves} moves</span>
                        <span className="text-accent">{score.timeSeconds}s</span>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* Friends Section */}
          <div className="mt-6 pt-6 border-t border-primary/30">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-primary flex items-center gap-2">
                <Users className="w-5 h-5" />
                Friends ({friends.length})
              </h2>
              <Button
                onClick={() => setShowPlayerSearch(true)}
                variant="outline"
                className="border-primary/50 text-primary hover:bg-primary/10"
                size="sm"
              >
                <Search className="w-4 h-4 mr-2" />
                Find Players
              </Button>
            </div>

            {/* Friend Requests */}
            {friendRequests.length > 0 && (
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-accent mb-2">Friend Requests</h3>
                <div className="space-y-2">
                  {friendRequests.map((request) => (
                    <Card key={request.id} className="p-3 bg-background/30 border-yellow-500/20">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-primary">{request.requester?.playerName}</div>
                          <div className="text-xs text-accent">Rating: {request.requester?.rating}</div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            onClick={() => respondToFriendRequest(request.id, 'accepted')}
                            size="sm"
                            className="bg-green-500/20 border-green-500/50 text-green-500 hover:bg-green-500/30"
                            variant="outline"
                          >
                            <Check className="w-4 h-4" />
                          </Button>
                          <Button
                            onClick={() => respondToFriendRequest(request.id, 'rejected')}
                            size="sm"
                            className="bg-red-500/20 border-red-500/50 text-red-500 hover:bg-red-500/30"
                            variant="outline"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Friends List */}
            <div className="space-y-2">
              {friends.length === 0 ? (
                <p className="text-sm text-accent text-center py-4">No friends yet. Search for players to add!</p>
              ) : (
                friends.map((friend) => (
                  <Card 
                    key={friend.id} 
                    className="p-3 bg-background/30 border-primary/20 cursor-pointer hover:bg-primary/5 transition-colors"
                    onClick={(e) => {
                      e.stopPropagation();
                      viewPlayerProfile(friend.id);
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-primary hover:underline">{friend.playerName}</div>
                        <div className="text-xs text-accent">
                          Rating: {friend.rating} • W/L: {friend.gamesWon}/{friend.gamesPlayed - friend.gamesWon}
                        </div>
                      </div>
                      <User className="w-4 h-4 text-primary" />
                    </div>
                  </Card>
                ))
              )}
            </div>
          </div>

          {/* Reset Account Button */}
          <div className="mt-6 pt-6 border-t border-primary/30">
            <Button
              onClick={handleResetAccount}
              variant="outline"
              className="w-full border-red-500/50 text-red-500 hover:bg-red-500/10"
            >
              Reset Account
            </Button>
          </div>
        </Card>
      </div>

      {/* Player Search Dialog */}
      <Dialog open={showPlayerSearch} onOpenChange={setShowPlayerSearch}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-primary">Search Players</DialogTitle>
            <DialogDescription>Find players by name to add as friends</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                searchPlayers(e.target.value);
              }}
              placeholder="Search by name..."
              className="text-primary"
            />
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {searchResults.map((player) => (
                <Card key={player.id} className="p-3 bg-background/30 border-primary/20">
                  <div className="flex items-center justify-between">
                    <div className="flex-1" onClick={() => viewPlayerProfile(player.id)}>
                      <div className="font-semibold text-primary cursor-pointer hover:underline">{player.playerName}</div>
                      <div className="text-xs text-accent">
                        Rating: {player.rating} • Games: {player.gamesPlayed}
                      </div>
                    </div>
                    <Button
                      onClick={() => sendFriendRequest(player.id)}
                      size="sm"
                      variant="outline"
                      className="border-primary/50 text-primary hover:bg-primary/10"
                    >
                      <UserPlus className="w-4 h-4" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Player Profile Dialog */}
      <Dialog open={showPlayerProfile} onOpenChange={setShowPlayerProfile}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5" />
                {selectedPlayer?.playerName}
              </div>
              <Button
                onClick={() => {
                  setMessagingPlayerId(selectedPlayer?.id);
                  setShowPlayerProfile(false);
                }}
                size="sm"
                variant="outline"
                className="border-primary/50 text-primary hover:bg-primary/10"
              >
                <Send className="w-4 h-4 mr-2" />
                Message
              </Button>
            </DialogTitle>
          </DialogHeader>
          {selectedPlayer && (
            <div className="space-y-4">
              {/* Stats */}
              <div className="grid grid-cols-2 gap-3">
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Rating</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.rating}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Games</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.gamesPlayed}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Wins</div>
                  <div className="text-2xl font-bold text-green-500">{selectedPlayer.gamesWon}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Win Rate</div>
                  <div className="text-2xl font-bold text-primary">
                    {selectedPlayer.gamesPlayed > 0 
                      ? Math.round((selectedPlayer.gamesWon / selectedPlayer.gamesPlayed) * 100)
                      : 0}%
                  </div>
                </Card>
              </div>

              {/* Daily Scores */}
              {selectedPlayer.dailyScores?.length > 0 && (
                <div>
                  <h3 className="font-semibold text-primary mb-2">Recent Daily Scores</h3>
                  <div className="space-y-2">
                    {selectedPlayer.dailyScores.map((score: any) => (
                      <Card key={score.id} className="p-2 bg-background/30 border-primary/20">
                        <div className="flex justify-between text-sm">
                          <span className="text-accent">{score.dailyDate}</span>
                          <span className="text-primary font-semibold">{score.moves} moves • {score.timeSeconds}s</span>
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {/* Recent Matches */}
              {selectedPlayer.recentMatches?.length > 0 && (
                <div>
                  <h3 className="font-semibold text-primary mb-2">Recent Matches</h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedPlayer.recentMatches.slice(0, 5).map((match: any) => {
                      const isWin = match.winnerId === selectedPlayer.id;
                      return (
                        <Card key={match.id} className="p-2 bg-background/30 border-primary/20">
                          <div className="flex justify-between text-sm">
                            <span className={isWin ? 'text-green-500' : 'text-red-500'}>
                              {isWin ? 'Win' : 'Loss'}
                            </span>
                            <span className="text-accent">{match.gameMode}</span>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Inbox Dialog */}
      <Dialog open={showInbox} onOpenChange={setShowInbox}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Inbox ({inbox.length})
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {inbox.length === 0 ? (
              <p className="text-center text-accent py-8">No messages yet</p>
            ) : (
              inbox.map((msg) => (
                <Card 
                  key={msg.id} 
                  className={`p-3 cursor-pointer ${msg.isRead ? 'bg-background/30 border-primary/20' : 'bg-primary/10 border-primary/40'}`}
                  onClick={() => markAsRead(msg.id)}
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
                  <p className="text-sm text-accent">{msg.content}</p>
                  <Button
                    onClick={(e) => {
                      e.stopPropagation();
                      setMessagingPlayerId(msg.senderId);
                      setShowInbox(false);
                    }}
                    size="sm"
                    variant="ghost"
                    className="mt-2 text-primary hover:text-primary/80"
                  >
                    Reply
                  </Button>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Message Compose Dialog */}
      <Dialog open={!!messagingPlayerId} onOpenChange={() => setMessagingPlayerId(null)}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-primary">Send Message</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <textarea
              value={messageContent}
              onChange={(e) => setMessageContent(e.target.value)}
              placeholder="Type your message..."
              className="w-full min-h-[120px] p-3 bg-background/50 border border-primary/30 rounded-lg text-primary resize-none"
              maxLength={500}
            />
            <div className="flex justify-between items-center">
              <span className="text-xs text-accent">{messageContent.length}/500</span>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setMessagingPlayerId(null);
                    setMessageContent('');
                  }}
                  variant="outline"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => messagingPlayerId && sendMessage(messagingPlayerId, messageContent)}
                  disabled={!messageContent.trim()}
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-accent">This is where game settings would go.</p>
            
            {/* Dev Tools Section */}
            <div className="border-t border-primary/20 pt-4 mt-4">
              <p className="text-xs text-white/50 mb-2 uppercase tracking-wide">Dev Tools</p>
              <div className="space-y-2">
                <Button 
                  onClick={async () => {
                    try {
                      const response = await fetch('/api/debug/all-matches');
                      if (!response.ok) {
                        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                      }
                      const data = await response.json();
                      console.log('📊 DATABASE DEBUG:', data);
                      alert(`Database has ${data.totalMatches} total matches and ${data.profiles.length} profiles. Check console for details.`);
                    } catch (error) {
                      console.error('Failed to fetch debug info:', error);
                      alert(`Error: ${error.message}`);
                    }
                  }}
                  className="w-full bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20"
                  variant="outline"
                  size="sm"
                >
                  Check Database
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}