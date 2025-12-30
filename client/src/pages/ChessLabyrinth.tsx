
import React, { useEffect, useState } from "react";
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
import { ArrowLeft, HelpCircle, Flag } from "lucide-react";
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

const getPieceName = (type: PieceType) => {
  const names = { R: "Rook", N: "Knight", B: "Bishop", Q: "Queen" };
  return names[type];
};

const getPieceHint = (type: PieceType) => {
  const hints = {
    R: "Moves in straight lines",
    N: "Jumps over walls in L-shape",
    B: "Moves diagonally",
    Q: "Most versatile mover"
  };
  return hints[type];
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

        if (blockedOrth.has(canonicalEdgeKey(currentSq, intermediateR))) break;
        if (blockedOrth.has(canonicalEdgeKey(currentSq, intermediateF))) break;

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

  return visibility;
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
  const [isBotMode, setIsBotMode] = useState(false);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [isOnlineMode, setIsOnlineMode] = useState(false);
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [myPlayerNumber, setMyPlayerNumber] = useState<'W' | 'B'>('W');
  const [opponentName, setOpponentName] = useState('Opponent');
  const [playerName, setPlayerName] = useState('You');
  const [hoveredPiece, setHoveredPiece] = useState<string | null>(null);

  useEffect(() => {
    if (gameState && gameState.turn && !gameState.winner) {
      const activeId =
        gameState.moveOrderByPlayer[gameState.turn][
          gameState.activeIndexByPlayer[gameState.turn]
        ];
      setSelectedPiece(activeId);
    }
  }, [gameState?.turn, gameState?.activeIndexByPlayer]);

  // WebSocket handlers for online mode
  useEffect(() => {
    if (!isOnlineMode) return;

    const handleMatchFound = (data: any) => {
      console.log('Match found for Chess Labyrinth:', data);
      setIsSearchingMatch(false);
      setRoomId(data.roomId);
      setMyPlayerNumber(data.playerNumber === 1 ? 'W' : 'B');
      setOpponentName(data.opponentName || 'Opponent');

      // Start the game automatically
      const initialPieces: Piece[] = [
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

      // Random runner selection for both players
      const whiteRunner = initialPieces.filter(p => p.owner === 'W')[Math.floor(Math.random() * 5)].id;
      const blackRunner = initialPieces.filter(p => p.owner === 'B')[Math.floor(Math.random() * 5)].id;

      const blockedOrth = new Set(
        FIXED_LABYRINTH.blockedOrthEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );
      const blockedDiag = new Set(
        FIXED_LABYRINTH.blockedDiagEdges.map((e) => canonicalEdgeKey(e.a, e.b)),
      );

      const whiteMoveOrder = ["W-R1", "W-N1", "W-B1", "W-Q1", "W-R2"];
      const blackMoveOrder = ["B-R1", "B-N1", "B-B1", "B-Q1", "B-R2"];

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

  const handleAutoMatch = () => {
    console.log('Starting Chess Labyrinth auto-match');
    setIsSearchingMatch(true);
    setIsOnlineMode(true);

    if (!gameWebSocket.isConnected()) {
      gameWebSocket.connect();
    }

    setTimeout(() => {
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
          boardSize: 8
        }
      });
    }, 100);
  };

  const handleCancelMatch = () => {
    setIsSearchingMatch(false);
    setIsOnlineMode(false);
    gameWebSocket.send('cancel_match', {});
  };

  const startSetup = () => {
    const initialPieces: Piece[] = [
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

    setSetupPieces(initialPieces);
    setSetupPhase("white-runner");
    setSelectedRunner(null);
    setWhiteRunner("");
  };

  const selectRandomRunner = () => {
    const currentPlayer = setupPhase === "white-runner" ? "W" : "B";
    const availablePieces = setupPieces.filter((p) => p.owner === currentPlayer);
    const randomPiece = availablePieces[Math.floor(Math.random() * availablePieces.length)];
    setSelectedRunner(randomPiece.id);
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

  const handleMove = (to: string) => {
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

    const visibility = computeVisibility(
      newPieces,
      gameState.blockedOrthEdges,
      gameState.blockedDiagEdges,
    );

    const newTurn: Owner = gameState.turn === "W" ? "B" : "W";
    const newActiveIndex = {
      ...gameState.activeIndexByPlayer,
      [gameState.turn]: (gameState.activeIndexByPlayer[gameState.turn] + 1) % 5,
    };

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

    if (!newWinner && !isBotMode && !isOnlineMode) {
      setShowPassDevice(true);
      setTimeout(() => setShowPassDevice(false), 1500);
    }
  };

  const handleWallMove = (newEdge: "top" | "bottom" | "left" | "right") => {
    if (!gameState || gameState.winner || !selectedPiece || !selectedWall)
      return;

    // In online mode, only allow wall moves when it's your turn
    if (isOnlineMode && gameState.turn !== myPlayerNumber) return;

    // Prevent moving wall to same edge
    if (newEdge === selectedWall.edge) {
      return;
    }

    // Check if the new edge would be out of bounds
    const [rank, file] = squareToCoords(selectedWall.square);

    // Prevent walls from going off the board edges
    if (newEdge === "top" && rank >= 7) return;
    if (newEdge === "bottom" && rank <= 0) return;
    if (newEdge === "left" && file <= 0) return;
    if (newEdge === "right" && file >= 7) return;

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
    );

    const newTurn: Owner = gameState.turn === "W" ? "B" : "W";
    const newActiveIndex = {
      ...gameState.activeIndexByPlayer,
      [gameState.turn]: (gameState.activeIndexByPlayer[gameState.turn] + 1) % 5,
    };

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

  const handlePass = () => {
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

    const newTurn: Owner = gameState.turn === "W" ? "B" : "W";
    const newActiveIndex = {
      ...gameState.activeIndexByPlayer,
      [gameState.turn]: (gameState.activeIndexByPlayer[gameState.turn] + 1) % 5,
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
  };

  useEffect(() => {
    if (gameState && selectedPiece && !selectedWall) {
      const piece = gameState.pieces.find((p) => p.id === selectedPiece);
      if (piece) {
        const moves = getLegalMoves(
          piece,
          gameState.pieces,
          gameState.blockedOrthEdges,
          gameState.blockedDiagEdges,
        );
        setHighlightedMoves(moves);
      }
    } else {
      setHighlightedMoves([]);
    }
  }, [selectedPiece, gameState, selectedWall]);

  if (!gameState || setupPhase !== "done") {
    return (
      <div
        className="min-h-screen w-full flex flex-col items-center justify-start p-4 bg-[--bg] relative overflow-hidden"
        style={{
          backgroundImage: `url(${generatedBg})`,
          backgroundSize: "cover",
          backgroundBlendMode: "overlay",
          '--bg': '#1a1a1a',
          '--panel': '#242424',
          '--gridLine': '#3a3a3a',
          '--text': '#f0f0f0',
          '--mutedText': '#888888',
          '--accent': '#d4af37',
          '--goal': '#10b981',
        } as React.CSSProperties}
      >
        <div className="absolute inset-0 bg-[--bg]/90 pointer-events-none" />

        <div className="relative z-10 w-full max-w-4xl">
          {/* TOP BAR */}
          <div className="flex items-center justify-between mb-6">
            <Button
              onClick={() => setLocation("/home")}
              variant="ghost"
              size="sm"
              className="text-[--text] hover:bg-[--panel]"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <h1 className="text-xl font-display font-bold text-[--text] tracking-wider">
              CHESS LABYRINTH
            </h1>
            <Button
              onClick={() => setShowRules(true)}
              variant="ghost"
              size="sm"
              className="text-[--text] hover:bg-[--panel]"
            >
              <HelpCircle className="w-5 h-5" />
            </Button>
          </div>

          <Card className="bg-[--panel]/50 backdrop-blur-sm border border-[--gridLine]">
            <div className="p-6 space-y-6">
              {/* STEP HEADER */}
              {setupPhase !== "initial" && (
                <div className="text-center space-y-2">
                  <div className="text-sm text-[--mutedText]">
                    Step {setupPhase === "white-runner" ? "1" : "2"} of 2
                  </div>
                  <h2 className="text-2xl font-bold text-[--text]">
                    Choose your Runner
                  </h2>
                  <p className="text-sm text-[--mutedText]">
                    Goal: reach the enemy <span className="text-[--goal]">Exit</span>
                  </p>
                </div>
              )}

              {setupPhase === "initial" && (
                <div className="text-center space-y-4">
                  <h2 className="text-xl font-bold text-[--text]">
                    Choose Game Mode
                  </h2>
                </div>
              )}

              {/* GAME MODE SELECTION */}
              {setupPhase === "initial" && !isSearchingMatch && (
                <div className="flex flex-col gap-3 max-w-md mx-auto">
                  <Button
                    onClick={handleAutoMatch}
                    className="bg-[--accent] text-black hover:bg-[--accent]/90 h-12"
                  >
                    🌐 Online Auto Match
                  </Button>
                  <div className="flex gap-3">
                    <Button
                      onClick={() => {
                        setIsBotMode(true);
                        startSetup();
                      }}
                      variant="outline"
                      className="border-[--gridLine] text-[--text] hover:bg-[--panel] flex-1 h-12"
                    >
                      🤖 vs Computer
                    </Button>
                    <Button
                      onClick={() => {
                        setIsBotMode(false);
                        startSetup();
                      }}
                      variant="outline"
                      className="border-[--gridLine] text-[--text] hover:bg-[--panel] flex-1 h-12"
                    >
                      👥 Local 2P
                    </Button>
                  </div>
                </div>
              )}

              {isSearchingMatch && (
                <div className="flex flex-col items-center gap-4 py-8">
                  <div className="text-[--text] text-lg">Searching for opponent...</div>
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[--accent]"></div>
                  <Button
                    onClick={handleCancelMatch}
                    variant="outline"
                    className="border-[--gridLine] text-[--text]"
                  >
                    Cancel Search
                  </Button>
                </div>
              )}

              {/* BOARD */}
              {setupPhase !== "initial" && (
                <div className="flex justify-center">
                  <div className="inline-block bg-[--bg]/30 p-4 rounded-lg border border-[--gridLine]">
                    <div
                      className="grid grid-cols-8 gap-0 relative"
                      style={{
                        gridTemplateRows: "repeat(8, 1fr)",
                        gridTemplateColumns: "repeat(8, minmax(48px, 64px))",
                      }}
                    >
                      {Array.from({ length: 8 }, (_, r) => 7 - r).map((rank) =>
                        Array.from({ length: 8 }, (_, f) => f).map((file) => {
                          const square = coordsToSquare(rank, file);
                          const piece = setupPieces.find(
                            (p) => p.square === square,
                          );
                          const currentPlayer = setupPhase === "white-runner" ? "W" : "B";
                          const isSelectableRunner =
                            piece && piece.owner === currentPlayer;
                          const isSelected = selectedRunner === piece?.id;
                          const isExit = 
                            (currentPlayer === "W" && square === "e8") ||
                            (currentPlayer === "B" && square === "e1");

                          return (
                            <button
                              key={square}
                              className={cn(
                                "aspect-square border border-[--gridLine] flex items-center justify-center text-3xl transition-all relative group",
                                (rank + file) % 2 === 0 ? "bg-[--panel]" : "bg-[--panel]/50",
                                isExit && "bg-[--goal]/20 shadow-[inset_0_0_20px_rgba(16,185,129,0.3)]",
                                isSelectableRunner && "hover:bg-[--accent]/10 cursor-pointer",
                                isSelected && "scale-105",
                              )}
                              onClick={() => {
                                if (isSelectableRunner) {
                                  setSelectedRunner(piece.id);
                                }
                              }}
                              onMouseEnter={() => {
                                if (piece) setHoveredPiece(piece.id);
                              }}
                              onMouseLeave={() => setHoveredPiece(null)}
                            >
                              {/* Exit icon */}
                              {isExit && (
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                  <Flag className="w-6 h-6 text-[--goal]/60" />
                                </div>
                              )}

                              {/* Selected Runner Ring */}
                              {isSelected && (
                                <div className="absolute inset-0 border-2 border-[--accent] rounded-sm shadow-[0_0_10px_rgba(212,175,55,0.5)] pointer-events-none" />
                              )}

                              {/* Runner Badge */}
                              {isSelected && (
                                <div className="absolute top-0 left-0 bg-[--accent] text-black text-[8px] font-bold px-1 rounded-br-sm">
                                  RUNNER
                                </div>
                              )}

                              {/* Piece */}
                              {piece && (
                                <span
                                  className={cn(
                                    "relative z-10",
                                    piece.owner === "W"
                                      ? "text-blue-400"
                                      : "text-red-400"
                                  )}
                                >
                                  {getPieceSymbol(piece.type)}
                                </span>
                              )}

                              {/* Hover Tooltip */}
                              {hoveredPiece === piece?.id && (
                                <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-[--panel] border border-[--gridLine] px-3 py-2 rounded shadow-lg whitespace-nowrap z-50 pointer-events-none">
                                  <div className="text-xs font-bold text-[--text]">{getPieceName(piece.type)}</div>
                                  <div className="text-[10px] text-[--mutedText]">{getPieceHint(piece.type)}</div>
                                </div>
                              )}
                            </button>
                          );
                        }),
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* BOTTOM ACTION BAR */}
            {setupPhase !== "initial" && (
              <div className="border-t border-[--gridLine] p-4 bg-[--bg]/30 flex items-center justify-between gap-3">
                <Button
                  onClick={() => {
                    setSetupPhase("initial");
                    setSelectedRunner(null);
                  }}
                  variant="ghost"
                  size="sm"
                  className="text-[--mutedText] hover:text-[--text]"
                >
                  Back
                </Button>
                <div className="flex gap-3">
                  <Button
                    onClick={selectRandomRunner}
                    variant="outline"
                    className="border-[--gridLine] text-[--text] hover:bg-[--panel] h-11"
                  >
                    Random Runner
                  </Button>
                  <Button
                    onClick={advanceSetupPhase}
                    disabled={!selectedRunner}
                    className="bg-[--accent] text-black hover:bg-[--accent]/90 disabled:bg-[--gridLine] disabled:text-[--mutedText] h-11 px-6"
                  >
                    Confirm Runner
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        <Dialog open={showPassDevice} onOpenChange={setShowPassDevice}>
          <DialogContent className="sm:max-w-md bg-[--panel] border-[--gridLine]">
            <DialogHeader>
              <DialogTitle className="text-center text-2xl font-display text-[--text]">
                🔄 Pass Device
              </DialogTitle>
              <DialogDescription className="text-center pt-4 text-lg text-[--mutedText]">
                Hand the device to the other player
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>

        <Dialog open={showRules} onOpenChange={setShowRules}>
          <DialogContent className="sm:max-w-3xl bg-[--panel] border-[--gridLine] max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-display text-[--text]">
                🏰 Chess Labyrinth Rules
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 text-sm pb-4 text-[--text]">
              <div className="bg-[--accent]/10 p-4 rounded-lg border border-[--accent]/30">
                <h3 className="font-bold text-[--accent] mb-2 text-base">🎯 Game Overview</h3>
                <p className="text-[--mutedText]">
                  Chess Labyrinth is a strategic chess variant where you navigate a maze-like board
                  with walls blocking movement. Your goal is to reach the opponent's exit square
                  with your secret Runner piece before they capture it or reach your exit!
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-bold text-[--text] text-base">📋 How to Play</h3>

                <div className="pl-4 space-y-3">
                  <div>
                    <p className="font-semibold text-[--text]">1. Setup Phase</p>
                    <p className="text-[--mutedText]">• Choose between playing vs Computer or Two Player mode</p>
                    <p className="text-[--mutedText]">• Select one of your pieces to be your secret Runner</p>
                    <p className="text-[--mutedText]">• Your opponent won't know which piece is your Runner!</p>
                  </div>

                  <div>
                    <p className="font-semibold text-[--text]">2. Your Pieces</p>
                    <p className="text-[--mutedText]">• 2 Rooks (♜) - Move horizontally/vertically</p>
                    <p className="text-[--mutedText]">• 1 Bishop (♝) - Move diagonally</p>
                    <p className="text-[--mutedText]">• 1 Knight (♞) - Move in L-shape (jumps over walls)</p>
                    <p className="text-[--mutedText]">• 1 Queen (♛) - Move any direction</p>
                  </div>

                  <div>
                    <p className="font-semibold text-[--text]">3. Turn Order</p>
                    <p className="text-[--mutedText]">• Pieces activate in a fixed rotation order shown at the top</p>
                    <p className="text-[--mutedText]">• The active piece is highlighted</p>
                    <p className="text-[--mutedText]">• Move the active piece or click "Pass" if no legal moves exist</p>
                  </div>

                  <div>
                    <p className="font-semibold text-[--text]">4. Walls & Movement</p>
                    <p className="text-[--mutedText]">• Amber walls block movement between squares</p>
                    <p className="text-[--mutedText]">• Click a wall to select it, then move it to a different edge</p>
                    <p className="text-[--mutedText]">• Knights can jump over walls, other pieces cannot</p>
                    <p className="text-[--mutedText]">• Moving a wall counts as your turn</p>
                  </div>

                  <div>
                    <p className="font-semibold text-[--text]">5. Fog of War</p>
                    <p className="text-[--mutedText]">• You only see enemy pieces you can capture this turn</p>
                    <p className="text-[--mutedText]">• Enemy pieces are invisible until they're in range</p>
                    <p className="text-[--mutedText]">• Use this to keep your Runner hidden!</p>
                  </div>

                  <div>
                    <p className="font-semibold text-[--text]">6. Win Conditions</p>
                    <p className="text-[--mutedText]">• White wins by moving their Runner to e8 (exit at top)</p>
                    <p className="text-[--mutedText]">• Black wins by moving their Runner to e1 (exit at bottom)</p>
                    <p className="text-[--mutedText]">• Capture the opponent's Runner to win instantly!</p>
                  </div>
                </div>
              </div>

              <div className="bg-[--goal]/10 p-4 rounded-lg border border-[--goal]/30">
                <h3 className="font-bold text-[--goal] mb-2">💡 Pro Tips</h3>
                <p className="text-[--mutedText]">• Keep your Runner disguised as long as possible</p>
                <p className="text-[--mutedText]">• Use walls strategically to block opponent's vision and movement</p>
                <p className="text-[--mutedText]">• Knights are powerful since they can jump over walls</p>
                <p className="text-[--mutedText]">• Try to capture enemy pieces to narrow down which is their Runner</p>
              </div>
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
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: "cover",
        backgroundBlendMode: "overlay",
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-6xl">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 mb-4">
          <Button
            onClick={() => setLocation("/home")}
            variant="outline"
            className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10 self-start"
            size="sm"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Exit
          </Button>
          <h1 className="text-lg sm:text-2xl font-display font-bold text-primary text-center">
            🏰 Chess Labyrinth
          </h1>
          <div className="flex gap-2 self-end sm:self-auto">
            <Button
              onClick={() => setShowRules(true)}
              variant="outline"
              size="sm"
              className="border-[#ffbf00]/50 text-[#ffbf00] hover:bg-[#ffbf00]/10"
            >
              <HelpCircle className="w-4 h-4" />
            </Button>
            {activePiece &&
              getLegalMoves(
                activePiece,
                gameState.pieces,
                gameState.blockedOrthEdges,
                gameState.blockedDiagEdges,
              ).length === 0 && (
                <Button onClick={handlePass} variant="outline" size="sm">
                  Pass
                </Button>
              )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 mb-4">
          <Card className="p-2 sm:p-3 bg-card/50">
            <div className="text-xs sm:text-sm font-bold text-blue-400 mb-1 sm:mb-2">
              {isOnlineMode ? (myPlayerNumber === 'W' ? playerName : opponentName) : "White's Order"}
            </div>
            <div className="flex gap-1 sm:gap-2">
              {gameState.moveOrderByPlayer.W.map((id, idx) => {
                const p = gameState.pieces.find((piece) => piece.id === id);
                return p ? (
                  <div
                    key={id}
                    className={cn(
                      "text-lg sm:text-xl",
                      idx === gameState.activeIndexByPlayer.W &&
                        "ring-2 ring-primary rounded p-0.5",
                    )}
                  >
                    {getPieceSymbol(p.type)}
                  </div>
                ) : null;
              })}
            </div>
          </Card>

          <Card className="p-2 sm:p-3 bg-card/50 text-center">
            <div className="text-base sm:text-lg font-bold text-primary">
              {currentPlayer === "W" ? "White's Turn" : "Black's Turn"}
            </div>
            <div className="text-xs sm:text-sm text-accent">
              Active: {activePiece ? getPieceSymbol(activePiece.type) : "?"}
            </div>
          </Card>

          <Card className="p-2 sm:p-3 bg-card/50">
            <div className="text-xs sm:text-sm font-bold text-red-400 mb-1 sm:mb-2">
              {isOnlineMode ? (myPlayerNumber === 'B' ? playerName : opponentName) : "Black's Order"}
            </div>
            <div className="flex gap-1 sm:gap-2">
              {gameState.moveOrderByPlayer.B.map((id, idx) => {
                const p = gameState.pieces.find((piece) => piece.id === id);
                return p ? (
                  <div
                    key={id}
                    className={cn(
                      "text-lg sm:text-xl",
                      idx === gameState.activeIndexByPlayer.B &&
                        "ring-2 ring-primary rounded p-0.5",
                    )}
                  >
                    {getPieceSymbol(p.type)}
                  </div>
                ) : null;
              })}
            </div>
          </Card>
        </div>

        <Card className="p-2 sm:p-4 bg-card/50 backdrop-blur-sm border border-border/50">
          <div className="flex justify-center overflow-x-auto">
            <div className="inline-block bg-background/30 p-2 sm:p-4 rounded-lg">
              <div
                className="grid grid-cols-8 gap-0 border-2 border-primary/50 relative w-fit"
                style={{
                  gridTemplateRows: "repeat(8, 1fr)",
                  gridTemplateColumns: "repeat(8, minmax(40px, 56px))",
                }}
              >
                {Array.from({ length: 8 }, (_, r) => 7 - r).map((rank) =>
                  Array.from({ length: 8 }, (_, f) => f).map((file) => {
                    const square = coordsToSquare(rank, file);
                    const piece = gameState.pieces.find(
                      (p) => p.square === square && !p.captured,
                    );
                    const isExit =
                      (square === "e8" && currentPlayer === "W") ||
                      (square === "e1" && currentPlayer === "B");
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

                    return (
                      <button
                        key={square}
                        className={cn(
                          "aspect-square border border-border/30 flex items-center justify-center text-lg sm:text-3xl transition-all relative",
                          (rank + file) % 2 === 0 ? "bg-card" : "bg-card/50",
                          isExit && "bg-accent/20 border-accent",
                          isHighlighted && "bg-primary/20 ring-1 sm:ring-2 ring-primary",
                          isActive && "ring-2 sm:ring-4 ring-yellow-400",
                          isRunner &&
                            "after:content-['⭐'] after:absolute after:top-0 after:right-0 after:text-[8px] sm:after:text-xs",
                        )}
                        onClick={() => {
                          if (isHighlighted) {
                            handleMove(square);
                          }
                        }}
                      >
                        {hasTopWall && (
                          <div
                            className="absolute top-0 left-0 right-0 h-1 bg-amber-600 z-10 cursor-pointer hover:bg-amber-500"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!gameState.winner && activePiece) {
                                setSelectedWall({ square, edge: "top" });
                              }
                            }}
                          />
                        )}
                        {hasBottomWall && (
                          <div
                            className="absolute bottom-0 left-0 right-0 h-1 bg-amber-600 z-10 cursor-pointer hover:bg-amber-500"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!gameState.winner && activePiece) {
                                setSelectedWall({ square, edge: "bottom" });
                              }
                            }}
                          />
                        )}
                        {hasLeftWall && (
                          <div
                            className="absolute left-0 top-0 bottom-0 w-1 bg-amber-600 z-10 cursor-pointer hover:bg-amber-500"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!gameState.winner && activePiece) {
                                setSelectedWall({ square, edge: "left" });
                              }
                            }}
                          />
                        )}
                        {hasRightWall && (
                          <div
                            className="absolute right-0 top-0 bottom-0 w-1 bg-amber-600 z-10 cursor-pointer hover:bg-amber-500"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!gameState.winner && activePiece) {
                                setSelectedWall({ square, edge: "right" });
                              }
                            }}
                          />
                        )}

                        {piece && (isMyPiece || isVisibleEnemy) && (
                          <span
                            className={
                              piece.owner === "W"
                                ? "text-blue-500"
                                : "text-red-500"
                            }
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

      <Dialog open={!!selectedWall} onOpenChange={() => setSelectedWall(null)}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-xl font-display text-primary">
              Move Wall
            </DialogTitle>
            <DialogDescription className="text-center pt-4">
              Move wall to another edge of this square
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-2 pt-4 pb-4">
            <Button
              onClick={() => handleWallMove("top")}
              className="w-16 h-16 text-2xl"
              disabled={
                selectedWall?.edge === "top" ||
                (selectedWall && squareToCoords(selectedWall.square)[0] >= 7)
              }
              variant={selectedWall?.edge === "top" ? "secondary" : "default"}
            >
              ↑
            </Button>
            <div className="flex gap-2">
              <Button
                onClick={() => handleWallMove("left")}
                className="w-16 h-16 text-2xl"
                disabled={
                  selectedWall?.edge === "left" ||
                  (selectedWall && squareToCoords(selectedWall.square)[1] <= 0)
                }
                variant={
                  selectedWall?.edge === "left" ? "secondary" : "default"
                }
              >
                ←
              </Button>
              <div className="w-16 h-16 flex items-center justify-center border-2 border-primary/30 rounded-md bg-primary/10">
                <span className="text-primary text-sm">Wall</span>
              </div>
              <Button
                onClick={() => handleWallMove("right")}
                className="w-16 h-16 text-2xl"
                disabled={
                  selectedWall?.edge === "right" ||
                  (selectedWall && squareToCoords(selectedWall.square)[1] >= 7)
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
              className="w-16 h-16 text-2xl"
              disabled={
                selectedWall?.edge === "bottom" ||
                (selectedWall && squareToCoords(selectedWall.square)[0] <= 0)
              }
              variant={
                selectedWall?.edge === "bottom" ? "secondary" : "default"
              }
            >
              ↓
            </Button>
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

      <Dialog open={showRules} onOpenChange={setShowRules}>
        <DialogContent className="sm:max-w-3xl bg-card border-primary/20 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-display text-primary">
              🏰 Chess Labyrinth Rules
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
            </div>

            <div className="space-y-3">
              <h3 className="font-bold text-primary text-base">📋 How to Play</h3>

              <div className="pl-4 space-y-3">
                <div>
                  <p className="font-semibold text-primary">1. Setup Phase</p>
                  <p className="text-accent">• Choose between playing vs Computer or Two Player mode</p>
                  <p className="text-accent">• Select one of your pieces to be your secret Runner</p>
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
                  <p className="text-accent">• The active piece is highlighted</p>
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
                  <p className="text-accent">• White wins by moving their Runner to e8 (exit at top)</p>
                  <p className="text-accent">• Black wins by moving their Runner to e1 (exit at bottom)</p>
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
    </div>
  );
}
