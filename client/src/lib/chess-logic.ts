
export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

export interface Tile {
  row: number;
  col: number;
  type: PieceType;
  isKing: boolean; // Has been converted
}

export type BoardState = Tile[][];

export interface Position {
  row: number;
  col: number;
}

export const PIECE_SYMBOLS: Record<PieceType, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
  P: '♙',
};

export const FILLED_PIECE_SYMBOLS: Record<PieceType, string> = {
  K: '♚',
  Q: '♛',
  R: '♜',
  B: '♝',
  N: '♞',
  P: '♟',
};

export const PIECE_NAMES: Record<PieceType, string> = {
  K: 'King',
  Q: 'Queen',
  R: 'Rook',
  B: 'Bishop',
  N: 'Knight',
  P: 'Pawn',
};

const BOARD_SIZE = 6;

export function generateBoard(): { board: BoardState; startPos: Position } {
  const pieceTypes: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];
  const board: BoardState = [];

  for (let r = 0; r < BOARD_SIZE; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < BOARD_SIZE; c++) {
      const randomType = pieceTypes[Math.floor(Math.random() * pieceTypes.length)];
      row.push({
        row: r,
        col: c,
        type: randomType,
        isKing: false,
      });
    }
    board.push(row);
  }

  // Set start position (0,0) to King and converted
  board[0][0].type = 'K';
  board[0][0].isKing = true;

  return { board, startPos: { row: 0, col: 0 } };
}

export function isValidMove(from: Position, to: Position, ability: PieceType): boolean {
  const dr = Math.abs(to.row - from.row);
  const dc = Math.abs(to.col - from.col);

  if (dr === 0 && dc === 0) return false;

  switch (ability) {
    case 'K': // Standard King: 1 step any dir
      return dr <= 1 && dc <= 1;
    case 'R': // Rook: Straight lines
      return dr === 0 || dc === 0;
    case 'B': // Bishop: Diagonals
      return dr === dc;
    case 'Q': // Queen: Rook + Bishop
      return (dr === 0 || dc === 0) || (dr === dc);
    case 'N': // Knight: L-shape
      return (dr === 2 && dc === 1) || (dr === 1 && dc === 2);
    case 'P': // Pawn (Using King movement or specific? Puzzle says "King starts... Standard King movement". Usually Pawn isn't a movement source in this variant unless specified.
              // Wait, "The King changes its movement ability based on the piece type... Pawn".
              // If landed on Pawn, what is the movement?
              // The rules don't explicitly define Pawn movement for the King.
              // "Standard King Movement: One square in any direction."
              // "Rook, Bishop, Queen, Knight..."
              // It lists Pawn as a piece on the board, but doesn't define Pawn MOVEMENT ability for the King.
              // Usually in these puzzles, Pawn acts as a mini-King (1 step forward) or just standard King.
              // Given "If the King lands on a tile already containing a King, its movement resets to standard King movement",
              // I will assume landing on a Pawn gives Pawn movement? Or maybe Pawn movement is just 1 step diagonal?
              // Actually, standard Chess Pawn moves forward 1. But direction is tricky on a grid.
              // Let's assume for this specific puzzle, if it's not listed in "MOVEMENT RULES", maybe it's not a valid ability target?
              // Ah, "Each tile contains one chess piece type: King, Queen, Rook, Bishop, Knight, or Pawn."
              // But "MOVEMENT RULES" only lists Standard King, Rook, Bishop, Queen, Knight.
              // It skips Pawn.
              // This implies landing on a Pawn might be a trap or default to King?
              // Or maybe "Pawn" movement is single step forward?
              // Let's default Pawn movement to "Standard King Movement" (1 step any direction) to avoid getting stuck,
              // OR 1 step orthogonally only (like a Wazir)?
              // I'll treat Pawn as "Standard King Movement" (1 step any direction) for playability unless I see otherwise.
              // Re-reading: "Standard King Movement... One square in any direction."
              // I will stick to that. So Pawn ability = King ability.
      return dr <= 1 && dc <= 1;
    default:
      return false;
  }
}

export function getPath(from: Position, to: Position, ability: PieceType): Position[] {
  const path: Position[] = [];
  
  // Knight jumps, so no path conversion except landing
  if (ability === 'N') {
    return [to];
  }

  const dr = to.row - from.row;
  const dc = to.col - from.col;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));

  if (steps === 0) return [];

  const rStep = dr / steps;
  const cStep = dc / steps;

  // Start from 1 to include destination, exclude start
  for (let i = 1; i <= steps; i++) {
    path.push({
      row: from.row + Math.round(rStep * i),
      col: from.col + Math.round(cStep * i),
    });
  }

  return path;
}

export function executeMove(
  board: BoardState, 
  from: Position, 
  to: Position, 
  currentAbility: PieceType
): { newBoard: BoardState; newAbility: PieceType; convertedCount: number } {
  // Deep copy board
  const newBoard = board.map(row => row.map(tile => ({ ...tile })));
  
  const path = getPath(from, to, currentAbility);
  let convertedCount = 0;

  // Convert path tiles
  path.forEach(pos => {
    if (!newBoard[pos.row][pos.col].isKing) {
      newBoard[pos.row][pos.col].isKing = true;
      // Note: Visuals might keep the old icon but change color, 
      // OR change icon to King.
      // "When the King lands on a tile, that tile converts into a King tile."
      // "The puzzle is solved when all 36 tiles are converted into King tiles."
      // Implicitly, they become Kings.
      // However, for the game mechanic: "The King changes its movement ability based on the piece type located on the tile it last landed on."
      // This implies the piece type *was* there.
      // If it converts to a King immediately, does it loose its type?
      // "If the King lands on a tile already containing a King, its movement resets to standard King movement"
      // This suggests that once converted, it IS a King.
      // So we should preserve the original type for the *current* move's ability change,
      // but for future moves, it is a King.
    }
    convertedCount++; // Count logical conversions (even if already King, though optimization goal counts moves)
  });

  // Determine new ability
  const landingTile = board[to.row][to.col]; // Use OLD board to get type before conversion
  let newAbility: PieceType = landingTile.type;

  // "If the King lands on a tile already containing a King... resets to standard King movement"
  if (landingTile.isKing) {
    newAbility = 'K';
  }
  
  // Special case: Pawn ability treated as King for now
  if (newAbility === 'P') newAbility = 'K';

  return { newBoard, newAbility, convertedCount };
}

export function checkWin(board: BoardState): boolean {
  return board.every(row => row.every(tile => tile.isKing));
}

export function getValidMovesForPosition(
  board: BoardState,
  pos: Position,
  ability: PieceType
): Position[] {
  const moves: Position[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (isValidMove(pos, { row: r, col: c }, ability)) {
        moves.push({ row: r, col: c });
      }
    }
  }
  return moves;
}
