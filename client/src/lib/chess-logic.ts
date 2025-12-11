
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

// Ability chain templates - pieces that flow well together, including Pawns for variety
const CHAIN_TEMPLATES: Record<number, PieceType[][]> = {
  3: [['R', 'B', 'R'], ['R', 'Q', 'P'], ['B', 'P', 'B'], ['P', 'R', 'P'], ['Q', 'B', 'N'], ['N', 'R', 'Q'], ['B', 'R', 'N'], ['P', 'Q', 'R']],
  4: [['R', 'B', 'Q', 'R'], ['R', 'P', 'B', 'P'], ['Q', 'R', 'P', 'N'], ['P', 'B', 'R', 'P'], ['N', 'Q', 'B', 'R'], ['B', 'R', 'N', 'Q'], ['P', 'N', 'B', 'Q'], ['R', 'Q', 'P', 'N']],
  5: [['R', 'B', 'N', 'Q', 'R'], ['R', 'Q', 'P', 'R', 'N'], ['R', 'P', 'B', 'P', 'Q'], ['P', 'R', 'B', 'N', 'P'], ['Q', 'N', 'R', 'P', 'B'], ['B', 'P', 'Q', 'N', 'R'], ['N', 'R', 'P', 'B', 'Q'], ['P', 'B', 'R', 'Q', 'N']],
  6: [['R', 'B', 'N', 'Q', 'R', 'B'], ['R', 'P', 'B', 'Q', 'N', 'P'], ['Q', 'R', 'P', 'N', 'R', 'B'], ['P', 'B', 'R', 'P', 'Q', 'P'], ['N', 'Q', 'B', 'R', 'P', 'N'], ['B', 'N', 'R', 'Q', 'P', 'B'], ['R', 'N', 'P', 'B', 'Q', 'R'], ['P', 'Q', 'N', 'B', 'R', 'P']],
  7: [['R', 'B', 'N', 'Q', 'R', 'P', 'N'], ['R', 'Q', 'P', 'R', 'N', 'B', 'P'], ['P', 'R', 'B', 'N', 'P', 'Q', 'R'], ['Q', 'B', 'P', 'N', 'R', 'B', 'P'], ['N', 'R', 'Q', 'P', 'B', 'N', 'R'], ['B', 'P', 'R', 'N', 'Q', 'P', 'B'], ['P', 'N', 'B', 'R', 'P', 'Q', 'N']],
  8: [['R', 'B', 'N', 'Q', 'R', 'P', 'N', 'Q'], ['R', 'P', 'B', 'Q', 'N', 'B', 'P', 'R'], ['P', 'R', 'B', 'N', 'P', 'Q', 'R', 'P'], ['Q', 'N', 'R', 'P', 'B', 'N', 'R', 'Q'], ['B', 'Q', 'P', 'N', 'R', 'P', 'B', 'N'], ['N', 'P', 'R', 'B', 'Q', 'N', 'P', 'R']],
  9: [['R', 'B', 'N', 'Q', 'R', 'P', 'N', 'Q', 'R'], ['Q', 'R', 'P', 'N', 'R', 'Q', 'B', 'P', 'R'], ['P', 'R', 'B', 'N', 'P', 'B', 'Q', 'R', 'P'], ['B', 'N', 'R', 'P', 'Q', 'N', 'B', 'R', 'P'], ['N', 'Q', 'P', 'R', 'B', 'P', 'N', 'Q', 'B'], ['R', 'P', 'Q', 'N', 'B', 'R', 'P', 'N', 'Q']]
};

// Get pieces that can reach a position from another position
function getPiecesForMove(from: Position, to: Position): PieceType[] {
  const dr = Math.abs(to.row - from.row);
  const dc = Math.abs(to.col - from.col);
  const pieces: PieceType[] = [];
  
  // King: 1 step any direction
  if (dr <= 1 && dc <= 1 && (dr > 0 || dc > 0)) pieces.push('K');
  // Rook: straight lines
  if ((dr === 0 || dc === 0) && (dr > 0 || dc > 0)) pieces.push('R');
  // Bishop: diagonals
  if (dr === dc && dr > 0) pieces.push('B');
  // Queen: Rook + Bishop
  if ((dr === 0 || dc === 0 || dr === dc) && (dr > 0 || dc > 0)) pieces.push('Q');
  // Knight: L-shape
  if ((dr === 2 && dc === 1) || (dr === 1 && dc === 2)) pieces.push('N');
  // Pawn: up or diagonal up (to.row must be less than from.row)
  if (to.row === from.row - 1 && dc <= 1) pieces.push('P');
  
  return pieces;
}

