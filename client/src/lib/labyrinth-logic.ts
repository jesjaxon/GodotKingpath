/**
 * CHESS LABYRINTH - CORE GAME LOGIC
 * 
 * Engine-agnostic game rules for Chess Labyrinth.
 * Supports both Classic and Runner modes.
 * No UI dependencies - pure game state management.
 * 
 * Designed for easy porting to game engines like Godot.
 */

// ============================================================================
// TYPES
// ============================================================================

export type LabyrinthPieceType = 'R' | 'N' | 'B' | 'Q';
export type Owner = 'W' | 'B';
export type GameMode = 'classic' | 'runner';

export interface LabyrinthPiece {
  id: string;
  owner: Owner;
  type: LabyrinthPieceType;
  square: string;
  captured: boolean;
}

export interface LabyrinthGameState {
  pieces: LabyrinthPiece[];
  runnerIdByPlayer: { W: string; B: string };
  moveOrderByPlayer: { W: string[]; B: string[] };
  activeIndexByPlayer: { W: number; B: number };
  blockedOrthEdges: Set<string>;
  blockedDiagEdges: Set<string>;
  turn: Owner;
  visibleEnemyPieceIds: { W: Set<string>; B: Set<string> };
  winner: Owner | null;
  winReason: string;
  moveLog: string[];
  gameMode: GameMode;
}

export interface Edge {
  a: string;
  b: string;
}

// ============================================================================
// CONSTANTS
// ============================================================================

export const PIECE_SYMBOLS: Record<LabyrinthPieceType, string> = {
  R: '♜',
  N: '♞',
  B: '♝',
  Q: '♛',
};

/**
 * Fixed labyrinth wall configuration
 * These walls create the maze that pieces must navigate
 */
export const FIXED_LABYRINTH = {
  blockedOrthEdges: [
    { a: "a2", b: "a3" },
    { a: "b2", b: "b3" },
    { a: "c1", b: "c2" },
    { a: "d3", b: "d4" },
    { a: "e3", b: "e4" },
    { a: "f1", b: "f2" },
    { a: "g2", b: "g3" },
    { a: "h2", b: "h3" },
    { a: "a4", b: "b4" },
    { a: "c4", b: "d4" },
    { a: "e4", b: "f4" },
    { a: "g4", b: "h4" },
    { a: "a5", b: "b5" },
    { a: "c5", b: "d5" },
    { a: "e5", b: "f5" },
    { a: "g5", b: "h5" },
    { a: "a6", b: "a7" },
    { a: "b6", b: "b7" },
    { a: "c7", b: "c8" },
    { a: "d5", b: "d6" },
    { a: "e5", b: "e6" },
    { a: "f7", b: "f8" },
    { a: "g6", b: "g7" },
    { a: "h6", b: "h7" },
  ],
  blockedDiagEdges: [
    { a: "a2", b: "b3" },
    { a: "b1", b: "c2" },
    { a: "d3", b: "e4" },
    { a: "f1", b: "g2" },
    { a: "a6", b: "b7" },
    { a: "b7", b: "c8" },
    { a: "d5", b: "e6" },
    { a: "f7", b: "g8" },
  ],
};

/**
 * Classic mode starting pieces (5 per side)
 */
export const CLASSIC_MODE_PIECES: LabyrinthPiece[] = [
  { id: "W-R1", owner: "W", type: "R", square: "a1", captured: false },
  { id: "W-N1", owner: "W", type: "N", square: "c2", captured: false },
  { id: "W-B1", owner: "W", type: "B", square: "d1", captured: false },
  { id: "W-Q1", owner: "W", type: "Q", square: "g2", captured: false },
  { id: "W-R2", owner: "W", type: "R", square: "h1", captured: false },
  { id: "B-R1", owner: "B", type: "R", square: "a8", captured: false },
  { id: "B-N1", owner: "B", type: "N", square: "c7", captured: false },
  { id: "B-B1", owner: "B", type: "B", square: "d8", captured: false },
  { id: "B-Q1", owner: "B", type: "Q", square: "g7", captured: false },
  { id: "B-R2", owner: "B", type: "R", square: "h8", captured: false },
];

