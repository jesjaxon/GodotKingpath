
import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ArrowLeft, User, Trophy, Target, TrendingUp } from 'lucide-react';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

interface PlayerStats {
  playerName: string;
  gamesPlayed: number;
  gamesWon: number;
  rating: number;
}

export default function Account() {
  const [, setLocation] = useLocation();
  const [playerName, setPlayerName] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [stats, setStats] = useState<PlayerStats>({
    playerName: 'Player',
    gamesPlayed: 0,
    gamesWon: 0,
    rating: 1000
  });

  useEffect(() => {
    // Load stats from localStorage
    const savedStats = localStorage.getItem('playerStats');
    if (savedStats) {
      const parsed = JSON.parse(savedStats);
      setStats(parsed);
      setPlayerName(parsed.playerName);
    }
  }, []);

  const handleSaveName = () => {
    if (playerName.trim()) {
      const newStats = { ...stats, playerName: playerName.trim() };
      setStats(newStats);
      localStorage.setItem('playerStats', JSON.stringify(newStats));
      setIsEditing(false);
    }
  };

  const winRate = stats.gamesPlayed > 0 
    ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100) 
    : 0;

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
                <Button onClick={() => setIsEditing(false)} variant="outline">
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold text-primary">{stats.playerName}</span>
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
                <Target className="w-5 h-5 text-primary" />
                <span className="text-sm text-accent">Games Played</span>
              </div>
              <div className="text-3xl font-bold text-primary">{stats.gamesPlayed}</div>
            </Card>

            <Card className="p-4 bg-background/50 border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <Trophy className="w-5 h-5 text-primary" />
                <span className="text-sm text-accent">Games Won</span>
              </div>
              <div className="text-3xl font-bold text-primary">{stats.gamesWon}</div>
            </Card>

            <Card className="p-4 bg-background/50 border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-5 h-5 text-primary" />
                <span className="text-sm text-accent">Win Rate</span>
              </div>
              <div className="text-3xl font-bold text-primary">{winRate}%</div>
            </Card>

            <Card className="p-4 bg-background/50 border-primary/30">
              <div className="flex items-center gap-2 mb-2">
                <Trophy className="w-5 h-5 text-primary" />
                <span className="text-sm text-accent">Rating</span>
              </div>
              <div className="text-3xl font-bold text-primary">{stats.rating}</div>
            </Card>
          </div>

          {/* Losses Display */}
          <div className="text-center text-accent">
            <span className="text-sm">Losses: </span>
            <span className="text-lg font-bold text-primary">
              {stats.gamesPlayed - stats.gamesWon}
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
