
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

function canReach(from: Position, to: Position, ability: PieceType, size: number): boolean {
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  const absDr = Math.abs(dr);
  const absDc = Math.abs(dc);

  if (absDr === 0 && absDc === 0) return false;

  switch (ability) {
    case 'K':
      return absDr <= 1 && absDc <= 1;
    case 'R':
      return dr === 0 || dc === 0;
    case 'B':
      return absDr === absDc;
    case 'Q':
      return (dr === 0 || dc === 0) || (absDr === absDc);
    case 'N':
      return (absDr === 2 && absDc === 1) || (absDr === 1 && absDc === 2);
    case 'P':
      return dr === -1 && (absDc === 0 || absDc === 1);
    default:
      return false;
  }
}

function getPieceThatCanReach(from: Position, to: Position, size: number): PieceType | null {
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  const absDr = Math.abs(dr);
  const absDc = Math.abs(dc);

  if (absDr === 0 && absDc === 0) return null;

  // Knight L-shape
  if ((absDr === 2 && absDc === 1) || (absDr === 1 && absDc === 2)) {
    return 'N';
  }

  // Pawn: moving up (row decreases) by 1, optionally diagonal
  if (dr === -1 && absDc <= 1 && to.row > 0) {
    return 'P';
  }

  // King: 1 step any direction
  if (absDr <= 1 && absDc <= 1) {
    return 'K';
  }

  // Rook: straight lines
  if (dr === 0 || dc === 0) {
    return 'R';
  }

  // Bishop: diagonals
  if (absDr === absDc) {
    return 'B';
  }

  // Queen: rook or bishop moves
  if ((dr === 0 || dc === 0) || (absDr === absDc)) {
    return 'Q';
  }

  return null;
}

function generateSolutionPath(size: number): Position[] {
  const path: Position[] = [];
  const visited = new Set<string>();
  
  // Start at bottom-left
  const start: Position = { row: size - 1, col: 0 };
  path.push(start);
  visited.add(`${start.row},${start.col}`);

  // Generate a flowing path that covers all tiles
  // Use a snake pattern with some variations for interesting flow
  let currentRow = size - 1;
  let direction = 1; // 1 = right, -1 = left

  while (visited.size < size * size) {
    // Move horizontally across the row
    const startCol = direction === 1 ? 0 : size - 1;
    const endCol = direction === 1 ? size - 1 : 0;
    
    for (let c = (direction === 1 ? 1 : size - 2); 
         direction === 1 ? c <= endCol : c >= endCol; 
         c += direction) {
      const key = `${currentRow},${c}`;
      if (!visited.has(key)) {
        path.push({ row: currentRow, col: c });
        visited.add(key);
      }
    }

    // Move up one row if possible
    if (currentRow > 0) {
      currentRow--;
      const key = `${currentRow},${path[path.length - 1].col}`;
      if (!visited.has(key)) {
        path.push({ row: currentRow, col: path[path.length - 1].col });
        visited.add(key);
      }
      direction *= -1; // Reverse direction for snake pattern
    } else {
      break;
    }
  }

  // Ensure we cover any missed tiles
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const key = `${r},${c}`;
      if (!visited.has(key)) {
        path.push({ row: r, col: c });
        visited.add(key);
      }
    }
  }

  return path;
}

function optimizePath(path: Position[], size: number): Position[] {
  // Try to create longer moves using Rooks, Bishops, Queens
  // This reduces move count and creates more interesting gameplay
  const optimized: Position[] = [path[0]];
  let i = 1;

  while (i < path.length) {
    const current = optimized[optimized.length - 1];
    
    // Look ahead for opportunities to skip tiles with line pieces
    let bestJump = i;
    for (let j = i + 1; j < Math.min(i + 8, path.length); j++) {
      const target = path[j];
      const dr = target.row - current.row;
      const dc = target.col - current.col;
      
      // Check if we can reach with Rook (straight) or Bishop (diagonal)
      if ((dr === 0 || dc === 0) || (Math.abs(dr) === Math.abs(dc))) {
        // Check if all tiles in between are also in our path
        const steps = Math.max(Math.abs(dr), Math.abs(dc));
        const rStep = dr / steps;
        const cStep = dc / steps;
        let valid = true;
        
        for (let s = 1; s < steps; s++) {
          const midR = current.row + Math.round(rStep * s);
          const midC = current.col + Math.round(cStep * s);
          const midKey = `${midR},${midC}`;
          
          // Check if this intermediate tile is in our remaining path
          const inPath = path.slice(i, j).some(p => p.row === midR && p.col === midC);
          if (!inPath) {
            valid = false;
            break;
          }
        }
        
        if (valid) {
          bestJump = j;
        }
      }
    }
    
    optimized.push(path[bestJump]);
    i = bestJump + 1;
  }

  return optimized;
}

export function generateBoard(size: number = 6): { board: BoardState; startPos: Position } {
  const board: BoardState = [];

  // Initialize empty board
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

  // Generate solution path first (this is the key insight!)
  const rawPath = generateSolutionPath(size);
  const solutionPath = optimizePath(rawPath, size);
  
  // Now place pieces along the path to enable the solution
  // Each piece at position i should give ability to reach position i+1
  for (let i = 0; i < solutionPath.length - 1; i++) {
    const current = solutionPath[i];
    const next = solutionPath[i + 1];
    
    // What piece type do we need at 'current' to reach 'next'?
    const neededPiece = getPieceThatCanReach(current, next, size);
    
    if (neededPiece && current.row >= 0 && current.row < size && current.col >= 0 && current.col < size) {
      // Don't overwrite pawns on top row
      if (neededPiece === 'P' && current.row === 0) {
        board[current.row][current.col].type = 'R';
      } else {
        board[current.row][current.col].type = neededPiece;
      }
    }
  }
  
  // Add variety - sprinkle in some alternative pieces for multiple solution paths
  const altPieces: PieceType[] = ['Q', 'N', 'B'];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // Randomly enhance some pieces to Queens for more options
      if (board[r][c].type === 'R' && Math.random() < 0.2) {
        board[r][c].type = 'Q';
      }
      if (board[r][c].type === 'B' && Math.random() < 0.15) {
        board[r][c].type = 'Q';
      }
      // Add occasional Knights for fun jumps
      if (board[r][c].type === 'K' && Math.random() < 0.1 && !(r === size - 1 && c === 0)) {
        board[r][c].type = 'N';
      }
    }
  }

  // Ensure start position is King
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