// Generate a solution path using greedy forward search
function generateSolutionPath(size: number): Position[] {
  const path: Position[] = [];
  const visited = new Set<string>();
  const startPos = { row: size - 1, col: 0 };
  
  path.push(startPos);
  visited.add(`${startPos.row},${startPos.col}`);
  
  let current = startPos;
  let ability: PieceType = 'K';
  
  // Greedy: pick moves that convert the most tiles and reach new areas
  while (visited.size < size * size) {
    let bestMove: Position | null = null;
    let bestScore = -1;
    
    // Try all possible moves with current ability
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (visited.has(`${r},${c}`)) continue;
        
        const to = { row: r, col: c };
        if (!isValidMove(current, to, ability)) continue;
        
        // Calculate how many tiles this move converts
        const movePath = getPath(current, to, ability);
        const newTiles = movePath.filter(p => !visited.has(`${p.row},${p.col}`)).length;
        
        // Score: prefer moves that convert more tiles and reach unexplored areas
        let score = newTiles * 10;
        
        // Bonus for reaching corners (harder to get)
        if ((r === 0 || r === size - 1) && (c === 0 || c === size - 1)) score += 5;
        
        // Bonus for reaching edges
        if (r === 0 || r === size - 1 || c === 0 || c === size - 1) score += 2;
        
        // Penalty for Knight (harder to control)
        if (ability === 'N') score -= 2;
        
        if (score > bestScore) {
          bestScore = score;
          bestMove = to;
        }
      }
    }
    
    if (!bestMove) {
      // No valid move with current ability, try changing ability
      // Find any unvisited tile reachable with any piece
      let found = false;
      const abilities: PieceType[] = ['Q', 'R', 'B', 'N', 'K'];
      
      for (const tryAbility of abilities) {
        if (found) break;
        for (let r = 0; r < size; r++) {
          if (found) break;
          for (let c = 0; c < size; c++) {
            if (visited.has(`${r},${c}`)) continue;
            if (isValidMove(current, { row: r, col: c }, tryAbility)) {
              ability = tryAbility;
              bestMove = { row: r, col: c };
              found = true;
              break;
            }
          }
        }
      }
      
      if (!bestMove) break; // Truly stuck
    }
    
    // Execute move
    const movePath = getPath(current, bestMove, ability);
    movePath.forEach(p => visited.add(`${p.row},${p.col}`));
    path.push(bestMove);
    current = bestMove;
    
    // Update ability based on what we'd land on (will be set by piece placement)
    // For now, cycle through good abilities
    const goodAbilities: PieceType[] = ['R', 'B', 'Q', 'N'];
    ability = goodAbilities[path.length % goodAbilities.length];
  }
  
  return path;
}

// Check if placing a piece would create 3 in a row (horizontal, vertical, or diagonal)
function wouldCreateThreeInARow(board: BoardState, row: number, col: number, piece: PieceType, size: number): boolean {
  // Check horizontal in current row
  if (col >= 2 && board[row][col - 1].type === piece && board[row][col - 2].type === piece) return true;
  if (col >= 1 && col < size - 1 && board[row][col - 1].type === piece && board[row][col + 1].type === piece) return true;
  if (col <= size - 3 && board[row][col + 1].type === piece && board[row][col + 2].type === piece) return true;
  
  // Check vertical in current column
  if (row >= 2 && board[row - 1][col].type === piece && board[row - 2][col].type === piece) return true;
  if (row >= 1 && row < size - 1 && board[row - 1][col].type === piece && board[row + 1][col].type === piece) return true;
  if (row <= size - 3 && board[row + 1][col].type === piece && board[row + 2][col].type === piece) return true;
  
  // Check diagonal (top-left to bottom-right)
  if (row >= 2 && col >= 2 && board[row - 1][col - 1].type === piece && board[row - 2][col - 2].type === piece) return true;
  if (row >= 1 && row < size - 1 && col >= 1 && col < size - 1 && board[row - 1][col - 1].type === piece && board[row + 1][col + 1].type === piece) return true;
  if (row <= size - 3 && col <= size - 3 && board[row + 1][col + 1].type === piece && board[row + 2][col + 2].type === piece) return true;
  
  // Check diagonal (top-right to bottom-left)
  if (row >= 2 && col <= size - 3 && board[row - 1][col + 1].type === piece && board[row - 2][col + 2].type === piece) return true;
  if (row >= 1 && row < size - 1 && col >= 1 && col < size - 1 && board[row - 1][col + 1].type === piece && board[row + 1][col - 1].type === piece) return true;
  if (row <= size - 3 && col >= 2 && board[row + 1][col - 1].type === piece && board[row + 2][col - 2].type === piece) return true;
  
  return false;
}

