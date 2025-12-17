import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { 
  executeMove, 
  checkWin, 
  BoardState, 
  Position, 
  PieceType,
  isValidMove,
  getPath
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { RotateCcw, Trophy, ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';
import { ChessPiece } from '@/components/game/ChessPiece';

type Player = 1 | 2;
type GameMode = 'conquest' | 'casual' | 'hardcore';

interface GameState {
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
  gameMode: GameMode;
}

function generateSymmetricalBoard(size: number = 8): BoardState {
  const board: BoardState = [];
  const pieceTypes: PieceType[] = ['R', 'B', 'Q', 'N', 'P'];

  for (let r = 0; r < size; r++) {
    const row: any[] = [];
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

function isValidMoveForPlayer(from: Position, to: Position, ability: PieceType, player: Player, gridSize: number, gameState?: GameState, opponentPos?: Position): boolean {
  // In hardcore mode, allow moving to opponent's king position (instant win)
  if (gameState && opponentPos && gameState.gameMode === 'hardcore') {
    if (to.row === opponentPos.row && to.col === opponentPos.col) {
      // Check if the move would be valid to reach that position
      if (ability !== 'P') {
        return isValidMove(from, to, ability);
      }
      // For pawns, check direction
      const dr = to.row - from.row;
      const dc = Math.abs(to.col - from.col);
      if (player === 1) {
        return dr === 1 && dc <= 1;
      } else {
        return dr === -1 && dc <= 1;
      }
    }
  }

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

function getValidMovesForPlayer(
  board: BoardState,
  pos: Position,
  ability: PieceType,
  player: Player,
  gridSize: number,
  gameState?: GameState,
  opponentPos?: Position
): Position[] {
  const moves: Position[] = [];
  const size = board.length;

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isValidMoveForPlayer(pos, { row: r, col: c }, ability, player, gridSize, gameState, opponentPos)) {
        moves.push({ row: r, col: c });
      }
    }
  }
  return moves;
}

export default function BotGame() {
  const [, setLocation] = useLocation();
  const [gridSize, setBoardSize] = useState(8);
  const [gameMode, setGameMode] = useState<GameMode>('conquest');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [validMoves, setValidMoves] = useState<Set<string>>(new Set());
  const [winner, setWinner] = useState<Player | null>(null);
  const [showWinDialog, setShowWinDialog] = useState(false);
  const [showDifficultyDialog, setShowDifficultyDialog] = useState(true);
  const [botDifficulty, setBotDifficulty] = useState(5);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [opponentName, setOpponentName] = useState<string>('Bot');
  const [opponentRating, setOpponentRating] = useState<number>(1000);
  const [botProfileId, setBotProfileId] = useState<string | null>(null);
  const [isPvP, setIsPvP] = useState<boolean>(false);

  const startNewGame = (mode: GameMode = 'conquest') => {
    const board = generateSymmetricalBoard(gridSize);
    const newState: GameState = {
      board,
      player1Pos: { row: gridSize - 1, col: gridSize - 1 }, // Blue starts bottom-right
      player2Pos: { row: 0, col: 0 }, // Red bot starts top-left
      player1Ability: 'K',
      player2Ability: 'K',
      currentPlayer: 1,
      player1Moves: 0,
      player2Moves: 0,
      player1Converted: new Set([`${gridSize - 1},${gridSize - 1}`]), // Blue bottom-right
      player2Converted: new Set(['0,0']), // Red top-left
      gameMode: mode
    };

    setGameState(newState);
    setWinner(null);
    setShowWinDialog(false);
  };

  const handleStartGame = (mode: GameMode) => {
    setShowDifficultyDialog(false);
    startNewGame(mode);
  };

  useEffect(() => {
    const settings = localStorage.getItem('matchGameSettings');
    if (settings) {
      const parsedSettings = JSON.parse(settings);
      console.log('📦 Loaded match settings:', parsedSettings);
      setBoardSize(parsedSettings.boardSize || 8);
      setGameMode(parsedSettings.gameMode || 'conquest');

      // Check if this is a PvP match
      if (parsedSettings.isPvP) {
        console.log('👥 PvP match mode enabled');
        setIsPvP(true);
        setOpponentName(parsedSettings.opponentName || 'Opponent');
        setOpponentRating(parsedSettings.opponentRating || 1000);
        // No bot AI for PvP
      } else {
        // Bot opponent info
        if (parsedSettings.botName) {
          setOpponentName(parsedSettings.botName);
          setOpponentRating(parsedSettings.botRating || 1000);
          setBotProfileId(parsedSettings.botProfileId);
        }
      }

      localStorage.removeItem('matchGameSettings');
    }
  }, []);

  useEffect(() => {
    if (!gameState || winner) {
      setValidMoves(new Set());
      return;
    }

    const currentPos = gameState.currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = gameState.currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = gameState.currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;

    const moves = getValidMovesForPlayer(
      gameState.board,
      currentPos,
      currentAbility,
      gameState.currentPlayer,
      gridSize,
      gameState,
      opponentPos
    );
    const moveSet = new Set(moves.map(m => `${m.row},${m.col}`));

    setValidMoves(moveSet);
  }, [gameState, winner, gridSize]);

  // Separate effect for bot moves to avoid dependency issues
  useEffect(() => {
    if (!gameState || winner) return;

    // Only make bot move if it's bot's turn (player 2) AND it's not a PvP match
    if (gameState.currentPlayer === 2 && !isPvP) {
      console.log('Bot\'s turn detected - making move...');
      setIsBotThinking(true);
      const timer = setTimeout(() => {
        makeBotMove();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [gameState?.currentPlayer, winner, isPvP]);

  const makeBotMove = () => {
    if (!gameState || winner || gameState.currentPlayer !== 2) {
      console.log('Bot cannot move:', { gameState: !!gameState, winner, currentPlayer: gameState?.currentPlayer });
      setIsBotThinking(false);
      return;
    }

    console.log('Bot is making a move...');

    // Get all valid moves for bot (player 2)
    const botPos = gameState.player2Pos;
    const botAbility = gameState.player2Ability;
    const opponentPos = gameState.player1Pos;
    const validMovesArray = getValidMovesForPlayer(
      gameState.board,
      botPos,
      botAbility,
      2,
      gridSize,
      gameState,
      opponentPos
    );

    const availableMoves = validMovesArray.filter(
      move => !(move.row === botPos.row && move.col === botPos.col)
    );

    if (availableMoves.length === 0) {
      console.log('Bot has no valid moves - game stuck');
      setIsBotThinking(false);
      return;
    }

    let selectedMove;

    // Score moves based on difficulty level with improved strategy
    const scoredMoves = availableMoves.map(move => {
      let score = 0;
      const key = `${move.row},${move.col}`;
      const piece = gameState.board[move.row][move.col].type;

      // Calculate path to see how many tiles we convert
      const path = getPath(botPos, move, botAbility);
      let conversionCount = 0;
      let opponentTilesInPath = 0;
      path.forEach(pos => {
        const pathKey = `${pos.row},${pos.col}`;
        if (gameState.player1Converted.has(pathKey)) {
          opponentTilesInPath++;
          conversionCount++;
        } else if (!gameState.player2Converted.has(pathKey)) {
          conversionCount++;
        }
      });

      // Difficulty 1-3: Basic strategy with focus on conversions
      if (botDifficulty <= 3) {
        score += opponentTilesInPath * 5;
        score += conversionCount * 2;
        if (gameState.player1Converted.has(key)) score += 3;
        score += Math.random() * 8;
      }
      // Difficulty 4-6: Balanced strategy with path awareness
      else if (botDifficulty <= 6) {
        score += opponentTilesInPath * 10;
        score += conversionCount * 4;
        if (gameState.player1Converted.has(key)) score += 8;
        const pieceValues = { 'Q': 8, 'R': 6, 'B': 5, 'N': 5, 'P': 2, 'K': 0 };
        score += pieceValues[piece] || 0;
        score += Math.random() * 4;
      }
      // Difficulty 7-10: Strategic with maximum efficiency
      else {
        score += opponentTilesInPath * 15;
        score += conversionCount * 6;
        if (gameState.player1Converted.has(key)) score += 12;
        const pieceValues = { 'Q': 12, 'R': 10, 'B': 9, 'N': 8, 'P': 3, 'K': 0 };
        if (!gameState.player2Converted.has(key) && !gameState.player1Converted.has(key)) {
          score += pieceValues[piece] || 0;
        }

        // Distance to player (closer is better for aggressive play)
        const distToPlayer = Math.abs(move.row - gameState.player1Pos.row) + 
                            Math.abs(move.col - gameState.player1Pos.col);
        score += Math.max(0, 10 - distToPlayer);

        // Center control bonus
        const center = gridSize / 2;
        const distToCenter = Math.abs(move.row - center) + Math.abs(move.col - center);
        score += Math.max(0, 5 - distToCenter);

        score += Math.random(); // Minimal randomness for top difficulty
      }

      return { move, score };
    });

    scoredMoves.sort((a, b) => b.score - a.score);

    // Pick from top moves based on difficulty (better players = more focused)
    const topPercentage = botDifficulty <= 3 ? 0.5 : botDifficulty <= 6 ? 0.3 : 0.15;
    const topCount = Math.max(1, Math.ceil(scoredMoves.length * topPercentage));
    const topMoves = scoredMoves.slice(0, topCount);
    selectedMove = topMoves[Math.floor(Math.random() * topMoves.length)].move;

    console.log('Bot executing move to:', selectedMove, 'from:', botPos);

    // Execute bot move - actually update the board state
    const to = selectedMove;
    const from = botPos;
    const currentAbility = botAbility;

    const path = getPath(from, to, currentAbility);
    console.log('Bot move path:', path);

    // Clone the board state
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));

    // Clone converted sets
    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);

    // Convert tiles along the path for player 2
    path.forEach(pos => {
      const key = `${pos.row},${pos.col}`;
      player2Converted.add(key);
      player1Converted.delete(key);
    });

    // Determine new ability
    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    const toKey = `${to.row},${to.col}`;
    const wasAlreadyConverted = gameState.player2Converted.has(toKey) || gameState.player1Converted.has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    console.log('Bot new ability:', newAbility, 'tile was converted:', wasAlreadyConverted);

    // Update game state
    const newState: GameState = {
      ...gameState,
      board: newBoard,
      currentPlayer: 1, // Switch back to player 1
      player1Converted,
      player2Converted,
      player2Pos: to,
      player2Ability: newAbility,
      player2Moves: gameState.player2Moves + 1,
    };

    console.log('Setting new game state after bot move');
    setGameState(newState);

    // Check win condition
    const totalTiles = gridSize * gridSize;
    const p1Score = newState.player1Converted.size;
    const p2Score = newState.player2Converted.size;

    if (p1Score + p2Score >= totalTiles) {
      const gameWinner = p1Score > p2Score ? 1 : 2;
      console.log('Game over! Winner:', gameWinner, 'P1:', p1Score, 'P2:', p2Score);
      setWinner(gameWinner);
      setShowWinDialog(true);

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    }

    setIsBotThinking(false);
  };

  const handleMove = (to: Position) => {
    if (!gameState || winner || gameState.currentPlayer !== 1) return;

    const currentPlayer = gameState.currentPlayer;
    const currentPos = currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;

    // HARDCORE MODE: Check if clicking on opponent's king position
    const isHardcoreMode = gameState.gameMode === 'hardcore';
    const isDirectKingCapture = isHardcoreMode && to.row === opponentPos.row && to.col === opponentPos.col;

    // Validate move
    if (isDirectKingCapture) {
      // In hardcore mode, clicking opponent's king is ALWAYS valid - instant win
      console.log('HARDCORE MODE: Direct opponent king capture - instant win!');
    } else {
      if (!isValidMoveForPlayer(currentPos, to, currentAbility, currentPlayer, gridSize)) {
        console.log('Invalid move');
        return;
      }
    }

    const path = isDirectKingCapture ? [to] : getPath(currentPos, to, currentAbility);
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));

    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);

    // Get current game mode from state
    const currentGameMode = gameState.gameMode || 'conquest';

    // Check if opponent king is in the path (for non-direct hardcore captures)
    let capturedOpponentKingInPath = false;
    if (isHardcoreMode && !isDirectKingCapture) {
      for (const pos of path) {
        if (pos.row === opponentPos.row && pos.col === opponentPos.col) {
          capturedOpponentKingInPath = true;
          console.log('HARDCORE MODE: Opponent king captured in path');
          break;
        }
      }
    }

    path.forEach(pos => {
      const key = `${pos.row},${pos.col}`;
      if (currentPlayer === 1) {
        // In casual mode, only add if not already owned by opponent
        if (currentGameMode === 'casual') {
          if (!player2Converted.has(key)) {
            player1Converted.add(key);
          }
        } else {
          // Player 1 captures this tile in conquest/hardcore
          player1Converted.add(key);
          player2Converted.delete(key);
        }
      } else {
        // In casual mode, only add if not already owned by opponent
        if (currentGameMode === 'casual') {
          if (!player1Converted.has(key)) {
            player2Converted.add(key);
          }
        } else {
          // Player 2 (bot) captures this tile in conquest/hardcore
          player2Converted.add(key);
          player1Converted.delete(key);
        }
      }
    });

    // Get new ability from landing tile
    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    // Check if tile was already converted before this move
    const opponentConverted = currentPlayer === 1 ? gameState.player2Converted : gameState.player1Converted;
    const ownConverted = currentPlayer === 1 ? gameState.player1Converted : gameState.player2Converted;
    const toKey = `${to.row},${to.col}`;

    const wasAlreadyConverted = ownConverted.has(toKey) || opponentConverted.has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    // Update state
    const newState: GameState = {
      ...gameState,
      board: newBoard,
      currentPlayer: currentPlayer === 1 ? 2 : 1,
      player1Converted,
      player2Converted,
    };

    if (currentPlayer === 1) {
      newState.player1Pos = to;
      newState.player1Ability = newAbility;
      newState.player1Moves = gameState.player1Moves + 1;
    } else {
      newState.player2Pos = to;
      newState.player2Ability = newAbility;
      newState.player2Moves = gameState.player2Moves + 1;
    }

    // Check win condition
    const totalTiles = gridSize * gridSize;
    const p1Score = newState.player1Converted.size;
    const p2Score = newState.player2Converted.size;

    // Handle win conditions based on game mode
    let gameWinner: Player | null = null;
    if (isDirectKingCapture) {
      gameWinner = currentPlayer; // Immediate win for the player who captured the king
    } else if (isHardcoreMode && capturedOpponentKingInPath) {
      gameWinner = currentPlayer; // Win if king captured within path in hardcore mode
    } else if (p1Score + p2Score >= totalTiles) {
      // Standard win condition (all tiles converted)
      gameWinner = p1Score > p2Score ? 1 : 2;
    }

    if (gameWinner !== null) {
      setWinner(gameWinner);
      setShowWinDialog(true);

      // Update player stats (only for player 1)
      if (gameWinner === 1) {
        const savedStats = localStorage.getItem('playerStats');
        const stats = savedStats ? JSON.parse(savedStats) : {
          playerName: 'Player',
          gamesPlayed: 0,
          gamesWon: 0,
          rating: 1000
        };

        stats.gamesPlayed += 1;
        stats.gamesWon += 1;
        stats.rating += 10;

        localStorage.setItem('playerStats', JSON.stringify(stats));
      }

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    } else {
      setGameState(newState); // Only update state if no win condition met
    }
  };

  if (!gameState) {
    return (
      <div 
        className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden"
        style={{
          backgroundImage: `url(${generatedBg})`,
          backgroundSize: 'cover',
          backgroundBlendMode: 'overlay',
        }}
      >
        <div className="absolute inset-0 bg-background/85 pointer-events-none" />

        <Dialog open={showDifficultyDialog} onOpenChange={setShowDifficultyDialog}>
          <DialogContent className="sm:max-w-md bg-card border-primary/20">
            <DialogHeader>
              <DialogTitle className="text-center text-2xl font-display text-primary">
                {isPvP ? 'Duel Mode' : '🤖 Select Game Mode & Difficulty'}
              </DialogTitle>
              <DialogDescription className="text-center text-accent pt-2">
                {isPvP ? 'Prepare for battle!' : 'Choose your game mode and bot difficulty'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="flex items-center justify-center gap-4">
                <label className="text-primary font-semibold">Game Mode:</label>
                <select
                  onChange={(e) => {
                    const selectedMode = e.target.value as GameMode;
                    setGameMode(selectedMode); // Update internal state
                  }}
                  value={gameMode} // Control the select with state
                  className="p-2 rounded-md border border-primary/30 bg-card text-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
                >
                  <option value="conquest">Conquest</option>
                  <option value="casual">Casual</option>
                  <option value="hardcore">Hardcore</option>
                </select>
              </div>
              {!isPvP && ( // Only show difficulty slider for bot games
                <>
                  <div className="flex justify-center">
                    <div className="text-4xl font-bold text-primary">{botDifficulty}</div>
                  </div>
                  <Slider
                    value={[botDifficulty]}
                    onValueChange={(values) => setBotDifficulty(values[0])}
                    min={1}
                    max={10}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-accent px-1">
                    <span>Easy</span>
                    <span>Medium</span>
                    <span>Hard</span>
                    <span>Expert</span>
                  </div>
                </>
              )}
            </div>
            <DialogFooter className="sm:justify-center gap-2">
              <Button
                onClick={() => {
                  setShowDifficultyDialog(false);
                  setLocation('/');
                }}
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  handleStartGame(gameMode);
                }}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Start Game
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  const tileSize = 40;
  const gap = 6;

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-6xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => setLocation('/')}
              variant="outline"
              className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </div>
          <h1 className="text-2xl font-display font-bold text-primary text-shadow-glow flex items-center gap-2">
            {isPvP && `⚔️ PvP Match vs ${opponentName}`}
            {!isPvP && gameState.gameMode === 'hardcore' && '🔥 Hardcore Mode'}
            {!isPvP && gameState.gameMode === 'casual' && ' eSports Mode'}
            {!isPvP && gameState.gameMode === 'conquest' && '🤖 Bot Game'}
          </h1>
          <Button 
            variant="outline" 
            onClick={() => startNewGame(gameState.gameMode)}
            className="border-primary text-primary hover:bg-primary/10"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            New Game
          </Button>
        </div>

        {isBotThinking && (
          <Card className="mb-4 p-4 bg-primary/10 border-primary/30">
            <p className="text-center text-primary">🤖 Bot is thinking...</p>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-blue-500/50">
            <h2 className="text-xl font-bold text-blue-500 mb-2">
              You (Player 1)
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className="font-bold text-blue-500">{gameState.player1Converted.size}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className="font-bold text-blue-500">{gameState.player1Moves}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece type={gameState.player1Ability} isKing={false} isCurrent={false} />
              </div>
              {gameState.currentPlayer === 1 && (
                <div className="text-center mt-3 px-3 py-2 bg-blue-500/20 rounded-lg border border-blue-500/50">
                  <span className="font-bold text-blue-500">YOUR TURN</span>
                </div>
              )}
            </div>
          </Card>

          <div className="flex items-center justify-center">
            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <div 
                className="grid w-fit bg-background/30 p-2 rounded-lg"
                style={{ 
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                  gap: `${gap}px`
                }}
              >
                {gameState.board.map((row, r) => (
                  row.map((tile, c) => {
                    const isP1 = r === gameState.player1Pos.row && c === gameState.player1Pos.col;
                    const isP2 = r === gameState.player2Pos.row && c === gameState.player2Pos.col;

                    let isValid = validMoves.has(`${r},${c}`);

                    // In hardcore mode, allow clicking opponent's king
                    const isHardcoreMode = gameState.gameMode === 'hardcore';
                    if (!isHardcoreMode) {
                      isValid = isValid && !isP1 && !isP2;
                    } else {
                      // In hardcore, exclude own position but allow opponent king
                      const isOwnPosition = (gameState.currentPlayer === 1 && isP1) || (gameState.currentPlayer === 2 && isP2);
                      isValid = isValid && !isOwnPosition;
                    }

                    const isP1Converted = gameState.player1Converted.has(`${r},${c}`);
                    const isP2Converted = gameState.player2Converted.has(`${r},${c}`);

                    return (
                      <button
                        key={`${r}-${c}`}
                        onClick={() => isValid && handleMove({ row: r, col: c })}
                        disabled={!isValid || isBotThinking || gameState.currentPlayer === 2}
                        className={cn(
                          "rounded-md flex items-center justify-center relative overflow-hidden",
                          "transition-all duration-200 border-2",
                          "bg-card border-border/30",

                          isP1Converted && !isP1 && "bg-blue-500/10 border-blue-500/30",
                          isP2Converted && !isP2 && "bg-red-500/10 border-red-500/30",

                          isP1 && "bg-blue-500 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.6)] z-10 scale-110",
                          isP2 && "bg-red-500 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.6)] z-10 scale-110",

                          isValid && gameState.currentPlayer === 1 && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                          !isValid && !isP1 && !isP2 && "opacity-80"
                        )}
                        style={{
                          width: tileSize,
                          height: tileSize,
                          fontSize: '16px'
                        }}
                      >
                        {isValid && gameState.currentPlayer === 1 && (
                          <div className="absolute w-2 h-2 rounded-full bg-accent animate-pulse z-50 top-1 left-1" />
                        )}
                        <ChessPiece 
                          type={tile.type} 
                          isKing={isP1Converted || isP2Converted} 
                          isCurrent={isP1 || isP2} 
                        />
                      </button>
                    );
                  })
                ))}
              </div>
            </Card>
          </div>

          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-red-500/50">
            <h2 className="text-xl font-bold text-red-500 mb-2">
              {opponentName} (Player 2)
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Tiles:</span>
                <span className="font-bold text-red-500">{gameState.player2Converted.size}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Moves:</span>
                <span className="font-bold text-red-500">{gameState.player2Moves}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-accent">Ability:</span>
                <ChessPiece type={gameState.player2Ability} isKing={false} isCurrent={false} />
              </div>
              {gameState.currentPlayer === 2 && (
                <div className="text-center mt-3 px-3 py-2 bg-red-500/20 rounded-lg border border-red-500/50">
                  <span className="font-bold text-red-500">{isPvP ? "OPPONENT'S TURN" : "BOT'S TURN"}</span>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={showWinDialog} onOpenChange={setShowWinDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <Trophy className="w-8 h-8" />
              {winner === 1 ? 'You Win!' : `${opponentName} Wins!`}
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              <div className="space-y-2">
                <div className="text-lg">
                  <span className={winner === 1 ? "text-blue-500 font-bold" : "text-red-500 font-bold"}>
                    {winner === 1 ? 'You' : opponentName}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === 1 ? gameState.player1Converted.size : gameState.player2Converted.size}
                  </span> tiles
                </div>
                <div className="text-sm text-accent">
                  <span className="text-blue-500">You: {gameState.player1Converted.size}</span>
                  {' - '}
                  <span className="text-red-500">{opponentName}: {gameState.player2Converted.size}</span>
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="sm:justify-center gap-2">
            <Button onClick={() => startNewGame(gameState.gameMode)} className="bg-primary text-primary-foreground">
              Play Again
            </Button>
            <Button onClick={() => setLocation('/')} variant="outline">
              Back to Menu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}