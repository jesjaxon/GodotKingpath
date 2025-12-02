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
      {/* King Icon - With Gold Glow Styling */}
      {isKing ? (
        <>
          {/* Gold Glow Background */}
          <div
            className={cn(
              "absolute inset-0 rounded-full flex items-center justify-center",
              "bg-gradient-to-br from-primary/20 to-primary/10 border border-primary/40",
              isCurrent && "shadow-[0_0_25px_rgba(251,191,36,0.6)]"
            )}
            style={{
              boxShadow: isCurrent 
                ? '0 0 25px rgba(251,191,36,0.6), inset 0 0 15px rgba(251,191,36,0.2)'
                : '0 0 12px rgba(251,191,36,0.3), inset 0 0 8px rgba(251,191,36,0.1)'
            }}
          />
          
          {/* King Icon Image */}
          <img 
            src="/king-icon.png" 
            alt="King" 
            className="w-2/3 h-2/3 object-contain relative z-10 drop-shadow-xl"
            style={{
              filter: isCurrent 
                ? 'drop-shadow(0 0 8px rgba(251,191,36,0.8)) brightness(1.1)'
                : 'drop-shadow(0 2px 4px rgba(0,0,0,0.6)) brightness(0.95)'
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
              "text-white text-3xl sm:text-5xl"
            )}
            style={{
              fontFamily: 'serif',
              fontWeight: 900,
              lineHeight: 1,
              textShadow: '0 3px 6px rgba(0,0,0,0.8)',
            }}
          >
            {getPieceSymbol(displayType)}
          </span>
        </>
      )}
    </motion.div>
  );
};
