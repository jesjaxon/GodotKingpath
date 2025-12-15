import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ArrowLeft, User, Trophy, Target, TrendingUp, Swords } from 'lucide-react';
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

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const deviceId = getDeviceId();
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
        // Default to profile's playerName, which will be AnonymousXXXX for new accounts
        setPlayerName(data.playerName || `Anonymous${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}`);
      } catch (error) {
        console.error('Error loading profile:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, []);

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
            onClick={() => setLocation('/')}
            variant="outline"
            className="border-primary/50 text-primary hover:bg-primary/10"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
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

          {/* Recent Matches */}
          {recentMatches.length > 0 && (
            <div className="mt-6">
              <h2 className="text-xl font-bold text-primary mb-4">Recent Matches</h2>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {recentMatches.map((match) => {
                  const isWin = match.winnerId === profile.id;
                  const isDraw = !match.winnerId;
                  return (
                    <Card key={match.id} className="p-3 bg-background/30 border-primary/20">
                      <div className="flex items-center justify-between">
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
                        </div>
                        <div className="text-sm text-accent flex items-center gap-3">
                          <span className="capitalize">{match.gameMode}</span>
                          <span>{match.isBot ? 'vs Bot' : 'vs Player'}</span>
                          <span className={match.player1RatingChange >= 0 ? 'text-green-500' : 'text-red-500'}>
                            {match.player1RatingChange >= 0 ? '+' : ''}{match.player1RatingChange}
                          </span>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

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
    </div>
  );
}