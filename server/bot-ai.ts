
import { BoardState, Position, PieceType, isValidMove, getPath } from '../client/src/lib/chess-logic';

export interface BotMove {
  from: Position;
  to: Position;
}

export class BotAI {
  private difficulty: string;
  private thinkTimeMs: number;

  constructor(difficulty: string = 'Medium') {
    this.difficulty = difficulty;
    this.thinkTimeMs = this.getThinkTime(difficulty);
  }

  private getThinkTime(difficulty: string): number {
    const times = {
      'Easy': 500,
      'Medium': 1000,
      'Hard': 1500,
      'Expert': 2000
    };
    return times[difficulty as keyof typeof times] || 1000;
  }

  async calculateMove(
    board: BoardState,
    currentPos: Position,
    currentAbility: PieceType,
    opponentPos: Position,
    player: 1 | 2,
    gridSize: number,
    opponentConverted: Set<string>,
    ownConverted: Set<string>
  ): Promise<Position> {
    // Simulate "thinking" time
    await new Promise(resolve => setTimeout(resolve, this.thinkTimeMs));

    const validMoves = this.getValidMoves(board, currentPos, currentAbility, player, gridSize);
    
    if (validMoves.length === 0) {
      return currentPos; // No valid moves
    }

    // Choose move based on difficulty
    switch (this.difficulty) {
      case 'Easy':
        return this.makeRandomMove(validMoves);
      case 'Medium':
        return this.makeMediumMove(validMoves, opponentPos, opponentConverted, ownConverted);
      case 'Hard':
        return this.makeHardMove(validMoves, board, currentPos, opponentPos, opponentConverted, ownConverted);
      case 'Expert':
        return this.makeExpertMove(validMoves, board, currentPos, currentAbility, opponentPos, opponentConverted, ownConverted);
      default:
        return this.makeRandomMove(validMoves);
    }
  }

  private getValidMoves(
    board: BoardState,
    pos: Position,
    ability: PieceType,
    player: 1 | 2,
    gridSize: number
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
    ownConverted: Set<string>
  ): Position {
    const scoredMoves = validMoves.map(move => ({
      move,
      score: this.scoreMove(move, board, currentPos, opponentPos, opponentConverted, ownConverted) +
             this.evaluateAbilityGain(board[move.row][move.col].type)
    }));

    scoredMoves.sort((a, b) => b.score - a.score);
    return scoredMoves[0].move;
  }

  private scoreMove(
    move: Position,
    board: BoardState,
    currentPos: Position,
    opponentPos: Position,
    opponentConverted: Set<string>,
    ownConverted: Set<string>
  ): number {
    let score = 0;
    const key = `${move.row},${move.col}`;

    // Capture opponent tiles (+10 points)
    if (opponentConverted.has(key)) {
      score += 10;
    }

    // Unclaimed tiles (+5 points)
    if (!opponentConverted.has(key) && !ownConverted.has(key)) {
      score += 5;
    }

    // Distance to opponent (closer is better, +0-3 points)
    const distToOpponent = Math.abs(move.row - opponentPos.row) + Math.abs(move.col - opponentPos.col);
    score += Math.max(0, 10 - distToOpponent);

    // Prefer center of board (+0-2 points)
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
