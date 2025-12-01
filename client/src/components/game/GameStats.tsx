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
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-2 w-full mx-auto mb-1.5 sm:mb-2">
      <Card className="p-1.5 sm:p-2 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm">
        <div className="text-primary text-[8px] sm:text-[9px] uppercase tracking-widest mb-0.5 flex items-center gap-0.5 font-semibold">
          <Move className="w-2 h-2 sm:w-2.5 sm:h-2.5" /> <span className="hidden sm:inline">Moves</span><span className="sm:hidden">M</span>
        </div>
        <div className="text-sm sm:text-base font-mono font-bold text-white">
          {moves}
        </div>
      </Card>

      <Card className="p-1.5 sm:p-2 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm">
        <div className="text-primary text-[8px] sm:text-[9px] uppercase tracking-widest mb-0.5 flex items-center gap-0.5 font-semibold">
          <Timer className="w-2 h-2 sm:w-2.5 sm:h-2.5" /> <span className="hidden sm:inline">Time</span><span className="sm:hidden">T</span>
        </div>
        <div className="text-sm sm:text-base font-mono font-bold text-white">
          {formatTime(time)}
        </div>
      </Card>

      <Card className="p-1.5 sm:p-2 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm relative overflow-hidden group">
        <div className="text-primary text-[8px] sm:text-[9px] uppercase tracking-widest mb-0.5 flex items-center gap-0.5 relative z-10 font-semibold">
          <Swords className="w-2 h-2 sm:w-2.5 sm:h-2.5" /> <span className="hidden sm:inline">Ability</span><span className="sm:hidden">A</span>
        </div>
        <div className="flex items-center gap-0.5 sm:gap-1 relative z-10">
          <span className="text-lg sm:text-xl font-serif text-primary leading-none">
            {FILLED_PIECE_SYMBOLS[currentAbility]}
          </span>
          <span className="text-[8px] sm:text-xs font-bold text-white">
            {PIECE_NAMES[currentAbility]}
          </span>
        </div>
        {/* Background Glow for Ability */}
        <div className="absolute -right-4 -bottom-4 text-4xl sm:text-6xl opacity-5 rotate-[-15deg] font-serif pointer-events-none">
          {FILLED_PIECE_SYMBOLS[currentAbility]}
        </div>
      </Card>

      <Card className="p-1.5 sm:p-2 flex flex-col items-center justify-center bg-card/40 border-border/40 backdrop-blur-sm">
        <div className="text-primary text-[8px] sm:text-[9px] uppercase tracking-widest mb-0.5 font-semibold">
          Progress
        </div>
        <div className="w-full bg-secondary/50 h-1 sm:h-1.5 rounded-full mt-0.5 sm:mt-1 overflow-hidden">
          <div 
            className="h-full bg-primary transition-all duration-500 ease-out"
            style={{ width: `${(convertedCount / totalTiles) * 100}%` }}
          />
        </div>
        <div className="text-[8px] sm:text-[9px] font-mono mt-0.5 text-white font-semibold">
          {convertedCount}/{totalTiles}
        </div>
      </Card>
    </div>
  );
};
