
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

export function generateBoard(size: number = 6): { board: BoardState; startPos: Position } {
  const pieceTypes: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];
  const board: BoardState = [];

  for (let r = 0; r < size; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < size; c++) {
      // Pawns cannot be on top row (row 0) because they can only move forward
      const availablePieces = r === 0 ? ['K', 'Q', 'R', 'B', 'N'] : pieceTypes;
      const randomType = availablePieces[Math.floor(Math.random() * availablePieces.length)] as PieceType;
      row.push({
        row: r,
        col: c,
        type: randomType,
        isKing: false,
      });
    }
    board.push(row);
  }

  // Set start position to bottom-left (size-1, 0) and set to King
  const startRow = size - 1;
  const startCol = 0;
  board[startRow][startCol].type = 'K';
  board[startRow][startCol].isKing = true;

  return { board, startPos: { row: startRow, col: startCol } };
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
    case 'P': // Pawn: one space up or diagonal up
      return to.row === from.row - 1 && (dc === 0 || dc === 1);
    default:
      return false;
  }
}

export function getPath(from: Position, to: Position, ability: PieceType): Position[] {
  const path: Position[] = [];
  
  if (ability === 'N') {
    return [to];
  }

  const dr = to.row - from.row;
  const dc = to.col - from.col;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));

  if (steps === 0) return [];

  const rStep = dr / steps;
  const cStep = dc / steps;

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
  const newBoard = board.map(row => row.map(tile => ({ ...tile })));
  
  const path = getPath(from, to, currentAbility);
  let convertedCount = 0;

  path.forEach(pos => {
    if (!newBoard[pos.row][pos.col].isKing) {
      newBoard[pos.row][pos.col].isKing = true;
    }
    convertedCount++;
  });

  const landingTile = board[to.row][to.col];
  let newAbility: PieceType = landingTile.type;

  if (landingTile.isKing) {
    newAbility = 'K';
  }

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
  const size = board.length;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isValidMove(pos, { row: r, col: c }, ability)) {
        moves.push({ row: r, col: c });
      }
    }
  }
  return moves;
}

// Solver
interface SolverState {
  r: number;
  c: number;
  ability: PieceType;
  mask: bigint; // Bitmask of converted tiles
  moves: number;
  path: Position[];
  score: number; // Heuristic score (f = g + h)
}

export interface SolverResult {
  moves: number;
  path: Position[];
}

function countSetBits(n: bigint): number {
  let count = 0;
  while (n > BigInt(0)) {
    n &= (n - BigInt(1));
    count++;
  }
  return count;
}

export function solveBoard(board: BoardState, startPos: Position): SolverResult | null {
  const size = board.length;
  const totalTiles = size * size;
  const targetMask = (BigInt(1) << BigInt(totalTiles)) - BigInt(1);

  // Initial mask
  let initialMask = BigInt(0);
  board.forEach((row, r) => {
    row.forEach((tile, c) => {
      if (tile.isKing) {
        const idx = r * size + c;
        initialMask |= (BigInt(1) << BigInt(idx));
      }
    });
  });

  // Priority Queue (simple array sorted by score)
  const queue: SolverState[] = [{
    r: startPos.row,
    c: startPos.col,
    ability: 'K',
    mask: initialMask,
    moves: 0,
    path: [],
    score: 0
  }];

  const visited = new Set<string>();
  // Key: r,c,ability,mask
  
  const startTime = performance.now();
  let bestState: SolverState | null = null;
  let maxConverted = 0;

  while (queue.length > 0) {
    // Sort queue by score (lowest first) - simplistic Priority Queue
    // Optimization: Only sort occasionally or use buckets. 
    // For JS, splice insertion is O(N). Sort is O(N log N).
    // Let's just pop best.
    queue.sort((a, b) => a.score - b.score);
    const current = queue.shift()!;

    // Timeout check (10 seconds for better solutions)
    if (performance.now() - startTime > 10000) {
      // Return best found if timeout
      if (bestState) {
        return { moves: bestState.moves, path: bestState.path };
      }
      return null;
    }
    
    if (current.mask === targetMask) {
      return { moves: current.moves, path: current.path };
    }

    // Track best state found so far (most converted)
    const currentConverted = countSetBits(current.mask);
    if (currentConverted > maxConverted) {
      maxConverted = currentConverted;
      bestState = current;
    }

    // Visited check
    const stateKey = `${current.r},${current.c},${current.ability},${current.mask.toString()}`;
    if (visited.has(stateKey)) continue;
    visited.add(stateKey);

    // Expand
    for (let tr = 0; tr < size; tr++) {
      for (let tc = 0; tc < size; tc++) {
        const dr = Math.abs(tr - current.r);
        const dc = Math.abs(tc - current.c);
        if (dr === 0 && dc === 0) continue;

        let isValid = false;
        switch (current.ability) {
          case 'K': isValid = dr <= 1 && dc <= 1; break;
          case 'R': isValid = dr === 0 || dc === 0; break;
          case 'B': isValid = dr === dc; break;
          case 'Q': isValid = (dr === 0 || dc === 0) || (dr === dc); break;
          case 'N': isValid = (dr === 2 && dc === 1) || (dr === 1 && dc === 2); break;
          case 'P': isValid = tr === current.r - 1 && (dc === 0 || dc === 1); break;
        }

        if (!isValid) continue;

        // Calculate new mask
        let newMask = current.mask;
        if (current.ability === 'N') {
           newMask |= (BigInt(1) << BigInt(tr * size + tc));
        } else {
           const steps = Math.max(dr, dc);
           const rStep = (tr - current.r) / steps;
           const cStep = (tc - current.c) / steps;
           for (let i = 1; i <= steps; i++) {
             const pr = current.r + Math.round(rStep * i);
             const pc = current.c + Math.round(cStep * i);
             newMask |= (BigInt(1) << BigInt(pr * size + pc));
           }
        }

        // New Ability
        const landingTile = board[tr][tc];
        const isLandingAlreadyKing = (current.mask & (BigInt(1) << BigInt(tr * size + tc))) !== BigInt(0);
        let newAbility = landingTile.type;
        if (isLandingAlreadyKing) newAbility = 'K';
        if (newAbility === 'P') newAbility = 'K';

        // Heuristic: Remaining tiles / Max conversion per move
        // More conservative heuristic to explore more thoroughly
        // g = current.moves + 1
        // h = (totalTiles - setBits(newMask)) / 4 (reduced divisor for better exploration)
        const remainingTiles = totalTiles - countSetBits(newMask);
        const h = remainingTiles / 4; 
        const g = current.moves + 1;
        
        queue.push({
          r: tr,
          c: tc,
          ability: newAbility,
          mask: newMask,
          moves: g,
          path: [...current.path, { row: tr, col: tc }],
          score: g + h
        });
      }
    }
  }

  return bestState ? { moves: bestState.moves, path: bestState.path } : null;
}
