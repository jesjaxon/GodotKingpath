/**
 * KING'S PATH - CORE GAME LOGIC
 * 
 * Engine-agnostic game rules for King's Path puzzle game.
 * No UI dependencies - pure game state management.
 * 
 * Designed for easy porting to game engines like Godot.
 */

// ============================================================================
// TYPES
// ============================================================================

export type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

export interface Position {
  row: number;
  col: number;
}

export interface Tile {
  row: number;
  col: number;
  type: PieceType;
  isKing: boolean;
}

export type BoardState = Tile[][];

export interface GameState {
  board: BoardState;
  currentPos: Position;
  currentAbility: PieceType;
  moves: number;
  isWon: boolean;
}

export interface MoveResult {
  newBoard: BoardState;
  newAbility: PieceType;
  convertedCount: number;
  newPosition: Position;
  isWon: boolean;
}

export interface SolverResult {
  moves: number;
  path: Position[];
}

// ============================================================================
// CONSTANTS
// ============================================================================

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

const CHAIN_TEMPLATES: Record<number, PieceType[][]> = {
  3: [['R', 'B', 'R'], ['R', 'Q', 'P'], ['B', 'P', 'B'], ['P', 'R', 'P'], ['Q', 'B', 'N'], ['N', 'R', 'Q'], ['B', 'R', 'N'], ['P', 'Q', 'R']],
  4: [['R', 'B', 'Q', 'R'], ['R', 'P', 'B', 'P'], ['Q', 'R', 'P', 'N'], ['P', 'B', 'R', 'P'], ['N', 'Q', 'B', 'R'], ['B', 'R', 'N', 'Q'], ['P', 'N', 'B', 'Q'], ['R', 'Q', 'P', 'N']],
  5: [['R', 'B', 'N', 'Q', 'R'], ['R', 'Q', 'P', 'R', 'N'], ['R', 'P', 'B', 'P', 'Q'], ['P', 'R', 'B', 'N', 'P'], ['Q', 'N', 'R', 'P', 'B'], ['B', 'P', 'Q', 'N', 'R'], ['N', 'R', 'P', 'B', 'Q'], ['P', 'B', 'R', 'Q', 'N']],
  6: [['R', 'B', 'N', 'Q', 'R', 'B'], ['R', 'P', 'B', 'Q', 'N', 'P'], ['Q', 'R', 'P', 'N', 'R', 'B'], ['P', 'B', 'R', 'P', 'Q', 'P'], ['N', 'Q', 'B', 'R', 'P', 'N'], ['B', 'N', 'R', 'Q', 'P', 'B'], ['R', 'N', 'P', 'B', 'Q', 'R'], ['P', 'Q', 'N', 'B', 'R', 'P']],
  7: [['R', 'B', 'N', 'Q', 'R', 'P', 'N'], ['R', 'Q', 'P', 'R', 'N', 'B', 'P'], ['P', 'R', 'B', 'N', 'P', 'Q', 'R'], ['Q', 'B', 'P', 'N', 'R', 'B', 'P'], ['N', 'R', 'Q', 'P', 'B', 'N', 'R'], ['B', 'P', 'R', 'N', 'Q', 'P', 'B'], ['P', 'N', 'B', 'R', 'P', 'Q', 'N']],
  8: [['R', 'B', 'N', 'Q', 'R', 'P', 'N', 'Q'], ['R', 'P', 'B', 'Q', 'N', 'B', 'P', 'R'], ['P', 'R', 'B', 'N', 'P', 'Q', 'R', 'P'], ['Q', 'N', 'R', 'P', 'B', 'N', 'R', 'Q'], ['B', 'Q', 'P', 'N', 'R', 'P', 'B', 'N'], ['N', 'P', 'R', 'B', 'Q', 'N', 'P', 'R']],
  9: [['R', 'B', 'N', 'Q', 'R', 'P', 'N', 'Q', 'R'], ['Q', 'R', 'P', 'N', 'R', 'Q', 'B', 'P', 'R'], ['P', 'R', 'B', 'N', 'P', 'B', 'Q', 'R', 'P'], ['B', 'N', 'R', 'P', 'Q', 'N', 'B', 'R', 'P'], ['N', 'Q', 'P', 'R', 'B', 'P', 'N', 'Q', 'B'], ['R', 'P', 'Q', 'N', 'B', 'R', 'P', 'N', 'Q']]
};

const TARGET_MOVES: Record<number, number> = {
  3: 4,
  4: 6,
  5: 8,
  6: 10,
  7: 12,
  8: 14,
  9: 16,
};

