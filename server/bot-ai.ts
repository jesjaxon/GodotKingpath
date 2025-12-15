
import { BoardState, Position, PieceType, isValidMove, getPath } from '../client/src/lib/chess-logic';

export interface BotMove {
  from: Position;
  to: Position;
}

type GameMode = 'conquest' | 'hardcore' | 'casual';

export class BotAI {
  private difficulty: string;
  private thinkTimeMs: number;
  private rating: number;

  constructor(difficulty: string = 'Medium', rating: number = 500) {
    this.difficulty = difficulty;
    this.rating = rating;
    this.thinkTimeMs = this.getThinkTime(rating);
  }

  private getThinkTime(rating: number): number {
    // Higher rated bots think longer (more strategic)
    if (rating >= 1100) return 1500; // Expert level
    if (rating >= 800) return 1200; // Hard level
    if (rating >= 500) return 900;  // Medium level
    return 600; // Easy level
  }

  async calculateMove(
    board: BoardState,
    currentPos: Position,
    currentAbility: PieceType,
    opponentPos: Position,
    player: 1 | 2,
    gridSize: number,
    opponentConverted: Set<string>,
    ownConverted: Set<string>,
    gameMode: GameMode = 'conquest',
    opponentAbility?: PieceType
  ): Promise<Position> {
    // Simulate "thinking" time
    await new Promise(resolve => setTimeout(resolve, this.thinkTimeMs));

    let validMoves = this.getValidMoves(board, currentPos, currentAbility, player, gridSize, opponentPos, gameMode);
    
    if (validMoves.length === 0) {
      return currentPos; // No valid moves
    }

    // HARDCORE MODE: Advanced king protection and attack logic
    if (gameMode === 'hardcore') {
      // First, check if we can capture opponent's king
      const kingCaptureMoves = validMoves.filter(move => {
        // Check direct king position
        if (move.row === opponentPos.row && move.col === opponentPos.col) return true;
        
        // Check if path crosses king
        const path = getPath(currentPos, move, currentAbility);
        return path.some(pos => pos.row === opponentPos.row && pos.col === opponentPos.col);
      });

      if (kingCaptureMoves.length > 0) {
        console.log('🤖 Bot found king capture opportunity in hardcore mode!');
        // Always take king capture in hardcore mode
        return kingCaptureMoves[0];
      }

      // Second, filter out moves that would put our king in danger
      if (opponentAbility) {
        validMoves = validMoves.filter(move => {
          // Simulate this move and check if opponent can capture our king next turn
          const opponentMoves = this.getValidMoves(board, opponentPos, opponentAbility, player === 1 ? 2 : 1, gridSize, move, gameMode);
          
          // Check if any opponent move can capture our king after we move
          for (const oppMove of opponentMoves) {
            // Check direct capture
            if (oppMove.row === move.row && oppMove.col === move.col) {
              console.log(`🛡️ Bot avoiding move to (${move.row},${move.col}) - opponent can capture king directly`);
              return false;
            }
            
            // Check if opponent's path would cross our new king position
            const oppPath = getPath(opponentPos, oppMove, opponentAbility);
            if (oppPath.some(pos => pos.row === move.row && pos.col === move.col)) {
              console.log(`🛡️ Bot avoiding move to (${move.row},${move.col}) - opponent path would capture king`);
              return false;
            }
          }
          return true;
        });

        // If all moves are dangerous, pick the least dangerous one
        if (validMoves.length === 0) {
          console.log('⚠️ All moves are dangerous! Picking move farthest from opponent');
          validMoves = this.getValidMoves(board, currentPos, currentAbility, player, gridSize, opponentPos, gameMode);
          // Pick move that maximizes distance from opponent
          validMoves.sort((a, b) => {
            const distA = Math.abs(a.row - opponentPos.row) + Math.abs(a.col - opponentPos.col);
            const distB = Math.abs(b.row - opponentPos.row) + Math.abs(b.col - opponentPos.col);
            return distB - distA;
          });
          return validMoves[0];
        }
      }
    }

    // Choose move based on rating/difficulty
    if (this.rating >= 1600) {
      return this.makeStockfishLevelMove(validMoves, board, currentPos, currentAbility, opponentPos, opponentConverted, ownConverted, gameMode);
    } else if (this.rating >= 1200) {
      return this.makeExpertMove(validMoves, board, currentPos, currentAbility, opponentPos, opponentConverted, ownConverted, gameMode);
    } else if (this.rating >= 800) {
      return this.makeHardMove(validMoves, board, currentPos, opponentPos, opponentConverted, ownConverted, gameMode);
    } else if (this.rating >= 400) {
      return this.makeMediumMove(validMoves, opponentPos, opponentConverted, ownConverted);
    } else {
      return this.makeRandomMove(validMoves);
    }
  }