export const CLASSIC_MOVE_ORDER = {
  W: ["W-R1", "W-N1", "W-B1", "W-Q1", "W-R2"],
  B: ["B-R1", "B-N1", "B-B1", "B-Q1", "B-R2"],
};

/**
 * Runner mode starting pieces (1 White runner, 4 Black chasers)
 */
export const RUNNER_MODE_PIECES: LabyrinthPiece[] = [
  { id: "W-R1", owner: "W", type: "R", square: "a1", captured: false },
  { id: "B-R1", owner: "B", type: "R", square: "a8", captured: false },
  { id: "B-Q1", owner: "B", type: "Q", square: "d8", captured: false },
  { id: "B-B1", owner: "B", type: "B", square: "f8", captured: false },
  { id: "B-N1", owner: "B", type: "N", square: "h8", captured: false },
];

export const RUNNER_MOVE_ORDER = {
  W: ["W-R1"],
  B: ["B-R1", "B-Q1", "B-B1", "B-N1"],
};

// ============================================================================
// COORDINATE UTILITIES
// ============================================================================

/**
 * Convert algebraic notation to [rank, file] coordinates
 * a1 -> [0, 0], h8 -> [7, 7]
 */
export function squareToCoords(square: string): [number, number] {
  const file = square.charCodeAt(0) - 97; // a=0, h=7
  const rank = parseInt(square[1]) - 1;    // 1=0, 8=7
  return [rank, file];
}

/**
 * Convert [rank, file] coordinates to algebraic notation
 * [0, 0] -> a1, [7, 7] -> h8
 */
export function coordsToSquare(rank: number, file: number): string {
  return String.fromCharCode(97 + file) + (rank + 1);
}

/**
 * Create canonical edge key for consistent wall lookup
 */
export function canonicalEdgeKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Check if two squares are orthogonally adjacent
 */
export function isOrthAdjacent(sq1: string, sq2: string): boolean {
  const [r1, f1] = squareToCoords(sq1);
  const [r2, f2] = squareToCoords(sq2);
  return (
    (Math.abs(r1 - r2) === 1 && f1 === f2) ||
    (Math.abs(f1 - f2) === 1 && r1 === r2)
  );
}

/**
 * Check if two squares are diagonally adjacent
 */
export function isDiagAdjacent(sq1: string, sq2: string): boolean {
  const [r1, f1] = squareToCoords(sq1);
  const [r2, f2] = squareToCoords(sq2);
  return Math.abs(r1 - r2) === 1 && Math.abs(f1 - f2) === 1;
}

// ============================================================================
// MOVEMENT LOGIC
// ============================================================================

/**
 * Get all legal moves for a piece considering walls and other pieces
 */
