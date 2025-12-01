import React from 'react';
import { Card } from '@/components/ui/card';
import { PIECE_NAMES, PieceType, FILLED_PIECE_SYMBOLS } from '@/lib/chess-logic';
import { cn } from '@/lib/utils';
import { Timer, Move, Swords } from 'lucide-react';

interface GameStatsProps {
  moves: number;
  time: number;
  currentAbility: PieceType;
  convertedCount: number;
  totalTiles: number;
}

export const GameStats: React.FC<GameStatsProps> = ({ 
  moves, 
  time, 
  currentAbility,
  convertedCount,
  totalTiles
}) => {
  // Format time as mm:ss
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 w-full mx-auto mb-4 sm:mb-8">
      <Card className="p-2 sm:p-4 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm">
        <div className="text-muted-foreground text-[10px] sm:text-xs uppercase tracking-widest mb-1 flex items-center gap-1">
          <Move className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> <span className="hidden sm:inline">Moves</span><span className="sm:hidden">M</span>
        </div>
        <div className="text-lg sm:text-2xl font-mono font-bold text-foreground">
          {moves}
        </div>
      </Card>

      <Card className="p-2 sm:p-4 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm">
        <div className="text-muted-foreground text-[10px] sm:text-xs uppercase tracking-widest mb-1 flex items-center gap-1">
          <Timer className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> <span className="hidden sm:inline">Time</span><span className="sm:hidden">T</span>
        </div>
        <div className="text-lg sm:text-2xl font-mono font-bold text-foreground">
          {formatTime(time)}
        </div>
      </Card>

      <Card className="p-2 sm:p-4 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm relative overflow-hidden group">
        <div className="text-muted-foreground text-[10px] sm:text-xs uppercase tracking-widest mb-1 flex items-center gap-1 relative z-10">
          <Swords className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> <span className="hidden sm:inline">Ability</span><span className="sm:hidden">A</span>
        </div>
        <div className="flex items-center gap-1 sm:gap-2 relative z-10">
          <span className="text-xl sm:text-3xl font-serif text-primary leading-none">
            {FILLED_PIECE_SYMBOLS[currentAbility]}
          </span>
          <span className="text-xs sm:text-sm font-bold text-foreground">
            {PIECE_NAMES[currentAbility]}
          </span>
        </div>
        {/* Background Glow for Ability */}
        <div className="absolute -right-4 -bottom-4 text-6xl sm:text-8xl opacity-5 rotate-[-15deg] font-serif pointer-events-none">
          {FILLED_PIECE_SYMBOLS[currentAbility]}
        </div>
      </Card>

      <Card className="p-2 sm:p-4 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm">
        <div className="text-muted-foreground text-[10px] sm:text-xs uppercase tracking-widest mb-1">
          Progress
        </div>
        <div className="w-full bg-secondary/50 h-1.5 sm:h-2 rounded-full mt-1 sm:mt-2 overflow-hidden">
          <div 
            className="h-full bg-primary transition-all duration-500 ease-out"
            style={{ width: `${(convertedCount / totalTiles) * 100}%` }}
          />
        </div>
        <div className="text-[10px] sm:text-xs font-mono mt-1 text-muted-foreground">
          {convertedCount}/{totalTiles}
        </div>
      </Card>
    </div>
  );
};