// ============================================================================
// CORE GAME LOGIC
// ============================================================================

/**
 * Check if a move is valid based on piece ability
 */
export function isValidMove(from: Position, to: Position, ability: PieceType): boolean {
  const dr = Math.abs(to.row - from.row);
  const dc = Math.abs(to.col - from.col);

  if (dr === 0 && dc === 0) return false;

  switch (ability) {
    case 'K':
      return dr <= 1 && dc <= 1;
    case 'R':
      return dr === 0 || dc === 0;
    case 'B':
      return dr === dc;
    case 'Q':
      return (dr === 0 || dc === 0) || (dr === dc);
    case 'N':
      return (dr === 2 && dc === 1) || (dr === 1 && dc === 2);
    case 'P':
      return to.row === from.row - 1 && dc <= 1;
    default:
      return false;
  }
}

/**
 * Get the path of tiles traversed during a move
 * Knight returns only destination (jumps)
 */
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

/**
 * Execute a move and return the new board state
 */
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

/**
 * Check if all tiles are converted (win condition)
 */
export function checkWin(board: BoardState): boolean {
  return board.every(row => row.every(tile => tile.isKing));
}

/**
 * Get all valid moves from a position with given ability
 */
export function getValidMoves(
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

/**
 * Create an initial game state
 */
export function createGameState(board: BoardState, startPos: Position): GameState {
  return {
    board,
    currentPos: startPos,
    currentAbility: 'K',
    moves: 0,
    isWon: false
  };
}

/**
 * Apply a move to a game state and return new state
 */
export function applyMove(state: GameState, to: Position): GameState {
  if (!isValidMove(state.currentPos, to, state.currentAbility)) {
    return state;
  }

  const { newBoard, newAbility } = executeMove(
    state.board,
    state.currentPos,
    to,
    state.currentAbility
  );

  return {
    board: newBoard,
    currentPos: to,
    currentAbility: newAbility,
    moves: state.moves + 1,
    isWon: checkWin(newBoard)
  };
}

// ============================================================================
// BOARD GENERATION
// ============================================================================

function wouldCreateThreeInARow(board: BoardState, row: number, col: number, piece: PieceType, size: number): boolean {
  if (col >= 2 && board[row][col - 1].type === piece && board[row][col - 2].type === piece) return true;
  if (col >= 1 && col < size - 1 && board[row][col - 1].type === piece && board[row][col + 1].type === piece) return true;
  if (col <= size - 3 && board[row][col + 1].type === piece && board[row][col + 2].type === piece) return true;
  
  if (row >= 2 && board[row - 1][col].type === piece && board[row - 2][col].type === piece) return true;
  if (row >= 1 && row < size - 1 && board[row - 1][col].type === piece && board[row + 1][col].type === piece) return true;
  if (row <= size - 3 && board[row + 1][col].type === piece && board[row + 2][col].type === piece) return true;
  
  if (row >= 2 && col >= 2 && board[row - 1][col - 1].type === piece && board[row - 2][col - 2].type === piece) return true;
  if (row >= 1 && row < size - 1 && col >= 1 && col < size - 1 && board[row - 1][col - 1].type === piece && board[row + 1][col + 1].type === piece) return true;
  if (row <= size - 3 && col <= size - 3 && board[row + 1][col + 1].type === piece && board[row + 2][col + 2].type === piece) return true;
  
  if (row >= 2 && col <= size - 3 && board[row - 1][col + 1].type === piece && board[row - 2][col + 2].type === piece) return true;
  if (row >= 1 && row < size - 1 && col >= 1 && col < size - 1 && board[row - 1][col + 1].type === piece && board[row + 1][col - 1].type === piece) return true;
  if (row <= size - 3 && col >= 2 && board[row + 1][col - 1].type === piece && board[row + 2][col - 2].type === piece) return true;
  
  return false;
}

function generateBoardAttempt(size: number, templateIndex: number): BoardState {
  const board: BoardState = [];
  const startRow = size - 1;
  const startCol = 0;

  for (let r = 0; r < size; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < size; c++) {
      row.push({ row: r, col: c, type: 'K', isKing: false });
    }
    board.push(row);
  }

  const templates = CHAIN_TEMPLATES[size] || CHAIN_TEMPLATES[6];
  const template = templates[templateIndex % templates.length];
  
  const cornerStrategy = Math.random();
  const useTraditionalCorners = cornerStrategy < 0.1;
  
  let pieceIndex = 0;
  
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r === startRow && c === startCol) continue;
      
      let piece = template[pieceIndex % template.length];
      
      const isCorner = (r === 0 || r === size - 1) && (c === 0 || c === size - 1);
      const isEdge = r === 0 || r === size - 1 || c === 0 || c === size - 1;
      
      if (isCorner && !useTraditionalCorners) {
        const cornerPieces: PieceType[] = ['B', 'N', 'B', 'N', 'P', 'B', 'N', 'Q', 'R'];
        piece = cornerPieces[Math.floor(Math.random() * cornerPieces.length)];
      } else if (useTraditionalCorners && isCorner) {
        const tradPieces: PieceType[] = ['B', 'N', 'Q', 'R'];
        piece = tradPieces[Math.floor(Math.random() * tradPieces.length)];
      } else if (isEdge && Math.random() < 0.3) {
        const edgePieces: PieceType[] = ['R', 'Q', 'B', 'N', 'P', 'B'];
        piece = edgePieces[Math.floor(Math.random() * edgePieces.length)];
      } else if (Math.abs(r - startRow) === Math.abs(c - startCol) && c > 0 && Math.random() < 0.5) {
        piece = 'B';
      } else if (r > 0 && r < size - 1 && Math.random() < 0.35) {
        if ((r + c) % 4 === 0 || (r + c) % 5 === 0) {
          piece = 'P';
        }
      } else if (r >= size/3 && r <= 2*size/3 && c >= size/3 && c <= 2*size/3 && Math.random() < 0.4) {
        piece = 'Q';
      } else if ((r + c) % 3 === 0 && r > 0 && r < size - 1 && Math.random() < 0.35) {
        piece = 'N';
      }
      
      if (piece === 'P' && r === 0) {
        piece = template[(pieceIndex + 1) % template.length];
        if (piece === 'P') piece = Math.random() < 0.5 ? 'R' : 'B';
      }
      
      if (wouldCreateThreeInARow(board, r, c, piece, size)) {
        const altPieces: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];
        for (let i = 0; i < 5; i++) {
          const altPiece = altPieces[Math.floor(Math.random() * altPieces.length)];
          if (altPiece === piece) continue;
          if (r === 0 && altPiece === 'P') continue;
          if (!wouldCreateThreeInARow(board, r, c, altPiece, size)) {
            piece = altPiece;
            break;
          }
        }
      }
      
      board[r][c].type = piece;
      pieceIndex++;
    }
  }

  board[startRow][startCol].type = 'K';
  board[startRow][startCol].isKing = true;

  return board;
}

