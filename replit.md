# King's Path & Chess Labyrinth - Complete Game Documentation

## Overview

This project contains two distinct chess-inspired puzzle/strategy games:

1. **King's Path** - A tile-conversion puzzle game (solo and two-player modes)
2. **Chess Labyrinth** - A hidden-runner maze escape game (classic and runner modes)

Both games are built with React/TypeScript frontend and Express backend. The core game logic is extracted into engine-agnostic modules for easy porting to game engines like Godot.

## Game Modes Summary

| Game | Mode | Players | Description |
|------|------|---------|-------------|
| King's Path | Solo/Daily | 1 | Convert all tiles on board by moving king |
| King's Path | Two Player | 2 | Race to control majority of tiles |
| Chess Labyrinth | Classic | 2 | Each player has secret runner, race to escape |
| Chess Labyrinth | Runner | 2 | White escapes, Black chases |

## Core Game Logic (For Porting)

### Primary Files for Godot Cloning

These files contain pure game logic with NO React/UI dependencies:

```
client/src/lib/
├── game-core.ts       # King's Path: all game rules, board generation, solver
├── labyrinth-logic.ts # Chess Labyrinth: movement, visibility, win conditions
└── chess-logic.ts     # Original King's Path logic (game-core.ts is cleaner extract)
```

### Documentation

```
GAME_RULES.md          # Complete ruleset documentation for all game modes
```

## Architecture

### Frontend (client/)

**Framework:** React 18 with TypeScript, Vite build tool

**Routing (wouter):**
| Route | Component | Description |
|-------|-----------|-------------|
| `/` | Home | Main menu |
| `/puzzle` | Puzzle | King's Path daily/practice (8x8 default) |
| `/two-player` | TwoPlayer | King's Path two-player mode |
| `/chess-labyrinth` | ChessLabyrinth | Labyrinth Classic & Runner modes |
| `/game-mode-4x4` | GameMode4x4 | King's Path 4x4 daily challenges |
| `/game-mode-6x6` | GameMode6x6 | King's Path 6x6 daily challenges |
| `/puzzle-creator` | PuzzleCreator | Create custom 8x8 puzzles |
| `/puzzle-creator-4x4` | PuzzleCreator4x4 | Create custom 4x4 puzzles |
| `/puzzle-creator-6x6` | PuzzleCreator6x6 | Create custom 6x6 puzzles |

**UI Libraries:**
- Shadcn/ui + Radix UI primitives
- TailwindCSS v4 with custom royal dark theme
- Framer Motion for animations
- Canvas Confetti for celebrations

**Fonts:**
- Inter (sans-serif body text)
- Playfair Display (serif accents)
- Cinzel (display headings)

### Backend (server/)

**Framework:** Express.js with TypeScript

**Key Files:**
- `routes.ts` - API endpoints
- `storage.ts` - Database interface
- `game-rooms.ts` - WebSocket room management
- `matchmaking.ts` - Online matchmaking
- `bot-ai.ts` - AI opponent logic

**Database:** PostgreSQL via Drizzle ORM (Neon serverless)

### Shared (shared/)

- `schema.ts` - Drizzle schema definitions, Zod validators

## Game Logic Reference

### King's Path Core Functions (game-core.ts)

```typescript
// Board Generation
generateBoard(size: number): { board: BoardState; startPos: Position }
generateSymmetricBoard(size: number): BoardState  // For two-player

// Movement
isValidMove(from: Position, to: Position, ability: PieceType): boolean
getPath(from: Position, to: Position, ability: PieceType): Position[]
getValidMoves(board, pos, ability): Position[]

// State Management
executeMove(board, from, to, ability): { newBoard, newAbility, convertedCount }
checkWin(board: BoardState): boolean
applyMove(state: GameState, to: Position): GameState

// Solver (A* Search)
solveBoard(board, startPos): SolverResult | null

// Two-Player
isValidMoveForPlayer(from, to, ability, player): boolean
getTwoPlayerValidMoves(board, pos, ability, player, walls?): Position[]
createTwoPlayerGame(mode, gridSize): TwoPlayerGameState
checkTwoPlayerWin(state): Player | null
```