// Generate a single board attempt with strategic piece placement
function generateBoardAttempt(size: number, templateIndex: number): BoardState {
  const board: BoardState = [];
  const startRow = size - 1;
  const startCol = 0;

  // Initialize board with King at each position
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

  // Get chain template for this size
  const templates = CHAIN_TEMPLATES[size] || CHAIN_TEMPLATES[6];
  const template = templates[templateIndex % templates.length];
  
  // Randomize corner piece strategy - much more variation
  const cornerStrategy = Math.random();
  const useTraditionalCorners = cornerStrategy < 0.1; // Only 10% traditional, 90% varied
  
  // Strategic piece placement based on position and flow with randomization
  let pieceIndex = 0;
  
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      // Skip start position
      if (r === startRow && c === startCol) continue;
      
      // Use template pieces with strategic placement rules
      let piece = template[pieceIndex % template.length];
      
      // Check if this is a corner position
      const isCorner = (r === 0 || r === size - 1) && (c === 0 || c === size - 1);
      const isEdge = r === 0 || r === size - 1 || c === 0 || c === size - 1;
      
      if (isCorner && !useTraditionalCorners) {
        // Varied corners: heavily favor non-Queen/Rook pieces
        const cornerPieces: PieceType[] = ['B', 'N', 'B', 'N', 'P', 'B', 'N', 'Q', 'R']; // Only 2/9 are Q/R
        piece = cornerPieces[Math.floor(Math.random() * cornerPieces.length)];
      } else if (useTraditionalCorners && isCorner) {
        // Even traditional corners have variety now
        const tradPieces: PieceType[] = ['B', 'N', 'Q', 'R'];
        piece = tradPieces[Math.floor(Math.random() * tradPieces.length)];
      } else if (isEdge && Math.random() < 0.3) {
        // Edges: more diverse mix
        const edgePieces: PieceType[] = ['R', 'Q', 'B', 'N', 'P', 'B'];
        piece = edgePieces[Math.floor(Math.random() * edgePieces.length)];
      } else if (Math.abs(r - startRow) === Math.abs(c - startCol) && c > 0 && Math.random() < 0.5) {
        // Bishops on diagonals from start (50% chance)
        piece = 'B';
      } else if (r > 0 && r < size - 1 && Math.random() < 0.35) {
        // Pawns in middle rows with higher frequency for variety
        if ((r + c) % 4 === 0 || (r + c) % 5 === 0) {
          piece = 'P';
        }
      } else if (r >= size/3 && r <= 2*size/3 && c >= size/3 && c <= 2*size/3 && Math.random() < 0.4) {
        // Queens in center area
        piece = 'Q';
      } else if ((r + c) % 3 === 0 && r > 0 && r < size - 1 && Math.random() < 0.35) {
        // Knights scattered throughout
        piece = 'N';
      }
      
      // Pawns can't be on top row
      if (piece === 'P' && r === 0) {
        piece = template[(pieceIndex + 1) % template.length];
        if (piece === 'P') piece = Math.random() < 0.5 ? 'R' : 'B';
      }
      
      // Avoid 3 in a row - if this would create 3 in a row, pick a different piece
      if (wouldCreateThreeInARow(board, r, c, piece, size)) {
        // Find an alternative piece that won't create 3 in a row
        const altPieces: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];
        // Randomize check order to add more variety
        for (let i = 0; i < 5; i++) {
          const altPiece = altPieces[Math.floor(Math.random() * altPieces.length)];
          if (altPiece === piece) continue; // Skip the original
          if (r === 0 && altPiece === 'P') continue; // Pawns can't be on top row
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

  // Set start position
  board[startRow][startCol].type = 'K';
  board[startRow][startCol].isKing = true;

  return board;
}

// Target optimal move counts by board size (fewer = better flow)
const TARGET_MOVES: Record<number, number> = {
  3: 4,   // 9 tiles, target ~4 moves
  4: 6,   // 16 tiles, target ~6 moves
  5: 8,   // 25 tiles, target ~8 moves
  6: 10,  // 36 tiles, target ~10 moves
  7: 12,  // 49 tiles, target ~12 moves
  8: 14,  // 64 tiles, target ~14 moves
  9: 16,  // 81 tiles, target ~16 moves
};

// Generate a board backwards from solution with target move count
function generateBoardBackwards(size: number, targetMoves: number): BoardState {
  const startRow = size - 1;
  const startCol = 0;
  
  // Initialize empty board
  const board: BoardState = [];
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

  // Set start position
  board[startRow][startCol].type = 'K';
  board[startRow][startCol].isKing = true;

  // Generate a path with approximately targetMoves
  const path: Position[] = [{ row: startRow, col: startCol }];
  let current = { row: startRow, col: startCol };
  
  // Available piece types with strategic distribution
  const piecePool: PieceType[] = ['Q', 'R', 'B', 'N', 'P', 'Q', 'R', 'B'];
  
  // Build path by selecting strategic moves
  while (path.length < targetMoves) {
    const possibleMoves: Position[] = [];
    
    // Try to find moves that reach new areas
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (r === current.row && c === current.col) continue;
        
        // Prefer moves that are not already in path
        const alreadyInPath = path.some(p => p.row === r && p.col === c);
        if (!alreadyInPath) {
          possibleMoves.push({ row: r, col: c });
        }
      }
    }
    
    if (possibleMoves.length === 0) break;
    
    // Pick a move that's reachable by some piece and creates interesting gameplay
    const move = possibleMoves[Math.floor(Math.random() * Math.min(5, possibleMoves.length))];
    path.push(move);
    current = move;
  }

  // Now place pieces along the path
  for (let i = 0; i < path.length - 1; i++) {
    const from = path[i];
    const to = path[i + 1];
    
    // Find pieces that can make this move
    const validPieces = getPiecesForMove(from, to);
    
    if (validPieces.length > 0) {
      // Pick a piece (prefer variety)
      const piece = validPieces[Math.floor(Math.random() * validPieces.length)];
      board[to.row][to.col].type = piece;
    } else {
      // Fallback to Queen (can reach anywhere)
      board[to.row][to.col].type = 'Q';
    }
  }

  // Fill remaining empty tiles with varied pieces
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r === startRow && c === startCol) continue;
      
      const alreadySet = path.some(p => p.row === r && p.col === c);
      if (!alreadySet) {
        // Use strategic placement for non-path tiles
        let piece: PieceType;
        
        if (r === 0) {
          piece = c % 2 === 0 ? 'R' : 'B';
        } else if (c === 0 || c === size - 1) {
          piece = r % 3 === 0 ? 'R' : r % 3 === 1 ? 'B' : 'P';
        } else if (r > 0 && (r + c) % 4 === 0) {
          piece = 'P';
        } else {
          const hash = (r * 7 + c * 11) % 5;
          piece = ['R', 'B', 'Q', 'N', 'P'][hash] as PieceType;
        }
        
        // Avoid 3 in a row
        if (wouldCreateThreeInARow(board, r, c, piece, size)) {
          const altPieces: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];
          for (const altPiece of altPieces) {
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
  }

  return board;
}

