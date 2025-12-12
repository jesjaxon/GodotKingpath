import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "@/pages/Home";
import Puzzle from '@/pages/Puzzle';
import PuzzleCreator from '@/pages/PuzzleCreator';
import TwoPlayer from '@/pages/TwoPlayer';
import OnlineMultiplayer from '@/pages/OnlineMultiplayer';
import Account from "@/pages/Account";
import BotGame from '@/pages/BotGame'; // Import BotGame component
import GameMode4x4 from '@/pages/GameMode4x4';
import GameMode6x6 from '@/pages/GameMode6x6';
import NotFound from '@/pages/not-found';

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/puzzle" component={Puzzle} />
      <Route path="/two-player" component={TwoPlayer} />
      <Route path="/bot-game" component={BotGame} />
      <Route path="/online" component={OnlineMultiplayer} />
      <Route path="/account" component={Account} />
      <Route path="/create-puzzle" component={PuzzleCreator} />
      <Route path="/mode-4x4" component={GameMode4x4} />
      <Route path="/mode-6x6" component={GameMode6x6} />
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