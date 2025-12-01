import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { PieceType } from '@/lib/chess-logic';
import { KingSVG, QueenSVG, RookSVG, BishopSVG, KnightSVG, PawnSVG } from './ChessPieceSVG';

interface ChessPieceProps {
  type: PieceType;
  isKing: boolean;
  isCurrent: boolean;
  className?: string;
}

const getPieceSVG = (pieceType: PieceType, color: 'white' | 'black') => {
  const size = 54;
  const components: Record<PieceType, React.FC<{ color: 'white' | 'black'; size?: number }>> = {
    K: KingSVG,
    Q: QueenSVG,
    R: RookSVG,
    B: BishopSVG,
    N: KnightSVG,
    P: PawnSVG,
  };
  const Component = components[pieceType];
  return <Component color={color} size={size} />;
};

export const ChessPiece: React.FC<ChessPieceProps> = ({ type, isKing, isCurrent, className }) => {
  const displayType = isKing ? 'K' : type;
  const isWhitePiece = isCurrent || isKing;
  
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
      {/* Piece Background Glow */}
      <div
        className={cn(
          "absolute inset-0 rounded-full blur-sm opacity-60",
          isWhitePiece
            ? "bg-yellow-400/30"
            : "bg-slate-600/20"
        )}
      />

      {/* Piece SVG */}
      <div className="relative z-10">
        {getPieceSVG(displayType, isWhitePiece ? 'white' : 'black')}
      </div>
    </motion.div>
  );
};