export function getLegalMoves(
  piece: LabyrinthPiece,
  pieces: LabyrinthPiece[],
  blockedOrth: Set<string>,
  blockedDiag: Set<string>
): string[] {
  const moves: string[] = [];
  const [startRank, startFile] = squareToCoords(piece.square);
  
  // Build occupancy map
  const occupancy = new Map<string, LabyrinthPiece>();
  pieces.filter(p => !p.captured).forEach(p => occupancy.set(p.square, p));

  // Knight movement (L-shape, can jump walls)
  if (piece.type === "N") {
    const knightMoves = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, df] of knightMoves) {
      const r = startRank + dr;
      const f = startFile + df;
      if (r >= 0 && r < 8 && f >= 0 && f < 8) {
        const sq = coordsToSquare(r, f);
        const occ = occupancy.get(sq);
        if (!occ || occ.owner !== piece.owner) {
          moves.push(sq);
        }
      }
    }
    return moves;
  }

  // Rook and Queen orthogonal movement
  if (piece.type === "R" || piece.type === "Q") {
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, df] of dirs) {
      let r = startRank;
      let f = startFile;

      while (true) {
        const nextR = r + dr;
        const nextF = f + df;

        if (nextR < 0 || nextR >= 8 || nextF < 0 || nextF >= 8) break;

        const currentSq = coordsToSquare(r, f);
        const nextSq = coordsToSquare(nextR, nextF);

        // Check for orthogonal wall
        if (blockedOrth.has(canonicalEdgeKey(currentSq, nextSq))) break;

        const occ = occupancy.get(nextSq);
        if (occ) {
          if (occ.owner !== piece.owner) moves.push(nextSq);
          break;
        }
        moves.push(nextSq);

        r = nextR;
        f = nextF;
      }
    }
  }

  // Bishop and Queen diagonal movement
  if (piece.type === "B" || piece.type === "Q") {
    const dirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, df] of dirs) {
      let r = startRank;
      let f = startFile;

      while (true) {
        const nextR = r + dr;
        const nextF = f + df;

        if (nextR < 0 || nextR >= 8 || nextF < 0 || nextF >= 8) break;

        const currentSq = coordsToSquare(r, f);
        const nextSq = coordsToSquare(nextR, nextF);

        // Check for diagonal wall
        if (blockedDiag.has(canonicalEdgeKey(currentSq, nextSq))) break;

        // Check for orthogonal walls forming diagonal barrier
        const intermediateR = coordsToSquare(r, nextF);
        const intermediateF = coordsToSquare(nextR, f);

        let wallCount = 0;
        if (blockedOrth.has(canonicalEdgeKey(currentSq, intermediateR))) wallCount++;
        if (blockedOrth.has(canonicalEdgeKey(currentSq, intermediateF))) wallCount++;
        if (blockedOrth.has(canonicalEdgeKey(intermediateR, nextSq))) wallCount++;
        if (blockedOrth.has(canonicalEdgeKey(intermediateF, nextSq))) wallCount++;

        if (wallCount >= 2) break;

        const occ = occupancy.get(nextSq);
        if (occ) {
          if (occ.owner !== piece.owner) moves.push(nextSq);
          break;
        }
        moves.push(nextSq);

        r = nextR;
        f = nextF;
      }
    }
  }

  return moves;
}

// ============================================================================
// VISIBILITY (FOG OF WAR)
// ============================================================================

/**
 * Compute which enemy pieces each player can see
 * Based on capture threat - you see enemies your pieces could capture
 */
export function computeVisibility(
  pieces: LabyrinthPiece[],
  blockedOrth: Set<string>,
  blockedDiag: Set<string>,
  isRunnerMode: boolean = false
): { W: Set<string>; B: Set<string> } {
  const visibility = { W: new Set<string>(), B: new Set<string>() };

  for (const piece of pieces.filter(p => !p.captured)) {
    const legalMoves = getLegalMoves(piece, pieces, blockedOrth, blockedDiag);

    for (const enemyPiece of pieces.filter(
      p => !p.captured && p.owner !== piece.owner
    )) {
      if (legalMoves.includes(enemyPiece.square)) {
        visibility[piece.owner].add(enemyPiece.id);
      }
    }
  }

  // In Runner mode, apply stricter line-of-sight for White
  if (isRunnerMode) {
    const whiteRunner = pieces.find(p => p.owner === 'W' && !p.captured);

    if (whiteRunner) {
      const newWhiteVisibility = new Set<string>();

      for (const enemyPiece of pieces.filter(
        p => !p.captured && p.owner === 'B'
      )) {
        const [runnerRank, runnerFile] = squareToCoords(whiteRunner.square);
        const [enemyRank, enemyFile] = squareToCoords(enemyPiece.square);

        const dr = enemyRank - runnerRank;
        const df = enemyFile - runnerFile;

        // Check if in rook's line of sight (straight line)
        const isStraightLine = (dr === 0 || df === 0);

        if (isStraightLine) {
          let blocked = false;
          const steps = Math.max(Math.abs(dr), Math.abs(df));

          if (steps > 0) {
            const rStep = dr / steps;
            const fStep = df / steps;

            for (let i = 1; i < steps; i++) {
              const currentSquare = coordsToSquare(
                runnerRank + Math.round(rStep * i),
                runnerFile + Math.round(fStep * i)
              );
              const nextSquare = coordsToSquare(
                runnerRank + Math.round(rStep * (i + 1)),
                runnerFile + Math.round(fStep * (i + 1))
              );

              if (blockedOrth.has(canonicalEdgeKey(currentSquare, nextSquare))) {
                blocked = true;
                break;
              }
            }

            if (!blocked) {
              newWhiteVisibility.add(enemyPiece.id);
            }
          }
        }
      }

      visibility.W = newWhiteVisibility;
    }
  }

  return visibility;
}

