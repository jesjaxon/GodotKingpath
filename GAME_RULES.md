# King's Path & Chess Labyrinth - Complete Game Rules

This document contains the complete rulesets for all game modes, designed for easy porting to game engines like Godot.

---

## Table of Contents

1. [Core Concepts](#core-concepts)
2. [King's Path - Solo Mode](#kings-path---solo-mode)
3. [King's Path - Two Player Mode](#kings-path---two-player-mode)
4. [Chess Labyrinth - Classic Mode](#chess-labyrinth---classic-mode)
5. [Chess Labyrinth - Runner Mode](#chess-labyrinth---runner-mode)
6. [Piece Movement Reference](#piece-movement-reference)
7. [Board Setup Reference](#board-setup-reference)

---

## Core Concepts

### Chess Piece Movement

All games use standard chess piece movement with these rules:

| Piece  | Symbol | Movement |
|--------|--------|----------|
| King   | ♔/♚    | 1 step in any direction (8 directions) |
| Queen  | ♕/♛    | Any number of steps horizontally, vertically, or diagonally |
| Rook   | ♖/♜    | Any number of steps horizontally or vertically |
| Bishop | ♗/♝    | Any number of steps diagonally |
| Knight | ♘/♞    | L-shape: 2 steps in one direction + 1 step perpendicular (jumps over pieces) |
| Pawn   | ♙/♟    | 1 step forward or diagonally forward (direction depends on player) |

### Coordinate Systems

**King's Path (Grid-based):**
- Uses row/col indexing: `{row: 0, col: 0}` is top-left
- Grid sizes: 3x3, 4x4, 5x5, 6x6, 7x7, 8x8, 9x9

**Chess Labyrinth (Algebraic notation):**
- Uses chess notation: a1-h8
- Files: a-h (columns, left to right)
- Ranks: 1-8 (rows, bottom to top)
- Board is always 8x8

---

## King's Path - Solo Mode

### Overview
A single-player puzzle where you control a King piece that must convert all tiles on the board by moving across them.

### Board Setup

**Grid Sizes:** 3x3 to 9x9 (default: 6x6 for daily puzzles, 8x8 for practice)

**Initial State:**
- King starts at **bottom-left corner** (row: gridSize-1, col: 0)
- Starting tile is already converted (marked as "King tile")
- All other tiles contain chess pieces (R, B, Q, N, P) randomly placed
- Pieces are distributed using chain templates for solvability

**Piece Placement Rules:**
1. Pawns cannot be placed on the top row (row 0)
2. No three identical pieces in a row (horizontal, vertical, or diagonal)
3. Start position always contains King

### Gameplay Rules

**Turn Structure:**
1. Player views current position and current movement ability
2. Valid moves are highlighted based on current ability
3. Player selects a valid destination
4. Move is executed, tiles are converted

**Movement Ability Inheritance:**
- You start with King ability (1 step any direction)
- When you land on a tile, you inherit that tile's piece ability
- If you land on an already-converted tile, ability reverts to King

**Tile Conversion (Path Creation):**
- All tiles along the movement path are converted to "King tiles"
- **Exception:** Knight jumps only convert the destination tile (no path)
- Converted tiles show the King symbol (♔)

**Move Validation:**
```
isValidMove(from, to, ability):
  dr = abs(to.row - from.row)
  dc = abs(to.col - from.col)
  
  switch ability:
    King:   dr <= 1 AND dc <= 1 AND (dr > 0 OR dc > 0)
    Rook:   dr == 0 OR dc == 0 (not both zero)
    Bishop: dr == dc AND dr > 0
    Queen:  (dr == 0 OR dc == 0 OR dr == dc) AND (dr > 0 OR dc > 0)
    Knight: (dr == 2 AND dc == 1) OR (dr == 1 AND dc == 2)
    Pawn:   to.row == from.row - 1 AND dc <= 1
```

### Win Condition
- **Victory:** All tiles on the board are converted to King tiles
- Check: `board.every(row => row.every(tile => tile.isKing))`

### Daily Challenge Mode
- One unique puzzle per day (generated from date seed)
- Leaderboard tracks moves and completion time
- Players can only submit once per day

---

## King's Path - Two Player Mode

### Overview
Two players compete on a symmetric board. Each player starts in opposite corners and races to convert tiles or capture the opponent.

### Board Setup

**Grid Size:** 8x8 (fixed)

**Initial Positions:**
- **Player 1 (Blue):** Bottom-right corner (row: 7, col: 7)
- **Player 2 (Red):** Top-left corner (row: 0, col: 0)

**Board Generation (Symmetric):**
```
1. Initialize 8x8 grid with King at each position
2. Fill upper triangle (where row <= col) with pieces using hash:
   piece = pieceTypes[(row * 13 + col * 17) % 5]
   pieceTypes = ['R', 'B', 'Q', 'N', 'P']
3. Mirror to lower triangle: board[col][row] = board[row][col]
4. Pawns on edges replaced: top/bottom -> Rook, left/right -> Bishop
5. Set starting positions as King tiles
```

### Game Modes

#### Casual Mode
- Players take turns moving
- First to convert 50%+ of the board wins
- No elimination mechanic

#### Conquest Mode
- Players take turns moving
- Track tiles converted by each player separately
- Win by converting more tiles than opponent when board is full

#### Hardcore Mode (Default)
- All Conquest rules PLUS
- Can move onto opponent's position to capture them
- **Instant win** if you capture the opponent's King

#### Maze Mode
- All Conquest rules PLUS
- Walls can be placed between tiles to block movement
- Each turn has two phases:
  1. **Piece Phase:** Move your piece (required)
  2. **Wall Phase:** Optionally place one wall
- **Wall Placement Rules:**
  - Walls are placed on edges between orthogonally adjacent tiles
  - Maximum one wall placed per turn
  - Cannot place wall on an edge that already has a wall
  - No limit on total walls in the game
- **Wall Movement Blocking:**
  - Walls block Rook, Bishop, Queen movement through that edge
  - **Knights can jump over walls** (only check destination)
  - Pawns are blocked by walls on forward/diagonal edges

### Gameplay Rules

**Turn Order:**
1. Player 1 (Blue) moves first
2. Players alternate turns
3. Each turn: select valid move destination

**Pawn Direction (Player-Specific):**
```
Player 1 (Blue): Pawns move UP (decreasing row)
  - Valid: to.row == from.row - 1 AND dc <= 1
  
Player 2 (Red): Pawns move DOWN (increasing row)
  - Valid: to.row == from.row + 1 AND dc <= 1
```

**Tile Ownership:**
- When a player converts a tile, it's marked with their color
- Tiles can be re-converted by the other player

### Win Conditions

**Casual/Conquest:**
- First to convert majority of tiles (33+ out of 64)
- OR when no more moves possible: player with most tiles wins

**Hardcore:**
- All above conditions
- **OR** Capture opponent's King (move onto their position)

---

## Chess Labyrinth - Classic Mode

### Overview
A hidden-runner game where each player secretly designates one of their 5 pieces as their "Runner." Race to get your Runner to the escape square while capturing your opponent's Runner.

### Board Setup

**Grid:** 8x8 chess board (a1-h8)

**White Pieces (5 total):**
| Piece | ID    | Type   | Start Square |
|-------|-------|--------|--------------|
| 1     | W-R1  | Rook   | a1           |
| 2     | W-N1  | Knight | c2           |
| 3     | W-B1  | Bishop | d1           |
| 4     | W-Q1  | Queen  | g2           |
| 5     | W-R2  | Rook   | h1           |

**Black Pieces (5 total):**
| Piece | ID    | Type   | Start Square |
|-------|-------|--------|--------------|
| 1     | B-R1  | Rook   | a8           |
| 2     | B-N1  | Knight | c7           |
| 3     | B-B1  | Bishop | d8           |
| 4     | B-Q1  | Queen  | g7           |
| 5     | B-R2  | Rook   | h8           |

**Move Order:**
```
White: [W-R1, W-N1, W-B1, W-Q1, W-R2]
Black: [B-R1, B-N1, B-B1, B-Q1, B-R2]
```

### Wall/Labyrinth Configuration

**Blocked Orthogonal Edges (walls between adjacent squares):**
```
Horizontal barriers: a2-a3, b2-b3, c1-c2, d3-d4, e3-e4, f1-f2, g2-g3, h2-h3
                     a6-a7, b6-b7, c7-c8, d5-d6, e5-e6, f7-f8, g6-g7, h6-h7
Vertical barriers:   a4-b4, c4-d4, e4-f4, g4-h4
                     a5-b5, c5-d5, e5-f5, g5-h5
```

**Blocked Diagonal Edges:**
```
a2-b3, b1-c2, d3-e4, f1-g2, a6-b7, b7-c8, d5-e6, f7-g8
```

### Setup Phase

**Runner Selection Process (Classic Mode Only):**

1. **White Selects First:**
   - White player sees their 5 pieces
   - Clicks one piece to designate as their secret Runner
   - Selection is NOT revealed to opponent

2. **Device Pass (Local Play):**
   - Screen shows "Pass Device to Black"
   - 2-second delay before Black can select
   - Prevents accidental reveal

3. **Black Selects Runner:**
   - Black player sees their 5 pieces
   - Clicks one piece to designate as their secret Runner
   - Selection is NOT revealed to opponent

4. **Game Begins:**
   - Both players' runners are now set (stored in `runnerIdByPlayer`)
   - Runner marked with ⭐ is only visible to its owner
   - Opponent sees runner as a normal piece until game ends

**Runner Visibility Rules:**
- Your own runner: Always shows ⭐ marker
- Opponent's runner: No marker, appears as regular piece
- On capture: Runner identity is revealed (win condition triggered)
- On escape: Runner identity is revealed (win condition triggered)

### Gameplay Rules

**Turn Structure:**
1. Pieces activate in fixed rotation order
2. Active piece is highlighted (yellow ring)
3. Move active piece OR click "Pass" if no legal moves
4. After move, turn passes to opponent

**Movement Rules:**
- Standard chess movement for each piece type
- Walls block Rook/Queen/Bishop paths (orthogonal or diagonal)
- **Knights jump over walls** - only check landing square
- Can capture enemy pieces by landing on their square

**Wall Interaction for Diagonal Movement:**
- Check for diagonal wall directly blocking
- Also check if 2+ orthogonal walls form a diagonal barrier
- If wallCount >= 2 around the diagonal, movement blocked

**Fog of War:**
- You only see enemy pieces that your active piece can capture
- Hidden enemies are completely invisible
- Use positioning to reveal enemy locations

### Win Conditions

**White Wins:**
- White's Runner reaches **e8** (top exit)
- White captures Black's Runner
- All Black pieces are captured

**Black Wins:**
- Black's Runner reaches **e1** (bottom exit)
- Black captures White's Runner
- All White pieces are captured

**No Draw:** Game continues until one side wins

---

## Chess Labyrinth - Runner Mode

### Overview
Asymmetric variant: White has a single Rook (the Runner) trying to escape. Black has 4 pieces (Chasers) trying to capture the Runner.

### Board Setup

**Grid:** 8x8 chess board (a1-h8)

**White Pieces (1 Runner):**
| Piece | ID    | Type | Start Square |
|-------|-------|------|--------------|
| 1     | W-R1  | Rook | a1           |

**Black Pieces (4 Chasers):**
| Piece | ID    | Type   | Start Square |
|-------|-------|--------|--------------|
| 1     | B-R1  | Rook   | a8           |
| 2     | B-Q1  | Queen  | d8           |
| 3     | B-B1  | Bishop | f8           |
| 4     | B-N1  | Knight | h8           |

**Move Order:**
```
White: [W-R1]
Black: [B-R1, B-Q1, B-B1, B-N1]
```

### Differences from Classic Mode

1. **No Runner Selection Phase** - White's runner is always W-R1
2. **Black has no Runner** - Black wins only by capturing White
3. **Asymmetric Piece Count** - White: 1, Black: 4
4. **White's Goal:** Survive and reach e8
5. **Black's Goal:** Capture White's Rook before it escapes

### Win Conditions

**White Wins:**
- White's Rook reaches **e8**

**Black Wins:**
- Any Black piece captures White's Rook

---

## Piece Movement Reference

### Movement Validation Functions

```typescript
// Basic move validation (King's Path style)
function isValidMove(from: Position, to: Position, ability: PieceType): boolean {
  const dr = Math.abs(to.row - from.row);
  const dc = Math.abs(to.col - from.col);
  
  if (dr === 0 && dc === 0) return false;
  
  switch (ability) {
    case 'K': return dr <= 1 && dc <= 1;
    case 'R': return dr === 0 || dc === 0;
    case 'B': return dr === dc;
    case 'Q': return (dr === 0 || dc === 0) || (dr === dc);
    case 'N': return (dr === 2 && dc === 1) || (dr === 1 && dc === 2);
    case 'P': return to.row === from.row - 1 && dc <= 1;
  }
}

// Path calculation (tiles traversed during move)
function getPath(from: Position, to: Position, ability: PieceType): Position[] {
  if (ability === 'N') return [to]; // Knight jumps
  
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  
  const path = [];
  for (let i = 1; i <= steps; i++) {
    path.push({
      row: from.row + Math.round((dr / steps) * i),
      col: from.col + Math.round((dc / steps) * i)
    });
  }
  return path;
}
```

### Labyrinth Movement (with walls)

```typescript
// Check if wall blocks movement between adjacent squares
function isWallBlocking(blockedEdges: Set<string>, sq1: string, sq2: string): boolean {
  const key = sq1 < sq2 ? `${sq1}|${sq2}` : `${sq2}|${sq1}`;
  return blockedEdges.has(key);
}

// Get legal moves for labyrinth piece
function getLegalMoves(piece, allPieces, blockedOrth, blockedDiag): string[] {
  // Knights: L-shape, can jump walls
  // Rook/Queen: Straight lines, blocked by orthogonal walls
  // Bishop/Queen: Diagonals, blocked by diagonal walls or 2+ orthogonal walls
  // Cannot land on friendly pieces
  // Can capture enemy pieces
}
```

---

## Board Setup Reference

### King's Path Board Generation

```typescript
function generateBoard(size: number): BoardState {
  const startRow = size - 1;
  const startCol = 0;
  
  // 1. Initialize all tiles with King
  // 2. Apply chain template for piece variety
  // 3. Place pieces avoiding 3-in-a-row
  // 4. No pawns on top row
  // 5. Set start position as converted King tile
  // 6. Verify solvability with solver
}
```

### Two-Player Symmetric Board

```typescript
function generateSymmetricalBoard(size: number): BoardState {
  // 1. Fill upper triangle (row <= col) using hash
  // 2. Mirror to lower triangle
  // 3. Replace edge pawns (Rook/Bishop)
  // 4. Set corner starting positions
}
```

### Labyrinth Wall Configuration

```typescript
const FIXED_LABYRINTH = {
  blockedOrthEdges: [
    // Horizontal barriers (rank changes)
    {a: "a2", b: "a3"}, {a: "b2", b: "b3"}, ...
    // Vertical barriers (file changes)
    {a: "a4", b: "b4"}, {a: "c4", b: "d4"}, ...
  ],
  blockedDiagEdges: [
    {a: "a2", b: "b3"}, {a: "b1", b: "c2"}, ...
  ]
};
```

---

## Data Structures

### King's Path Types

```typescript
type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

interface Position {
  row: number;
  col: number;
}

interface Tile {
  row: number;
  col: number;
  type: PieceType;
  isKing: boolean; // Converted status
}

type BoardState = Tile[][];
```

### Labyrinth Types

```typescript
type LabyrinthPieceType = 'R' | 'N' | 'B' | 'Q';
type Owner = 'W' | 'B';

interface LabyrinthPiece {
  id: string;           // e.g., "W-R1", "B-Q1"
  owner: Owner;
  type: LabyrinthPieceType;
  square: string;       // Algebraic notation: "a1", "e8"
  captured: boolean;
}

interface LabyrinthGameState {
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
}
```

---

## Porting Notes for Godot

### Key Considerations

1. **Separate Logic from UI:** All game logic is pure TypeScript with no React dependencies
2. **State Immutability:** Original code creates new board states on each move (functional style)
3. **Coordinate Translation:** Convert Position objects to Godot Vector2i
4. **Set Operations:** Replace JavaScript Set with Godot Dictionary or Array
5. **BigInt for Solver:** The solver uses BigInt bitmasks - convert to Godot's int or use bit arrays

### Essential Functions to Port

**King's Path:**
- `generateBoard(size)` - Creates puzzle
- `isValidMove(from, to, ability)` - Move validation
- `getPath(from, to, ability)` - Path calculation
- `executeMove(board, from, to, ability)` - State transition
- `checkWin(board)` - Victory check
- `solveBoard(board, startPos)` - Optional: AI solver

**Labyrinth:**
- `getLegalMoves(piece, pieces, blockedOrth, blockedDiag)` - Legal moves
- `computeVisibility(pieces, blockedOrth, blockedDiag, isRunnerMode)` - Fog of war
- `findNextActivePieceIndex(pieces, moveOrder, currentIndex)` - Turn rotation
- Wall edge lookup using canonical key format

### Recommended Godot Architecture

```
/game_core/
  /kings_path/
    board.gd          # Board state management
    pieces.gd         # Piece types and symbols
    movement.gd       # Move validation and path calculation
    solver.gd         # Optional puzzle solver
  /labyrinth/
    labyrinth_board.gd
    labyrinth_pieces.gd
    walls.gd
    visibility.gd
    
/ui/
  /kings_path/
    game_board.tscn
    tile.tscn
  /labyrinth/
    labyrinth_board.tscn
    piece.tscn
```
