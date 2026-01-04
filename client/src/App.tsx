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
import ChessLabyrinth from '@/pages/ChessLabyrinth';
import Privacy from '@/pages/Privacy';
import About from '@/pages/About';
import Contact from '@/pages/Contact';
import NotFound from '@/pages/not-found';
import { useLocation } from "wouter";

function Router() {
  const [location] = useLocation();

  switch (location) {
    case '/':
    case '/home':
      return <Home />;
    case '/puzzle':
      return <Puzzle />;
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
      return <OnlineBotGame />;
    case '/puzzle-creator-4x4':
      return <PuzzleCreator4x4 />;
    case '/puzzle-creator-6x6':
      return <PuzzleCreator6x6 />;
    case '/pvp-match':
      return <PvPMatch />;
    case '/chess-labyrinth':
      return <ChessLabyrinth />;
    case '/privacy':
      return <Privacy />;
    case '/about':
      return <About />;
    case '/contact':
      return <Contact />;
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