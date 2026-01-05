import React, { useEffect, useState, useRef } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ArrowLeft } from "lucide-react";
import generatedBg from "@assets/generated_images/subtle_dark_royal_background_pattern.png";
import { gameWebSocket } from '@/lib/websocket';

type PieceType = "R" | "N" | "B" | "Q";
type Owner = "W" | "B";

interface Piece {
  id: string;
  owner: Owner;
  type: PieceType;
  square: string;
  captured: boolean;
}

interface GameState {
  pieces: Piece[];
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
}

const FIXED_LABYRINTH = {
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

const canonicalEdgeKey = (a: string, b: string): string => {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
};

const getPieceSymbol = (type: PieceType) => {
  const symbols = { R: "♜", N: "♞", B: "♝", Q: "♛" };
  return symbols[type];
};

const squareToCoords = (square: string): [number, number] => {
  const file = square.charCodeAt(0) - 97;
  const rank = parseInt(square[1]) - 1;
  return [rank, file];
};

const coordsToSquare = (rank: number, file: number): string => {
  return String.fromCharCode(97 + file) + (rank + 1);
};

const isOrthAdjacent = (sq1: string, sq2: string): boolean => {
  const [r1, f1] = squareToCoords(sq1);
  const [r2, f2] = squareToCoords(sq2);
  return (
    (Math.abs(r1 - r2) === 1 && f1 === f2) ||
    (Math.abs(f1 - f2) === 1 && r1 === r2)
  );
};

const isDiagAdjacent = (sq1: string, sq2: string): boolean => {
  const [r1, f1] = squareToCoords(sq1);
  const [r2, f2] = squareToCoords(sq2);
  return Math.abs(r1 - r2) === 1 && Math.abs(f1 - f2) === 1;
};

const getLegalMoves = (
  piece: Piece,
  pieces: Piece[],
  blockedOrth: Set<string>,
  blockedDiag: Set<string>,
): string[] => {
  const moves: string[] = [];
  const [startRank, startFile] = squareToCoords(piece.square);
  const occupancy = new Map<string, Piece>();
  pieces.filter((p) => !p.captured).forEach((p) => occupancy.set(p.square, p));

  if (piece.type === "N") {
    const knightMoves = [
      [-2, -1],
      [-2, 1],
      [-1, -2],
      [-1, 2],
      [1, -2],
      [1, 2],
      [2, -1],
      [2, 1],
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
  } else if (piece.type === "R" || piece.type === "Q") {
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    for (const [dr, df] of dirs) {
      let r = startRank;
      let f = startFile;

      while (true) {
        const nextR = r + dr;
        const nextF = f + df;

        if (nextR < 0 || nextR >= 8 || nextF < 0 || nextF >= 8) break;

        const currentSq = coordsToSquare(r, f);
        const nextSq = coordsToSquare(nextR, nextF);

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

  if (piece.type === "B" || piece.type === "Q") {
    const dirs = [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ];
    for (const [dr, df] of dirs) {
      let r = startRank;
      let f = startFile;

      while (true) {
        const nextR = r + dr;
        const nextF = f + df;

        if (nextR < 0 || nextR >= 8 || nextF < 0 || nextF >= 8) break;

        const currentSq = coordsToSquare(r, f);
        const nextSq = coordsToSquare(nextR, nextF);

        if (blockedDiag.has(canonicalEdgeKey(currentSq, nextSq))) break;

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
};

const computeVisibility = (
  pieces: Piece[],
  blockedOrth: Set<string>,
  blockedDiag: Set<string>,
  isRunnerMode: boolean = false,
): { W: Set<string>; B: Set<string> } => {
  const visibility = { W: new Set<string>(), B: new Set<string>() };

  for (const piece of pieces.filter((p) => !p.captured)) {
    const legalMoves = getLegalMoves(piece, pieces, blockedOrth, blockedDiag);

    for (const enemyPiece of pieces.filter(
      (p) => !p.captured && p.owner !== piece.owner,
    )) {
      if (legalMoves.includes(enemyPiece.square)) {
        visibility[piece.owner].add(enemyPiece.id);
      }
    }
  }

  // In Runner mode, apply stricter line-of-sight rules
  // Only show pieces that are in direct line of movement from the runner
  if (isRunnerMode) {
    const whiteRunner = pieces.find((p) => p.owner === 'W' && !p.captured);

    if (whiteRunner) {
      const newWhiteVisibility = new Set<string>();

      // Check each enemy piece to see if it's in line of sight
      for (const enemyPiece of pieces.filter(
        (p) => !p.captured && p.owner === 'B',
      )) {
        // Check if there's a clear path from runner to enemy piece
        const [runnerRank, runnerFile] = squareToCoords(whiteRunner.square);
        const [enemyRank, enemyFile] = squareToCoords(enemyPiece.square);

        const dr = enemyRank - runnerRank;
        const df = enemyFile - runnerFile;

        // Check if it's in rook's line of sight (straight line)
        const isStraightLine = (dr === 0 || df === 0);

        if (isStraightLine) {
          // Check if path is clear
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

              // Check for wall blocking the path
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
};

// Helper function to find the next non-captured piece index
// Returns the next valid index, or -1 if all pieces are captured
const findNextActivePieceIndex = (
  pieces: Piece[],
  moveOrder: string[],
  currentIndex: number,
  maxPieces: number
): number => {
  // Try each index starting from the next one
  for (let i = 1; i <= maxPieces; i++) {
    const nextIndex = (currentIndex + i) % maxPieces;
    const pieceId = moveOrder[nextIndex];
    const piece = pieces.find(p => p.id === pieceId);
    // If piece exists and is not captured, return this index
    if (piece && !piece.captured) {
      return nextIndex;
    }
  }
  // All pieces are captured
  return -1;
};

// Check if a player has any non-captured pieces left
const hasActivePieces = (pieces: Piece[], owner: Owner): boolean => {
  return pieces.some(p => p.owner === owner && !p.captured);
};

const moveWall = (
  oldSquare: string,
  oldEdge: "top" | "bottom" | "left" | "right",
  newSquare: string,
  newEdge: "top" | "bottom" | "left" | "right",
  blockedOrth: Set<string>,
): Set<string> => {
  const newOrth = new Set(blockedOrth);

  const [oldRank, oldFile] = squareToCoords(oldSquare);
  let oldAdjacentSquare: string | null = null;

  if (oldEdge === "top" && oldRank < 7) {
    oldAdjacentSquare = coordsToSquare(oldRank + 1, oldFile);
  } else if (oldEdge === "bottom" && oldRank > 0) {
    oldAdjacentSquare = coordsToSquare(oldRank - 1, oldFile);
  } else if (oldEdge === "left" && oldFile > 0) {
    oldAdjacentSquare = coordsToSquare(oldRank, oldFile - 1);
  } else if (oldEdge === "right" && oldFile < 7) {
    oldAdjacentSquare = coordsToSquare(oldRank, oldFile + 1);
  }

  if (oldAdjacentSquare) {
    const oldEdgeKey = canonicalEdgeKey(oldSquare, oldAdjacentSquare);
    newOrth.delete(oldEdgeKey);

    const oldMirrorRank = 7 - oldRank;
    const oldMirrorSquare = coordsToSquare(oldMirrorRank, oldFile);
    const [oldMirrorAdjRank, oldMirrorAdjFile] =
      squareToCoords(oldAdjacentSquare);
    const oldMirrorAdjSquare = coordsToSquare(
      7 - oldMirrorAdjRank,
      oldMirrorAdjFile,
    );
    const oldMirrorEdgeKey = canonicalEdgeKey(
      oldMirrorSquare,
      oldMirrorAdjSquare,
    );
    newOrth.delete(oldMirrorEdgeKey);
  }

  const [newRank, newFile] = squareToCoords(newSquare);
  let newAdjacentSquare: string | null = null;

  if (newEdge === "top" && newRank < 7) {
    newAdjacentSquare = coordsToSquare(newRank + 1, newFile);
  } else if (newEdge === "bottom" && newRank > 0) {
    newAdjacentSquare = coordsToSquare(newRank - 1, newFile);
  } else if (newEdge === "left" && newFile > 0) {
    newAdjacentSquare = coordsToSquare(newRank, newFile - 1);
  } else if (newEdge === "right" && newFile < 7) {
    newAdjacentSquare = coordsToSquare(newRank, newFile + 1);
  }

  if (newAdjacentSquare) {
    const newEdgeKey = canonicalEdgeKey(newSquare, newAdjacentSquare);
    newOrth.add(newEdgeKey);

    const newMirrorRank = 7 - newRank;
    const newMirrorSquare = coordsToSquare(newMirrorRank, newFile);
    const [newMirrorAdjRank, newMirrorAdjFile] =
      squareToCoords(newAdjacentSquare);
    const newMirrorAdjSquare = coordsToSquare(
      7 - newMirrorAdjRank,
      newMirrorAdjFile,
    );
    const newMirrorEdgeKey = canonicalEdgeKey(
      newMirrorSquare,
      newMirrorAdjSquare,
    );
    newOrth.add(newMirrorEdgeKey);
  }

  return newOrth;
};

export default function ChessLabyrinth() {
  const [, setLocation] = useLocation();
  const [setupPhase, setSetupPhase] = useState<
    "initial" | "white-runner" | "black-runner" | "done"
  >("initial");
  const [showPassDevice, setShowPassDevice] = useState(false);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [selectedPiece, setSelectedPiece] = useState<string | null>(null);
  const [selectedWall, setSelectedWall] = useState<{
    square: string;
    edge: "top" | "bottom" | "left" | "right";
  } | null>(null);
  const [setupPieces, setSetupPieces] = useState<Piece[]>([]);
  const [selectedRunner, setSelectedRunner] = useState<string | null>(null);
  const [whiteRunner, setWhiteRunner] = useState<string>("");
  const [highlightedMoves, setHighlightedMoves] = useState<string[]>([]);
  const [showRules, setShowRules] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [isBotMode, setIsBotMode] = useState(false);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [isOnlineMode, setIsOnlineMode] = useState(false);
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [myPlayerNumber, setMyPlayerNumber] = useState<'W' | 'B'>('W');
  const [opponentName, setOpponentName] = useState('Opponent');
  const [playerName, setPlayerName] = useState('You');
  const [isRunnerMode, setIsRunnerMode] = useState(false);
  const [pieceMoveThisTurn, setPieceMoveThisTurn] = useState(false);
  const [canEndTurn, setCanEndTurn] = useState(false);

  // Track previous turn to detect actual turn changes
  const prevTurnRef = useRef<'W' | 'B' | null>(null);

  useEffect(() => {
    if (gameState && gameState.turn && !gameState.winner && !showPassDevice) {
      const activeId =
        gameState.moveOrderByPlayer[gameState.turn][
          gameState.activeIndexByPlayer[gameState.turn]
        ];
      setSelectedPiece(activeId);

      // In Runner mode, clear highlighted moves when turn changes to force reselection
      if (isRunnerMode && gameState.turn === "B") {
        setHighlightedMoves([]);
      }
    }

    // Only reset piece move tracker when the turn ACTUALLY changes (not on other state updates)
    if (prevTurnRef.current !== null && prevTurnRef.current !== gameState?.turn) {
      setPieceMoveThisTurn(false);
      setCanEndTurn(false);
    }
    prevTurnRef.current = gameState?.turn ?? null;
  }, [gameState?.turn, gameState?.activeIndexByPlayer, isRunnerMode, showPassDevice]);

  // WebSocket handlers for online mode
  useEffect(() => {
    if (!isOnlineMode) return;

    const handleMatchFound = (data: any) => {
      console.log('Match found for Chess Labyrinth:', data);

      // Check if this is actually a Chess Labyrinth match
      const isLabyrinthMatch = data.gameSettings?.gameType === 'chess-labyrinth' || 
                               data.gameSettings?.gameMode?.startsWith('labyrinth');
      if (!isLabyrinthMatch) {
        console.log('Not a Chess Labyrinth match, ignoring');
        return;
      }

      setIsSearchingMatch(false);
      setOpponentName(data.opponent?.name || data.opponentName || 'Opponent');

      // Determine if this is a runner mode match
      const matchIsRunnerMode = data.gameSettings?.gameMode === 'labyrinth-runner' || 
                                 data.gameSettings?.gameMode === 'runner';

      // Handle bot match - start local game with bot
      if (data.opponent?.isBot) {
        console.log('Bot match for Chess Labyrinth - starting local bot game');
        setIsBotMode(true);
        setIsOnlineMode(false);
        setRoomId(null);
        setIsRunnerMode(matchIsRunnerMode);
        
        // Start appropriate game mode
        if (matchIsRunnerMode) {
          startSetup(true); // Runner mode
        } else {
          startSetup(false); // Classic mode - will go through runner selection
        }
        return;
      }

      // PvP match
      setRoomId(data.roomId);
      setMyPlayerNumber(data.playerNumber === 1 ? 'W' : 'B');
      setIsRunnerMode(matchIsRunnerMode);

      // Start the game automatically based on mode
      let initialPieces: Piece[];
      let whiteMoveOrder: string[];
      let blackMoveOrder: string[];

      if (matchIsRunnerMode) {
        // Runner mode pieces
        initialPieces = [
          { id: "W-R1", owner: "W", type: "R", square: "a1", captured: false },
          { id: "B-R1", owner: "B", type: "R", square: "a8", captured: false },
          { id: "B-Q1", owner: "B", type: "Q", square: "d8", captured: false },
          { id: "B-B1", owner: "B", type: "B", square: "f8", captured: false },
          { id: "B-N1", owner: "B", type: "N", square: "h8", captured: false },
        ];
        whiteMoveOrder = ["W-R1"];
        blackMoveOrder = ["B-R1", "B-Q1", "B-B1", "B-N1"];
      } else {
        // Classic mode pieces
        initialPieces = [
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
        whiteMoveOrder = ["W-R1", "W-N1", "W-B1", "W-Q1", "W-R2"];
        blackMoveOrder = ["B-R1", "B-N1", "B-B1", "B-Q1", "B-R2"];
      }

      // Random runner selection for both players (for classic mode)
      const whitePieces = initialPieces.filter(p => p.owner === 'W');
      const blackPieces = initialPieces.filter(p => p.owner === 'B');
      const whiteRunner = matchIsRunnerMode ? "W-R1" : whitePieces[Math.floor(Math.random() * whitePieces.length)].id;
      const blackRunner = matchIsRunnerMode ? "" : blackPieces[Math.floor(Math.random() * blackPieces.length)].id;

      const blockedOrth = new Set(
        FIXED_LABYRINTH.blockedOrthEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );
      const blockedDiag = new Set(
        FIXED_LABYRINTH.blockedDiagEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );

      const initialState: GameState = {
        pieces: initialPieces,
        runnerIdByPlayer: { W: whiteRunner, B: blackRunner },
        moveOrderByPlayer: { W: whiteMoveOrder, B: blackMoveOrder },
        activeIndexByPlayer: { W: 0, B: 0 },
        blockedOrthEdges: blockedOrth,
        blockedDiagEdges: blockedDiag,
        turn: "W",
        visibleEnemyPieceIds: { W: new Set(), B: new Set() },
        winner: null,
        winReason: "",
        moveLog: [],
      };

      const visibility = computeVisibility(
        initialPieces,
        blockedOrth,
        blockedDiag,
        matchIsRunnerMode,
      );
      initialState.visibleEnemyPieceIds = visibility;

      setGameState(initialState);
      setSetupPhase("done");
      setSetupPieces([]);
    };

    const handleOpponentMove = (data: any) => {
      if (data.state) {
        setGameState(data.state);
      }
    };

    const handleOpponentLeft = () => {
      console.log('Opponent left the game');
    };

    gameWebSocket.on('match_found', handleMatchFound);
    gameWebSocket.on('opponent_move', handleOpponentMove);
    gameWebSocket.on('opponent_left_permanently', handleOpponentLeft);

    return () => {
      gameWebSocket.off('match_found', handleMatchFound);
      gameWebSocket.off('opponent_move', handleOpponentMove);
      gameWebSocket.off('opponent_left_permanently', handleOpponentLeft);
    };
  }, [isOnlineMode]);

  const handleAutoMatch = async (mode: 'runner' | 'classic') => {
    console.log(`Starting Chess Labyrinth auto-match (${mode})`);
    setIsSearchingMatch(true);
    setIsOnlineMode(true);
    if (mode === 'runner') {
      setIsRunnerMode(true);
    }

    if (!gameWebSocket.isConnected()) {
      gameWebSocket.connect();
    }

    // Wait for connection
    await new Promise(resolve => setTimeout(resolve, 500));

    const deviceId = localStorage.getItem('deviceId') || Math.random().toString(36).substring(7);
    localStorage.setItem('deviceId', deviceId);

    const storedName = localStorage.getItem('playerName');
    const currentPlayerName = storedName || 'Player';
    setPlayerName(currentPlayerName);

    gameWebSocket.send('find_match', {
      deviceId,
      playerName: currentPlayerName,
      rating: 500,
      gameSettings: {
        gameType: 'chess-labyrinth',
        boardSize: 8,
        gameMode: mode === 'runner' ? 'labyrinth-runner' : 'labyrinth-classic'
      }
    });
  };

  const handleCancelMatch = () => {
    setIsSearchingMatch(false);
    setIsOnlineMode(false);
    gameWebSocket.send('cancel_match', {});
  };

  const startSetup = (runnerMode: boolean = false) => {
    let initialPieces: Piece[];

    if (runnerMode) {
      // Runner mode: White has 1 Rook (runner), Black has R, Q, B, N (chasers)
      // Bishop on back rank (f8) for symmetry
      initialPieces = [
        { id: "W-R1", owner: "W", type: "R", square: "a1", captured: false },

        { id: "B-R1", owner: "B", type: "R", square: "a8", captured: false },
        { id: "B-Q1", owner: "B", type: "Q", square: "d8", captured: false },
        { id: "B-B1", owner: "B", type: "B", square: "f8", captured: false },
        { id: "B-N1", owner: "B", type: "N", square: "h8", captured: false },
      ];

      setIsRunnerMode(true);
    } else {
      // Classic mode: 5 pieces each
      initialPieces = [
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
    }

    setSetupPieces(initialPieces);
    setSetupPhase(runnerMode ? "done" : "white-runner");
    setSelectedRunner(null);
    setWhiteRunner("");

    if (runnerMode) {
      // Start Runner mode game immediately
      const blockedOrth = new Set(
        FIXED_LABYRINTH.blockedOrthEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );
      const blockedDiag = new Set(
        FIXED_LABYRINTH.blockedDiagEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );

      const whiteMoveOrder = ["W-R1"];
      const blackMoveOrder = ["B-R1", "B-Q1", "B-B1", "B-N1"];

      const initialState: GameState = {
        pieces: initialPieces,
        runnerIdByPlayer: { W: "W-R1", B: "" },
        moveOrderByPlayer: { W: whiteMoveOrder, B: blackMoveOrder },
        activeIndexByPlayer: { W: 0, B: 0 },
        blockedOrthEdges: blockedOrth,
        blockedDiagEdges: blockedDiag,
        turn: "W",
        visibleEnemyPieceIds: { W: new Set(), B: new Set() },
        winner: null,
        winReason: "",
        moveLog: [],
      };

      const visibility = computeVisibility(
        initialPieces,
        blockedOrth,
        blockedDiag,
        true, // Runner mode
      );
      initialState.visibleEnemyPieceIds = visibility;

      setGameState(initialState);
    }
  };

  const advanceSetupPhase = () => {
    if (setupPhase === "white-runner" && selectedRunner) {
      setWhiteRunner(selectedRunner);

      if (isBotMode) {
        const blackPieces = setupPieces.filter((p) => p.owner === "B");
        const botRunner =
          blackPieces[Math.floor(Math.random() * blackPieces.length)].id;

        const blockedOrth = new Set(
          FIXED_LABYRINTH.blockedOrthEdges.map((e) =>
            canonicalEdgeKey(e.a, e.b),
          ),
        );
        const blockedDiag = new Set(
          FIXED_LABYRINTH.blockedDiagEdges.map((e) =>
            canonicalEdgeKey(e.a, e.b),
          ),
        );

        const whiteMoveOrder = ["W-R1", "W-N1", "W-B1", "W-Q1", "W-R2"];
        const blackMoveOrder = ["B-R1", "B-N1", "B-B1", "B-Q1", "B-R2"];

        const initialState: GameState = {
          pieces: setupPieces,
          runnerIdByPlayer: { W: selectedRunner, B: botRunner },
          moveOrderByPlayer: { W: whiteMoveOrder, B: blackMoveOrder },
          activeIndexByPlayer: { W: 0, B: 0 },
          blockedOrthEdges: blockedOrth,
          blockedDiagEdges: blockedDiag,
          turn: "W",
          visibleEnemyPieceIds: { W: new Set(), B: new Set() },
          winner: null,
          winReason: "",
          moveLog: [],
        };

        const visibility = computeVisibility(
          setupPieces,
          blockedOrth,
          blockedDiag,
          false,
        );
        initialState.visibleEnemyPieceIds = visibility;

        setGameState(initialState);
        setSetupPhase("done");
      } else {
        setShowPassDevice(true);
        setTimeout(() => {
          setShowPassDevice(false);
          setSetupPhase("black-runner");
          setSelectedRunner(null);
        }, 2000);
      }
    } else if (setupPhase === "black-runner" && selectedRunner) {
      const blockedOrth = new Set(
        FIXED_LABYRINTH.blockedOrthEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );
      const blockedDiag = new Set(
        FIXED_LABYRINTH.blockedDiagEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );

      const whiteMoveOrder = ["W-R1", "W-N1", "W-B1", "W-Q1", "W-R2"];
      const blackMoveOrder = ["B-R1", "B-N1", "B-B1", "B-Q1", "B-R2"];

      const initialState: GameState = {
        pieces: setupPieces,
        runnerIdByPlayer: { W: whiteRunner, B: selectedRunner || "" },
        moveOrderByPlayer: { W: whiteMoveOrder, B: blackMoveOrder },
        activeIndexByPlayer: { W: 0, B: 0 },
        blockedOrthEdges: blockedOrth,
        blockedDiagEdges: blockedDiag,
        turn: "W",
        visibleEnemyPieceIds: { W: new Set(), B: new Set() },
        winner: null,
        winReason: "",
        moveLog: [],
      };

      const visibility = computeVisibility(
        setupPieces,
        blockedOrth,
        blockedDiag,
        false,
      );
      initialState.visibleEnemyPieceIds = visibility;

      setShowPassDevice(true);
      setTimeout(() => {
        setShowPassDevice(false);
        setGameState(initialState);
        setSetupPhase("done");
      }, 2000);
    }
  };

  const handleMove = React.useCallback((to: string) => {
    if (!gameState || gameState.winner || !selectedPiece) return;

    // In online mode, only allow moves when it's your turn
    if (isOnlineMode && gameState.turn !== myPlayerNumber) return;

    const piece = gameState.pieces.find((p) => p.id === selectedPiece);
    if (!piece || piece.captured || piece.owner !== gameState.turn) return;

    const legalMoves = getLegalMoves(
      piece,
      gameState.pieces,
      gameState.blockedOrthEdges,
      gameState.blockedDiagEdges,
    );
    if (!legalMoves.includes(to)) return;

    const newPieces = gameState.pieces.map((p) => ({ ...p }));
    const movingPiece = newPieces.find((p) => p.id === selectedPiece)!;
    const capturedPiece = newPieces.find((p) => p.square === to && !p.captured);

    movingPiece.square = to;

    let newWinner: Owner | null = null;
    let newWinReason = "";

    if (capturedPiece) {
      capturedPiece.captured = true;
      const opponentRunner = gameState.runnerIdByPlayer[capturedPiece.owner];
      if (capturedPiece.id === opponentRunner) {
        newWinner = gameState.turn;
        newWinReason = `${newWinner === "W" ? "White" : "Black"} captured the opponent's Runner!`;
      }
    }

    if (!newWinner) {
      // In Runner mode, only White (runner) needs to reach e8
      if (isRunnerMode) {
        if (
          gameState.turn === "W" &&
          to === "e8" &&
          movingPiece.id === gameState.runnerIdByPlayer.W
        ) {
          newWinner = "W";
          newWinReason = "White's Runner reached the exit!";
        }
      } else {
        // Classic mode: both players have exits
        if (
          gameState.turn === "W" &&
          to === "e8" &&
          movingPiece.id === gameState.runnerIdByPlayer.W
        ) {
          newWinner = "W";
          newWinReason = "White's Runner reached the exit!";
        } else if (
          gameState.turn === "B" &&
          to === "e1" &&
          movingPiece.id === gameState.runnerIdByPlayer.B
        ) {
          newWinner = "B";
          newWinReason = "Black's Runner reached the exit!";
        }
      }
    }

    const visibility = computeVisibility(
      newPieces,
      gameState.blockedOrthEdges,
      gameState.blockedDiagEdges,
      isRunnerMode,
    );

    // In Runner mode, White stays on turn (to allow wall movement), Black cycles through pieces
    let newTurn: Owner;
    let newActiveIndex = { ...gameState.activeIndexByPlayer };

    if (isRunnerMode) {
      if (gameState.turn === "W") {
        // Runner stays on White's turn (will move to Black after wall move or manual advance)
        newTurn = "W";
      } else {
        // Black cycles through all 4 chasers, skipping captured ones
        const blackPieceCount = 4;
        const nextBlackIndex = findNextActivePieceIndex(
          newPieces,
          gameState.moveOrderByPlayer.B,
          gameState.activeIndexByPlayer.B,
          blackPieceCount
        );

        // If no active Black pieces left, White wins (all chasers captured)
        if (nextBlackIndex === -1) {
          newWinner = "W";
          newWinReason = "All chasers captured!";
          newTurn = "B"; // Keep turn but game is over
        } else {
          newActiveIndex.B = nextBlackIndex;
          // If we've cycled back to or past the start, switch to White
          if (nextBlackIndex <= gameState.activeIndexByPlayer.B && gameState.activeIndexByPlayer.B !== 0) {
            newTurn = "W";
            newActiveIndex.W = 0; // Reset White's index
          } else {
            newTurn = "B"; // Stay on Black's turn for next chaser
          }
        }
      }
    } else {
      // Classic mode - skip captured pieces
      const pieceCount = gameState.moveOrderByPlayer[gameState.turn].length;
      const nextIndex = findNextActivePieceIndex(
        newPieces,
        gameState.moveOrderByPlayer[gameState.turn],
        gameState.activeIndexByPlayer[gameState.turn],
        pieceCount
      );
      
      // Check if opponent has any pieces left
      const opponent: Owner = gameState.turn === "W" ? "B" : "W";
      if (!hasActivePieces(newPieces, opponent)) {
        newWinner = gameState.turn;
        newWinReason = "All opponent pieces captured!";
      }
      
      newTurn = gameState.turn === "W" ? "B" : "W";
      newActiveIndex[gameState.turn] = nextIndex === -1 ? 0 : nextIndex;
    }

    const logEntry = `${gameState.turn} ${piece.type} ${piece.square}→${to}${capturedPiece ? " (capture)" : ""}`;

    const newState: GameState = {
      ...gameState,
      pieces: newPieces,
      visibleEnemyPieceIds: visibility,
      turn: newTurn,
      activeIndexByPlayer: newActiveIndex,
      winner: newWinner,
      winReason: newWinReason,
      moveLog: [...gameState.moveLog, logEntry],
    };

    setGameState(newState);

    // Mark that piece was moved this turn (for Runner mode White)
    if (isRunnerMode && gameState.turn === "W") {
      setPieceMoveThisTurn(true);
      setCanEndTurn(true);
      setSelectedPiece(null);
      setHighlightedMoves([]);
      return; // Don't pass device yet - wait for end turn button
    }

    setSelectedPiece(null);
    setHighlightedMoves([]);

    // Sync to opponent in online mode
    if (isOnlineMode && roomId) {
      gameWebSocket.send('game_move', {
        roomId,
        state: {
          ...newState,
          player1Converted: Array.from(newState.visibleEnemyPieceIds.W),
          player2Converted: Array.from(newState.visibleEnemyPieceIds.B),
        }
      });
    }

    // In Runner mode, don't show pass device popup for Black's multiple moves
    if (!newWinner && !isBotMode && !isOnlineMode && !isRunnerMode) {
      setSelectedPiece(null); // Clear selection before showing pass device
      setShowPassDevice(true);
      setTimeout(() => setShowPassDevice(false), 1500);
    }
  }, [gameState, selectedPiece, isOnlineMode, myPlayerNumber, roomId, isBotMode, isRunnerMode]);

  const handleWallMove = (newEdge: "top" | "bottom" | "left" | "right") => {
    if (!gameState || gameState.winner || !selectedWall)
      return;

    // In online mode, only allow wall moves when it's your turn
    if (isOnlineMode && gameState.turn !== myPlayerNumber) return;

    // In Runner mode, only White (runner) can move walls
    if (isRunnerMode && gameState.turn !== "W") {
      setSelectedWall(null);
      return;
    }

    // Prevent moving wall to same edge
    if (newEdge === selectedWall.edge) {
      return;
    }

    // Check if the new edge would be out of bounds
    const [rank, file] = squareToCoords(selectedWall.square);

    // Prevent walls from going off the board edges
    if (newEdge === "top" && rank >= 7) return; // Can't place wall on top of rank 8
    if (newEdge === "bottom" && rank <= 0) return; // Can't place wall on bottom of rank 1
    if (newEdge === "left" && file <= 0) return; // Can't place wall on left of file a
    if (newEdge === "right" && file >= 7) return; // Can't place wall on right of file h

    const newOrth = moveWall(
      selectedWall.square,
      selectedWall.edge,
      selectedWall.square,
      newEdge,
      gameState.blockedOrthEdges,
    );

    const visibility = computeVisibility(
      gameState.pieces,
      newOrth,
      gameState.blockedDiagEdges,
      isRunnerMode,
    );

    // In Runner mode, after wall move, switch to Black's turn (first active chaser)
    let newTurn: Owner;
    let newActiveIndex: { W: number; B: number };
    
    if (isRunnerMode) {
      newTurn = "B";
      // Find first active Black piece
      const firstActiveBlack = findNextActivePieceIndex(
        gameState.pieces,
        gameState.moveOrderByPlayer.B,
        -1, // Start from before index 0
        4
      );
      newActiveIndex = { W: 0, B: firstActiveBlack === -1 ? 0 : firstActiveBlack };
    } else {
      newTurn = gameState.turn === "W" ? "B" : "W";
      const pieceCount = gameState.moveOrderByPlayer[gameState.turn].length;
      const nextIndex = findNextActivePieceIndex(
        gameState.pieces,
        gameState.moveOrderByPlayer[gameState.turn],
        gameState.activeIndexByPlayer[gameState.turn],
        pieceCount
      );
      newActiveIndex = {
        ...gameState.activeIndexByPlayer,
        [gameState.turn]: nextIndex === -1 ? 0 : nextIndex,
      };
    }

    const logEntry = `${gameState.turn} moved wall from ${selectedWall.edge} to ${newEdge}`;

    const newState: GameState = {
      ...gameState,
      blockedOrthEdges: newOrth,
      visibleEnemyPieceIds: visibility,
      turn: newTurn,
      activeIndexByPlayer: newActiveIndex,
      moveLog: [...gameState.moveLog, logEntry],
    };

    setGameState(newState);
    setSelectedPiece(null);
    setHighlightedMoves([]);
    setSelectedWall(null);
    setPieceMoveThisTurn(false); // Reset for next turn
    setCanEndTurn(false); // Reset end turn button

    // Sync to opponent in online mode
    if (isOnlineMode && roomId) {
      gameWebSocket.send('game_move', {
        roomId,
        state: {
          ...newState,
          player1Converted: Array.from(newState.visibleEnemyPieceIds.W),
          player2Converted: Array.from(newState.visibleEnemyPieceIds.B),
        }
      });
    }

    if (!isBotMode && !isOnlineMode) {
      setShowPassDevice(true);
      setTimeout(() => setShowPassDevice(false), 1500);
    }
  };

  // Voluntary pass - allows skipping turn even when moves are available
  const handleVoluntaryPass = React.useCallback(() => {
    if (!gameState || gameState.winner) return;
    
    // In Runner mode, handle the current player's pass - skip captured pieces
    const pieceCount = gameState.moveOrderByPlayer[gameState.turn].length;
    const nextIndex = findNextActivePieceIndex(
      gameState.pieces,
      gameState.moveOrderByPlayer[gameState.turn],
      gameState.activeIndexByPlayer[gameState.turn],
      pieceCount
    );
    
    const newTurn: Owner = gameState.turn === "W" ? "B" : "W";
    const newActiveIndex = {
      ...gameState.activeIndexByPlayer,
      [gameState.turn]: nextIndex === -1 ? 0 : nextIndex,
    };

    const logEntry = `${gameState.turn} passed (voluntary)`;

    const newState: GameState = {
      ...gameState,
      turn: newTurn,
      activeIndexByPlayer: newActiveIndex,
      moveLog: [...gameState.moveLog, logEntry],
    };

    setGameState(newState);
    setSelectedPiece(null);
    setHighlightedMoves([]);
    setPieceMoveThisTurn(false);
    setCanEndTurn(false);
  }, [gameState]);

  const handlePass = React.useCallback(() => {
    if (!gameState || gameState.winner || !selectedPiece) return;

    const piece = gameState.pieces.find((p) => p.id === selectedPiece);
    if (!piece) return;

    const legalMoves = getLegalMoves(
      piece,
      gameState.pieces,
      gameState.blockedOrthEdges,
      gameState.blockedDiagEdges,
    );
    if (legalMoves.length > 0) return;

    // Skip to next active (non-captured) piece
    const pieceCount = gameState.moveOrderByPlayer[gameState.turn].length;
    const nextIndex = findNextActivePieceIndex(
      gameState.pieces,
      gameState.moveOrderByPlayer[gameState.turn],
      gameState.activeIndexByPlayer[gameState.turn],
      pieceCount
    );
    
    const newTurn: Owner = gameState.turn === "W" ? "B" : "W";
    const newActiveIndex = {
      ...gameState.activeIndexByPlayer,
      [gameState.turn]: nextIndex === -1 ? 0 : nextIndex,
    };

    const logEntry = `${gameState.turn} passed (no legal moves)`;

    const newState: GameState = {
      ...gameState,
      turn: newTurn,
      activeIndexByPlayer: newActiveIndex,
      moveLog: [...gameState.moveLog, logEntry],
    };

    setGameState(newState);
    setSelectedPiece(null);
    setShowPassDevice(true);
    setTimeout(() => setShowPassDevice(false), 1500);
  }, [gameState, selectedPiece]);

  const handleEndTurn = () => {
    if (!gameState || !canEndTurn) return;

    setPieceMoveThisTurn(false);
    setCanEndTurn(false);
    setSelectedWall(null);

    // Switch to Black's turn
    const newTurn: Owner = "B";
    const newActiveIndex = { W: 0, B: 0 };

    const newState: GameState = {
      ...gameState,
      turn: newTurn,
      activeIndexByPlayer: newActiveIndex,
    };

    setGameState(newState);

    // Sync to opponent in online mode
    if (isOnlineMode && roomId) {
      gameWebSocket.send('game_move', {
        roomId,
        state: {
          ...newState,
          player1Converted: Array.from(newState.visibleEnemyPieceIds.W),
          player2Converted: Array.from(newState.visibleEnemyPieceIds.B),
        }
      });
    }

    if (!isBotMode && !isOnlineMode) {
      setShowPassDevice(true);
      setTimeout(() => setShowPassDevice(false), 1500);
    }
  };

  useEffect(() => {
    // Don't show highlighted moves if we're in wall move mode (Runner mode White after piece move)
    if (isRunnerMode && gameState?.turn === "W" && pieceMoveThisTurn) {
      setHighlightedMoves([]);
      setSelectedPiece(null); // Clear piece selection too
      return;
    }

    if (gameState && selectedPiece && !selectedWall && !gameState.winner) {
      const piece = gameState.pieces.find((p) => p.id === selectedPiece);
      if (piece && !piece.captured) {
        const moves = getLegalMoves(
          piece,
          gameState.pieces,
          gameState.blockedOrthEdges,
          gameState.blockedDiagEdges,
        );
        setHighlightedMoves(moves);
      } else {
        setHighlightedMoves([]);
      }
    } else {
      setHighlightedMoves([]);
    }
  }, [selectedPiece, gameState, selectedWall, isRunnerMode, pieceMoveThisTurn]);

  useEffect(() => {
    // Bot makes move if it's Black's turn and in bot mode
    if (!gameState || gameState.winner || !isBotMode || isOnlineMode) {
      return;
    }

    if (gameState.turn === "B") {
      setIsBotThinking(true);
      const timer = setTimeout(() => {
        if (!gameState) {
          setIsBotThinking(false);
          return;
        }

        const activePieceId =
          gameState.moveOrderByPlayer.B[gameState.activeIndexByPlayer.B];
        const activePiece = gameState.pieces.find((p) => p.id === activePieceId);

        if (!activePiece || activePiece.captured) {
          setIsBotThinking(false);
          return;
        }

        const legalMoves = getLegalMoves(
          activePiece,
          gameState.pieces,
          gameState.blockedOrthEdges,
          gameState.blockedDiagEdges,
        );

        if (legalMoves.length === 0) {
          // No legal moves - use voluntary pass to end turn
          handleVoluntaryPass();
          setIsBotThinking(false);
          return;
        }

        // Strategic bot: prioritize capturing enemy pieces and moving toward exit
        const scoredMoves = legalMoves.map(square => {
          let score = 0;
          const piece = gameState.pieces.find(p => p.square === square && !p.captured);

          // Prioritize capturing enemy pieces
          if (piece && piece.owner !== "B") {
            score += 100;
            // Extra priority for capturing the runner
            if (piece.id === gameState.runnerIdByPlayer.W) {
              score += 500;
            }
          }

          // Prioritize moving toward exit (e1 for Black)
          const [rank, file] = squareToCoords(square);
          const distanceToExit = Math.abs(rank - 0) + Math.abs(file - 4); // e1 is row 0, col 4
          score += (14 - distanceToExit) * 5;

          // If this is the runner, extra priority for moving toward exit
          if (activePiece.id === gameState.runnerIdByPlayer.B) {
            score += (14 - distanceToExit) * 10;
          }

          return { square, score };
        });

        scoredMoves.sort((a, b) => b.score - a.score);

        // Pick from top 3 moves for some variety
        const topMoves = scoredMoves.slice(0, Math.min(3, scoredMoves.length));
        const chosenMove = topMoves[Math.floor(Math.random() * topMoves.length)];

        handleMove(chosenMove.square);
        setIsBotThinking(false);
      }, 1000);
      return () => {
        clearTimeout(timer);
        setIsBotThinking(false);
      };
    }
  }, [gameState, isBotMode, isOnlineMode, handleMove, handlePass]);


  if (!gameState || setupPhase !== "done") {
    return (
      <div
        className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden"
        style={{
          backgroundImage: `url(${generatedBg})`,
          backgroundSize: "cover",
          backgroundBlendMode: "overlay",
        }}
      >
        <div className="absolute inset-0 bg-background/85 pointer-events-none" />

        <div className="relative z-10 w-full max-w-4xl">
          <div className="flex items-center justify-between mb-4">
            <Button
              onClick={() => setLocation("/home")}
              variant="outline"
              className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
            <h1 className="text-2xl font-display font-bold text-primary">
              🏰 Chess Labyrinth
            </h1>
            <div className="flex gap-2">
              <Button
                onClick={() => setShowTutorial(true)}
                variant="outline"
                className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
              >
                Tutorial
              </Button>
              <Button
                onClick={() => setShowRules(true)}
                variant="outline"
                className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
              >
                Rules
              </Button>
            </div>
          </div>

          <Card className="p-6 bg-card/50 backdrop-blur-sm border border-border/50">
            <div className="text-center space-y-4">
              <h2 className="text-xl font-bold text-primary">
                {setupPhase === "initial" && "Chess Labyrinth - Setup"}
                {setupPhase === "white-runner" && "White: Select Your Runner"}
                {setupPhase === "black-runner" && "Black: Select Your Runner"}
              </h2>

              <div className="text-accent text-sm">
                {setupPhase === "initial" && (
                  <p>Board is ready! Choose your game mode.</p>
                )}
                {setupPhase.includes("runner") && (
                  <p>
                    Choose which piece will be your secret Runner (goal: reach
                    opponent's exit)
                  </p>
                )}
              </div>

              {setupPhase === "initial" && !isSearchingMatch && (
                <div className="flex flex-col gap-3 justify-center">
                  <h3 className="text-lg font-semibold text-primary">Online Matchmaking</h3>
                  <div className="flex gap-3 justify-center">
                    <Button
                      onClick={() => handleAutoMatch('runner')}
                      className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white flex-1"
                    >
                      🌐 Auto Match Runner
                    </Button>
                    <Button
                      onClick={() => handleAutoMatch('classic')}
                      className="bg-primary text-primary-foreground hover:bg-primary/90 flex-1"
                    >
                      🌐 Auto Match Classic
                    </Button>
                  </div>
                  <h3 className="text-lg font-semibold text-primary mt-2">Local Play</h3>
                  <div className="flex gap-3 justify-center">
                    <Button
                      onClick={() => {
                        setIsBotMode(false);
                        startSetup(true);
                      }}
                      className="bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white flex-1"
                    >
                      🏃 Runner Mode (2P)
                    </Button>
                    <Button
                      onClick={() => {
                        setIsBotMode(true);
                        setIsRunnerMode(true);
                        startSetup(true);
                      }}
                      variant="outline"
                      className="border-orange-500 text-orange-500 hover:bg-orange-500/10 flex-1"
                    >
                      🤖 Runner vs Bot
                    </Button>
                  </div>
                  <div className="flex gap-3 justify-center">
                    <Button
                      onClick={() => {
                        setIsBotMode(false);
                        startSetup();
                      }}
                      variant="outline"
                      className="border-primary text-primary flex-1"
                    >
                      👥 Classic 2P
                    </Button>
                    <Button
                      onClick={() => {
                        setIsBotMode(true);
                        startSetup();
                      }}
                      variant="outline"
                      className="border-primary text-primary flex-1"
                    >
                      🤖 Classic vs Bot
                    </Button>
                  </div>
                </div>
              )}

              {isSearchingMatch && (
                <div className="flex flex-col items-center gap-4">
                  <div className="text-primary text-lg">Searching for opponent...</div>
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  <Button
                    onClick={handleCancelMatch}
                    variant="outline"
                    className="border-primary text-primary"
                  >
                    Cancel Search
                  </Button>
                </div>
              )}

              <div className="flex justify-center">
                <div className="inline-block bg-gradient-to-br from-background/50 to-background/30 p-2 sm:p-3 rounded-xl border border-primary/20 shadow-inner">
                  <div
                    className="grid border-4 border-primary/60 relative rounded-lg overflow-hidden shadow-2xl"
                    style={{
                      gridTemplateRows: "repeat(8, 1fr)",
                      gridTemplateColumns: "repeat(8, 1fr)",
                      gap: typeof window !== 'undefined' && window.innerWidth < 640 ? '1px' : '2px'
                    }}
                  >
                    {Array.from({ length: 8 }, (_, r) => 7 - r).map((rank) =>
                      Array.from({ length: 8 }, (_, f) => f).map((file) => {
                        const square = coordsToSquare(rank, file);
                        const piece = setupPieces.find(
                          (p) => p.square === square,
                        );
                        const isSelectableRunner =
                          setupPhase.includes("runner") &&
                          piece &&
                          ((setupPhase === "white-runner" &&
                            piece.owner === "W") ||
                            (setupPhase === "black-runner" &&
                              piece.owner === "B"));

                        const isExit = square === "e8" || square === "e1";

                        // Calculate walls for this square
                        const blockedOrth = new Set(
                          FIXED_LABYRINTH.blockedOrthEdges.map((e) =>
                            canonicalEdgeKey(e.a, e.b),
                          ),
                        );
                        const blockedDiag = new Set(
                          FIXED_LABYRINTH.blockedDiagEdges.map((e) =>
                            canonicalEdgeKey(e.a, e.b),
                          ),
                        );

                        const hasTopWall =
                          rank < 7 &&
                          blockedOrth.has(
                            canonicalEdgeKey(
                              square,
                              coordsToSquare(rank + 1, file),
                            ),
                          );
                        const hasBottomWall =
                          rank > 0 &&
                          blockedOrth.has(
                            canonicalEdgeKey(
                              square,
                              coordsToSquare(rank - 1, file),
                            ),
                          );
                        const hasLeftWall =
                          file > 0 &&
                          blockedOrth.has(
                            canonicalEdgeKey(
                              square,
                              coordsToSquare(rank, file - 1),
                            ),
                          );
                        const hasRightWall =
                          file < 7 &&
                          blockedOrth.has(
                            canonicalEdgeKey(
                              square,
                              coordsToSquare(rank, file + 1),
                            ),
                          );

                        // Calculate responsive tile size for setup phase
                        const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
                        const availableWidth = typeof window !== 'undefined' ? window.innerWidth - (isMobile ? 32 : 96) : 600;
                        const availableHeight = typeof window !== 'undefined' ? window.innerHeight - (isMobile ? 240 : 320) : 600;
                        const boardSpace = Math.min(availableWidth, availableHeight);
                        const gap = isMobile ? 1 : 2;
                        const totalGaps = gap * 7;
                        const calculatedTileSize = Math.floor((boardSpace - totalGaps) / 8);
                        const tileSize = Math.max(isMobile ? 32 : 48, Math.min(isMobile ? 48 : 72, calculatedTileSize));

                        return (
                          <button
                            key={square}
                            className={cn(
                              "rounded-md flex items-center justify-center relative overflow-hidden transition-all duration-200 border-2",
                              (rank + file) % 2 === 0
                                ? "bg-card border-border/30"
                                : "bg-card/80 border-border/20",
                              isExit && "bg-green-500/20 border-green-500/50 shadow-[0_0_15px_rgba(34,197,94,0.2)]",
                              isSelectableRunner &&
                                "ring-2 ring-primary cursor-pointer hover:bg-primary/20 hover:scale-105",
                              selectedRunner === piece?.id && "bg-primary/30 scale-105",
                              isBotThinking && "opacity-60 cursor-not-allowed"
                            )}
                            style={{
                              width: `${tileSize}px`,
                              height: `${tileSize}px`,
                              fontSize: `${tileSize * 0.5}px`
                            }}
                            onClick={() => {
                              if (
                                setupPhase.includes("runner") &&
                                isSelectableRunner &&
                                !isBotThinking
                              ) {
                                setSelectedRunner(piece.id);
                              }
                            }}
                          >
                            {/* Walls */}
                            {hasTopWall && (
                              <div
                                className="absolute top-0 left-0 right-0 bg-gradient-to-b from-amber-400/80 to-amber-600/80 shadow-md shadow-amber-600/30"
                                style={{ height: '3px' }}
                              />
                            )}
                            {hasBottomWall && (
                              <div
                                className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-amber-400/80 to-amber-600/80 shadow-md shadow-amber-600/30"
                                style={{ height: '3px' }}
                              />
                            )}
                            {hasLeftWall && (
                              <div
                                className="absolute left-0 top-0 bottom-0 bg-gradient-to-r from-amber-400/80 to-amber-600/80 shadow-md shadow-amber-600/30"
                                style={{ width: '3px' }}
                              />
                            )}
                            {hasRightWall && (
                              <div
                                className="absolute right-0 top-0 bottom-0 bg-gradient-to-l from-amber-400/80 to-amber-600/80 shadow-md shadow-amber-600/30"
                                style={{ width: '3px' }}
                              />
                            )}

                            {piece && (
                              <span
                                className={cn(
                                  "drop-shadow-2xl transition-all duration-200",
                                  piece.owner === "W"
                                    ? "text-blue-400"
                                    : "text-red-400",
                                )}
                                style={{
                                  fontSize: 'inherit'
                                }}
                              >
                                {getPieceSymbol(piece.type)}
                              </span>
                            )}
                          </button>
                        );
                      }),
                    )}
                  </div>
                </div>
              </div>

              {setupPhase !== "initial" && selectedRunner && (
                <Button
                  onClick={advanceSetupPhase}
                  className="bg-primary text-primary-foreground"
                >
                  Continue
                </Button>
              )}
            </div>
          </Card>
        </div>

        <Dialog open={showPassDevice} onOpenChange={setShowPassDevice}>
          <DialogContent className="sm:max-w-md bg-card border-primary/20">
            <DialogHeader>
              <DialogTitle className="text-center text-2xl font-display text-primary">
                🔄 Pass Device
              </DialogTitle>
              <DialogDescription className="text-center pt-4 text-lg">
                Hand the device to the other player
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>

        <Dialog open={showTutorial} onOpenChange={setShowTutorial}>
          <DialogContent className="sm:max-w-3xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-display text-primary">
                🏰 Chess Labyrinth Tutorial
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 text-sm pb-4">
              <div className="bg-primary/10 p-4 rounded-lg">
                <h3 className="font-bold text-primary mb-2 text-base">🎯 Game Overview</h3>
                <p className="text-primary/90">
                  Chess Labyrinth is a strategic chess variant where you navigate a maze-like board
                  with walls blocking movement. Your goal is to reach the opponent's exit square
                  with your secret Runner piece before they capture it or reach your exit!
                </p>
                <p className="text-primary/90 mt-2">
                  <strong>Runner Mode:</strong> White controls a single Rook (the runner) and can move walls.
                  Black controls 4 pieces (Rook, Queen, Bishop, Knight) to catch the runner but cannot move walls.
                  White wins by reaching e8!
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-bold text-primary text-base">📋 How to Play</h3>

                <div className="pl-4 space-y-3">
                  <div>
                    <p className="font-semibold text-primary">1. Setup Phase</p>
                    <p className="text-accent">• Choose between playing vs Computer or Two Player mode</p>
                    <p className="text-accent">• Select one of your pieces to be your secret Runner (marked with ⭐)</p>
                    <p className="text-accent">• Your opponent won't know which piece is your Runner!</p>
                  </div>

                  <div>
                    <p className="font-semibold text-primary">2. Your Pieces</p>
                    <p className="text-accent">• 2 Rooks (♜) - Move horizontally/vertically</p>
                    <p className="text-accent">• 1 Bishop (♝) - Move diagonally</p>
                    <p className="text-accent">• 1 Knight (♞) - Move in L-shape (jumps over walls)</p>
                    <p className="text-accent">• 1 Queen (♛) - Move any direction</p>
                  </div>

                  <div>
                    <p className="font-semibold text-primary">3. Turn Order</p>
                    <p className="text-accent">• Pieces activate in a fixed rotation order shown at the top</p>
                    <p className="text-accent">• The active piece is highlighted with a yellow ring</p>
                    <p className="text-accent">• Move the active piece or click "Pass" if no legal moves exist</p>
                  </div>

                  <div>
                    <p className="font-semibold text-primary">4. Walls & Movement</p>
                    <p className="text-accent">• Amber walls block movement between squares</p>
                    <p className="text-accent">• Click a wall to select it, then move it to a different edge</p>
                    <p className="text-accent">• Knights can jump over walls, other pieces cannot</p>
                    <p className="text-accent">• Moving a wall counts as your turn</p>
                  </div>

                  <div>
                    <p className="font-semibold text-primary">5. Fog of War</p>
                    <p className="text-accent">• You only see enemy pieces you can capture this turn</p>
                    <p className="text-accent">• Enemy pieces are invisible until they're in range</p>
                    <p className="text-accent">• Use this to keep your Runner hidden!</p>
                  </div>

                  <div>
                    <p className="font-semibold text-primary">6. Win Conditions</p>
                    <p className="text-accent">• White wins by moving their Runner to e8 (green square at top)</p>
                    <p className="text-accent">• Black wins by moving their Runner to e1 (green square at bottom)</p>
                    <p className="text-accent">• Capture the opponent's Runner to win instantly!</p>
                  </div>
                </div>
              </div>

              <div className="bg-accent/20 p-4 rounded-lg">
                <h3 className="font-bold text-primary mb-2">💡 Pro Tips</h3>
                <p className="text-accent">• Keep your Runner disguised as long as possible</p>
                <p className="text-accent">• Use walls strategically to block opponent's vision and movement</p>
                <p className="text-accent">• Knights are powerful since they can jump over walls</p>
                <p className="text-accent">• Try to capture enemy pieces to narrow down which is their Runner</p>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={showRules} onOpenChange={setShowRules}>
          <DialogContent className="sm:max-w-2xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-display text-primary">
                Quick Rules Reference
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 text-sm">
              <p>
                <strong>Objective:</strong> Move your Runner to the exit on the
                opponent's edge before they capture it!
              </p>
              <p>
                <strong>Exits:</strong> White wins at e8, Black wins at e1
              </p>
              <p>
                <strong>Pieces:</strong> 2 Rooks, 1 Bishop, 1 Knight, 1 Queen
              </p>
              <p>
                <strong>Movement:</strong> Standard chess rules, but walls block
                movement
              </p>
              <p>
                <strong>Fog of War:</strong> You only see enemy pieces you could
                capture right now
              </p>
              <p>
                <strong>Turn Order:</strong> Move pieces in rotation order
              </p>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  const currentPlayer = gameState.turn;
  const activePieceId =
    gameState.moveOrderByPlayer[currentPlayer][
      gameState.activeIndexByPlayer[currentPlayer]
    ];
  const activePiece = gameState.pieces.find((p) => p.id === activePieceId);

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center p-2 sm:p-4 bg-background relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: "cover",
        backgroundBlendMode: "overlay",
      }}
    >
      <div className="absolute inset-0 bg-background/90 pointer-events-none" />

      <div className="relative z-10 w-full max-w-7xl flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-3 sm:mb-4">
          <Button
            onClick={() => setLocation("/home")}
            variant="outline"
            className="border-primary/60 text-primary hover:bg-primary/20 shadow-lg"
            size="sm"
          >
            <ArrowLeft className="w-4 h-4 sm:mr-2" />
            <span className="hidden sm:inline">Exit</span>
          </Button>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-3xl font-display font-bold text-primary text-center drop-shadow-lg">
              🏰 Chess Labyrinth
            </h1>
            {isRunnerMode && canEndTurn && gameState.turn === "W" && !gameState.winner && (
              <Button
                onClick={handleEndTurn}
                className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg animate-pulse"
                size="sm"
              >
                End Turn
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            {!gameState.winner && (
              <Button
                onClick={handleVoluntaryPass}
                variant="outline"
                size="sm"
                className="border-orange-500/60 text-orange-400 hover:bg-orange-500/20 shadow-lg"
              >
                Pass
              </Button>
            )}
            <Button
              onClick={() => setShowTutorial(true)}
              variant="outline"
              size="sm"
              className="border-primary/60 text-primary hover:bg-primary/20 shadow-lg w-8 h-8 sm:w-auto sm:h-auto p-0 sm:px-3"
            >
              <span className="text-base sm:text-sm">?</span>
            </Button>
          </div>
        </div>

        {/* Player Status Cards & Game Area */}
        <div className="flex flex-col lg:flex-row gap-3 w-full flex-1">
          {/* Left Sidebar - White Player */}
          <div className="lg:w-48 flex-shrink-0">
            <div className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 backdrop-blur-sm border border-blue-400/20 rounded-lg p-2 sm:p-3">
              <div className="flex lg:flex-col items-center lg:items-start gap-2 mb-2">
                <div className="text-xs sm:text-sm font-semibold text-blue-200 flex-1 lg:flex-none">
                  {isOnlineMode ? (myPlayerNumber === 'W' ? playerName : opponentName) : "WHITE"}
                </div>
                {gameState.turn === "W" && (
                  <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 bg-primary rounded-full animate-pulse" />
                )}
              </div>
              <div className="flex lg:flex-col gap-1.5 flex-wrap">
                {gameState.moveOrderByPlayer.W.map((id, idx) => {
                  const p = gameState.pieces.find((piece) => piece.id === id);
                  return p ? (
                    <div
                      key={id}
                      className={cn(
                        "text-2xl sm:text-3xl transition-all duration-200 text-blue-300",
                        idx === gameState.activeIndexByPlayer.W &&
                          "ring-2 ring-primary rounded p-1 bg-primary/15 scale-110",
                      )}
                    >
                      {getPieceSymbol(p.type)}
                    </div>
                  ) : null;
                })}
              </div>
            </div>
          </div>

          {/* Game Board */}
          <Card className="p-2 sm:p-4 bg-card/60 backdrop-blur-md border-2 border-primary/40 shadow-2xl flex-1 flex items-center justify-center">
            <div className="flex justify-center w-full h-full items-center">
              <div className="inline-block bg-gradient-to-br from-background/50 to-background/30 p-2 sm:p-3 rounded-xl border border-primary/20 shadow-inner">
                <div
                  className="grid border-4 border-primary/60 relative rounded-lg overflow-hidden shadow-2xl"
                  style={{
                    gridTemplateRows: "repeat(8, 1fr)",
                    gridTemplateColumns: "repeat(8, 1fr)",
                    gap: typeof window !== 'undefined' && window.innerWidth < 640 ? '1px' : '2px'
                  }}
                >
                  {Array.from({ length: 8 }, (_, r) => 7 - r).map((rank) =>
                    Array.from({ length: 8 }, (_, f) => f).map((file) => {
                      const square = coordsToSquare(rank, file);
                      const piece = gameState.pieces.find(
                        (p) => p.square === square && !p.captured,
                      );
                      // Show exits: In Runner mode only e8, in Classic mode both e1 and e8
                      const isWhiteExit = square === "e8"; // White's goal
                      const isBlackExit = square === "e1"; // Black's goal
                      const isExit = isRunnerMode 
                        ? isWhiteExit  // Only e8 exit in Runner mode (White's goal)
                        : (isWhiteExit || isBlackExit); // Both exits visible in Classic
                      const isHighlighted = highlightedMoves.includes(square);
                      const isActive = piece?.id === activePieceId;
                      const isMyPiece = piece?.owner === currentPlayer;
                      const isVisibleEnemy =
                        piece &&
                        piece.owner !== currentPlayer &&
                        gameState.visibleEnemyPieceIds[currentPlayer].has(
                          piece.id,
                        );
                      const isRunner =
                        piece &&
                        gameState.runnerIdByPlayer[piece.owner] === piece.id &&
                        piece.owner === currentPlayer;

                      const hasTopWall =
                        rank < 7 &&
                        gameState.blockedOrthEdges.has(
                          canonicalEdgeKey(
                            square,
                            coordsToSquare(rank + 1, file),
                          ),
                        );
                      const hasBottomWall =
                        rank > 0 &&
                        gameState.blockedOrthEdges.has(
                          canonicalEdgeKey(
                            square,
                            coordsToSquare(rank - 1, file),
                          ),
                        );
                      const hasLeftWall =
                        file > 0 &&
                        gameState.blockedOrthEdges.has(
                          canonicalEdgeKey(
                            square,
                            coordsToSquare(rank, file - 1),
                          ),
                        );
                      const hasRightWall =
                        file < 7 &&
                        gameState.blockedOrthEdges.has(
                          canonicalEdgeKey(
                            square,
                            coordsToSquare(rank, file + 1),
                          ),
                        );

                      // Calculate responsive tile size
                      const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
                      const availableWidth = typeof window !== 'undefined' ? window.innerWidth - (isMobile ? 24 : 96) : 600;
                      const availableHeight = typeof window !== 'undefined' ? window.innerHeight - (isMobile ? 200 : 280) : 600;
                      const boardSpace = Math.min(availableWidth, availableHeight);
                      const gap = isMobile ? 1 : 2;
                      const totalGaps = gap * 7; // 7 gaps for 8 tiles
                      const calculatedTileSize = Math.floor((boardSpace - totalGaps) / 8);
                      const tileSize = Math.max(isMobile ? 32 : 48, Math.min(isMobile ? 48 : 72, calculatedTileSize));

                      return (
                        <button
                          key={`${rank}-${file}`}
                          className={cn(
                            "rounded-md flex items-center justify-center relative overflow-hidden transition-all duration-200 border-2",
                            (rank + file) % 2 === 0
                              ? "bg-card border-border/30"
                              : "bg-card/80 border-border/20",
                            isExit && "bg-green-500/20 border-green-500/50 shadow-[0_0_20px_rgba(34,197,94,0.3)]",
                            isWhiteExit && isExit && "after:content-['🏁'] after:absolute after:bottom-0.5 after:right-0.5 after:text-[0.4em] after:opacity-60",
                            isBlackExit && isExit && !isRunnerMode && "after:content-['🏁'] after:absolute after:bottom-0.5 after:right-0.5 after:text-[0.4em] after:opacity-60",
                            isHighlighted && !isBotThinking && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105 ring-2 ring-accent",
                            isActive && "bg-primary border-primary shadow-[0_0_20px_rgba(234,179,8,0.4)] z-10 scale-110 ring-2 ring-background",
                            isRunner && "after:content-['⭐'] after:absolute after:top-0.5 after:right-0.5 after:text-[0.5em]",
                            !isHighlighted && !isActive && "opacity-80",
                            isBotThinking && "opacity-60"
                          )}
                          style={{
                            width: `${tileSize}px`,
                            height: `${tileSize}px`,
                            fontSize: `${Math.max(16, tileSize * 0.5)}px`
                          }}
                          onClick={() => {
                            if (isHighlighted && !isBotThinking) {
                              handleMove(square);
                            }
                          }}
                        >
                           {/* Valid Move Indicator */}
                          {isHighlighted && !isActive && !isBotThinking && (
                            <div className="absolute top-1 left-1 w-1.5 h-1.5 bg-accent rounded-full animate-pulse z-50" />
                          )}

                          {/* Walls */}
                          {hasTopWall && (
                            <div
                              className={cn(
                                "absolute top-0 left-0 right-0 bg-gradient-to-b from-amber-400/80 to-amber-600/80 z-10 shadow-md shadow-amber-600/30 transition-all cursor-pointer hover:from-amber-300/90 hover:to-amber-500/90"
                              )}
                              style={{ height: 'max(3px, 0.6vh)' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                // In Runner mode, only allow wall selection after piece move for White
                                if (isRunnerMode && gameState.turn === "W" && !pieceMoveThisTurn) return;
                                if (!gameState.winner && !isBotThinking) {
                                  setSelectedWall({ square, edge: "top" });
                                }
                              }}
                            />
                          )}
                          {hasBottomWall && (
                            <div
                              className={cn(
                                "absolute bottom-0 left-0 right-0 bg-gradient-to-t from-amber-400/80 to-amber-600/80 z-10 shadow-md shadow-amber-600/30 transition-all cursor-pointer hover:from-amber-300/90 hover:to-amber-500/90"
                              )}
                              style={{ height: 'max(3px, 0.6vh)' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                // In Runner mode, only allow wall selection after piece move for White
                                if (isRunnerMode && gameState.turn === "W" && !pieceMoveThisTurn) return;
                                if (!gameState.winner && !isBotThinking) {
                                  setSelectedWall({ square, edge: "bottom" });
                                }
                              }}
                            />
                          )}
                          {hasLeftWall && (
                            <div
                              className={cn(
                                "absolute left-0 top-0 bottom-0 bg-gradient-to-r from-amber-400/80 to-amber-600/80 z-10 shadow-md shadow-amber-600/30 transition-all cursor-pointer hover:from-amber-300/90 hover:to-amber-500/90"
                              )}
                              style={{ width: 'max(3px, 0.6vh)' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                // In Runner mode, only allow wall selection after piece move for White
                                if (isRunnerMode && gameState.turn === "W" && !pieceMoveThisTurn) return;
                                if (!gameState.winner && !isBotThinking) {
                                  setSelectedWall({ square, edge: "left" });
                                }
                              }}
                            />
                          )}
                          {hasRightWall && (
                            <div
                              className={cn(
                                "absolute right-0 top-0 bottom-0 bg-gradient-to-l from-amber-400/80 to-amber-600/80 z-10 shadow-md shadow-amber-600/30 transition-all cursor-pointer hover:from-amber-300/90 hover:to-amber-500/90"
                              )}
                              style={{ width: 'max(3px, 0.6vh)' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                // In Runner mode, only allow wall selection after piece move for White
                                if (isRunnerMode && gameState.turn === "W" && !pieceMoveThisTurn) return;
                                if (!gameState.winner && !isBotThinking) {
                                  setSelectedWall({ square, edge: "right" });
                                }
                              }}
                            />
                          )}

                          {piece && (isMyPiece || isVisibleEnemy) && (
                            <span
                              className={cn(
                                "drop-shadow-2xl transition-all duration-200",
                                piece.owner === "W"
                                  ? "text-blue-400"
                                  : "text-red-400",
                                isActive && "scale-110"
                              )}
                              style={{
                                fontSize: 'inherit'
                              }}
                            >
                              {getPieceSymbol(piece.type)}
                            </span>
                          )}
                        </button>
                      );
                    }),
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Right Sidebar - Black Player */}
          <div className="lg:w-48 flex-shrink-0">
            <div className="bg-gradient-to-br from-red-500/10 to-red-600/5 backdrop-blur-sm border border-red-400/20 rounded-lg p-2 sm:p-3">
              <div className="flex lg:flex-col items-center lg:items-start gap-2 mb-2">
                <div className="text-xs sm:text-sm font-semibold text-red-200 flex-1 lg:flex-none">
                  {isOnlineMode ? (myPlayerNumber === 'B' ? playerName : opponentName) : "BLACK"}
                </div>
                {gameState.turn === "B" && (
                  <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 bg-primary rounded-full animate-pulse" />
                )}
              </div>
              <div className="flex lg:flex-col gap-1.5 flex-wrap">
                {gameState.moveOrderByPlayer.B.map((id, idx) => {
                  const p = gameState.pieces.find((piece) => piece.id === id);
                  return p ? (
                    <div
                      key={id}
                      className={cn(
                        "text-2xl sm:text-3xl transition-all duration-200 text-red-300",
                        idx === gameState.activeIndexByPlayer.B &&
                          "ring-2 ring-primary rounded p-1 bg-primary/15 scale-110",
                      )}
                    >
                      {getPieceSymbol(p.type)}
                    </div>
                  ) : null;
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={showPassDevice} onOpenChange={setShowPassDevice}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              🔄 Pass Device
            </DialogTitle>
            <DialogDescription className="text-center pt-4 text-lg">
              Hand the device to {gameState?.turn === "W" ? "White" : "Black"} player
            </DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedWall} onOpenChange={() => setSelectedWall(null)}>
        <DialogContent className="sm:max-w-md bg-gradient-to-br from-card to-card/80 border-2 border-primary/40 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary drop-shadow-lg">
              🧱 Move Wall
            </DialogTitle>
            <DialogDescription className="text-center pt-2 text-base text-accent">
              {isRunnerMode && gameState?.turn === "B"
                ? "Chasers cannot move walls!"
                : "Tap an arrow to move the wall"}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3 pt-6 pb-6">
            <Button
              onClick={() => handleWallMove("top")}
              className="w-20 h-20 text-4xl font-bold shadow-xl transition-all hover:scale-110"
              disabled={
                selectedWall?.edge === "top" ||
                (selectedWall && squareToCoords(selectedWall.square)[0] >= 7) ||
                isBotThinking
              }
              variant={selectedWall?.edge === "top" ? "secondary" : "default"}
            >
              ↑
            </Button>
            <div className="flex gap-3">
              <Button
                onClick={() => handleWallMove("left")}
                className="w-20 h-20 text-4xl font-bold shadow-xl transition-all hover:scale-110"
                disabled={
                  selectedWall?.edge === "left" ||
                  (selectedWall && squareToCoords(selectedWall.square)[1] <= 0) ||
                  isBotThinking
                }
                variant={
                  selectedWall?.edge === "left" ? "secondary" : "default"
                }
              >
                ←
              </Button>
              <div className="w-20 h-20 flex flex-col items-center justify-center border-4 border-amber-500/50 rounded-xl bg-gradient-to-br from-amber-500/30 to-amber-600/20 shadow-lg">
                <div className="w-12 h-1 bg-gradient-to-r from-amber-400 to-amber-600 rounded-full shadow-lg" />
                <span className="text-primary text-xs font-bold mt-1">WALL</span>
              </div>
              <Button
                onClick={() => handleWallMove("right")}
                className="w-20 h-20 text-4xl font-bold shadow-xl transition-all hover:scale-110"
                disabled={
                  selectedWall?.edge === "right" ||
                  (selectedWall && squareToCoords(selectedWall.square)[1] >= 7) ||
                  isBotThinking
                }
                variant={
                  selectedWall?.edge === "right" ? "secondary" : "default"
                }
              >
                →
              </Button>
            </div>
            <Button
              onClick={() => handleWallMove("bottom")}
              className="w-20 h-20 text-4xl font-bold shadow-xl transition-all hover:scale-110"
              disabled={
                selectedWall?.edge === "bottom" ||
                (selectedWall && squareToCoords(selectedWall.square)[0] <= 0) ||
                isBotThinking
              }
              variant={
                selectedWall?.edge === "bottom" ? "secondary" : "default"
              }
            >
              ↓
            </Button>
          </div>
          <div className="text-center text-xs text-accent pb-2">
            Tap outside to cancel
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!gameState.winner} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary">
              🎉 Game Over!
            </DialogTitle>
            <DialogDescription className="text-center pt-4 space-y-2">
              <div className="text-xl font-bold">
                {gameState.winner === "W" ? "White" : "Black"} Wins!
              </div>
              <div>{gameState.winReason}</div>
            </DialogDescription>
          </DialogHeader>
          <Button onClick={() => setLocation("/home")} className="mt-4">
            Return to Menu
          </Button>
        </DialogContent>
      </Dialog>

      </div>
  );
}