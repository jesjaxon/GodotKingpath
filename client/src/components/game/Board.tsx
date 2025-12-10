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

  // Calculate tile size to fit board in viewport while scaling with grid size
  const [tileSize, setTileSize] = React.useState(28);

  React.useEffect(() => {
    const calculateTileSize = () => {
      if (typeof window === 'undefined') return;

      const isMobile = window.innerWidth < 640;
      const isTablet = window.innerWidth < 1024;

      // Available space for board (viewport minus UI elements and padding)
      // Maximum aggressive sizing to prevent any overflow
      const availableWidth = window.innerWidth - (isMobile ? 4 : isTablet ? 16 : 48);
      const availableHeight = window.innerHeight - (isMobile ? 160 : 240);

      // Minimal gap between tiles on mobile
      const gap = isMobile ? 1 : 6;

      // Calculate available space for grid only (no row labels)
      const boardSpace = Math.min(availableWidth, availableHeight);

      // Calculate tile size to fit grid within available space
      // Each row/col takes: tileSize + gap, minus one gap at the end
      const totalGaps = gap * Math.max(0, gridSize - 1);
      const maxTileSize = (boardSpace - totalGaps) / gridSize;

      // Increase minimum size for desktop, while capping for larger screens
      const minSize = isMobile ? (gridSize >= 8 ? 6 : 8) : isTablet ? 16 : 24; // Increased minSize for desktop
      const maxSize = isMobile ? 48 : isTablet ? 60 : 80; // Capped max size for desktop
      const finalSize = Math.max(minSize, Math.min(maxSize, Math.floor(maxTileSize)));

      setTileSize(finalSize);
    };

    calculateTileSize();
    window.addEventListener('resize', calculateTileSize);
    return () => window.removeEventListener('resize', calculateTileSize);
  }, [gridSize]);

  const gap = tileSize > 24 ? 8 : tileSize > 16 ? 4 : 2;

  return (
    <div className={cn("relative px-0.5 py-0 sm:p-2 rounded-lg bg-card/50 backdrop-blur-sm border border-border/50 shadow-2xl", className)}>
      {/* Grid with Labels - Pinned Left */}
      <div className="w-fit flex flex-col">
        {/* Main Grid - with labels only on desktop */}
        <div className="flex" style={{ gap: `${gap}px` }}>
          {/* Game Grid */}
          <div 
            className="grid w-fit"
            style={{ 
              gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
              gap: `${gap}px`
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
                      "rounded-md flex items-center justify-center relative overflow-hidden",
                      "transition-all duration-200 border-2",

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
                    style={{
                      width: tileSize,
                      height: tileSize,
                      // Increase font size for pieces on larger tiles
                      fontSize: `${Math.max(10, tileSize * 0.4)}px` 
                    }}
                  >
                     {/* Valid Move Indicator Dot */}
                    {isValid && !isCurrent && (
                      <div 
                        className="absolute rounded-full bg-accent animate-pulse z-50" 
                        style={{
                          width: tileSize * 0.15,
                          height: tileSize * 0.15,
                          top: tileSize * 0.1,
                          left: tileSize * 0.1
                        }}
                      />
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

          {/* Row Labels on Right - Only on tablet/desktop */}
          {typeof window !== 'undefined' && window.innerWidth >= 640 && (
            <div className="flex flex-col" style={{ gap: `${gap}px` }}>
              {Array.from({ length: gridSize }).map((_, r) => (
                <div 
                  key={`row-${r}`} 
                  className="flex items-center justify-center font-display text-primary font-bold flex-shrink-0"
                  style={{ 
                    width: Math.max(10, tileSize * 0.7),
                    height: tileSize,
                    // Adjust font size for row labels based on tileSize
                    fontSize: tileSize > 24 ? '14px' : tileSize > 16 ? '12px' : '10px'
                  }}
                >
                  {gridSize - r}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column Labels at Bottom - Only on tablet/desktop */}
        {typeof window !== 'undefined' && window.innerWidth >= 640 && (
          <div className="flex mt-0.5" style={{ gap: `${gap}px` }}>
            <div style={{ width: Math.max(10, tileSize * 0.7) }} /> {/* Spacer for alignment */}
            {Array.from({ length: gridSize }).map((_, c) => (
              <div 
                key={`col-${c}`} 
                className="text-center font-display text-primary font-bold flex items-center justify-center flex-shrink-0"
                style={{ 
                  width: tileSize,
                  // Adjust font size for column labels based on tileSize
                  fontSize: tileSize > 24 ? '14px' : tileSize > 16 ? '12px' : '10px'
                }}
              >
                {colLetters[c]}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};