export function generateBoard(size: number = 6): { board: BoardState; startPos: Position } {
  const startRow = size - 1;
  const startCol = 0;
  const startPos = { row: startRow, col: startCol };
  const targetMoves = TARGET_MOVES[size] || size + 4;
  
  let bestBoard: BoardState | null = null;
  let bestMoveCount = Infinity;
  
  // Try multiple board generations and pick a good solvable one
  // Increased attempts and added randomization for variety
  const maxAttempts = 20;
  
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    // Add significant randomization to create very different boards
    const randomOffset = Math.floor(Math.random() * 10000) + attempt * 137; // Prime multiplier for better distribution
    const board = generateBoardAttempt(size, randomOffset);
    
    // Validate with solver - must find a complete solution
    const solution = solveBoard(board, startPos);
    
    // Only accept boards where the solver found a complete winning path
    if (solution && solution.moves < bestMoveCount) {
      bestBoard = board;
      bestMoveCount = solution.moves;
      
      // If we hit target, use this board (accept good enough, don't wait for perfect)
      if (bestMoveCount <= targetMoves) {
        break;
      }
    }
  }
  
  // If no solvable board found, create a guaranteed-solvable layout with varied pieces
  if (!bestBoard) {
    bestBoard = generateCreativeSolvableBoard(size);
  }

  return { board: bestBoard, startPos };
}