function generateCreativeSolvableBoard(size: number): BoardState {
  const board: BoardState = [];
  const startRow = size - 1;
  const startCol = 0;

  for (let r = 0; r < size; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < size; c++) {
      row.push({ row: r, col: c, type: 'K', isKing: false });
    }
    board.push(row);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r === startRow && c === startCol) continue;
      
      let piece: PieceType;
      
      if (r === 0) {
        const topPieces: PieceType[] = ['R', 'B', 'N', 'Q', 'B', 'N'];
        piece = topPieces[c % topPieces.length];
      } else if (r === startRow) {
        const bottomPieces: PieceType[] = ['P', 'N', 'B', 'R', 'Q', 'B', 'N', 'P'];
        piece = bottomPieces[c % bottomPieces.length];
      } else if (c === 0) {
        const leftPieces: PieceType[] = ['R', 'B', 'N', 'Q', 'P'];
        piece = leftPieces[r % leftPieces.length];
      } else if (c === size - 1) {
        const rightPieces: PieceType[] = ['B', 'N', 'R', 'P', 'Q', 'B'];
        piece = rightPieces[r % rightPieces.length];
      } else if (Math.abs(r - startRow) === Math.abs(c - startCol) && c > 0) {
        piece = (r + c) % 3 === 0 ? 'P' : 'B';
      } else if ((r + c) % 4 === 0 && r > 0) {
        piece = (r + c) % 5 === 0 && r > 1 ? 'P' : 'Q';
      } else if ((r + c) % 5 === 0 && r > 0 && r < size - 1) {
        piece = 'N';
      } else if (r > 0 && r < size - 1 && (r + c) % 3 === 2) {
        piece = 'P';
      } else {
        const hash = (r * 7 + c * 11) % 6;
        piece = ['R', 'B', 'Q', 'N', 'P', 'P'][hash] as PieceType;
      }
      
      if (wouldCreateThreeInARow(board, r, c, piece, size)) {
        const pieces: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];
        for (const altPiece of pieces) {
          if (altPiece === piece) continue;
          if (r === 0 && altPiece === 'P') continue;
          if (!wouldCreateThreeInARow(board, r, c, altPiece, size)) {
            piece = altPiece;
            break;
          }
        }
      }
      
      board[r][c].type = piece;
    }
  }

  board[startRow][startCol].type = 'K';
  board[startRow][startCol].isKing = true;

  return board;
}

