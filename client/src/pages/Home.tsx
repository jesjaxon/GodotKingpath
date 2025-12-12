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
  HelpCircle,
  Settings,
  User,
} from 'lucide-react';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';

export default function Home() {
  const [, setLocation] = useLocation();
  const [showRulesDialog, setShowRulesDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);
  const [showAccountDialog, setShowAccountDialog] = useState(false); // State for account dialog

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
              <label className="text-sm font-medium text-accent">Account</label>
              <Button
                onClick={() => {
                  setShowSettingsDialog(false);
                  setShowAccountDialog(true);
                }}
                variant="outline"
                className="w-full border-primary/30 text-primary hover:bg-primary/10"
              >
                <User className="w-4 h-4 mr-2" />
                Manage Account
              </Button>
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

      {/* Account Dialog */}
      <Dialog open={showAccountDialog} onOpenChange={setShowAccountDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-primary text-center">
              Account Settings
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-accent">Account management options will go here.</p>
            {/* Placeholder for account management features */}
            <div className="flex items-center justify-between">
              <Button
                onClick={() => setShowAccountDialog(false)}
                className="w-full bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
              >
                Close
              </Button>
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