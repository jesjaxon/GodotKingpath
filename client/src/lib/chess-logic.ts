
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
    case 'P': // Pawn treated as King
      return dr <= 1 && dc <= 1;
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
}

export function solveBoard(board: BoardState, startPos: Position): number | null {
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

  const queue: SolverState[] = [{
    r: startPos.row,
    c: startPos.col,
    ability: 'K', // Starts as King
    mask: initialMask,
    moves: 0
  }];

  const visited = new Set<string>();
  // Key: r,c,ability,mask
  // To save space, we can use a string key.
  
  const startTime = performance.now();

  while (queue.length > 0) {
    // Safety timeout for large grids (2 seconds)
    if (performance.now() - startTime > 2000) {
      return null; // Timeout
    }

    const current = queue.shift()!;
    
    if (current.mask === targetMask) {
      return current.moves;
    }

    // Generate key
    const stateKey = `${current.r},${current.c},${current.ability},${current.mask.toString()}`;
    if (visited.has(stateKey)) continue;
    visited.add(stateKey);

    // Get valid moves
    // We re-implement getValidMoves logic here for speed/adaptation
    // Or just reuse logic but optimized
    
    // Try all target cells
    for (let tr = 0; tr < size; tr++) {
      for (let tc = 0; tc < size; tc++) {
        // Check if move is valid from (current.r, current.c) to (tr, tc) with current.ability
        const dr = Math.abs(tr - current.r);
        const dc = Math.abs(tc - current.c);
        if (dr === 0 && dc === 0) continue;

        let isValid = false;
        // Inline validity check for speed
        switch (current.ability) {
          case 'K': isValid = dr <= 1 && dc <= 1; break;
          case 'R': isValid = dr === 0 || dc === 0; break;
          case 'B': isValid = dr === dc; break;
          case 'Q': isValid = (dr === 0 || dc === 0) || (dr === dc); break;
          case 'N': isValid = (dr === 2 && dc === 1) || (dr === 1 && dc === 2); break;
          case 'P': isValid = dr <= 1 && dc <= 1; break;
        }

        if (!isValid) continue;

        // Calculate new mask
        let newMask = current.mask;
        
        // Path calculation
        // Knight: Only landing
        if (current.ability === 'N') {
           newMask |= (BigInt(1) << BigInt(tr * size + tc));
        } else {
           // Path logic
           const steps = Math.max(dr, dc);
           const rStep = (tr - current.r) / steps;
           const cStep = (tc - current.c) / steps;
           for (let i = 1; i <= steps; i++) {
             const pr = current.r + Math.round(rStep * i);
             const pc = current.c + Math.round(cStep * i);
             newMask |= (BigInt(1) << BigInt(pr * size + pc));
           }
        }

        // Determine new ability
        // Look up tile type from ORIGINAL board
        const landingTile = board[tr][tc];
        // Check if landing tile WAS already a King in the OLD mask?
        // The rule: "If the King lands on a tile already containing a King, its movement resets"
        // "Already containing a King" means IS IT CURRENTLY A KING?
        // In our state, `current.mask` tells us if it is currently a King.
        const isLandingAlreadyKing = (current.mask & (BigInt(1) << BigInt(tr * size + tc))) !== BigInt(0);
        
        let newAbility = landingTile.type;
        if (isLandingAlreadyKing) {
          newAbility = 'K';
        }
        if (newAbility === 'P') newAbility = 'K';

        queue.push({
          r: tr,
          c: tc,
          ability: newAbility,
          mask: newMask,
          moves: current.moves + 1
        });
      }
    }
  }

  return null; // No solution found
}