// ============================================================================
// GAME STATE MANAGEMENT
// ============================================================================

/**
 * Create initial game state for specified mode
 */
export function createLabyrinthGame(mode: GameMode): LabyrinthGameState {
  const pieces = mode === 'runner' 
    ? RUNNER_MODE_PIECES.map(p => ({ ...p }))
    : CLASSIC_MODE_PIECES.map(p => ({ ...p }));
    
  const moveOrder = mode === 'runner' ? RUNNER_MOVE_ORDER : CLASSIC_MOVE_ORDER;

  const blockedOrth = new Set(
    FIXED_LABYRINTH.blockedOrthEdges.map(e => canonicalEdgeKey(e.a, e.b))
  );
  const blockedDiag = new Set(
    FIXED_LABYRINTH.blockedDiagEdges.map(e => canonicalEdgeKey(e.a, e.b))
  );

  // Set runners
  let whiteRunner: string;
  let blackRunner: string;

  if (mode === 'runner') {
    whiteRunner = "W-R1";
    blackRunner = "";
  } else {
    // In classic mode, runners are selected during setup
    whiteRunner = "";
    blackRunner = "";
  }

  const state: LabyrinthGameState = {
    pieces,
    runnerIdByPlayer: { W: whiteRunner, B: blackRunner },
    moveOrderByPlayer: { W: [...moveOrder.W], B: [...moveOrder.B] },
    activeIndexByPlayer: { W: 0, B: 0 },
    blockedOrthEdges: blockedOrth,
    blockedDiagEdges: blockedDiag,
    turn: "W",
    visibleEnemyPieceIds: { W: new Set(), B: new Set() },
    winner: null,
    winReason: "",
    moveLog: [],
    gameMode: mode,
  };

  // Compute initial visibility
  const visibility = computeVisibility(pieces, blockedOrth, blockedDiag, mode === 'runner');
  state.visibleEnemyPieceIds = visibility;

  return state;
}

/**
 * Set runner for a player (classic mode setup)
 */
export function setRunner(
  state: LabyrinthGameState, 
  player: Owner, 
  pieceId: string
): LabyrinthGameState {
  return {
    ...state,
    runnerIdByPlayer: {
      ...state.runnerIdByPlayer,
      [player]: pieceId
    }
  };
}

/**
 * Get the currently active piece for the current turn
 */
export function getActivePiece(state: LabyrinthGameState): LabyrinthPiece | null {
  const activeId = state.moveOrderByPlayer[state.turn][state.activeIndexByPlayer[state.turn]];
  return state.pieces.find(p => p.id === activeId && !p.captured) || null;
}

/**
 * Find next non-captured piece index in move order
 */
export function findNextActivePieceIndex(
  pieces: LabyrinthPiece[],
  moveOrder: string[],
  currentIndex: number
): number {
  const maxPieces = moveOrder.length;
  
  for (let i = 1; i <= maxPieces; i++) {
    const nextIndex = (currentIndex + i) % maxPieces;
    const pieceId = moveOrder[nextIndex];
    const piece = pieces.find(p => p.id === pieceId);
    if (piece && !piece.captured) {
      return nextIndex;
    }
  }
  
  return -1; // All pieces captured
}

