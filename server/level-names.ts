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
  "Heel Hook", "Toe Hook", "Smear", "Arete", "Dihedral", "Gaston",
  "Lockoff", "Campus", "Pocket", "Sidepull", "Layback", "Stemming",
  "Chimney", "Crack", "Corner", "Slab", "Boulder", "Route", "Flash"
];

export function generateLevelName(gridSize: number, optimalMoves: number, seed: number, boardState?: any): string {
  // Use seed with prime number distribution for better variety
  const adjIndex = (seed * 31) % adjectives.length;
  const nounIndex = (seed * 37) % nouns.length;
  const suffixIndex = (seed * 41) % suffixes.length;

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
  if (optimalMoves < 20) {
    grade = "Beginner";
  } else if (optimalMoves < 24) {
    grade = "Novice";
  } else if (optimalMoves < 28) {
    grade = "Intermediate";
  } else if (optimalMoves < 32) {
    grade = "Advanced";
  } else if (optimalMoves < 36) {
    grade = "Expert";
  } else if (optimalMoves < 40) {
    grade = "Master";
  } else {
    grade = "Grandmaster";
  }

  return `${adj} ${noun} ${suffix} (${grade})`;
}

export function calculateDifficulty(gridSize: number, optimalMoves: number): number {
  // 1-5 difficulty rating based on optimal moves
  // Thresholds are calibrated for engaging difficulty progression
  if (optimalMoves < 20) return 1;      // Very Easy: < 20 moves (Beginner)
  if (optimalMoves < 24) return 2;      // Easy: 20-23 moves (Novice)
  if (optimalMoves < 28) return 3;      // Medium: 24-27 moves (Intermediate)
  if (optimalMoves < 32) return 4;      // Hard: 28-31 moves (Advanced)
  return 5;                              // Very Hard: 32+ moves (Expert+)
}