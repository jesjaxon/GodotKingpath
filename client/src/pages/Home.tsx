import React, { useState, useEffect } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Crown,
  ArrowRight,
  MousePointerClick,
  Shield,
  Zap,
  Users,
  UserCircle,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function Home() {
  const [, setLocation] = useLocation();
  const [showAccountDialog, setShowAccountDialog] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [playerStats, setPlayerStats] = useState({
    playerName: 'Player One',
    gamesPlayed: 0,
    gamesWon: 0,
    rating: 1000,
  });

  // Load player stats from localStorage on component mount
  useEffect(() => {
    const savedStats = localStorage.getItem('playerStats');
    if (savedStats) {
      setPlayerStats(JSON.parse(savedStats));
    }
  }, []);

  // Save player stats to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem('playerStats', JSON.stringify(playerStats));
  }, [playerStats]);

  const handleNameChange = () => {
    if (newName.trim()) {
      setPlayerStats(prevStats => ({ ...prevStats, playerName: newName }));
      setEditingName(false);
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

      {/* Account Icon */}
      <Button
        onClick={() => setShowAccountDialog(true)}
        variant="outline"
        size="icon"
        className="fixed top-4 right-4 z-50 border-primary/50 hover:bg-primary/10 w-12 h-12"
      >
        <UserCircle className="w-6 h-6 text-primary" />
      </Button>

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

        <div className="pt-8 flex flex-col md:flex-row gap-4">
          <Button
            onClick={() => setLocation('/bot-game')}
            className="w-full h-16 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
          >
            <Users className="w-6 h-6 mr-3" />
            <span className="text-lg font-semibold">🤖 Play vs Bot</span>
          </Button>

          <Button
            onClick={() => setLocation('/two-player')}
            className="w-full h-16 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white"
          >
            <Users className="w-6 h-6 mr-3" />
            <span className="text-lg font-semibold">Two Player Mode</span>
          </Button>
        </div>

      </div>

      {/* Account Dialog */}
      <Dialog open={showAccountDialog} onOpenChange={setShowAccountDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              Player Account
            </DialogTitle>
            <DialogDescription className="text-center text-accent pt-2">
              Your game statistics and profile
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Player Name */}
            <div className="space-y-2">
              <label className="text-sm text-accent">Player Name</label>
              {editingName ? (
                <div className="flex gap-2">
                  <Input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Enter your name"
                    className="flex-1"
                    maxLength={20}
                  />
                  <Button onClick={handleNameChange} size="sm">Save</Button>
                  <Button onClick={() => setEditingName(false)} variant="outline" size="sm">Cancel</Button>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 bg-background/50 rounded-lg border border-border/50">
                  <span className="text-lg font-bold text-primary">{playerStats.playerName}</span>
                  <Button onClick={() => {
                    setNewName(playerStats.playerName);
                    setEditingName(true);
                  }} variant="outline" size="sm">Edit</Button>
                </div>
              )}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-background/50 rounded-lg border border-border/50">
                <div className="text-sm text-accent">Games Played</div>
                <div className="text-2xl font-bold text-primary">{playerStats.gamesPlayed}</div>
              </div>
              <div className="p-3 bg-background/50 rounded-lg border border-border/50">
                <div className="text-sm text-accent">Games Won</div>
                <div className="text-2xl font-bold text-primary">{playerStats.gamesWon}</div>
              </div>
              <div className="p-3 bg-background/50 rounded-lg border border-border/50">
                <div className="text-sm text-accent">Win Rate</div>
                <div className="text-2xl font-bold text-primary">
                  {playerStats.gamesPlayed > 0
                    ? Math.round((playerStats.gamesWon / playerStats.gamesPlayed) * 100)
                    : 0}%
                </div>
              </div>
              <div className="p-3 bg-background/50 rounded-lg border border-border/50">
                <div className="text-sm text-accent">Rating</div>
                <div className="text-2xl font-bold text-primary">{playerStats.rating}</div>
              </div>
            </div>
          </div>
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
      const botMove = getBotMove(board);
      if (botMove) {
        // Apply bot move to board
        // setBoard(newBoardState);
        // Switch to next player
      }
    }
  }, [currentPlayer, board, winner]);

  // ... rest of the game rendering and player move handling ...
}
*/