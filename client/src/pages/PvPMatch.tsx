import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  BoardState,
  Position,
  PieceType,
  isValidMove,
  getPath
} from '@/lib/chess-logic';
import confetti from 'canvas-confetti';
import { Trophy, ArrowLeft, Wifi, User, TrendingUp, Target } from 'lucide-react';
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
import { gameWebSocket } from '@/lib/websocket';

type Player = 1 | 2;
type GameMode = 'casual' | 'conquest' | 'hardcore';

interface PvPGameState {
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

const isValidMoveForPlayer = (from: Position, to: Position, ability: PieceType, player: Player, size: number, gameState?: PvPGameState, opponentPos?: Position): boolean => {
    if (gameState && opponentPos && gameState.gameMode === 'hardcore') {
      if (to.row === opponentPos.row && to.col === opponentPos.col) {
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
    }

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
};

function getValidMovesForPlayer(
  board: BoardState,
  pos: Position,
  ability: PieceType,
  player: Player,
  gridSize: number,
  gameState: PvPGameState,
  opponentPos: Position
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

function initializeGame(mode: GameMode, gridSize: number = 8): PvPGameState {
  const board = generateSymmetricalBoard(gridSize);
  return {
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
    gameMode: mode
  };
}

export default function PvPMatch() {
  const [, setLocation] = useLocation();
  const [gridSize] = useState(8);
  const [gameState, setGameState] = useState<PvPGameState | null>(null);
  const [validMoves, setValidMoves] = useState<Set<string>>(new Set());
  const [winner, setWinner] = useState<Player | null>(null);
  const [showWinDialog, setShowWinDialog] = useState(false);

  const [roomId, setRoomId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState(false);
  const [myPlayerNumber, setMyPlayerNumber] = useState<Player>(1);
  const [opponentConnected, setOpponentConnected] = useState(false);
  const [gameStartTime, setGameStartTime] = useState(Date.now());
  const [playerName, setPlayerName] = useState('You');
  const [opponentName, setOpponentName] = useState('Opponent');
  const [playerProfileId, setPlayerProfileId] = useState<string | null>(null);
  const [opponentProfileId, setOpponentProfileId] = useState<string | null>(null);
  const [playerRating, setPlayerRating] = useState(1000);
  const [opponentRating, setOpponentRating] = useState(1000);
  const [showPlayerProfile, setShowPlayerProfile] = useState(false);
  const [selectedProfileData, setSelectedProfileData] = useState<any>(null);
  const [ratingChanges, setRatingChanges] = useState<{player1Change: number, player2Change: number, newRating1: number, newRating2: number} | null>(null);

  const loadProfile = async (profileId: string | null) => {
    if (!profileId) return;
    try {
      const response = await fetch(`/api/player/public/${profileId}`);
      const data = await response.json();
      setSelectedProfileData(data);
      setShowPlayerProfile(true);
    } catch (error) {
      console.error('Failed to load profile:', error);
    }
  };

  useEffect(() => {
    // Check if we arrived here from auto-match (data stored in sessionStorage)
    const pvpDataStr = sessionStorage.getItem('pvpMatchData');
    if (pvpDataStr) {
      try {
        const pvpData = JSON.parse(pvpDataStr);
        console.log('🎯 PvPMatch loaded from auto-match:', pvpData);

        setRoomId(pvpData.roomId);
        setIsHost(false); // Both players are guests in new system
        setMyPlayerNumber(pvpData.playerNumber); // 1 or 2
        setOpponentConnected(true);

        setPlayerName(pvpData.playerName || 'You');
        setOpponentName(pvpData.opponentName || 'Opponent');
        setPlayerProfileId(pvpData.playerProfileId || null);
        setOpponentProfileId(pvpData.opponentProfileId || null);
        setPlayerRating(pvpData.playerRating || 1000);
        setOpponentRating(pvpData.opponentRating || 1000);

        console.log(`🎮 Player setup: You are Player ${pvpData.playerNumber}, Opponent is ${pvpData.opponentName}`);
        console.log(`   Your turn: ${pvpData.playerNumber === 1 ? 'FIRST (Blue)' : 'SECOND (Red)'}`);

        // Initialize game state
        const newGameState = initializeGame(pvpData.gameSettings?.gameMode || 'conquest');
        setGameState(newGameState);
        setGameStartTime(Date.now());

        // Clear sessionStorage after reading
        sessionStorage.removeItem('pvpMatchData');

        // Connect to WebSocket for game sync
        if (!gameWebSocket.isConnected()) {
          gameWebSocket.connect();
        }

        // Re-register this socket with the server for move relay
        // Wait for connection to be established
        const registerSocket = () => {
          if (gameWebSocket.isConnected()) {
            gameWebSocket.send('register_player', {
              roomId: pvpData.roomId,
              playerNumber: pvpData.playerNumber
            });
            console.log(`🔌 Re-registered Player ${pvpData.playerNumber} socket for room ${pvpData.roomId}`);
          } else {
            // Wait for connection, then register
            setTimeout(registerSocket, 100);
          }
        };
        registerSocket();

        console.log(`✅ PvP Match Ready - Room: ${pvpData.roomId}, You: Player ${pvpData.playerNumber}`);
      } catch (error) {
        console.error('Failed to parse PvP match data:', error);
        setLocation('/');
      }
    } else {
      // No auto-match data, redirect to home
      console.log('No PvP match data found, redirecting to home');
      setLocation('/');
    }
  }, []);

  useEffect(() => {
    if (!gameWebSocket.isConnected()) {
      gameWebSocket.connect();
    }

    const handleGuestMove = (data: any) => {
      console.log(`📥 Player ${myPlayerNumber} received opponent's move`);
      const { newState, winner: receivedWinner } = data;

      console.log(`   Current player in received state: ${newState.currentPlayer}`);
      console.log(`   My player number: ${myPlayerNumber}`);
      console.log(`   Is it my turn now? ${newState.currentPlayer === myPlayerNumber}`);

      const convertedState = {
        ...newState,
        player1Converted: new Set(newState.player1Converted),
        player2Converted: new Set(newState.player2Converted),
      };

      setGameState(convertedState);
      console.log(`✅ Player ${myPlayerNumber} updated local game state`);

      if (receivedWinner && !winner) {
        setTimeout(() => {
          setWinner(receivedWinner);
          setShowWinDialog(true);
          confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: receivedWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
          });
        }, 100);
      }
    };

    gameWebSocket.on('guest_move', handleGuestMove);

    return () => {
      gameWebSocket.off('guest_move', handleGuestMove);
    };
  }, [roomId, winner, myPlayerNumber]);

  useEffect(() => {
    if (!gameState || winner) {
      setValidMoves(new Set());
      return;
    }

    // Only show valid moves if it's this player's turn
    if (gameState.currentPlayer !== myPlayerNumber) {
      setValidMoves(new Set());
      console.log(`⏸️ Not your turn - waiting for Player ${gameState.currentPlayer}, you are Player ${myPlayerNumber}`);
      return;
    }

    console.log(`✅ Your turn - Player ${myPlayerNumber}, calculating moves...`);

    const currentPos = myPlayerNumber === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = myPlayerNumber === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = myPlayerNumber === 1 ? gameState.player2Pos : gameState.player1Pos;

    console.log(`   Current pos: (${currentPos.row}, ${currentPos.col}), Ability: ${currentAbility}`);

    const moves = getValidMovesForPlayer(
      gameState.board,
      currentPos,
      currentAbility,
      myPlayerNumber,
      gridSize,
      gameState,
      opponentPos
    );

    console.log(`   Found ${moves.length} valid moves for Player ${myPlayerNumber}`);

    const moveSet = new Set(moves.map(m => `${m.row},${m.col}`));

    if (gameState.gameMode === 'hardcore') {
      if (isValidMoveForPlayer(currentPos, opponentPos, currentAbility, myPlayerNumber, gridSize, gameState, opponentPos)) {
        moveSet.add(`${opponentPos.row},${opponentPos.col}`);
        console.log(`   Added opponent capture at (${opponentPos.row}, ${opponentPos.col})`);
      }
    }

    setValidMoves(moveSet);
  }, [gameState, winner, gridSize, myPlayerNumber]);

  const recordMatchResult = async (winnerId: Player | null) => {
    if (!playerProfileId || !opponentProfileId) {
      console.log('❌ Missing profile IDs, cannot record match');
      console.log('   playerProfileId:', playerProfileId);
      console.log('   opponentProfileId:', opponentProfileId);
      return;
    }

    const duration = Math.floor((Date.now() - gameStartTime) / 1000);
    const movesPlayed = gameState ? (gameState.player1Moves + gameState.player2Moves) : 0;

    const player1Id = myPlayerNumber === 1 ? playerProfileId : opponentProfileId;
    const player2Id = myPlayerNumber === 1 ? opponentProfileId : playerProfileId;

    // Determine winner ID based on actual player IDs
    let actualWinnerId = null;
    if (winnerId !== null) {
      actualWinnerId = winnerId === 1 ? player1Id : player2Id;
    }

    console.log('📊 Recording PvP match result...');
    console.log('   Player 1 ID:', player1Id);
    console.log('   Player 2 ID:', player2Id);
    console.log('   Winner ID:', actualWinnerId);
    console.log('   Winner Player:', winnerId);
    console.log('   Moves:', movesPlayed);
    console.log('   Duration:', duration, 'seconds');
    console.log('   Game Mode:', gameState?.gameMode || 'conquest');

    try {
      const response = await fetch('/api/match/result', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          player1Id,
          player2Id,
          isBot: false,
          winnerId: actualWinnerId,
          gameMode: gameState?.gameMode || 'conquest',
          movesPlayed,
          durationSeconds: duration,
        }),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Match result recorded:', result);
        console.log(`   Player 1 rating: ${result.newRating1} (${result.player1RatingChange >= 0 ? '+' : ''}${result.player1RatingChange})`);
        console.log(`   Player 2 rating: ${result.newRating2} (${result.player2RatingChange >= 0 ? '+' : ''}${result.player2RatingChange})`);

        // Show rating change to user
        const myRatingChange = myPlayerNumber === 1 ? result.player1RatingChange : result.player2RatingChange;
        const myNewRating = myPlayerNumber === 1 ? result.newRating1 : result.newRating2;
        const outcomeText = winnerId === null ? 'Draw' : (winnerId === myPlayerNumber ? 'You Won!' : 'You Lost');
        alert(`Match Complete!\n\n${outcomeText}\nRating: ${myNewRating} (${myRatingChange >= 0 ? '+' : ''}${myRatingChange})`);

        // Store rating changes
        setRatingChanges({
          player1Change: result.player1RatingChange,
          player2Change: result.player2RatingChange,
          newRating1: result.newRating1,
          newRating2: result.newRating2
        });

        // Update local ratings based on which player we are
        if (myPlayerNumber === 1) {
          setPlayerRating(result.newRating1);
          setOpponentRating(result.newRating2);
        } else {
          setPlayerRating(result.newRating2);
          setOpponentRating(result.newRating1);
        }
      } else {
        const errorText = await response.text();
        console.error('❌ Failed to record PvP match:', response.status, errorText);
      }
    } catch (error) {
      console.error('❌ Error recording PvP match:', error);
    }
  };

