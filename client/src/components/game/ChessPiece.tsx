import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { PieceType, PIECE_NAMES } from '@/lib/chess-logic';

interface ChessPieceProps {
  type: PieceType;
  isKing: boolean;
  isCurrent: boolean;
  className?: string;
  tileSize?: number;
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

export const ChessPiece: React.FC<ChessPieceProps> = ({ type, isKing, isCurrent, className, tileSize = 28 }) => {
  const displayType = isKing ? 'K' : type;
  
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
      {/* King Icon - With Gold Outline & Glow Styling */}
      {isKing ? (
        <>
          {/* Subtle Gold Glow Background Circle */}
          <div
            className={cn(
              "absolute inset-0 rounded-full flex items-center justify-center",
              "bg-gradient-to-br from-primary/15 to-primary/5"
            )}
            style={{
              boxShadow: isCurrent 
                ? '0 0 30px rgba(251,191,36,0.5), inset 0 0 20px rgba(251,191,36,0.15)'
                : '0 0 15px rgba(251,191,36,0.25), inset 0 0 10px rgba(251,191,36,0.08)'
            }}
          />
          
          {/* King Icon - Gold Outlined Crown */}
          <img 
            src="/king-icon.png" 
            alt="King" 
            className="w-4/5 h-4/5 object-contain relative z-10"
            style={{
              filter: isCurrent 
                ? 'drop-shadow(0 0 12px rgba(251,191,36,0.9)) drop-shadow(0 0 6px rgba(251,191,36,0.6)) brightness(1.15) saturate(1.2)'
                : 'drop-shadow(0 2px 6px rgba(0,0,0,0.7)) drop-shadow(0 0 8px rgba(251,191,36,0.4)) brightness(1.05) saturate(1.1)'
            }}
          />
        </>
      ) : (
        <>
          {/* Piece Circle Background */}
          <div
            className={cn(
              "absolute inset-0 rounded-full flex items-center justify-center",
              isCurrent
                ? "bg-white/30"
                : "bg-gradient-to-br from-slate-700 to-slate-900"
            )}
          />

          {/* Piece Symbol - Uniform sizing */}
          <span
            className={cn(
              "relative z-10 font-bold leading-none drop-shadow-xl",
              "text-center",
              "text-white"
            )}
            style={{
              fontFamily: 'serif',
              fontWeight: 900,
              lineHeight: 1,
              textShadow: '0 3px 6px rgba(0,0,0,0.8)',
              fontSize: `${Math.max(24, tileSize * 0.65)}px`
            }}
          >
            {getPieceSymbol(displayType)}
          </span>
        </>
      )}
    </motion.div>
  );
};
