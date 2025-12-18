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

function Router() {
  return (
    <Switch>
      <Route path="/" component={Puzzle} />
      <Route path="/home" component={Home} />
      <Route path="/two-player" component={TwoPlayer} />
      <Route path="/bot-game" component={BotGame} />
      <Route path="/online" component={OnlineMultiplayer} />
      <Route path="/account" component={Account} />
      <Route path="/puzzle-creator" component={PuzzleCreator} />
      <Route path="/game-mode-4x4" component={GameMode4x4} />
      <Route path="/game-mode-6x6" component={GameMode6x6} />
      <Route path="/match-play-game" component={OnlineBotGame} />
      <Route path="/puzzle-creator-4x4" component={PuzzleCreator4x4} />
      <Route path="/puzzle-creator-6x6" component={PuzzleCreator6x6} />
      <Route path="/pvp-match" component={PvPMatch} />
      <Route component={NotFound} />
    </Switch>
  );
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