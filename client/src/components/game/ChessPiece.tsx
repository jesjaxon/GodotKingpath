import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { PieceType, PIECE_NAMES } from '@/lib/chess-logic';

interface ChessPieceProps {
  type: PieceType;
  isKing: boolean;
  isCurrent: boolean;
  className?: string;
}

const getPieceSymbol = (pieceType: PieceType) => {
  const symbols: Record<PieceType, string> = {
    K: '♔',
    Q: '♕',
    R: '♖',
    B: '♗',
    N: '♘',
    P: '♙',
  };
  return symbols[pieceType];
};

export const ChessPiece: React.FC<ChessPieceProps> = ({ type, isKing, isCurrent, className }) => {
  const displayType = isKing ? 'K' : type;
  const symbol = getPieceSymbol(displayType);
  
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      key={`${type}-${isKing}`}
      className={cn(
        "relative flex items-center justify-center w-full h-full select-none",
        "transition-colors duration-300",
        className
      )}
    >
      {/* Piece Circle Background */}
      <div
        className={cn(
          "absolute inset-0 rounded-full flex items-center justify-center",
          isCurrent || isKing
            ? "bg-white/20"
            : "bg-slate-800/10"
        )}
      />

      {/* Piece Symbol - Uniform sizing */}
      <span
        className={cn(
          "relative z-10 font-bold leading-none drop-shadow-lg",
          "text-center",
          // Consistent sizing for all pieces
          isCurrent ? "text-white text-3xl sm:text-4xl" : isKing ? "text-white text-3xl sm:text-4xl" : "text-slate-800 text-3xl sm:text-4xl"
        )}
        style={{
          fontFamily: 'serif',
          fontWeight: 900,
          lineHeight: 1,
          textShadow: isCurrent || isKing 
            ? '0 2px 4px rgba(0,0,0,0.5)' 
            : '0 1px 2px rgba(0,0,0,0.3)',
        }}
      >
        {symbol}
      </span>
    </motion.div>
  );
};