/**
 * Execute a move and return the new game state
 */
export function executeLabyrinthMove(
  state: LabyrinthGameState,
  pieceId: string,
  toSquare: string
): LabyrinthGameState {
  const piece = state.pieces.find(p => p.id === pieceId);
  if (!piece || piece.captured) return state;

  // Validate move
  const legalMoves = getLegalMoves(
    piece,
    state.pieces,
    state.blockedOrthEdges,
    state.blockedDiagEdges
  );
  if (!legalMoves.includes(toSquare)) return state;

  // Create new pieces array
  const newPieces = state.pieces.map(p => {
    if (p.id === pieceId) {
      return { ...p, square: toSquare };
    }
    // Check for capture
    if (p.square === toSquare && p.owner !== piece.owner) {
      return { ...p, captured: true };
    }
    return { ...p };
  });

  // Check win conditions
  let winner: Owner | null = null;
  let winReason = "";

  // Check if runner was captured
  const capturedPiece = state.pieces.find(
    p => p.square === toSquare && p.owner !== piece.owner
  );
  
  if (capturedPiece) {
    if (capturedPiece.id === state.runnerIdByPlayer.W) {
      winner = "B";
      winReason = "Black captured White's Runner!";
    } else if (capturedPiece.id === state.runnerIdByPlayer.B) {
      winner = "W";
      winReason = "White captured Black's Runner!";
    }
  }

  // Check exit conditions
  if (!winner) {
    if (pieceId === state.runnerIdByPlayer.W && toSquare === "e8") {
      winner = "W";
      winReason = "White's Runner escaped to e8!";
    } else if (pieceId === state.runnerIdByPlayer.B && toSquare === "e1") {
      winner = "B";
      winReason = "Black's Runner escaped to e1!";
    }
  }

  // Check if all enemy pieces captured
  if (!winner) {
    const whiteAlive = newPieces.filter(p => p.owner === "W" && !p.captured).length;
    const blackAlive = newPieces.filter(p => p.owner === "B" && !p.captured).length;
    
    if (whiteAlive === 0) {
      winner = "B";
      winReason = "Black captured all White pieces!";
    } else if (blackAlive === 0) {
      winner = "W";
      winReason = "White captured all Black pieces!";
    }
  }

  // Update turn and active index
  const currentPlayer = state.turn;
  const nextPlayer: Owner = currentPlayer === "W" ? "B" : "W";
  
  const newActiveIndex = {
    W: currentPlayer === "W" 
      ? findNextActivePieceIndex(newPieces, state.moveOrderByPlayer.W, state.activeIndexByPlayer.W)
      : state.activeIndexByPlayer.W,
    B: currentPlayer === "B"
      ? findNextActivePieceIndex(newPieces, state.moveOrderByPlayer.B, state.activeIndexByPlayer.B)
      : state.activeIndexByPlayer.B
  };

  // Update visibility
  const visibility = computeVisibility(
    newPieces,
    state.blockedOrthEdges,
    state.blockedDiagEdges,
    state.gameMode === 'runner'
  );

  // Add to move log
  const moveNotation = `${PIECE_SYMBOLS[piece.type]}${piece.square}-${toSquare}`;
  const newMoveLog = [...state.moveLog, moveNotation];

  return {
    ...state,
    pieces: newPieces,
    activeIndexByPlayer: newActiveIndex,
    turn: nextPlayer,
    visibleEnemyPieceIds: visibility,
    winner,
    winReason,
    moveLog: newMoveLog
  };
}

/**
 * Pass turn (when no legal moves available)
 */
