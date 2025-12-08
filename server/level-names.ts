const adjectives = [
  "Slippery", "Wicked", "Crusty", "Sketchy", "Dirty", "Sneaky", "Brutal", 
  "Twisted", "Savage", "Greasy", "Gnarly", "Frisky", "Nasty", "Cheeky",
  "Sinful", "Naughty", "Rowdy", "Wild", "Loose", "Raw"
];

const nouns = [
  "Bishop", "Knight", "Rook", "Queen", "King", "Pawn", "Gambit", "Sacrifice",
  "Fork", "Pin", "Skewer", "Mate", "Castle", "Throne", "Crown", "Scepter"
];

const suffixes = [
  "of Doom", "Problem", "Squeeze", "Crux", "Traverse", "Overhang", 
  "Mantle", "Dyno", "Crimp", "Jug", "Sloper", "Pinch", "Undercling",
  "Heel Hook", "Toe Hook", "Smear", "Arete", "Dihedral"
];

export function generateLevelName(gridSize: number, optimalMoves: number, seed: number, boardState?: any): string {
  // Use seed for deterministic name generation with better distribution
  const adjIndex = seed % adjectives.length;
  const nounIndex = Math.floor(seed / adjectives.length) % nouns.length;
  const suffixIndex = Math.floor(seed / (adjectives.length * nouns.length)) % suffixes.length;

  const adj = adjectives[adjIndex];
  let noun = nouns[nounIndex];
  const suffix = suffixes[suffixIndex];

  // Analyze board composition if provided
  if (boardState) {
    const pieceCount: Record<string, number> = {
      'K': 0, 'Q': 0, 'R': 0, 'B': 0, 'N': 0, 'P': 0
    };

    // Count each piece type
    for (const row of boardState) {
      for (const tile of row) {
        if (!tile.isKing) {
          pieceCount[tile.type] = (pieceCount[tile.type] || 0) + 1;
        }
      }
    }

    // Find the most prominent piece (excluding starting King)
    let maxCount = 0;
    let dominantPiece = '';
    for (const [piece, count] of Object.entries(pieceCount)) {
      if (piece !== 'K' && count > maxCount) {
        maxCount = count;
        dominantPiece = piece;
      }
    }

    // Use dominant piece in name if it's significant (>20% of board)
    const totalPieces = gridSize * gridSize - 1; // Exclude starting position
    if (maxCount / totalPieces > 0.2) {
      const pieceNouns: Record<string, string[]> = {
        'Q': ['Queen', 'Monarch', 'Majesty', 'Empress'],
        'R': ['Rook', 'Tower', 'Castle', 'Fortress'],
        'B': ['Bishop', 'Cleric', 'Priest', 'Oracle'],
        'N': ['Knight', 'Cavalier', 'Horseman', 'Paladin'],
        'P': ['Pawn', 'Soldier', 'Infantry', 'Footman']
      };

      const options = pieceNouns[dominantPiece] || [noun];
      noun = options[seed % options.length];
    }
  }

  // Add difficulty grade based on optimal moves
  let grade: string;
  if (optimalMoves < 8) {
    grade = "Beginner";
  } else if (optimalMoves < 12) {
    grade = "Novice";
  } else if (optimalMoves < 16) {
    grade = "Intermediate";
  } else if (optimalMoves < 20) {
    grade = "Advanced";
  } else if (optimalMoves < 25) {
    grade = "Expert";
  } else {
    grade = "Master";
  }

  return `${adj} ${noun} ${suffix} (${grade})`;
}

export function calculateDifficulty(gridSize: number, optimalMoves: number): number {
  // 1-5 difficulty rating based on optimal moves
  // Thresholds are calibrated for engaging difficulty progression
  if (optimalMoves < 8) return 1;      // Very Easy: < 8 moves
  if (optimalMoves < 12) return 2;     // Easy: 8-11 moves
  if (optimalMoves < 16) return 3;     // Medium: 12-15 moves
  if (optimalMoves < 20) return 4;     // Hard: 16-19 moves
  return 5;                             // Very Hard: 20+ moves
}