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
import { RotateCcw, Trophy, ArrowLeft, Users, Wifi, User, UserPlus, Send } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';
import { ChessPiece } from '@/components/game/ChessPiece';

type Player = 1 | 2;
type GameMode = 'conquest' | 'hardcore' | 'casual' | 'maze';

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
  player1Rating?: number;
  player2Rating?: number;
  ratingChange?: number;
  currentOpponent?: {
    name: string;
    rating: number;
    isBot?: boolean;
  };
  mazePhase?: 'piece' | 'wall';
  player2MovesThisTurn?: number;
  walls?: Set<string>;
  selectedWallTile?: Position | null;
}

function createWallKey(pos1: Position, pos2: Position): string {
  const key1 = `${pos1.row},${pos1.col}`;
  const key2 = `${pos2.row},${pos2.col}`;
  return key1 < key2 ? `${key1}|${key2}` : `${key2}|${key1}`;
}

function isWallBlocking(walls: Set<string>, from: Position, to: Position): boolean {
  const wallKey = createWallKey(from, to);
  return walls.has(wallKey);
}

function getPathWithWalls(from: Position, to: Position, ability: PieceType, walls: Set<string>): Position[] | null {
  const path = getPath(from, to, ability);
  
  for (let i = 0; i < path.length - 1; i++) {
    if (isWallBlocking(walls, path[i], path[i + 1])) {
      return null;
    }
  }
  
  if (path.length > 0 && isWallBlocking(walls, from, path[0])) {
    return null;
  }
  
  return path;
}

function getValidWallPlacements(pos: Position, gridSize: number, existingWalls: Set<string>): Position[] {
  const placements: Position[] = [];
  const directions = [
    { row: -1, col: 0 },
    { row: 1, col: 0 },
    { row: 0, col: -1 },
    { row: 0, col: 1 },
  ];
  
  for (const dir of directions) {
    const adjacent: Position = { row: pos.row + dir.row, col: pos.col + dir.col };
    if (adjacent.row >= 0 && adjacent.row < gridSize && adjacent.col >= 0 && adjacent.col < gridSize) {
      const wallKey = createWallKey(pos, adjacent);
      if (!existingWalls.has(wallKey)) {
        placements.push(adjacent);
      }
    }
  }
  
  return placements;
}

// ELO calculation constants
const BASE_ELO = 500;
const K_FACTOR = 32;

// Function to calculate ELO rating change
function calculateEloChange(playerRating: number, opponentRating: number, won: boolean): number {
  const expectedScore = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  const score = won ? 1 : 0;
  return K_FACTOR * (score - expectedScore);
}

// Function to simulate fetching player ratings (replace with actual API call)
async function fetchPlayerRatings(): Promise<{ player1Rating: number, player2Rating: number }> {
  // In a real application, fetch these from your backend
  // For now, we'll use placeholder values or potentially store them in local state/storage
  const storedPlayer1Rating = localStorage.getItem('player1Rating');
  const storedPlayer2Rating = localStorage.getItem('player2Rating');

  const player1Rating = storedPlayer1Rating ? parseInt(storedPlayer1Rating, 10) : BASE_ELO;
  const player2Rating = storedPlayer2Rating ? parseInt(storedPlayer2Rating, 10) : BASE_ELO;

  return { player1Rating, player2Rating };
}

// Function to simulate saving player ratings (replace with actual API call)
async function savePlayerRatings(player1Rating: number, player2Rating: number): Promise<void> {
  // In a real application, save these to your backend
  localStorage.setItem('player1Rating', player1Rating.toString());
  localStorage.setItem('player2Rating', player2Rating.toString());
  console.log(`Ratings saved: Player 1 - ${player1Rating}, Player 2 - ${player2Rating}`);
}

// Function to record match result and update ELO ratings
async function recordMatchResult(winner: Player, state?: GameState): Promise<any> {
  try {
    // Get player profile
    const deviceId = localStorage.getItem('deviceId');
    const profileResponse = await fetch('/api/player/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceId })
    });
    const playerProfile = await profileResponse.json();
    const playerProfileId = playerProfile.id; // Get player ID here

    // Get bot profile from match settings
    const settingsStr = localStorage.getItem('matchGameSettings');
    let botProfileId = null;
    let botRating = 500; // Default bot rating

    if (settingsStr) {
      const settings = JSON.parse(settingsStr);
      botProfileId = settings.botProfileId;
      botRating = settings.botRating || 500;
    }

    if (state && botProfileId) {
      const storedStartTime = localStorage.getItem('gameStartTime');
      const startTime = storedStartTime ? parseInt(storedStartTime, 10) : Date.now();
      const duration = Math.floor((Date.now() - startTime) / 1000);

      console.log("📊 Recording bot match result to backend...");
      console.log("   Player ID:", playerProfileId);
      console.log("   Bot ID:", botProfileId);
      console.log("   Winner:", winner === 1 ? 'Player' : 'Bot');
      console.log("   Game Mode:", state.gameMode);
      console.log("   Moves:", state.player1Moves + state.player2Moves);
      console.log("   Duration:", duration, "seconds");

      const matchResult = await fetch('/api/match/result', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          player1Id: playerProfileId,
          player2Id: botProfileId,
          isBot: true,
          botRating: botRating,
          winnerId: winner === 1 ? playerProfileId : (winner === 2 ? botProfileId : null),
          gameMode: state.gameMode,
          movesPlayed: state.player1Moves + state.player2Moves,
          durationSeconds: duration
        }),
      });

      if (matchResult.ok) {
        const result = await matchResult.json();
        console.log("✅ Bot match recorded successfully:", result);
        console.log("   Player rating:", result.newRating1, `(${result.player1RatingChange >= 0 ? '+' : ''}${result.player1RatingChange})`);
        console.log("   Bot rating:", result.newRating2, `(${result.player2RatingChange >= 0 ? '+' : ''}${result.player2RatingChange})`);

        // Show rating change to user
        alert(`Match Complete!\n\nYou ${winner === 1 ? 'Won!' : 'Lost'}\nRating: ${result.newRating1} (${result.player1RatingChange >= 0 ? '+' : ''}${result.player1RatingChange})`);

        // Return rating updates
        return {
          player1NewRating: result.newRating1,
          player2NewRating: result.newRating2,
          player1RatingChange: result.player1RatingChange,
          player2RatingChange: result.player2RatingChange
        };
      } else {
        const errorText = await matchResult.text();
        console.error("❌ Failed to record bot match:", matchResult.status, errorText);
      }
    } else {
      console.log("⚠️ Cannot record match - missing bot profile ID or game state");
    }
  } catch (error) {
    console.error("❌ Failed to record match result:", error);
  }
  return {}; // Return empty object if no rating updates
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
      // For pawns, check direction (Player 1 moves down, Player 2 moves up)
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

  // Pawn movement: Player 1 moves down (increasing row), Player 2 moves up (decreasing row)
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