export function passTurn(state: LabyrinthGameState): LabyrinthGameState {
  const currentPlayer = state.turn;
  const nextPlayer: Owner = currentPlayer === "W" ? "B" : "W";
  
  const newActiveIndex = {
    ...state.activeIndexByPlayer,
    [currentPlayer]: findNextActivePieceIndex(
      state.pieces,
      state.moveOrderByPlayer[currentPlayer],
      state.activeIndexByPlayer[currentPlayer]
    )
  };

  return {
    ...state,
    activeIndexByPlayer: newActiveIndex,
    turn: nextPlayer
  };
}

// ============================================================================
// BOT AI
// ============================================================================

/**
 * Simple bot move selection
 * Prioritizes: capturing enemy runner > capturing any enemy > moving toward exit
 */
export function selectBotMove(
  state: LabyrinthGameState
): string | null {
  const activePiece = getActivePiece(state);
  if (!activePiece || activePiece.owner !== "B") return null;

  const legalMoves = getLegalMoves(
    activePiece,
    state.pieces,
    state.blockedOrthEdges,
    state.blockedDiagEdges
  );

  if (legalMoves.length === 0) return null;

  // Score each move
  const scoredMoves = legalMoves.map(square => {
    let score = 0;
    const targetPiece = state.pieces.find(p => p.square === square && !p.captured);

    // Prioritize capturing enemy pieces
    if (targetPiece && targetPiece.owner === "W") {
      score += 100;
      // Extra priority for capturing the runner
      if (targetPiece.id === state.runnerIdByPlayer.W) {
        score += 500;
      }
    }

    // In runner mode, prioritize moving toward e1 exit
    if (state.gameMode === 'runner' && activePiece.id === state.runnerIdByPlayer.B) {
      const [rank, file] = squareToCoords(square);
      const distanceToExit = Math.abs(rank - 0) + Math.abs(file - 4);
      score += (14 - distanceToExit) * 10;
    }

    return { square, score };
  });

  scoredMoves.sort((a, b) => b.score - a.score);

  // Pick from top 3 moves for variety
  const topMoves = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
  const chosenMove = topMoves[Math.floor(Math.random() * topMoves.length)];

  return chosenMove.square;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get piece by ID
 */
export function getPieceById(state: LabyrinthGameState, id: string): LabyrinthPiece | undefined {
  return state.pieces.find(p => p.id === id);
}

/**
 * Get all pieces for an owner
 */
export function getPiecesByOwner(state: LabyrinthGameState, owner: Owner): LabyrinthPiece[] {
  return state.pieces.filter(p => p.owner === owner && !p.captured);
}

/**
 * Check if a piece is the runner
 */
export function isRunner(state: LabyrinthGameState, pieceId: string): boolean {
  return pieceId === state.runnerIdByPlayer.W || pieceId === state.runnerIdByPlayer.B;
}

/**
 * Get the exit square for a player
 */
export function getExitSquare(player: Owner): string {
  return player === "W" ? "e8" : "e1";
}

/**
 * Check if piece is on exit square
 */
export function isOnExitSquare(piece: LabyrinthPiece): boolean {
  return (piece.owner === "W" && piece.square === "e8") ||
         (piece.owner === "B" && piece.square === "e1");
}

/**
 * Serialize game state for network transmission
 */
export function serializeGameState(state: LabyrinthGameState): string {
  return JSON.stringify({
    ...state,
    blockedOrthEdges: Array.from(state.blockedOrthEdges),
    blockedDiagEdges: Array.from(state.blockedDiagEdges),
    visibleEnemyPieceIds: {
      W: Array.from(state.visibleEnemyPieceIds.W),
      B: Array.from(state.visibleEnemyPieceIds.B)
    }
  });
}

/**
 * Deserialize game state from network transmission
 */
export function deserializeGameState(json: string): LabyrinthGameState {
  const data = JSON.parse(json);
  return {
    ...data,
    blockedOrthEdges: new Set(data.blockedOrthEdges),
    blockedDiagEdges: new Set(data.blockedDiagEdges),
    visibleEnemyPieceIds: {
      W: new Set(data.visibleEnemyPieceIds.W),
      B: new Set(data.visibleEnemyPieceIds.B)
    }
  };
}
