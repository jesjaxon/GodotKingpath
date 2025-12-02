import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Puzzle from '@/pages/Puzzle';
import PuzzleCreator from '@/pages/PuzzleCreator';
import TwoPlayer from '@/pages/TwoPlayer';
import NotFound from '@/pages/not-found';

function Router() {
  return (
    <Switch>
      <Route path="/" component={Puzzle} />
      <Route path="/puzzle-creator" component={PuzzleCreator} />
      <Route path="/two-player" component={TwoPlayer} />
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