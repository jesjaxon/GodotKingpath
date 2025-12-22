import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from '@/pages/Home';
import Puzzle from '@/pages/Puzzle';
import TwoPlayer from '@/pages/TwoPlayer';
import PvPMatch from "@/pages/PvPMatch";
import BotGame from '@/pages/BotGame';
import OnlineBotGame from '@/pages/OnlineBotGame';
import GameMode4x4 from '@/pages/GameMode4x4';
import GameMode6x6 from '@/pages/GameMode6x6';
import PuzzleCreator from '@/pages/PuzzleCreator';
import PuzzleCreator4x4 from "@/pages/PuzzleCreator4x4";
import PuzzleCreator6x6 from "@/pages/PuzzleCreator6x6";
import OnlineMultiplayer from '@/pages/OnlineMultiplayer';
import Account from '@/pages/Account';
import NotFound from '@/pages/not-found';
import { useLocation } from "wouter";

// Mock MatchPlay component for routing purposes
function MatchPlay() {
  const [location, setLocation] = useLocation();

  // Simulate checking for a player and redirecting
  // In a real application, this logic would involve fetching data or checking state
  const playerFound = Math.random() > 0.5; // Simulate player found or not

  if (playerFound) {
    setLocation("https://kings-path.com/PVP-Match");
    return null; // Or a loading indicator
  } else {
    setLocation("https://kings-path.com/match-play");
    return null; // Or a loading indicator
  }
}


function Router() {
  const [location] = useLocation();

  switch (location) {
    case '/':
      return <Puzzle />;
    case '/home':
      return <Home />;
    case '/two-player':
      return <TwoPlayer />;
    case '/bot-game':
      return <BotGame />;
    case '/online':
      return <OnlineMultiplayer />;
    case '/account':
      return <Account />;
    case '/puzzle-creator':
      return <PuzzleCreator />;
    case '/game-mode-4x4':
      return <GameMode4x4 />;
    case '/game-mode-6x6':
      return <GameMode6x6 />;
    case '/match-play':
      return <MatchPlay />; // Use the new MatchPlay component for this route
    case '/puzzle-creator-4x4':
      return <PuzzleCreator4x4 />;
    case '/puzzle-creator-6x6':
      return <PuzzleCreator6x6 />;
    case '/pvp-match':
      return <PvPMatch />;
    default:
      return <NotFound />;
  }
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;