/**
 * Generate a solvable puzzle board
 */
export function generateBoard(size: number = 6): { board: BoardState; startPos: Position } {
  const startRow = size - 1;
  const startCol = 0;
  const startPos = { row: startRow, col: startCol };
  const targetMoves = TARGET_MOVES[size] || size + 4;
  
  let bestBoard: BoardState | null = null;
  let bestMoveCount = Infinity;
  
  const maxAttempts = 20;
  
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const randomOffset = Math.floor(Math.random() * 10000) + attempt * 137;
    const board = generateBoardAttempt(size, randomOffset);
    
    const solution = solveBoard(board, startPos);
    
    if (solution && solution.moves < bestMoveCount) {
      bestBoard = board;
      bestMoveCount = solution.moves;
      
      if (bestMoveCount <= targetMoves) {
        break;
      }
    }
  }
  
  if (!bestBoard) {
    bestBoard = generateCreativeSolvableBoard(size);
  }

  return { board: bestBoard, startPos };
}

/**
 * Generate a board with specific target move count
 */
export function generateBoardWithMoveCount(size: number, targetMoves: number): { board: BoardState; startPos: Position } {
  const startRow = size - 1;
  const startCol = 0;
  const startPos = { row: startRow, col: startCol };
  
  for (let attempt = 0; attempt < 10; attempt++) {
    const randomOffset = Math.floor(Math.random() * 10000) + attempt * 137;
    const board = generateBoardAttempt(size, randomOffset);
    
    const solution = solveBoard(board, startPos);
    
    if (solution && Math.abs(solution.moves - targetMoves) <= 3) {
      return { board, startPos };
    }
  }
  
  return generateBoard(size);
}

// ============================================================================
// SOLVER (A* Search)
// ============================================================================

/**
 * Solve the board and return optimal path
 */
export function solveBoard(board: BoardState, startPos: Position): SolverResult | null {
  const size = board.length;
  const totalTiles = size * size;

  interface SolverState {
    board: BoardState;
    pos: Position;
    ability: PieceType;
    path: Position[];
    moves: number;
    score: number;
  }

  const queue: SolverState[] = [{
    board: board.map(row => row.map(tile => ({ ...tile }))),
    pos: startPos,
    ability: 'K',
    path: [],
    moves: 0,
    score: 0
  }];

  const visited = new Set<string>();
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const getTime = () => typeof performance !== 'undefined' ? performance.now() : Date.now();

  while (queue.length > 0 && getTime() - startTime < 15000) {
    queue.sort((a, b) => a.score - b.score);
    const current = queue.shift()!;

    if (checkWin(current.board)) {
      return { moves: current.moves, path: current.path };
    }

    const boardKey = current.board.map((row, r) => 
      row.map((tile, c) => `${r},${c}:${tile.isKing ? 'K' : tile.type}`).join('|')
    ).join(';');
    const stateKey = `${current.pos.row},${current.pos.col},${current.ability}:${boardKey}`;
    
    if (visited.has(stateKey)) continue;
    visited.add(stateKey);

    const validMoves = getValidMoves(current.board, current.pos, current.ability);

    for (const nextPos of validMoves) {
      const { newBoard, newAbility } = executeMove(
        current.board,
        current.pos,
        nextPos,
        current.ability
      );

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

      if (queue.length > 1000) {
        queue.sort((a, b) => a.score - b.score);
        queue.splice(500);
      }
    }
  }

  return null;
}

// ============================================================================
// TWO-PLAYER MODE LOGIC
// ============================================================================

export type Player = 1 | 2;
export type TwoPlayerGameMode = 'casual' | 'conquest' | 'hardcore' | 'maze';

export interface TwoPlayerGameState {
  board: BoardState;
  player1Pos: Position;
  player2Pos: Position;
  player1Ability: PieceType;
  player2Ability: PieceType;
  currentPlayer: Player;
  player1Moves: number;
  player2Moves: number;
  player1Converted: Set<string>;
  player2Converted: Set<string>;
  gameMode: TwoPlayerGameMode;
  walls?: Set<string>;
  winner?: Player | null;
}

/**
 * Generate a symmetric board for two-player mode
 */