### Chess Labyrinth Core Functions (labyrinth-logic.ts)

```typescript
// Coordinate Conversion
squareToCoords(square: string): [rank, file]  // "a1" -> [0, 0]
coordsToSquare(rank, file): string            // [7, 4] -> "e8"

// Movement
getLegalMoves(piece, pieces, blockedOrth, blockedDiag): string[]

// Visibility (Fog of War)
computeVisibility(pieces, blockedOrth, blockedDiag, isRunnerMode): { W: Set, B: Set }

// Game State
createLabyrinthGame(mode: 'classic' | 'runner'): LabyrinthGameState
executeLabyrinthMove(state, pieceId, toSquare): LabyrinthGameState
passTurn(state): LabyrinthGameState
getActivePiece(state): LabyrinthPiece | null

// Bot AI
selectBotMove(state): string | null
```

## Data Types

### King's Path Types

```typescript
type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

interface Position { row: number; col: number; }

interface Tile {
  row: number;
  col: number;
  type: PieceType;
  isKing: boolean;  // Has been converted
}

type BoardState = Tile[][];

type TwoPlayerGameMode = 'casual' | 'conquest' | 'hardcore' | 'maze';
```

### Chess Labyrinth Types

```typescript
type LabyrinthPieceType = 'R' | 'N' | 'B' | 'Q';
type Owner = 'W' | 'B';
type GameMode = 'classic' | 'runner';

interface LabyrinthPiece {
  id: string;        // "W-R1", "B-Q1"
  owner: Owner;
  type: LabyrinthPieceType;
  square: string;    // "a1", "e8"
  captured: boolean;
}
```

## Piece Movement Rules

| Piece | Symbol | Movement |
|-------|--------|----------|
| King | ♔ | 1 step any direction |
| Queen | ♕ | Any steps horizontal/vertical/diagonal |
| Rook | ♖ | Any steps horizontal/vertical |
| Bishop | ♗ | Any steps diagonal |
| Knight | ♘ | L-shape (2+1), jumps pieces/walls |
| Pawn | ♙ | 1 step forward or diagonal-forward |

## Win Conditions

### King's Path Solo
- All tiles converted to King tiles

### King's Path Two-Player
- **Casual/Conquest:** First to 50%+ tiles
- **Hardcore:** Above + capture opponent's King

### Chess Labyrinth Classic
- Get your Runner to exit (White→e8, Black→e1)
- Capture opponent's Runner
- Capture all opponent pieces

### Chess Labyrinth Runner
- **White wins:** Rook reaches e8
- **Black wins:** Capture White's Rook

## Database Schema

### Tables
- `users` - Player accounts
- `player_profiles` - Player stats and ratings
- `game_attempts` - Game session history
- `levels` - Custom puzzle storage (per grid size)
- `daily_scores` - Leaderboard entries

## Development

### Running Locally
```bash
npm install
npm run dev
```

### Environment Variables
- `DATABASE_URL` - PostgreSQL connection (optional, uses in-memory if missing)
- `NODE_ENV` - development/production

### Build
```bash
npm run build
```

## Porting to Godot

### Recommended Structure
```
/game_core/
  /kings_path/
    board.gd          # BoardState, Tile
    movement.gd       # isValidMove, getPath, getValidMoves
    game_state.gd     # GameState, executeMove, checkWin
    solver.gd         # solveBoard (optional)
    two_player.gd     # TwoPlayerGameState, symmetric board
  /labyrinth/
    board.gd          # LabyrinthPiece, coordinates
    movement.gd       # getLegalMoves with wall checking
    visibility.gd     # computeVisibility (fog of war)
    game_state.gd     # LabyrinthGameState, executeMove
    bot_ai.gd         # selectBotMove
    walls.gd          # FIXED_LABYRINTH configuration
```

### Key Considerations
1. Convert TypeScript `Set<string>` to Godot `Dictionary` or `Array`
2. Replace `Position` objects with `Vector2i`
3. Use GDScript signals for state changes
4. Wall data stored as edge keys ("a1|a2" format)

## User Preferences

- Communication style: Simple, everyday language
- Avoid technical jargon when possible
