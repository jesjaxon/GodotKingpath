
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
  const board: BoardState = [];

  // Initialize board with King at each position first
  for (let r = 0; r < size; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < size; c++) {
      row.push({
        row: r,
        col: c,
        type: 'K',
        isKing: false,
      });
    }
    board.push(row);
  }

  // Create strategic puzzle layout with good flow
  // Idea: Layer pieces from start position creating natural progression
  const pieceMap = new Map<string, PieceType>();
  
  // Zone 1: Rooks (straight line movement) - immediate neighbors, easy to reach
  if (size >= 3) {
    pieceMap.set(`${size - 1},1`, 'R'); // Right of start
    pieceMap.set(`${size - 2},0`, 'R'); // Above start
  }
  
  // Zone 2: Bishops (diagonal movement) - unlock diagonal paths
  if (size >= 4) {
    pieceMap.set(`${size - 1},${size - 1}`, 'B'); // Bottom-right corner
    pieceMap.set(`0,0`, 'B'); // Top-left corner (hard to reach, rewards exploration)
  }
  
  // Zone 3: Pawns (limited upward movement) - placed strategically in middle
  if (size >= 5) {
    for (let r = 1; r < size - 1; r++) {
      if (r !== 0) pieceMap.set(`${r},${Math.floor(size / 2)}`, 'P');
    }
  }
  
  // Zone 4: Knights (L-shape) - placed to unlock hard-to-reach areas
  if (size >= 6) {
    pieceMap.set(`${Math.floor(size / 3)},${Math.floor(size / 2)}`, 'N');
    pieceMap.set(`${Math.floor(size * 2 / 3)},${Math.floor(size / 3)}`, 'N');
  }
  
  // Zone 5: Queens (powerful movement) - placed as special unlocks
  if (size >= 7) {
    pieceMap.set(`${Math.floor(size / 2)},${Math.floor(size / 2)}`, 'Q');
  }
  
  // Fill remaining empty spaces with a strategic spiral pattern
  const visited = new Set<string>();
  visited.add(`${size - 1},0`); // Mark start
  
  let r = size - 1;
  let c = 1;
  let dr = 0;
  let dc = 1;
  const pieceSequence: PieceType[] = ['R', 'B', 'N', 'Q', 'P', 'K'];
  let pieceIndex = 0;
  
  while (visited.size < size * size - 1) {
    const key = `${r},${c}`;
    if (!visited.has(key) && r >= 0 && r < size && c >= 0 && c < size && !(r === size - 1 && c === 0)) {
      visited.add(key);
      
      // Use strategic placement if defined, otherwise use sequence
      let piece = pieceMap.has(key) ? pieceMap.get(key)! : pieceSequence[pieceIndex % pieceSequence.length];
      
      // Pawns cannot be on top row
      if (piece === 'P' && r === 0) {
        piece = 'R';
      }
      
      board[r][c].type = piece;
      if (!pieceMap.has(key)) pieceIndex++;
    }

    // Try to continue in current direction
    let nr = r + dr;
    let nc = c + dc;
    const nextKey = `${nr},${nc}`;

    // Change direction if we hit boundary or visited cell
    if (nr < 0 || nr >= size || nc < 0 || nc >= size || visited.has(nextKey) || (nr === size - 1 && nc === 0)) {
      // Rotate clockwise: right->up->left->down->right
      [dr, dc] = dc === 1 && dr === 0 ? [-1, 0] : dc === 0 && dr === -1 ? [0, -1] : dc === -1 && dr === 0 ? [1, 0] : [0, 1];
      nr = r + dr;
      nc = c + dc;
    }

    r = nr;
    c = nc;

    // Safety check
    if (visited.size > size * size) break;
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

  interface GameState {
    board: BoardState;
    pos: Position;
    ability: PieceType;
    path: Position[];
    moves: number;
    score: number;
  }

  const queue: GameState[] = [{
    board: board.map(row => row.map(tile => ({ ...tile }))),
    pos: startPos,
    ability: 'K',
    path: [],
    moves: 0,
    score: 0
  }];

  const visited = new Set<string>();
  const startTime = performance.now();
  let bestState: GameState | null = null;
  let maxConverted = 0;

  while (queue.length > 0 && performance.now() - startTime < 15000) {
    // Sort by score
    queue.sort((a, b) => a.score - b.score);
    const current = queue.shift()!;

    // Check win
    if (checkWin(current.board)) {
      return { moves: current.moves, path: current.path };
    }

    // Track best state
    const converted = current.board.flat().filter(t => t.isKing).length;
    if (converted > maxConverted) {
      maxConverted = converted;
      bestState = current;
    }

    // Visited check
    const boardKey = current.board.map((row, r) => 
      row.map((tile, c) => `${r},${c}:${tile.isKing ? 'K' : tile.type}`).join('|')
    ).join(';');
    const stateKey = `${current.pos.row},${current.pos.col},${current.ability}:${boardKey}`;
    
    if (visited.has(stateKey)) continue;
    visited.add(stateKey);

    // Get valid moves using actual game function
    const validMoves = getValidMovesForPosition(current.board, current.pos, current.ability);

    // Try each valid move
    for (const nextPos of validMoves) {
      // Execute move using actual game logic
      const { newBoard, newAbility } = executeMove(
        current.board,
        current.pos,
        nextPos,
        current.ability
      );

      // Calculate heuristic
      const remainingTiles = totalTiles - newBoard.flat().filter(t => t.isKing).length;
      const h = remainingTiles / 3;
      const g = current.moves + 1;

      queue.push({
        board: newBoard,
        pos: nextPos,
        ability: newAbility,
        path: [...current.path, nextPos],
        moves: g,
        score: g + h
      });

      // Prune queue if too large (keep best 1000 states)
      if (queue.length > 1000) {
        queue.sort((a, b) => a.score - b.score);
        queue.splice(500);
      }
    }
  }

  return bestState ? { moves: bestState.moves, path: bestState.path } : null;
}
