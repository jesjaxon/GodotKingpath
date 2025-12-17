
import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { BoardState, Position, PieceType, solveBoard, generateBoard, generateBoardWithMoveCount, executeMove } from '@/lib/chess-logic';
import { ChessPiece } from '@/components/game/ChessPiece';
import { ArrowLeft, Save, RotateCcw, Play } from 'lucide-react';
import { cn } from '@/lib/utils';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

const PIECE_TYPES: PieceType[] = ['K', 'Q', 'R', 'B', 'N', 'P'];

export default function PuzzleCreator4x4() {
  const [, setLocation] = useLocation();
  const gridSize = 4;
  const [board, setBoard] = useState<BoardState>(createEmptyBoard(gridSize));
  const [selectedPiece, setSelectedPiece] = useState<PieceType>('Q');
  const [puzzleName, setPuzzleName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [targetDifficulty, setTargetDifficulty] = useState<number>(3);
  const [isAutoSolving, setIsAutoSolving] = useState(false);
  const [originalBoard, setOriginalBoard] = useState<BoardState | null>(null);

  function createEmptyBoard(size: number): BoardState {
    const board: BoardState = [];
    for (let row = 0; row < size; row++) {
      board[row] = [];
      for (let col = 0; col < size; col++) {
        if (row === size - 1 && col === 0) {
          board[row][col] = { row, col, type: 'K', isKing: true };
        } else {
          board[row][col] = { row, col, type: 'P', isKing: false };
        }
      }
    }
    return board;
  }

  const handleTileClick = (row: number, col: number) => {
    if (row === gridSize - 1 && col === 0) return;
    const newBoard = JSON.parse(JSON.stringify(board));
    newBoard[row][col] = { row, col, type: selectedPiece, isKing: false };
    setBoard(newBoard);
  };

  const handleReset = () => {
    if (originalBoard) {
      setBoard(JSON.parse(JSON.stringify(originalBoard)));
    } else {
      setBoard(createEmptyBoard(gridSize));
    }
    setPuzzleName('');
  };

  const handleAutoSolve = async () => {
    const startPos: Position = { row: gridSize - 1, col: 0 };
    const result = solveBoard(board, startPos);
    
    if (!result || !result.path) {
      alert('This puzzle is not solvable!');
      return;
    }

    setIsAutoSolving(true);
    if (!originalBoard) {
      setOriginalBoard(JSON.parse(JSON.stringify(board)));
    }

    let currentBoard = JSON.parse(JSON.stringify(board));
    let currentPosition = startPos;
    let currentAbilityType: PieceType = 'K';

    for (let i = 0; i < result.path.length; i++) {
      const step = result.path[i];
      await new Promise(resolve => setTimeout(resolve, 300));
      
      const { newBoard, newAbility } = executeMove(currentBoard, currentPosition, step, currentAbilityType);
      currentBoard = newBoard;
      currentPosition = step;
      currentAbilityType = newAbility;
      setBoard(JSON.parse(JSON.stringify(currentBoard)));
    }
    setIsAutoSolving(false);
  };

  const handleRandomize = async () => {
    setIsGenerating(true);
    let targetMoves = 0;
    switch (targetDifficulty) {
      case 1: targetMoves = 10; break;
      case 2: targetMoves = 12; break;
      case 3: targetMoves = 14; break;
      case 4: targetMoves = 16; break;
      case 5: targetMoves = 18; break;
    }
    
    setTimeout(async () => {
      try {
        const { board: generatedBoard } = generateBoardWithMoveCount(gridSize, targetMoves);
        const startPos: Position = { row: gridSize - 1, col: 0 };
        const result = solveBoard(generatedBoard, startPos);
        
        if (result) {
          setBoard(generatedBoard);
          setOriginalBoard(JSON.parse(JSON.stringify(generatedBoard)));
          
          try {
            const seed = Date.now();
            const nameRes = await fetch('/api/levels/generate-name', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ gridSize, optimalMoves: result.moves, seed, boardState: generatedBoard })
            });
            const { name } = await nameRes.json();
            setPuzzleName(name);
          } catch (error) {
            console.error('Failed to generate name:', error);
          }
        } else {
          alert('Could not generate a puzzle. Please try again.');
        }
      } catch (error) {
        console.error('Error generating puzzle:', error);
        alert('Error generating puzzle. Please try again.');
      } finally {
        setIsGenerating(false);
      }
    }, 0);
  };

  const handleSave = async () => {
    if (!puzzleName.trim()) {
      alert('Please enter a puzzle name');
      return;
    }

    setIsSaving(true);
    try {
      const startPos: Position = { row: gridSize - 1, col: 0 };
      const result = solveBoard(board, startPos);

      if (!result) {
        alert('This puzzle is not solvable! Please adjust the board.');
        setIsSaving(false);
        return;
      }

      const nameRes = await fetch('/api/levels/generate-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gridSize, optimalMoves: result.moves, seed: Date.now(), boardState: board })
      });
      const { difficulty } = await nameRes.json();

      await fetch(`/api/levels/${gridSize}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: puzzleName.trim(),
          boardState: board,
          startPos,
          optimalMoves: result.moves,
          difficulty,
          isDaily: false,
          dailyDate: null
        })
      });

      alert(`Puzzle saved! Optimal moves: ${result.moves}`);
      setLocation('/game-mode-4x4');
    } catch (error) {
      console.error('Failed to save puzzle:', error);
      alert('Failed to save puzzle');
    } finally {
      setIsSaving(false);
    }
  };

  const tileSize = 48;
  const gap = 4;

  return (
    <div 
      className="min-h-screen w-full flex flex-col items-center justify-start p-4 bg-background text-foreground relative overflow-hidden"
      style={{ backgroundImage: `url(${generatedBg})`, backgroundSize: 'cover', backgroundBlendMode: 'overlay' }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-5xl">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" onClick={() => setLocation('/game-mode-4x4')} className="text-primary hover:text-primary/80">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h1 className="text-2xl font-display font-bold text-primary text-shadow-glow">4x4 Puzzle Creator</h1>
          <div className="w-24" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <div className="flex justify-center">
                <div className="grid w-fit bg-background/30 p-2 rounded-lg" style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`, gap: `${gap}px` }}>
                  {board.map((row, r) => (
                    row.map((tile, c) => {
                      const isStartPos = r === gridSize - 1 && c === 0;
                      return (
                        <button
                          key={`${r}-${c}`}
                          onClick={() => handleTileClick(r, c)}
                          disabled={isStartPos}
                          className={cn(
                            "rounded-md flex items-center justify-center relative overflow-hidden transition-all duration-200 border-2 bg-card border-border/30",
                            !isStartPos && "hover:bg-accent/20 hover:border-accent/50 cursor-pointer hover:scale-105",
                            isStartPos && "bg-primary/10 border-primary/40 cursor-not-allowed"
                          )}
                          style={{ width: tileSize, height: tileSize, fontSize: '20px' }}
                        >
                          <ChessPiece type={tile.type} isKing={tile.isKing} isCurrent={isStartPos} />
                        </button>
                      );
                    })
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div className="space-y-4">
            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <h2 className="text-lg font-bold text-primary mb-3">Puzzle Details</h2>
              <div className="space-y-3">
                <div>
                  <label className="text-sm text-primary mb-1 block">Puzzle Name</label>
                  <Input value={puzzleName} onChange={(e) => setPuzzleName(e.target.value)} placeholder="My 4x4 Puzzle" className="text-primary" />
                </div>
              </div>
            </Card>

            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <h2 className="text-lg font-bold text-primary mb-3">Select Piece</h2>
              <div className="grid grid-cols-3 gap-2">
                {PIECE_TYPES.map((piece) => (
                  <button
                    key={piece}
                    onClick={() => setSelectedPiece(piece)}
                    className={cn(
                      "p-3 rounded-lg border-2 transition-all flex items-center justify-center",
                      selectedPiece === piece ? "bg-primary/20 border-primary scale-105" : "bg-card border-border/30 hover:bg-accent/10 hover:border-accent/50"
                    )}
                  >
                    <ChessPiece type={piece} isKing={false} isCurrent={false} />
                  </button>
                ))}
              </div>
            </Card>

            <Card className="p-4 bg-card/50 backdrop-blur-sm border border-border/50">
              <h2 className="text-lg font-bold text-primary mb-3">Actions</h2>
              <div className="space-y-2">
                <Button onClick={handleRandomize} disabled={isGenerating || isAutoSolving} variant="outline" className="w-full border-primary text-primary hover:bg-primary/10">
                  <RotateCcw className={cn("w-4 h-4 mr-2", isGenerating && "animate-spin")} />
                  {isGenerating ? 'Generating...' : 'Generate Random'}
                </Button>
                <Button onClick={handleAutoSolve} disabled={isAutoSolving} variant="outline" className="w-full border-accent text-accent hover:bg-accent/10">
                  <Play className={cn("w-4 h-4 mr-2", isAutoSolving && "animate-pulse")} />
                  {isAutoSolving ? 'Solving...' : 'Auto-Solve'}
                </Button>
                <Button onClick={handleReset} disabled={isAutoSolving} variant="outline" className="w-full border-primary text-primary hover:bg-primary/10">
                  <RotateCcw className="w-4 h-4 mr-2" />
                  {originalBoard ? 'Reset to Generated' : 'Clear Board'}
                </Button>
                <Button onClick={handleSave} disabled={isSaving || isAutoSolving} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                  <Save className="w-4 h-4 mr-2" />
                  {isSaving ? 'Saving...' : 'Save Puzzle'}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