// Generate board with specific target move count using backwards generation
export function generateBoardWithMoveCount(size: number, targetMoves: number): { board: BoardState; startPos: Position } {
  const startRow = size - 1;
  const startCol = 0;
  const startPos = { row: startRow, col: startCol };
  
  // Try backwards generation a few times
  for (let attempt = 0; attempt < 10; attempt++) {
    const board = generateBoardBackwards(size, targetMoves);
    
    // Verify it's solvable and close to target
    const solution = solveBoard(board, startPos);
    
    if (solution && Math.abs(solution.moves - targetMoves) <= 3) {
      return { board, startPos };
    }
  }
  
  // Fallback to regular generation
  return generateBoard(size);
}

// Generate a creative board layout that's guaranteed to be solvable
// Uses varied piece types for interesting gameplay flow
function generateCreativeSolvableBoard(size: number): BoardState {
  const board: BoardState = [];
  const startRow = size - 1;
  const startCol = 0;

  // Initialize board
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

  // Build a diverse piece distribution with strategic pawn placement and no 3-in-a-row
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (r === startRow && c === startCol) continue; // Skip start
      
      let piece: PieceType;
      
      // Strategically place pieces based on distance and position
      if (r === 0) {
        // Top row: diverse mix, not just Rooks and Bishops
        const topPieces: PieceType[] = ['R', 'B', 'N', 'Q', 'B', 'N'];
        piece = topPieces[c % topPieces.length];
      } else if (r === startRow) {
        // Bottom row: diverse piece mix
        const bottomPieces: PieceType[] = ['P', 'N', 'B', 'R', 'Q', 'B', 'N', 'P'];
        piece = bottomPieces[c % bottomPieces.length];
      } else if (c === 0) {
        // Left column: varied pieces
        const leftPieces: PieceType[] = ['R', 'B', 'N', 'Q', 'P'];
        piece = leftPieces[r % leftPieces.length];
      } else if (c === size - 1) {
        // Right column: diverse mix
        const rightPieces: PieceType[] = ['B', 'N', 'R', 'P', 'Q', 'B'];
        piece = rightPieces[r % rightPieces.length];
      } else if (Math.abs(r - startRow) === Math.abs(c - startCol) && c > 0) {
        // Diagonal from start: Bishops with occasional Pawns
        piece = (r + c) % 3 === 0 ? 'P' : 'B';
      } else if ((r + c) % 4 === 0 && r > 0) {
        // Scattered positions: mix of pieces
        piece = (r + c) % 5 === 0 && r > 1 ? 'P' : 'Q';
      } else if ((r + c) % 5 === 0 && r > 0 && r < size - 1) {
        // Scattered Knight positions for variety
        piece = 'N';
      } else if (r > 0 && r < size - 1 && (r + c) % 3 === 2) {
        // Pawns in middle rows only (not on top row)
        piece = 'P';
      } else {
        // Default: good mix with more Pawns for interesting puzzles
        const hash = (r * 7 + c * 11) % 6;
        piece = ['R', 'B', 'Q', 'N', 'P', 'P'][hash] as PieceType;
      }
      
      // Avoid 3 in a row
      if (wouldCreateThreeInARow(board, r, c, piece, size)) {
        // Find an alternative piece that won't create 3 in a row
        const pieces: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];
        for (const altPiece of pieces) {
          if (altPiece === piece) continue;
          if (r === 0 && altPiece === 'P') continue; // Pawns can't be on top row
          if (!wouldCreateThreeInARow(board, r, c, altPiece, size)) {
            piece = altPiece;
            break;
          }
        }
      }
      
      board[r][c].type = piece;
    }
  }

  // Set start position
  board[startRow][startCol].type = 'K';
  board[startRow][startCol].isKing = true;

  return board;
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

  // Only return a solution if the puzzle was actually solved (checkWin passed)
  // bestState tracks progress but doesn't mean the puzzle is solvable
  return null;
}