  const handleMove = (to: Position) => {
    if (!gameState || winner) {
      console.log('❌ Cannot move: game not ready or already won');
      return;
    }

    if (gameState.currentPlayer !== myPlayerNumber) {
      console.log('❌ Not your turn');
      return;
    }

    const currentPos = gameState.currentPlayer === 1 ? gameState.player1Pos : gameState.player2Pos;
    const currentAbility = gameState.currentPlayer === 1 ? gameState.player1Ability : gameState.player2Ability;
    const opponentPos = gameState.currentPlayer === 1 ? gameState.player2Pos : gameState.player1Pos;

    const isValid = validMoves.has(`${to.row},${to.col}`)
    if (!isValid) {
      console.log('❌ Invalid move');
      return;
    }

    console.log(`✅ Player ${myPlayerNumber} making move to (${to.row}, ${to.col})`);

    const isDirectKingCapture = to.row === opponentPos.row && to.col === opponentPos.col;
    let capturedOpponentKingInPath = false;

    if (gameState.gameMode === 'hardcore') {
      const path = getPath(currentPos, to, currentAbility);
      capturedOpponentKingInPath = path.some(pos =>
        pos.row === opponentPos.row && pos.col === opponentPos.col
      );
    }

    // Get the path for tile conversion
    const movePath = getPath(currentPos, to, currentAbility);
    const newBoard = gameState.board.map(row => row.map(tile => ({ ...tile })));

    // Convert tiles along path - capturing opponent's tiles based on game mode
    const player1Converted = new Set(gameState.player1Converted);
    const player2Converted = new Set(gameState.player2Converted);

    movePath.forEach(pos => {
      const key = `${pos.row},${pos.col}`;
      if (gameState.currentPlayer === 1) {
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
      } else {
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
      }
    });

    // Get new ability from landing tile
    const landingTile = gameState.board[to.row][to.col];
    let newAbility: PieceType = landingTile.type;

    // Check if tile was already converted before this move
    const opponentConverted = gameState.currentPlayer === 1 ? gameState.player2Converted : gameState.player1Converted;
    const ownConverted = gameState.currentPlayer === 1 ? gameState.player1Converted : gameState.player2Converted;
    const toKey = `${to.row},${to.col}`;

    const wasAlreadyConverted = ownConverted.has(toKey) || opponentConverted.has(toKey);

    if (wasAlreadyConverted) {
      newAbility = 'K';
    }

    let gameWinner: Player | null = null;

    if (gameState.gameMode === 'hardcore' && (isDirectKingCapture || capturedOpponentKingInPath)) {
      gameWinner = gameState.currentPlayer;
      console.log(`🏆 HARDCORE WIN! Player ${gameWinner} captured opponent's king!`);
    } else {
      const player1AllConverted = gameState.currentPlayer === 1
        ? Array.from(player1Converted).every(pos => {
            const [r, c] = pos.split(',').map(Number);
            return newBoard[r][c].isKing;
          })
        : Array.from(gameState.player1Converted).every(pos => {
            const [r, c] = pos.split(',').map(Number);
            return newBoard[r][c].isKing;
          });

      const player2AllConverted = gameState.currentPlayer === 2
        ? Array.from(player2Converted).every(pos => {
            const [r, c] = pos.split(',').map(Number);
            return newBoard[r][c].isKing;
          })
        : Array.from(gameState.player2Converted).every(pos => {
            const [r, c] = pos.split(',').map(Number);
            return newBoard[r][c].isKing;
          });

      if (player1AllConverted && gameState.player1Converted.size > 0) {
        gameWinner = 1;
      } else if (player2AllConverted && gameState.player2Converted.size > 0) {
        gameWinner = 2;
      }
    }

    const newState: PvPGameState = {
      ...gameState,
      board: newBoard,
      player1Pos: gameState.currentPlayer === 1 ? to : gameState.player1Pos,
      player2Pos: gameState.currentPlayer === 2 ? to : gameState.player2Pos,
      player1Ability: gameState.currentPlayer === 1 ? newAbility : gameState.player1Ability,
      player2Ability: gameState.currentPlayer === 2 ? newAbility : gameState.player2Ability,
      player1Converted: player1Converted,
      player2Converted: player2Converted,
      currentPlayer: (gameState.currentPlayer === 1 ? 2 : 1) as Player
    };

    // Update local state first
    setGameState(newState);

    if (gameWinner) {
      console.log('🏆 GAME ENDED - Winner: Player', gameWinner);
      console.log('📊 Recording match result NOW...');

      // Record match result IMMEDIATELY - don't wait
      recordMatchResult(gameWinner);

      setWinner(gameWinner);
      setShowWinDialog(true);

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: gameWinner === 1 ? ['#3b82f6', '#60a5fa', '#93c5fd'] : ['#ef4444', '#f87171', '#fca5a5']
      });
    }

    // ALWAYS send the move to the opponent, regardless of player number
    if (roomId && opponentConnected) {
      const isHardcoreWin = gameState.gameMode === 'hardcore' && (isDirectKingCapture || capturedOpponentKingInPath);

      const stateToSend = {
        ...newState,
        player1Converted: Array.from(newState.player1Converted),
        player2Converted: Array.from(newState.player2Converted),
      };

      console.log(`📤 Player ${myPlayerNumber} sending move to opponent via WebSocket`);
      console.log(`   Room: ${roomId}`);
      console.log(`   Move: (${currentPos.row},${currentPos.col}) -> (${to.row},${to.col})`);
      console.log(`   New current player: ${newState.currentPlayer}`);
      console.log(`   Winner: ${gameWinner || 'none'}`);
      console.log(`   WebSocket connected: ${gameWebSocket.isConnected()}`);

      // Both players send via guest_move channel with their player number
      gameWebSocket.send('guest_move', {
        roomId,
        playerNumber: myPlayerNumber, // Add player identification
        newState: stateToSend,
        winner: gameWinner || undefined,
        isHardcoreWin,
        capturedKingPos: isHardcoreWin ? opponentPos : undefined
      });

      console.log(`✅ Move sent successfully`);
    }
  };

  if (!gameState) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4" />
          <p className="text-primary">Loading PvP match...</p>
        </div>
      </div>
    );
  }

  const tileSize = 40;
  const gap = 6;

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 relative overflow-hidden"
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
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-display font-bold text-primary text-shadow-glow">
              PvP Match
            </h1>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/20 rounded-lg border border-primary/50">
              <div className={cn(
                "w-2 h-2 rounded-full bg-green-500 animate-pulse"
              )} />
              <Wifi className="w-4 h-4 text-primary" />
              <span className="text-xs text-primary font-semibold">Online</span>
            </div>
          </div>
          <div className="w-20" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-4 bg-card/50 backdrop-blur-sm border-2 border-red-500/50">
            <h2 className="text-xl font-bold text-red-500 mb-2">
              <span
                className="cursor-pointer hover:underline"
                onClick={() => {
                  const profileId = myPlayerNumber === 2 ? playerProfileId : opponentProfileId;
                  loadProfile(profileId);
                }}
              >
                {myPlayerNumber === 2 ? playerName : opponentName}
              </span>
              {myPlayerNumber === 2 ? ' (You)' : ''}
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
              {gameState.currentPlayer === 2 && myPlayerNumber === 2 && (
                <div className="text-center mt-3 px-3 py-2 bg-red-500/20 rounded-lg border border-red-500/50">
                  <span className="font-bold text-red-500">YOUR TURN</span>
                </div>
              )}
              {gameState.currentPlayer === 2 && myPlayerNumber === 1 && (
                <div className="text-center mt-3 px-3 py-2 bg-gray-500/20 rounded-lg border border-gray-500/50">
                  <span className="font-bold text-gray-500">OPPONENT'S TURN</span>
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
                    const isValid = validMoves.has(`${r},${c}`)
                    const isP1Converted = gameState.player1Converted.has(`${r},${c}`);
                    const isP2Converted = gameState.player2Converted.has(`${r},${c}`);

                    return (
                      <button
                        key={`${r}-${c}`}
                        onClick={() => isValid && handleMove({ row: r, col: c })}
                        disabled={!isValid}
                        className={cn(
                          "rounded-md flex items-center justify-center relative overflow-hidden",
                          "transition-all duration-200 border-2",
                          "bg-card border-border/30",
                          isP1Converted && !isP1 && "bg-blue-500/10 border-blue-500/30",
                          isP2Converted && !isP2 && "bg-red-500/10 border-red-500/30",
                          isP1 && "bg-blue-500 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.6)] z-10 scale-110",
                          isP2 && "bg-red-500 border-red-500 shadow-[0_0_20px_rgba(239,68,68,0.6)] z-10 scale-110",
                          isValid && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                          !isValid && !isP1 && !isP2 && "opacity-80"
                        )}
                        style={{
                          width: tileSize,
                          height: tileSize,
                          fontSize: '16px'
                        }}
                      >
                        {isValid && (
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
            <h2 className="text-xl font-bold text-blue-500 mb-2">
              <span
                className="cursor-pointer hover:underline"
                onClick={() => {
                  const profileId = myPlayerNumber === 1 ? playerProfileId : opponentProfileId;
                  loadProfile(profileId);
                }}
              >
                {myPlayerNumber === 1 ? playerName : opponentName}
              </span>
              {myPlayerNumber === 1 ? ' (You)' : ''}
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
              {gameState.currentPlayer === 1 && myPlayerNumber === 1 && (
                <div className="text-center mt-3 px-3 py-2 bg-blue-500/20 rounded-lg border border-blue-500/50">
                  <span className="font-bold text-blue-500">YOUR TURN</span>
                </div>
              )}
              {gameState.currentPlayer === 1 && myPlayerNumber === 2 && (
                <div className="text-center mt-3 px-3 py-2 bg-gray-500/20 rounded-lg border border-gray-500/50">
                  <span className="font-bold text-gray-500">OPPONENT'S TURN</span>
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
              {winner === myPlayerNumber ? 'You Win!' : 'Opponent Wins!'}
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              <div className="space-y-4">
                <div className="text-lg">
                  <span className={winner === 1 ? "text-blue-500 font-bold" : "text-red-500 font-bold"}>
                    {winner === 1 ? (myPlayerNumber === 1 ? playerName : opponentName) : (myPlayerNumber === 2 ? playerName : opponentName)}
                  </span> controlled{' '}
                  <span className="font-bold text-primary">
                    {winner === 1 ? gameState.player1Converted.size : gameState.player2Converted.size}
                  </span> tiles
                </div>

                {/* Rating Changes */}
                {ratingChanges && (
                  <div className="pt-2 border-t border-border/30">
                    <div className="text-sm font-semibold text-primary mb-2">Rating Changes</div>
                    <div className="space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-blue-500">{myPlayerNumber === 1 ? 'You' : opponentName}:</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-accent">
                            {myPlayerNumber === 1 ? (playerRating - ratingChanges.player1Change) : (opponentRating - ratingChanges.player1Change)}
                          </span>
                          <span className={`text-sm font-bold ${ratingChanges.player1Change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {ratingChanges.player1Change >= 0 ? '+' : ''}{ratingChanges.player1Change}
                          </span>
                          <span className="text-sm text-primary">→ {ratingChanges.newRating1}</span>
                        </div>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-red-500">{myPlayerNumber === 2 ? 'You' : opponentName}:</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-accent">
                            {myPlayerNumber === 2 ? (playerRating - ratingChanges.player2Change) : (opponentRating - ratingChanges.player2Change)}
                          </span>
                          <span className={`text-sm font-bold ${ratingChanges.player2Change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {ratingChanges.player2Change >= 0 ? '+' : ''}{ratingChanges.player2Change}
                          </span>
                          <span className="text-sm text-primary">→ {ratingChanges.newRating2}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col gap-2">
            <div className="flex gap-2 w-full">
              <Button
                onClick={() => {
                  // Request rematch - navigate back to online multiplayer to find new match
                  setLocation('/online-multiplayer');
                }}
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Rematch
              </Button>
              <Button
                onClick={() => setLocation('/')}
                variant="outline"
                className="flex-1"
              >
                Menu
              </Button>
            </div>
            <Button
              onClick={() => {
                loadProfile(opponentProfileId);
                setShowWinDialog(false);
              }}
              variant="outline"
              className="w-full border-primary/50 text-primary hover:bg-primary/10"
            >
              <User className="w-4 h-4 mr-2" />
              View {opponentName}'s Profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Player Profile Dialog */}
      <Dialog open={showPlayerProfile} onOpenChange={setShowPlayerProfile}>
        <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-primary flex items-center gap-2">
              <User className="w-5 h-5" />
              {selectedProfileData?.profile.playerName}
            </DialogTitle>
          </DialogHeader>
          {selectedProfileData && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Rating</div>
                  <div className="text-2xl font-bold text-primary">{selectedProfileData.rating}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Games</div>
                  <div className="text-2xl font-bold text-primary">{selectedProfileData.gamesPlayed}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Wins</div>
                  <div className="text-2xl font-bold text-green-500">{selectedProfileData.gamesWon}</div>
                </Card>
                <Card className="p-3 bg-background/50 border-primary/30">
                  <div className="text-sm text-accent">Win Rate</div>
                  <div className="text-2xl font-bold text-primary">
                    {selectedProfileData.gamesPlayed > 0
                      ? Math.round((selectedProfileData.gamesWon / selectedProfileData.gamesPlayed) * 100)
                      : 0}%
                  </div>
                </Card>
              </div>

              {/* Recent Matches */}
              {selectedProfileData.recentMatches && selectedProfileData.recentMatches.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-primary mb-2">Recent Matches</h3>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedProfileData.recentMatches.slice(0, 10).map((match: any) => {
                      const isWin = match.winnerId === selectedProfileData.profile.id;
                      const isDraw = !match.winnerId;
                      return (
                        <Card key={match.id} className="p-2 bg-background/30 border-primary/20">
                          <div className="flex justify-between text-sm">
                            <div className="flex items-center gap-2">
                              {isWin ? (
                                <Trophy className="w-3 h-3 text-green-500" />
                              ) : isDraw ? (
                                <Target className="w-3 h-3 text-yellow-500" />
                              ) : (
                                <Target className="w-3 h-3 text-red-500" />
                              )}
                              <span className={isWin ? 'text-green-500' : isDraw ? 'text-yellow-500' : 'text-red-500'}>
                                {isWin ? 'Win' : isDraw ? 'Draw' : 'Loss'}
                              </span>
                            </div>
                            <span className="text-accent capitalize">{match.gameMode}</span>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}