export default function OnlineBotGame() {
  const [, setLocation] = useLocation();
  const [gridSize, setGridSize] = useState(8);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [winner, setWinner] = useState<Player | null>(null);
  const [showWinDialog, setShowWinDialog] = useState(false);
  const [showPlayerProfile, setShowPlayerProfile] = useState(false);
  const [selectedPlayer, setSelectedPlayer] = useState<any>(null);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [opponentName, setOpponentName] = useState('Anonymous0000');
  const [opponentRating, setOpponentRating] = useState(500);
  const [botProfileId, setBotProfileId] = useState<string | null>(null);
  const [isConnected] = useState(true);
  const [currentGameMode, setCurrentGameMode] = useState<GameMode>('conquest');
  const [player1Rating, setPlayer1Rating] = useState(BASE_ELO);
  const [player2Rating, setPlayer2Rating] = useState(BASE_ELO);
  const [player1TileCount, setPlayer1TileCount] = useState(0);
  const [player2TileCount, setPlayer2TileCount] = useState(0);
  const [showGameEnd, setShowGameEnd] = useState(false);
  const [handlePlayAgain, setHandlePlayAgain] = useState(() => () => {});
  const [validMoves, setValidMoves] = useState<string[]>([]);
  const [messagingPlayerId, setMessagingPlayerId] = useState<string | null>(null);
  const [messageContent, setMessageContent] = useState('');
  const [playerName, setPlayerName] = useState('You');
  const [gameInProgress, setGameInProgress] = useState(false);
  const [gameResultRecorded, setGameResultRecorded] = useState(false);
  
  // Store game start time in localStorage for recordMatchResult
  useEffect(() => {
    localStorage.setItem('gameStartTime', Date.now().toString());
  }, []);

  // Mark game as in progress once it starts and record loss if player leaves
  useEffect(() => {
    if (gameState && !winner && !gameResultRecorded) {
      setGameInProgress(true);
      localStorage.setItem('gameInProgress', 'true');
    }
  }, [gameState, winner, gameResultRecorded]);

  // Handle beforeunload - warn player and record loss if they leave
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (gameInProgress && !gameResultRecorded) {
        e.preventDefault();
        e.returnValue = 'You have a game in progress. Leaving will count as a loss.';
        return e.returnValue;
      }
    };

    const handleUnload = async () => {
      if (gameInProgress && !gameResultRecorded && gameState) {
        // Use sendBeacon for reliable async request during unload
        const deviceId = localStorage.getItem('deviceId');
        const matchGameSettings = localStorage.getItem('matchGameSettings');
        const settings = matchGameSettings ? JSON.parse(matchGameSettings) : {};
        
        const data = {
          deviceId,
          player1Id: null, // Will be resolved server-side
          player2Id: settings.botProfileId,
          isBot: true,
          botRating: settings.botRating || 500,
          winnerId: settings.botProfileId, // Bot wins by forfeit
          gameMode: gameState.gameMode,
          movesPlayed: gameState.player1Moves + gameState.player2Moves,
          durationSeconds: Math.floor((Date.now() - parseInt(localStorage.getItem('gameStartTime') || '0', 10)) / 1000),
          forfeit: true
        };
        
        navigator.sendBeacon('/api/match/forfeit', JSON.stringify(data));
        localStorage.removeItem('gameInProgress');
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('unload', handleUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('unload', handleUnload);
    };
  }, [gameInProgress, gameResultRecorded, gameState]);

  // Load player name on mount
  useEffect(() => {
    const loadPlayerName = async () => {
      try {
        const deviceId = localStorage.getItem('deviceId');
        const profileResponse = await fetch('/api/player/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId })
        });
        const profile = await profileResponse.json();
        if (profile.playerName) {
          setPlayerName(profile.playerName);
        }
      } catch (error) {
        console.error('Failed to load player name:', error);
      }
    };
    loadPlayerName();
  }, []);

  // Function to check win condition and record match result
  const checkWinCondition = async (state: GameState): Promise<Player | null> => {
    const player1Controlled = state.player1Converted.size;
    const player2Controlled = state.player2Converted.size;
    const totalSquares = state.board.length * state.board.length;

    const markGameCompleted = () => {
      setGameResultRecorded(true);
      setGameInProgress(false);
      localStorage.removeItem('gameInProgress');
    };

    // Check conquest mode win (control over 50% of board)
    if (state.gameMode === 'conquest') {
      if (player1Controlled > totalSquares / 2) {
        await recordMatchResult(1, state);
        markGameCompleted();
        return 1;
      }
      if (player2Controlled > totalSquares / 2) {
        await recordMatchResult(2, state);
        markGameCompleted();
        return 2;
      }
    }

    // Check if opponent king is captured (hardcore mode or regular capture)
    const player1KingPos = state.player1Pos;
    const player2KingPos = state.player2Pos;

    if (state.player2Converted.has(`${player1KingPos.row},${player1KingPos.col}`)) {
      console.log('💀 HARDCORE MODE: Player landed on bot king - INSTANT WIN!');
      await recordMatchResult(2, state);
      markGameCompleted();
      return 2;
    }

    if (state.player1Converted.has(`${player2KingPos.row},${player2KingPos.col}`)) {
      console.log('💀 HARDCORE MODE: Bot landed on player king - INSTANT LOSS!');
      await recordMatchResult(1, state);
      markGameCompleted();
      return 1;
    }

    return null;
  };

  // Get game settings from sessionStorage (set by TwoPlayer auto-match)
  useEffect(() => {
    // Check both possible keys - pvpMatchData (new) and matchSettings (legacy)
    const settingsStr = sessionStorage.getItem('pvpMatchData') || sessionStorage.getItem('matchSettings');

    // Default to hardcore mode for match play
    let initialMode: GameMode = 'hardcore';

    if (settingsStr) {
      try {
        const settings = JSON.parse(settingsStr);
        console.log('📦 Loaded match settings from sessionStorage:', settings);

        // Always use 8x8 grid for match play games
        setGridSize(8);

        // Force hardcore mode for match play
        initialMode = 'hardcore';
        setCurrentGameMode('hardcore');

        // Load bot profile data - support both naming conventions
        if (settings.botName || settings.opponentName) {
          setOpponentName(settings.botName || settings.opponentName);
        }
        if (settings.botRating || settings.opponentRating) {
          const rating = settings.botRating || settings.opponentRating;
          setOpponentRating(rating);
          setPlayer2Rating(rating);
        }
        if (settings.botProfileId || settings.opponentProfileId) {
          setBotProfileId(settings.botProfileId || settings.opponentProfileId);
        }
        
        // Store match game settings for recording results later
        localStorage.setItem('matchGameSettings', JSON.stringify({
          botProfileId: settings.botProfileId || settings.opponentProfileId,
          botRating: settings.botRating || settings.opponentRating || 500,
          botLevel: settings.botLevel || 5
        }));

        // Clear from sessionStorage after reading
        sessionStorage.removeItem('pvpMatchData');
        sessionStorage.removeItem('matchSettings');
      } catch (e) {
        console.error('Failed to parse game settings:', e);
      }
    } else {
      console.log('⚠️ No match settings found in sessionStorage');
    }

    // Fetch and set player rating
    const fetchAndSetRatings = async () => {
      const { player1Rating: p1 } = await fetchPlayerRatings();
      setPlayer1Rating(p1);
    };
    fetchAndSetRatings();

    // Start game with hardcore mode
    const board = generateSymmetricalBoard(8);
    const newState: GameState = {
      board,
      player1Pos: { row: 7, col: 7 },
      player2Pos: { row: 0, col: 0 },
      player1Ability: 'K',
      player2Ability: 'K',
      currentPlayer: 1,
      player1Moves: 0,
      player2Moves: 0,
      player1Converted: new Set(['7,7']),
      player2Converted: new Set(['0,0']),
      gameMode: 'hardcore'
    };

    console.log('🎮 Game initialized with mode:', 'hardcore');
    setGameState(newState);
  }, []);

  const startNewGame = () => {
    const board = generateSymmetricalBoard(gridSize);
    const newState: GameState = {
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
      gameMode: currentGameMode,
      mazePhase: currentGameMode === 'maze' ? 'piece' : undefined,
      player2MovesThisTurn: 0,
      walls: currentGameMode === 'maze' ? new Set<string>() : undefined,
      selectedWallTile: null
    };

    setGameState(newState);
    setWinner(null);
    setShowWinDialog(false);
    setShowGameEnd(false);
  };

  useEffect(() => {
    if (!gameState) return;
    setPlayer1TileCount(gameState.player1Converted.size);
    setPlayer2TileCount(gameState.player2Converted.size);
  }, [gameState?.player1Converted, gameState?.player2Converted]);

  // Set up handlePlayAgain for rematch functionality
  useEffect(() => {
    setHandlePlayAgain(() => () => {
      startNewGame();
    });
  }, [gameState?.gameMode, currentGameMode]); // Re-setup if game mode changes

  useEffect(() => {
    if (!gameState || winner !== null) {
      setValidMoves([]);
      return;
    }

    const currentPos = gameState.currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = gameState.currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = gameState.currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;
    const opponentConverted = gameState.currentPlayer === 1 ? gameState.player2Converted : gameState.player1Converted;

    let moves = getValidMovesForPlayer(
      gameState.board,
      currentPos,
      currentAbility,
      gameState.currentPlayer,
      gridSize,
      gameState,
      opponentPos
    );

    // CASUAL MODE: Filter out moves that would capture opponent tiles
    if (gameState.gameMode === 'casual') {
      moves = moves.filter(move => {
        const path = getPath(currentPos, move, currentAbility);
        // Reject move if path crosses any opponent-controlled tile
        return !path.some(pos => opponentConverted.has(`${pos.row},${pos.col}`));
      });
    }

    const moveSet: string[] = moves.map(m => `${m.row},${m.col}`);

    // HARDCORE MODE: Check if ANY move's path crosses the opponent king
    if (gameState.gameMode === 'hardcore') {
      // For each valid move, check if its path includes the opponent king
      for (const move of moves) {
        const path = getPath(currentPos, move, currentAbility);
        for (const pathPos of path) {
          if (pathPos.row === opponentPos.row && pathPos.col === opponentPos.col) {
            // This move's path crosses the king - make it valid
            const kingKey = `${opponentPos.row},${opponentPos.col}`;
            if (!moveSet.includes(kingKey)) {
              moveSet.push(kingKey);
            }
            console.log('🎯 Hardcore: King position reachable via path through:', move);
            break;
          }
        }
      }
    }

    setValidMoves(moveSet);
  }, [gameState, winner, gridSize]);

  useEffect(() => {
    if (!gameState || winner !== null) return;

    if (gameState.currentPlayer === 2) {
      setIsBotThinking(true);
      const timer = setTimeout(() => {
        makeBotMove();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [gameState?.currentPlayer, winner]);

  const makeBotMove = async () => {
    if (!gameState || winner !== null || gameState.currentPlayer !== 2) {
      setIsBotThinking(false);
      return;
    }

    // Normal Bot move logic
    const botPos = gameState.player2Pos;
    const botAbility = gameState.player2Ability;
    const opponentPos = gameState.player1Pos;
    const opponentAbility = gameState.player1Ability;
    
    // Check for win condition before moving
    const winBefore = await checkWinCondition(gameState);
    if (winBefore) {
      setWinner(winBefore);
      setShowWinDialog(true);
      setIsBotThinking(false);
      return;
    }

    const validMovesArray = getValidMovesForPlayer(
      gameState.board,
      botPos,
      botAbility,
      2,
      gridSize,
      gameState,
      opponentPos
    );

    let availableMoves = validMovesArray.filter(
      move => !(move.row === botPos.row && move.col === botPos.col)
    );

    // CASUAL MODE: Filter out moves that would capture opponent tiles
    if (gameState.gameMode === 'casual') {
      availableMoves = availableMoves.filter(move => {
        const path = getPath(botPos, move, botAbility);
        // Reject move if path crosses any opponent-controlled tile
        return !path.some(pos => gameState.player1Converted.has(`${pos.row},${pos.col}`));
      });
    }

    if (availableMoves.length === 0) {
      setIsBotThinking(false);
      return;
    }

    // Advanced bot logic - prioritize capturing opponent tiles and maximizing conversions
    const scoredMoves = availableMoves.map(move => {
      let score = 0;
      const key = `${move.row},${move.col}`;
      const piece = gameState.board[move.row][move.col].type;

      // Calculate path to see how many tiles we convert
      const path = getPath(botPos, move, botAbility);
      let conversionCount = 0;
      path.forEach(pos => {
        const pathKey = `${pos.row},${pos.col}`;
        if (gameState.gameMode !== 'casual' && gameState.player1Converted.has(pathKey)) {
          conversionCount++; // Capturing opponent tile (not in casual)
        } else if (!gameState.player2Converted.has(pathKey)) {
          conversionCount++; // Capturing neutral tile
        }
      });

      // High priority: capturing opponent tiles (15 points per tile) - not in casual mode
      if (gameState.gameMode !== 'casual') {
        const opponentTilesInPath = path.filter(pos =>
          gameState.player1Converted.has(`${pos.row},${pos.col}`)
        ).length;
        score += opponentTilesInPath * 15;
      }

      // Medium priority: total conversion count (5 points per tile)
      score += conversionCount * 5;

      // High priority: acquiring powerful abilities (much higher values)
      const pieceValues = { 'Q': 12, 'R': 10, 'B': 9, 'N': 8, 'P': 3, 'K': 0 };
      if (!gameState.player2Converted.has(key) && !gameState.player1Converted.has(key)) {
        score += pieceValues[piece] || 0;
      }

      // HARDCORE MODE: Avoid king danger
      if (gameState.gameMode === 'hardcore') {
        // Check if this move would expose our king to capture
        const opponentMoves = getValidMovesForPlayer(
          gameState.board,
          opponentPos,
          opponentAbility,
          1,
          gridSize,
          { ...gameState, player2Pos: move },
          move
        );

        const isDangerous = opponentMoves.some(oppMove => {
          if (oppMove.row === move.row && oppMove.col === move.col) return true;
          const oppPath = getPath(opponentPos, oppMove, opponentAbility);
          return oppPath.some(pos => pos.row === move.row && pos.col === move.col);
        });

        if (isDangerous) {
          score -= 1000; // Heavily penalize dangerous moves
        }
      }

      // Bonus for moves that get us closer to player's position (aggressive) - but not in hardcore if dangerous
      const distToPlayer = Math.abs(move.row - gameState.player1Pos.row) +
                          Math.abs(move.col - gameState.player1Pos.col);
      score += Math.max(0, 10 - distToPlayer);

      // Bonus for center control
      const center = gridSize / 2;
      const distToCenter = Math.abs(move.row - center) + Math.abs(move.col - center);
      score += Math.max(0, 5 - distToCenter);

      // Small randomness to avoid predictability (only 1 point variance)
      score += Math.random();

      return { move, score };
    });

    scoredMoves.sort((a, b) => b.score - a.score);

    // Pick the best move (top 15% of moves for slight variety)
    const topCount = Math.max(1, Math.ceil(scoredMoves.length * 0.15));
    const topMoves = scoredMoves.slice(0, topCount);
    const selectedMove = topMoves[Math.floor(Math.random() * topMoves.length)].move;

    const to = selectedMove;
    const from = botPos;
    const currentAbility = botAbility;

    const isHardcoreMode = gameState.gameMode === 'hardcore';

    // HARDCORE MODE: Check king capture and end immediately
    if (isHardcoreMode) {
      // Check if landing directly on opponent king
      if (to.row === opponentPos.row && to.col === opponentPos.col) {
        console.log('💀 HARDCORE MODE: Bot captured player king - INSTANT WIN FOR BOT!');
        console.log('📊 Recording bot hardcore win NOW...');

        // Record match result IMMEDIATELY
        const ratingUpdate = await recordMatchResult(2, gameState);
        console.log('✅ Bot hardcore match recorded, rating update:', ratingUpdate);

        if (ratingUpdate.player1NewRating) {
          setPlayer1Rating(ratingUpdate.player1NewRating);
        }
        if (ratingUpdate.player2NewRating) {
          setPlayer2Rating(ratingUpdate.player2NewRating);
          setOpponentRating(ratingUpdate.player2NewRating);
        }

        // Mark game as completed so forfeit won't trigger
        setGameResultRecorded(true);
        setGameInProgress(false);
        localStorage.removeItem('gameInProgress');

        setWinner(2);
        setShowWinDialog(true);

        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#ef4444', '#f87171', '#fca5a5']
        });

        setIsBotThinking(false);
        return;
      }
    }

    // NORMAL GAME FLOW: Process tile conversion (for all modes if no king was captured)
    // Get the path of this move for normal tile conversion
    const movePath = getPath(from, to, currentAbility);
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));

    // Convert tiles along path - capturing opponent's tiles based on game mode
    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);

    movePath.forEach(pos => {
      const key = `${pos.row},${pos.col}`;
      // CASUAL MODE: Don't capture opponent tiles, only neutral tiles
      if (gameState.gameMode === 'casual') {
        if (!player1Converted.has(key)) {
          player2Converted.add(key);
        }
      } else {
        // CONQUEST/HARDCORE: Can capture opponent tiles
        player2Converted.add(key);
        player1Converted.delete(key);
      }
    });

    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    const toKey = `${to.row},${to.col}`;
    const wasAlreadyConverted = gameState.player2Converted.has(toKey) || gameState.player1Converted.has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    // Create new state
    const newState: GameState = {
      ...gameState,
      board: newBoard,
      currentPlayer: 1,
      player1Converted,
      player2Converted,
      player2Pos: to,
      player2Ability: newAbility,
      player2Moves: gameState.player2Moves + 1,
    };

    // Maze Runner bot logic
    if (gameState.gameMode === 'maze' && gameState.currentPlayer === 2) {
      const movesThisTurn = (gameState.player2MovesThisTurn || 0) + 1;
      const nextPlayer = movesThisTurn >= 4 ? 1 : 2;
      
      const newState: GameState = {
        ...gameState,
        board: newBoard,
        currentPlayer: nextPlayer,
        player2Converted,
        player1Converted,
        player2Pos: to,
        player2Ability: newAbility,
        player2Moves: gameState.player2Moves + 1,
        player2MovesThisTurn: nextPlayer === 2 ? movesThisTurn : 0,
        mazePhase: nextPlayer === 1 ? 'piece' : 'piece'
      };
      setGameState(newState);
      setIsBotThinking(false);
      return;
    }

    // Standard win condition: all tiles converted
    const totalTiles = gridSize * gridSize;
    const p1Score = newState.player1Converted.size;
    const p2Score = newState.player2Converted.size;
    setPlayer1TileCount(p1Score);
    setPlayer2TileCount(p2Score);

    if (p1Score + p2Score >= totalTiles) {
      const gameWinner = p1Score > p2Score ? 1 : 2;
      console.log('🏆 BOT GAME ENDED - Winner: Player', gameWinner);
      console.log('📊 Recording bot match result NOW...');

      setGameState(newState);

      // Record match result IMMEDIATELY and update ratings
      const ratingUpdate = await recordMatchResult(gameWinner, newState);
      console.log("✅ Bot match recorded, rating update received:", ratingUpdate);

      if (ratingUpdate.player1NewRating) {
        console.log("Updating player 1 rating to:", ratingUpdate.player1NewRating);
        setPlayer1Rating(ratingUpdate.player1NewRating);
      }
      if (ratingUpdate.player2NewRating) {
        console.log("Updating player 2 rating to:", ratingUpdate.player2NewRating);
        setPlayer2Rating(ratingUpdate.player2NewRating);
        setOpponentRating(ratingUpdate.player2NewRating);
      }

      setWinner(gameWinner);
      setShowWinDialog(true);

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    } else {
      setGameState(newState);
    }

    setIsBotThinking(false);
  };

  const handleMove = async (to: Position) => {
    if (!gameState || winner !== null || gameState.currentPlayer !== 1) return;

    const currentPlayer = gameState.currentPlayer;
    const currentPos = gameState.player1Pos;
    const currentAbility = gameState.player1Ability;
    const opponentPos = gameState.player2Pos;

    const isHardcoreMode = gameState.gameMode === 'hardcore';

    // Validate move first (for all modes)
    if (!isValidMoveForPlayer(currentPos, to, currentAbility, currentPlayer, gridSize, gameState, opponentPos)) {
      console.log('Invalid move');
      return;
    }

    // HARDCORE MODE: Check king capture and end immediately
    if (isHardcoreMode) {
      // Check if landing directly on opponent king
      if (to.row === opponentPos.row && to.col === opponentPos.col) {
        console.log('💀 HARDCORE MODE: Player captured bot king - INSTANT WIN FOR PLAYER!');
        console.log('📊 Recording hardcore win NOW...');

        // Record match result IMMEDIATELY
        const ratingUpdate = await recordMatchResult(1, gameState);
        console.log('✅ Hardcore match recorded, rating update:', ratingUpdate);

        if (ratingUpdate.player1NewRating) {
          setPlayer1Rating(ratingUpdate.player1NewRating);
        }
        if (ratingUpdate.player2NewRating) {
          setPlayer2Rating(ratingUpdate.player2NewRating);
          setOpponentRating(ratingUpdate.player2NewRating);
        }

        // Mark game as completed so forfeit won't trigger
        setGameResultRecorded(true);
        setGameInProgress(false);
        localStorage.removeItem('gameInProgress');

        setWinner(1);
        setShowWinDialog(true);

        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#3b82f6', '#60a5fa', '#93c5fd']
        });
        return;
      }
    }

    // NORMAL GAME FLOW: Process tile conversion (for all modes if no king was captured)
    const path = getPath(currentPos, to, currentAbility);
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));

    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);

    path.forEach(pos => {
      const key = `${pos.row},${pos.col}`;
      // CASUAL MODE: Don't capture opponent tiles, only neutral tiles
      if (gameState.gameMode === 'casual') {
        if (!player2Converted.has(key)) {
          player1Converted.add(key);
        }
      } else {
        // CONQUEST/HARDCORE: Can capture opponent tiles
        player1Converted.add(key);
        player2Converted.delete(key);
      }
    });

    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    const toKey = `${to.row},${to.col}`;
    const wasAlreadyConverted = gameState.player1Converted.has(toKey) || gameState.player2Converted.has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    // Maze Runner logic
    if (gameState.gameMode === 'maze') {
      if (gameState.currentPlayer === 1) {
        if (gameState.mazePhase === 'piece') {
          // Player 1 just moved a piece, now move a wall
          const newState: GameState = {
            ...gameState,
            board: newBoard,
            player1Pos: to,
            player1Ability: newAbility,
            player1Converted,
            player2Converted,
            mazePhase: 'wall'
          };
          setGameState(newState);
          return;
        } else {
          // Player 1 just moved a wall, now it's Player 2's turn
          const newState: GameState = {
            ...gameState,
            board: newBoard, // Wall move would update board
            currentPlayer: 2,
            player2MovesThisTurn: 0,
            mazePhase: 'piece'
          };
          setGameState(newState);
          return;
        }
      }
    }

    // Maze Runner logic
    if (gameState.gameMode === 'maze') {
      if (gameState.currentPlayer === 1) {
        if (gameState.mazePhase === 'piece') {
          // Player 1 just moved a piece, now move a wall
          const newState: GameState = {
            ...gameState,
            board: newBoard,
            player1Pos: to,
            player1Ability: newAbility,
            player1Converted,
            player2Converted,
            mazePhase: 'wall'
          };
          setGameState(newState);
          return;
        } else {
          // Player 1 just moved a wall, now it's Player 2's turn
          const newState: GameState = {
            ...gameState,
            board: newBoard, // Wall move would update board
            currentPlayer: 2,
            player2MovesThisTurn: 0,
            mazePhase: 'piece'
          };
          setGameState(newState);
          return;
        }
      }
    }

    // Update state
    const newState: GameState = {
      ...gameState,
      board: newBoard,
      currentPlayer: 2,
      player1Converted,
      player2Converted,
      player1Pos: to,
      player1Ability: newAbility,
      player1Moves: gameState.player1Moves + 1,
    };

    // Standard win condition: all tiles converted
    const totalTiles = gridSize * gridSize;
    const p1Score = player1Converted.size;
    const p2Score = player2Converted.size;
    setPlayer1TileCount(p1Score);
    setPlayer2TileCount(p2Score);

    if (p1Score + p2Score >= totalTiles) {
      const gameWinner = p1Score > p2Score ? 1 : 2;
      setWinner(gameWinner);
      setShowWinDialog(true);
      setGameState(newState);

      // Record match result and update ratings
      const ratingUpdate = await recordMatchResult(gameWinner, newState);
      if (ratingUpdate.player1NewRating) {
        setPlayer1Rating(ratingUpdate.player1NewRating);
      }
      if (ratingUpdate.player2NewRating) {
        setPlayer2Rating(ratingUpdate.player2NewRating);
        setOpponentRating(ratingUpdate.player2NewRating);
      }

      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    } else {
      setGameState(newState);
    }
  };

  if (!gameState) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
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
          <Button
            onClick={() => setLocation('/two-player')}
            variant="outline"
            size="icon"
            className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
            title="Back to Menu"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 rounded-lg border border-primary/50">
              <div className={cn(
                "w-2 h-2 rounded-full",
                isConnected ? "bg-green-500 animate-pulse" : "bg-yellow-500"
              )} />
              <Wifi className="w-4 h-4 text-primary" />
              <span className="text-xs text-primary font-semibold">Online</span>
            </div>
          </div>

          <Button
            variant="outline"
            onClick={startNewGame}
            className="border-primary text-primary hover:bg-primary/10"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            New Game
          </Button>
        </div>

        {isBotThinking && (
          <Card className="mb-4 p-4 bg-primary/10 border-primary/30">
            <p className="text-center text-primary">{opponentName} is thinking...</p>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-red-500/50">
            <h2
              className="text-xl font-bold text-red-500 mb-2 cursor-pointer hover:underline"
              onClick={async () => {
                if (botProfileId) {
                  try {
                    const response = await fetch(`/api/player/public/${botProfileId}`);
                    const data = await response.json();
                    setSelectedPlayer(data);
                    setShowPlayerProfile(true);
                  } catch (e) {
                    console.error('Failed to load bot profile:', e);
                  }
                }
              }}
            >
              {opponentName}
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Rating:</span>
                <span className="font-bold text-red-500">{Math.round(opponentRating)}</span>
              </div>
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
                  <span className="font-bold text-red-500">THEIR TURN</span>
                </div>
              )}
            </div>
          </Card>

          <div className="flex items-center justify-center">
            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <div
                className="grid bg-background/30 p-2 rounded-lg"
                style={{
                  gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                  gap: `${gap}px`
                }}
              >
                {gameState.board.map((row, r) => (
                  row.map((tile, c) => {
                    const isP1 = r === gameState.player1Pos.row && c === gameState.player1Pos.col;
                    const isP2 = r === gameState.player2Pos.row && c === gameState.player2Pos.col;

                    // Determine if this tile is valid to click - use validMoves as source of truth
                    const isValid = validMoves.includes(`${r},${c}`) && gameState.currentPlayer === 1

                    const isP1Converted = gameState.player1Converted.has(`${r},${c}`);
                    const isP2Converted = gameState.player2Converted.has(`${r},${c}`);

                    // Exit squares - Player 1 needs to reach top-left (0,0), Player 2 needs bottom-right
                    const isPlayer1Exit = r === 0 && c === 0; // Where player 1 needs to capture (opponent's start)
                    const isPlayer2Exit = r === gridSize - 1 && c === gridSize - 1; // Where player 2 needs to capture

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

                          // Highlight exit squares with pulsing border - blue exit for player, red exit for opponent
                          !isP1 && !isP2 && isPlayer1Exit && "ring-2 ring-red-500 ring-offset-1 ring-offset-background animate-pulse",
                          !isP1 && !isP2 && isPlayer2Exit && "ring-2 ring-blue-500 ring-offset-1 ring-offset-background animate-pulse",

                          isValid && gameState.currentPlayer === 1 && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                          !isValid && !isP1 && !isP2 && !isPlayer1Exit && !isPlayer2Exit && "opacity-80"
                        )}
                        style={{
                          width: tileSize,
                          height: tileSize,
                          fontSize: '16px'
                        }}
                      >
                        {/* Exit square indicator */}
                        {!isP1 && !isP2 && isPlayer1Exit && (
                          <div className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-bl-md flex items-center justify-center z-20">
                            <span className="text-[8px] text-white font-bold">★</span>
                          </div>
                        )}
                        {!isP1 && !isP2 && isPlayer2Exit && (
                          <div className="absolute top-0 right-0 w-3 h-3 bg-blue-500 rounded-bl-md flex items-center justify-center z-20">
                            <span className="text-[8px] text-white font-bold">★</span>
                          </div>
                        )}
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

          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-blue-500/50">
            <h2
              className="text-xl font-bold text-blue-500 mb-2 cursor-pointer hover:underline"
              onClick={async () => {
                try {
                  const deviceId = localStorage.getItem('deviceId');
                  const response = await fetch('/api/player/profile', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ deviceId })
                  });
                  const data = await response.json();
                  setSelectedPlayer(data);
                  setShowPlayerProfile(true);
                } catch (e) {
                  console.error('Failed to load profile:', e);
                }
              }}
            >
              {playerName}
            </h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-accent">Rating:</span>
                <span className="font-bold text-blue-500">{Math.round(player1Rating)}</span>
              </div>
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
        </div>
      </div>

      {/* Player Profile Dialog */}
      <Dialog open={showPlayerProfile} onOpenChange={setShowPlayerProfile}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center gap-2">
              <User className="w-5 h-5" />
              {selectedPlayer?.profile.playerName}
            </DialogTitle>
          </DialogHeader>
          {selectedPlayer && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Rating</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.profile.rating}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Games</div>
                  <div className="text-2xl font-bold text-primary">{selectedPlayer.profile.gamesPlayed}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Wins</div>
                  <div className="text-2xl font-bold text-green-500">{selectedPlayer.profile.gamesWon}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Win Rate</div>
                  <div className="text-2xl font-bold text-primary">
                    {selectedPlayer.profile.gamesPlayed > 0
                      ? Math.round((selectedPlayer.profile.gamesWon / selectedPlayer.profile.gamesPlayed) * 100)
                      : 0}%
                  </div>
                </Card>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 pt-4 border-t border-border/30">
                <Button
                  onClick={async () => {
                    try {
                      const deviceId = localStorage.getItem('deviceId');
                      const profileResponse = await fetch('/api/player/profile', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ deviceId })
                      });
                      const myProfile = await profileResponse.json();

                      const response = await fetch('/api/friends/request', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          requesterId: myProfile.id,
                          addresseeId: selectedPlayer.profile.id
                        })
                      });
                      if (response.ok) {
                        alert('Friend request sent!');
                      } else {
                        const error = await response.json();
                        alert(error.error || 'Failed to send friend request');
                      }
                    } catch (error) {
                      console.error('Error sending friend request:', error);
                      alert('Failed to send friend request');
                    }
                  }}
                  variant="outline"
                  className="flex-1 border-primary/50 text-primary hover:bg-primary/10"
                >
                  <UserPlus className="w-4 h-4 mr-2" />
                  Add Friend
                </Button>
                <Button
                  onClick={() => {
                    setMessagingPlayerId(selectedPlayer.profile.id);
                    setShowPlayerProfile(false);
                  }}
                  variant="outline"
                  className="flex-1 border-primary/50 text-primary hover:bg-primary/10"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send Message
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Message Compose Dialog */}
      <Dialog open={!!messagingPlayerId} onOpenChange={() => setMessagingPlayerId(null)}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-primary">Send Message</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <textarea
              value={messageContent}
              onChange={(e) => setMessageContent(e.target.value)}
              placeholder="Type your message..."
              className="w-full min-h-[120px] p-3 bg-background/50 border border-primary/30 rounded-lg text-primary resize-none"
              maxLength={500}
            />
            <div className="flex justify-between items-center">
              <span className="text-xs text-accent">{messageContent.length}/500</span>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setMessagingPlayerId(null);
                    setMessageContent('');
                  }}
                  variant="outline"
                >
                  Cancel
                </Button>
                <Button
                  onClick={async () => {
                    if (!messageContent.trim() || !messagingPlayerId) return;
                    try {
                      const deviceId = localStorage.getItem('deviceId');
                      const profileResponse = await fetch('/api/player/profile', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ deviceId })
                      });
                      const myProfile = await profileResponse.json();

                      const response = await fetch('/api/messages', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          senderId: myProfile.id,
                          receiverId: messagingPlayerId,
                          content: messageContent.trim()
                        })
                      });

                      if (response.ok) {
                        setMessageContent('');
                        alert('Message sent!');
                        setMessagingPlayerId(null);
                      } else {
                        alert('Failed to send message');
                      }
                    } catch (error) {
                      console.error('Error sending message:', error);
                      alert('Failed to send message');
                    }
                  }}
                  disabled={!messageContent.trim()}
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Send
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Win Dialog */}
      <Dialog open={showWinDialog} onOpenChange={setShowWinDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <Trophy className="w-8 h-8" />
              {winner === 1 ? 'You Win!' : `${opponentName} Wins!`}
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              <div className="space-y-3">
                <div className="text-lg">
                  <span className={winner === 1 ? "text-blue-500 font-bold" : "text-red-500 font-bold"}>
                    {winner === 1 ? 'You' : opponentName}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === 1 ? player1TileCount : player2TileCount}
                  </span> tiles
                </div>
                <div className="text-sm text-accent">
                  <span className="text-blue-500">You: {player1TileCount}</span>
                  {' - '}
                  <span className="text-red-500">{opponentName}: {player2TileCount}</span>
                </div>

                {/* Rating Changes */}
                <div className="pt-2 border-t border-border/30">
                  <div className="text-sm font-semibold text-primary mb-2">Rating Changes</div>
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-blue-500">You:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-accent">{Math.round(player1Rating - (winner === 1 ? calculateEloChange(player1Rating, player2Rating, true) : calculateEloChange(player1Rating, player2Rating, false)))}</span>
                        <span className={cn("text-sm font-bold", winner === 1 ? "text-green-500" : "text-red-500")}>
                          {winner === 1 ? '+' : ''}{Math.round(winner === 1 ? calculateEloChange(player1Rating, player2Rating, true) : calculateEloChange(player1Rating, player2Rating, false))}
                        </span>
                        <span className="text-sm text-primary">→ {Math.round(player1Rating)}</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <button
                        onClick={async () => {
                          if (botProfileId) {
                            try {
                              const response = await fetch(`/api/player/public/${botProfileId}`);
                              const data = await response.json();
                              setSelectedPlayer(data);
                              setShowPlayerProfile(true);
                              setShowWinDialog(false);
                            } catch (e) {
                              console.error('Failed to load bot profile:', e);
                            }
                          }
                        }}
                        className="text-sm text-red-500 hover:underline cursor-pointer font-semibold"
                      >
                        {opponentName}:
                      </button>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-accent">{Math.round(player2Rating - (winner === 2 ? calculateEloChange(player2Rating, player1Rating, true) : calculateEloChange(player2Rating, player1Rating, false)))}</span>
                        <span className={cn("text-sm font-bold", winner === 2 ? "text-green-500" : "text-red-500")}>
                          {winner === 2 ? '+' : ''}{Math.round(winner === 2 ? calculateEloChange(player2Rating, player1Rating, true) : calculateEloChange(player2Rating, player1Rating, false))}
                        </span>
                        <span className="text-sm text-primary">→ {Math.round(player2Rating)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex flex-col gap-2">
            <div className="flex gap-2 w-full">
              <Button onClick={startNewGame} className="flex-1 bg-primary text-primary-foreground">
                Rematch
              </Button>
              <Button onClick={() => setLocation('/two-player')} variant="outline" className="flex-1">
                Back to Menu
              </Button>
            </div>
            <Button
              onClick={async () => {
                if (botProfileId) {
                  try {
                    const response = await fetch(`/api/player/public/${botProfileId}`);
                    const data = await response.json();
                    setSelectedPlayer(data);
                    setShowPlayerProfile(true);
                    setShowWinDialog(false);
                  } catch (e) {
                    console.error('Failed to load bot profile:', e);
                  }
                }
              }}
              variant="outline"
              className="w-full border-primary/50 text-primary hover:bg-primary/10"
            >
              <Users className="w-4 h-4 mr-2" />
              View {opponentName}'s Profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}