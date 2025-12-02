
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

export function generateLevelName(gridSize: number, optimalMoves: number, seed: number): string {
  // Use seed for deterministic name generation
  const adj = adjectives[seed % adjectives.length];
  const noun = nouns[Math.floor(seed / adjectives.length) % nouns.length];
  const suffix = suffixes[Math.floor(seed / (adjectives.length * nouns.length)) % suffixes.length];
  
  // Add difficulty grade based on optimal moves
  const grade = optimalMoves < 10 ? "V2" : optimalMoves < 15 ? "V4" : optimalMoves < 20 ? "V6" : "V8";
  
  return `${adj} ${noun} ${suffix} (${grade})`;
}

export function calculateDifficulty(gridSize: number, optimalMoves: number): number {
  // 1-5 difficulty rating
  const ratio = optimalMoves / (gridSize * gridSize);
  if (ratio < 0.4) return 1;
  if (ratio < 0.6) return 2;
  if (ratio < 0.8) return 3;
  if (ratio < 1.0) return 4;
  return 5;
}