  private getValidMoves(
    board: BoardState,
    pos: Position,
    ability: PieceType,
    player: 1 | 2,
    gridSize: number,
    opponentPos?: Position,
    gameMode: GameMode = 'conquest'
  ): Position[] {
    const moves: Position[] = [];
    const size = board.length;

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (this.isValidMoveForPlayer(pos, { row: r, col: c }, ability, player, gridSize)) {
          moves.push({ row: r, col: c });
        }
      }
    }

    // HARDCORE MODE: Add opponent king position if reachable via path
    if (gameMode === 'hardcore' && opponentPos) {
      for (const move of moves) {
        const path = getPath(pos, move, ability);
        for (const pathPos of path) {
          if (pathPos.row === opponentPos.row && pathPos.col === opponentPos.col) {
            // King is in path - add king position as valid move
            if (!moves.some(m => m.row === opponentPos.row && m.col === opponentPos.col)) {
              moves.push(opponentPos);
            }
            break;
          }
        }
      }
    }

    return moves;
  }

  private isValidMoveForPlayer(from: Position, to: Position, ability: PieceType, player: 1 | 2, gridSize: number): boolean {
    if (ability !== 'P') {
      return isValidMove(from, to, ability);
    }

    const dr = to.row - from.row;
    const dc = Math.abs(to.col - from.col);

    if (player === 1) {
      return dr === 1 && dc <= 1;
    } else {
      return dr === -1 && dc <= 1;
    }
  }

  private makeRandomMove(validMoves: Position[]): Position {
    return validMoves[Math.floor(Math.random() * validMoves.length)];
  }

  private makeMediumMove(
    validMoves: Position[],
    opponentPos: Position,
    opponentConverted: Set<string>,
    ownConverted: Set<string>
  ): Position {
    // Prefer moves that capture opponent tiles
    const capturingMoves = validMoves.filter(move => {
      const key = `${move.row},${move.col}`;
      return opponentConverted.has(key);
    });

    if (capturingMoves.length > 0) {
      return capturingMoves[Math.floor(Math.random() * capturingMoves.length)];
    }

    // Otherwise prefer unclaimed tiles
    const unclaimedMoves = validMoves.filter(move => {
      const key = `${move.row},${move.col}`;
      return !opponentConverted.has(key) && !ownConverted.has(key);
    });

    if (unclaimedMoves.length > 0) {
      return unclaimedMoves[Math.floor(Math.random() * unclaimedMoves.length)];
    }

    return this.makeRandomMove(validMoves);
  }

  private makeHardMove(
    validMoves: Position[],
    board: BoardState,
    currentPos: Position,
    opponentPos: Position,
    opponentConverted: Set<string>,
    ownConverted: Set<string>
  ): Position {
    // Score each move
    const scoredMoves = validMoves.map(move => ({
      move,
      score: this.scoreMove(move, board, currentPos, opponentPos, opponentConverted, ownConverted)
    }));

    // Sort by score
    scoredMoves.sort((a, b) => b.score - a.score);

    // Pick from top 3 moves randomly
    const topMoves = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
    const chosen = topMoves[Math.floor(Math.random() * topMoves.length)];
    return chosen.move;
  }

  private makeExpertMove(
    validMoves: Position[],
    board: BoardState,
    currentPos: Position,
    currentAbility: PieceType,
    opponentPos: Position,
    opponentConverted: Set<string>,
    ownConverted: Set<string>,
    gameMode: GameMode
  ): Position {
    const scoredMoves = validMoves.map(move => ({
      move,
      score: this.scoreMove(move, board, currentPos, opponentPos, opponentConverted, ownConverted, gameMode) +
             this.evaluateAbilityGain(board[move.row][move.col].type) +
             this.evaluatePositionalAdvantage(move, board, opponentPos)
    }));

    scoredMoves.sort((a, b) => b.score - a.score);
    return scoredMoves[0].move;
  }

  private makeStockfishLevelMove(
    validMoves: Position[],
    board: BoardState,
    currentPos: Position,
    currentAbility: PieceType,
    opponentPos: Position,
    opponentConverted: Set<string>,
    ownConverted: Set<string>,
    gameMode: GameMode
  ): Position {
    // Stockfish-level: Multi-depth analysis with tactical patterns
    const scoredMoves = validMoves.map(move => {
      let score = 0;
      
      // Base tactical score
      score += this.scoreMove(move, board, currentPos, opponentPos, opponentConverted, ownConverted, gameMode) * 2;
      
      // Ability gain
      score += this.evaluateAbilityGain(board[move.row][move.col].type) * 1.5;
      
      // Positional advantage
      score += this.evaluatePositionalAdvantage(move, board, opponentPos) * 2;
      
      // Path efficiency - maximize tiles converted per move
      const path = getPath(currentPos, move, currentAbility);
      score += path.length * 3;
      
      // Tempo - aggressive play to limit opponent options
      const distToOpponent = Math.abs(move.row - opponentPos.row) + Math.abs(move.col - opponentPos.col);
      score += Math.max(0, 15 - distToOpponent * 1.5);
      
      // Control key squares (center and corners)
      const centerRow = board.length / 2;
      const centerCol = board[0].length / 2;
      const isCorner = (move.row === 0 || move.row === board.length - 1) && 
                       (move.col === 0 || move.col === board[0].length - 1);
      const isCenterArea = Math.abs(move.row - centerRow) <= 2 && Math.abs(move.col - centerCol) <= 2;
      
      if (isCorner && !ownConverted.has(`${move.row},${move.col}`)) score += 8;
      if (isCenterArea) score += 5;
      
      // Tactical pattern: Fork (move that threatens multiple opponent tiles)
      let threatenedTiles = 0;
      const nextMoves = this.getValidMoves(board, move, board[move.row][move.col].type, 2, board.length);
      for (const nextMove of nextMoves) {
        const key = `${nextMove.row},${nextMove.col}`;
        if (opponentConverted.has(key)) threatenedTiles++;
      }
      score += threatenedTiles * 4;
      
      return { move, score };
    });

    scoredMoves.sort((a, b) => b.score - a.score);
    
    // Small randomness even at stockfish level (top 3 moves)
    const topMoves = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
    return topMoves[Math.floor(Math.random() * topMoves.length)].move;
  }

  private evaluatePositionalAdvantage(move: Position, board: BoardState, opponentPos: Position): number {
    let score = 0;
    const size = board.length;
    
    // Control of files and ranks
    let fileControl = 0;
    let rankControl = 0;
    for (let i = 0; i < size; i++) {
      if (i === move.row) rankControl++;
      if (i === move.col) fileControl++;
    }
    score += (fileControl + rankControl) * 0.5;
    
    // Outpost positions (advanced squares safe from opponent)
    const isOutpost = move.row < size / 2 && move.col > 1 && move.col < size - 2;
    if (isOutpost) score += 6;
    
    return score;
  }

  private scoreMove(
    move: Position,
    board: BoardState,
    currentPos: Position,
    opponentPos: Position,
    opponentConverted: Set<string>,
    ownConverted: Set<string>,
    gameMode: GameMode = 'conquest'
  ): number {
    let score = 0;
    const key = `${move.row},${move.col}`;

    // HARDCORE MODE: Heavily prioritize moves toward opponent king
    if (gameMode === 'hardcore') {
      const distToKing = Math.abs(move.row - opponentPos.row) + Math.abs(move.col - opponentPos.col);
      score += Math.max(0, 25 - distToKing * 2); // Strong king-hunting behavior
    }

    // Capture opponent tiles (+10 points)
    if (opponentConverted.has(key)) {
      score += 10;
    }

    // Unclaimed tiles (+5 points)
    if (!opponentConverted.has(key) && !ownConverted.has(key)) {
      score += 5;
    }

    // Distance to opponent (closer is better)
    const distToOpponent = Math.abs(move.row - opponentPos.row) + Math.abs(move.col - opponentPos.col);
    score += Math.max(0, 10 - distToOpponent);

    // Prefer center of board
    const centerRow = board.length / 2;
    const centerCol = board[0].length / 2;
    const distToCenter = Math.abs(move.row - centerRow) + Math.abs(move.col - centerCol);
    score += Math.max(0, 5 - distToCenter);

    return score;
  }

  private evaluateAbilityGain(pieceType: PieceType): number {
    const values = {
      'Q': 5,  // Queen is best
      'R': 4,  // Rook is strong
      'B': 3,  // Bishop is good
      'N': 3,  // Knight is good
      'P': 1,  // Pawn is okay
      'K': 0   // King resets ability
    };
    return values[pieceType] || 0;
  }
}
