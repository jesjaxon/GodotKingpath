import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { BoardState, Position, PieceType, getValidMovesForPosition } from '@/lib/chess-logic';
import { ChessPiece } from './ChessPiece';

interface BoardProps {
  board: BoardState;
  currentPos: Position;
  currentAbility: PieceType;
  onMove: (to: Position) => void;
  className?: string;
  isWon: boolean;
  gridSize?: number;
}

export const Board: React.FC<BoardProps> = ({ 
  board, 
  currentPos, 
  currentAbility, 
  onMove, 
  className,
  isWon,
  gridSize = 6
}) => {
  const [validMoves, setValidMoves] = React.useState<Set<string>>(new Set());

  useEffect(() => {
    if (isWon) {
      setValidMoves(new Set());
      return;
    }
    const moves = getValidMovesForPosition(board, currentPos, currentAbility);
    const moveSet = new Set(moves.map(m => `${m.row},${m.col}`));
    setValidMoves(moveSet);
  }, [board, currentPos, currentAbility, isWon]);

  const colLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
  
  // Responsive tile size based on grid size
  const getTileSize = () => {
    if (typeof window === 'undefined') return 'w-10 h-10';
    const isMobile = window.innerWidth < 640;
    if (isMobile) {
      if (gridSize >= 8) return 'w-6 h-6';
      if (gridSize >= 7) return 'w-7 h-7';
      if (gridSize >= 6) return 'w-8 h-8';
      return 'w-10 h-10';
    }
    if (gridSize >= 8) return 'w-10 h-10';
    if (gridSize >= 7) return 'w-12 h-12';
    return 'w-16 h-16';
  };

  return (
    <div className={cn("relative p-2 sm:p-4 rounded-lg bg-card/50 backdrop-blur-sm border border-border/50 shadow-2xl overflow-x-auto", className)}>
      {/* Grid with Labels */}
      <div className="w-fit mx-auto">
        {/* Column Labels */}
        <div className="flex gap-1 sm:gap-2 mb-1 sm:mb-2">
          <div className="w-5 sm:w-8" /> {/* Spacer for row labels */}
          {Array.from({ length: gridSize }).map((_, c) => (
            <div key={`col-${c}`} className="w-6 h-6 sm:w-12 sm:h-auto sm:w-16 text-center text-xs sm:text-sm font-display text-primary font-bold flex items-center justify-center">
              {colLetters[c]}
            </div>
          ))}
        </div>

        {/* Main Grid with Row Labels */}
        <div className="flex gap-1 sm:gap-2">
          {/* Row Labels */}
          <div className="flex flex-col gap-1 sm:gap-2">
            {Array.from({ length: gridSize }).map((_, r) => (
              <div key={`row-${r}`} className="w-5 sm:w-8 h-6 sm:h-12 sm:h-16 flex items-center justify-center text-xs sm:text-sm font-display text-primary font-bold">
                {gridSize - r}
              </div>
            ))}
          </div>

          {/* Game Grid */}
          <div 
            className="grid gap-1 sm:gap-2 w-fit"
            style={{ 
              gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` 
            }}
          >
            {board.map((row, r) => (
              row.map((tile, c) => {
                const isCurrent = r === currentPos.row && c === currentPos.col;
                const isValid = validMoves.has(`${r},${c}`);
                const isConverted = tile.isKing;

                return (
                  <motion.button
                    key={`${r}-${c}`}
                    layout
                    onClick={() => isValid && onMove({ row: r, col: c })}
                    disabled={!isValid}
                    className={cn(
                      "w-10 h-10 sm:w-16 sm:h-16 md:w-24 md:h-24 rounded-md flex items-center justify-center relative overflow-hidden",
                      "transition-all duration-200 border-2 text-xs sm:text-lg",
                      
                      // Base State
                      "bg-card border-border/30",

                      // Converted State (King)
                      isConverted && !isCurrent && "bg-primary/10 border-primary/30 shadow-[0_0_15px_rgba(234,179,8,0.1)]",

                      // Valid Move State
                      isValid && !isConverted && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                      isValid && isConverted && "hover:bg-primary/20 hover:border-primary/60 cursor-pointer hover:scale-105",

                      // Current Position State
                      isCurrent && "bg-primary border-primary shadow-[0_0_20px_rgba(234,179,8,0.4)] z-10 scale-110 ring-2 ring-background",
                      
                      // Not valid and not current
                      !isValid && !isCurrent && "opacity-80 grayscale-[0.3]"
                    )}
                  >
                     {/* Valid Move Indicator Dot */}
                    {isValid && !isCurrent && (
                      <div className="absolute top-1 left-1 w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                    )}

                    <ChessPiece 
                      type={tile.type} 
                      isKing={tile.isKing} 
                      isCurrent={isCurrent} 
                    />
                  </motion.button>
                );
              })
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