export function generateSymmetricBoard(size: number = 8): BoardState {
  const board: BoardState = [];
  const pieceTypes: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];

  for (let r = 0; r < size; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < size; c++) {
      row.push({ row: r, col: c, type: 'K', isKing: false });
    }
    board.push(row);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r === 0 && c === 0) || (r === size - 1 && c === size - 1)) {
        continue;
      }

      if (r <= c) {
        const hash = (r * 13 + c * 17) % 5;
        let piece = pieceTypes[hash];

        if ((r === 0 || r === size - 1) && piece === 'P') {
          piece = 'R';
        }
        if ((c === 0 || c === size - 1) && piece === 'P') {
          piece = 'B';
        }

        board[r][c].type = piece;

        if (r !== c) {
          board[c][r].type = piece;
        }
      }
    }
  }

  board[0][0] = { row: 0, col: 0, type: 'K', isKing: false };
  board[size - 1][size - 1] = { row: size - 1, col: size - 1, type: 'K', isKing: false };

  return board;
}

/**
 * Check if move is valid for a specific player (handles pawn direction)
 */
export function isValidMoveForPlayer(
  from: Position, 
  to: Position, 
  ability: PieceType, 
  player: Player
): boolean {
  if (ability !== 'P') {
    return isValidMove(from, to, ability);
  }

  const dr = to.row - from.row;
  const dc = Math.abs(to.col - from.col);

  if (player === 1) {
    return dr === -1 && dc <= 1;
  } else {
    return dr === 1 && dc <= 1;
  }
}

/**
 * Get valid moves for a player in two-player mode
 */
export function getTwoPlayerValidMoves(
  board: BoardState,
  pos: Position,
  ability: PieceType,
  player: Player,
  walls?: Set<string>
): Position[] {
  const moves: Position[] = [];
  const size = board.length;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const target = { row: r, col: c };
      if (isValidMoveForPlayer(pos, target, ability, player)) {
        if (walls && walls.size > 0) {
          const pathBlocked = isPathBlockedByWalls(pos, target, ability, walls);
          if (!pathBlocked) {
            moves.push(target);
          }
        } else {
          moves.push(target);
        }
      }
    }
  }
  return moves;
}

/**
 * Create wall key for consistent lookup
 */
export function createWallKey(pos1: Position, pos2: Position): string {
  const key1 = `${pos1.row},${pos1.col}`;
  const key2 = `${pos2.row},${pos2.col}`;
  return key1 < key2 ? `${key1}|${key2}` : `${key2}|${key1}`;
}

/**
 * Check if walls block a path
 */
export function isPathBlockedByWalls(
  from: Position, 
  to: Position, 
  ability: PieceType, 
  walls: Set<string>
): boolean {
  if (ability === 'N') {
    return false;
  }

  const path = getPath(from, to, ability);
  
  if (path.length > 0 && walls.has(createWallKey(from, path[0]))) {
    return true;
  }
  
  for (let i = 0; i < path.length - 1; i++) {
    if (walls.has(createWallKey(path[i], path[i + 1]))) {
      return true;
    }
  }
  
  return false;
}

/**
 * Initialize two-player game state
 */
export function createTwoPlayerGame(mode: TwoPlayerGameMode, gridSize: number = 8): TwoPlayerGameState {
  const board = generateSymmetricBoard(gridSize);
  
  const state: TwoPlayerGameState = {
    board,
    player1Pos: { row: gridSize - 1, col: gridSize - 1 },
    player2Pos: { row: 0, col: 0 },
    player1Ability: 'K',
    player2Ability: 'K',
    currentPlayer: 1,
    player1Moves: 0,
    player2Moves: 0,
    player1Converted: new Set([`${gridSize - 1},${gridSize - 1}`]),
    player2Converted: new Set(['0,0']),
    gameMode: mode,
    winner: null
  };
  
  if (mode === 'maze') {
    state.walls = new Set<string>();
  }
  
  return state;
}

/**
 * Check two-player win conditions
 */
export function checkTwoPlayerWin(state: TwoPlayerGameState): Player | null {
  const totalTiles = state.board.length * state.board.length;
  const majorityNeeded = Math.ceil(totalTiles / 2);

  if (state.player1Converted.size >= majorityNeeded) {
    return 1;
  }
  if (state.player2Converted.size >= majorityNeeded) {
    return 2;
  }

  if (state.gameMode === 'hardcore') {
    const p1Key = `${state.player1Pos.row},${state.player1Pos.col}`;
    const p2Key = `${state.player2Pos.row},${state.player2Pos.col}`;
    
    if (p1Key === `${state.player2Pos.row},${state.player2Pos.col}`) {
      return state.currentPlayer;
    }
  }

  return null;
}
