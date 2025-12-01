import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { PieceType, PIECE_SYMBOLS, FILLED_PIECE_SYMBOLS } from '@/lib/chess-logic';

interface ChessPieceProps {
  type: PieceType;
  isKing: boolean;
  isCurrent: boolean;
  className?: string;
}

export const ChessPiece: React.FC<ChessPieceProps> = ({ type, isKing, isCurrent, className }) => {
  // All pieces use filled symbols for consistent look
  const symbol = FILLED_PIECE_SYMBOLS[isKing ? 'K' : type];
  
  return (
    <div className={cn(
      "relative flex items-center justify-center w-full h-full text-5xl select-none",
      "transition-colors duration-300",
      className
    )}>
      <motion.span
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        key={`${type}-${isKing}`} // Re-animate on change
        className={cn(
          "font-serif leading-none drop-shadow-md",
          isCurrent ? "text-white" : isKing ? "text-white" : "text-slate-800"
        )}
      >
        {symbol}
      </motion.span>
      
      {/* Helper label for type if not king, or if needed for clarity */}
      {!isKing && !isCurrent && (
        <span className="absolute bottom-1 right-1 text-[0.5rem] font-sans opacity-50 uppercase tracking-wider">
          {type}
        </span>
      )}
    </div>
  );
};
