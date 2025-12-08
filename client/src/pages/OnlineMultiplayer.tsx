import React, { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ArrowLeft, Copy, Users, Wifi, WifiOff, CheckCircle } from 'lucide-react';
import { gameWebSocket } from '@/lib/websocket';
import { cn } from '@/lib/utils';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

// Function to generate a random board (example implementation)
const generateRandomBoard = (size = 8) => {
  const board = [];
  for (let i = 0; i < size; i++) {
    const row = [];
    for (let j = 0; j < size; j++) {
      // In a real scenario, this would generate a puzzle with valid solutions
      // For now, just filling with random values or placeholders
      row.push(Math.random() > 0.5 ? 1 : 0); // Example: 1 for a piece, 0 for empty
    }
    board.push(row);
  }
  return board;
};

export default function OnlineMultiplayer() {
  const [, setLocation] = useLocation();
  const [isConnected, setIsConnected] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [isHost, setIsHost] = useState(false);
  const [opponentJoined, setOpponentJoined] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRoomCreatedDialog, setShowRoomCreatedDialog] = useState(false);
  const [customPuzzleBoard, setCustomPuzzleBoard] = useState([]); // State for custom puzzle board
  const [boardSize, setBoardSize] = useState(8); // State for board size

  useEffect(() => {
    gameWebSocket.connect();

    const handleConnected = () => {
      setIsConnected(true);
      setError(null);
    };

    const handleDisconnected = () => {
      setIsConnected(false);
      setError('Disconnected from server. Reconnecting...');
    };

    const handleRoomCreated = (data: any) => {
      setRoomId(data.roomId);
      setIsHost(true);
      setShowRoomCreatedDialog(true);
    };

    const handleRoomJoined = (data: any) => {
      setRoomId(data.roomId);
      setIsHost(false);
      setOpponentJoined(true);
    };

    const handlePlayerJoined = () => {
      setOpponentJoined(true);
    };

    const handleError = (data: any) => {
      setError(data.message);
    };

    const handleOpponentDisconnected = () => {
      setError('Opponent disconnected');
      setOpponentJoined(false);
    };

    gameWebSocket.on('connected', handleConnected);
    gameWebSocket.on('disconnected', handleDisconnected);
    gameWebSocket.on('room_created', handleRoomCreated);
    gameWebSocket.on('room_joined', handleRoomJoined);
    gameWebSocket.on('player_joined', handlePlayerJoined);
    gameWebSocket.on('error', handleError);
    gameWebSocket.on('opponent_disconnected', handleOpponentDisconnected);

    return () => {
      gameWebSocket.off('connected', handleConnected);
      gameWebSocket.off('disconnected', handleDisconnected);
      gameWebSocket.off('room_created', handleRoomCreated);
      gameWebSocket.off('room_joined', handleRoomJoined);
      gameWebSocket.off('player_joined', handlePlayerJoined);
      gameWebSocket.off('error', handleError);
      gameWebSocket.off('opponent_disconnected', handleOpponentDisconnected);
    };
  }, []);

  const handleCreateRoom = () => {
    setError(null);
    gameWebSocket.send('create_room');
  };

  const handleJoinRoom = () => {
    if (!joinCode.trim()) {
      setError('Please enter a room code');
      return;
    }
    setError(null);
    gameWebSocket.send('join_room', { roomId: joinCode.toUpperCase() });
  };

  const handleCopyCode = () => {
    if (roomId) {
      navigator.clipboard.writeText(roomId);
    }
  };

  const handleCopyLink = () => {
    if (roomId) {
      const shareableLink = `${window.location.origin}/two-player?online=true&roomId=${roomId}&isHost=false`;
      navigator.clipboard.writeText(shareableLink);
    }
  };

  const handleStartGame = () => {
    // In a real game, you would likely pass the custom puzzle board here
    // For now, we just navigate to the game screen
    if (roomId) {
      setLocation(`/two-player?online=true&roomId=${roomId}&isHost=${isHost}`);
    }
  };

  const handleGenerateRandomPuzzle = () => {
    const newBoard = generateRandomBoard(boardSize);
    setCustomPuzzleBoard(newBoard);
    // In a real scenario, you might send this board to other players
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-md">
        <div className="flex items-center justify-between mb-6">
          <Button
            variant="ghost"
            onClick={() => setLocation('/')}
            className="text-primary hover:text-primary/80"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <div className={cn(
            "flex items-center gap-2 px-3 py-1 rounded-full text-sm",
            isConnected ? "bg-primary/20 text-primary" : "bg-muted/20 text-muted-foreground"
          )}>
            {isConnected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {isConnected ? "Connected" : "Disconnected"}
          </div>
        </div>

        <Card className="p-6 bg-card/50 backdrop-blur-sm border border-border/50">
          <h1 className="text-2xl font-display font-bold text-primary text-center mb-6 flex items-center justify-center gap-2">
            <Users className="w-6 h-6" />
            Online Multiplayer
          </h1>

          {error && (
            <div className="mb-4 p-3 bg-primary/10 border border-primary/30 rounded-lg text-primary text-sm">
              {error}
            </div>
          )}

          {!roomId ? (
            <div className="space-y-4">
              <div>
                <Button
                  onClick={handleCreateRoom}
                  disabled={!isConnected}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Create Room
                </Button>
                <p className="text-xs text-primary/70 text-center mt-2">
                  Create a room and share the code with a friend
                </p>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border/50" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-primary">Or</span>
                </div>
              </div>

              <div>
                <Input
                  placeholder="Enter room code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="mb-2"
                  maxLength={6}
                />
                <Button
                  onClick={handleJoinRoom}
                  disabled={!isConnected || !joinCode.trim()}
                  variant="outline"
                  className="w-full"
                >
                  Join Room
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-background/50 p-4 rounded-lg border border-primary/30">
                <p className="text-sm text-primary mb-2">Room Code:</p>
                <div className="flex gap-2 mb-3">
                  <div className="flex-1 bg-background/80 p-3 rounded-lg border border-border/50">
                    <p className="text-2xl font-mono font-bold text-primary text-center tracking-wider">
                      {roomId}
                    </p>
                  </div>
                  <Button
                    onClick={handleCopyCode}
                    variant="outline"
                    size="icon"
                    className="shrink-0"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <div className="pt-3 border-t border-border/30">
                  <p className="text-sm text-primary mb-2">Share Link:</p>
                  <Button
                    onClick={handleCopyLink}
                    variant="outline"
                    className="w-full justify-start text-left"
                  >
                    <Copy className="w-4 h-4 mr-2 shrink-0" />
                    <span className="truncate text-xs">
                      {`${window.location.origin}/two-player?online=true&roomId=${roomId}&isHost=false`}
                    </span>
                  </Button>
                </div>
              </div>

              <div className="bg-background/50 p-4 rounded-lg border border-border/50">
                <div className="flex items-center justify-between">
                  <span className="text-primary">You:</span>
                  <span className="text-primary font-semibold">
                    {isHost ? 'Host (Player 1)' : 'Guest (Player 2)'}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-primary">Opponent:</span>
                  <span className={cn(
                    "font-semibold",
                    opponentJoined ? "text-primary" : "text-primary"
                  )}>
                    {opponentJoined ? 'Ready' : 'Waiting...'}
                  </span>
                </div>
              </div>

              {/* Custom Puzzle Maker Section */}
              <div className="bg-background/50 p-4 rounded-lg border border-primary/30">
                <h2 className="text-xl font-bold text-primary text-center mb-4">Custom Puzzle Maker</h2>
                <div className="flex items-center gap-2 mb-4">
                  <label htmlFor="boardSize" className="text-sm text-primary">Board Size:</label>
                  <Input
                    id="boardSize"
                    type="number"
                    value={boardSize}
                    onChange={(e) => setBoardSize(parseInt(e.target.value) || 8)}
                    min="4"
                    max="12"
                    className="w-20"
                  />
                  <Button onClick={handleGenerateRandomPuzzle} variant="outline" className="flex-1">
                    Generate Random
                  </Button>
                </div>
                {customPuzzleBoard.length > 0 && (
                  <div className="border border-border/50 rounded-lg p-2">
                    {/* Render the custom puzzle board here */}
                    {customPuzzleBoard.map((row, rowIndex) => (
                      <div key={rowIndex} className="flex">
                        {row.map((cell, cellIndex) => (
                          <div
                            key={cellIndex}
                            className="w-8 h-8 flex items-center justify-center text-xs font-mono font-bold"
                            style={{
                              backgroundColor: cell === 1 ? '#8b5cf6' : '#f3f4f6', // Example: purple for piece, white for empty
                              color: cell === 1 ? '#ffffff' : '#374151',
                              border: '1px solid #e5e7eb',
                            }}
                          >
                            {cell === 1 ? 'P' : ''}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>


              {opponentJoined && (
                <Button
                  onClick={handleStartGame}
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Start Game
                </Button>
              )}

              {!opponentJoined && isHost && (
                <p className="text-xs text-primary text-center">
                  Share the room code with your opponent to start playing
                </p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Room Created Dialog */}
      <Dialog open={showRoomCreatedDialog} onOpenChange={setShowRoomCreatedDialog}>
        <DialogContent className="sm:max-w-md bg-card border-primary/20">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl font-display text-primary flex items-center justify-center gap-2">
              <CheckCircle className="w-6 h-6" />
              Room Created!
            </DialogTitle>
            <DialogDescription className="text-center pt-2">
              Share this link with your friend to invite them to play
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="bg-background/50 p-4 rounded-lg border border-primary/30">
              <p className="text-sm text-primary mb-2">Room Code:</p>
              <div className="flex gap-2">
                <div className="flex-1 bg-background/80 p-3 rounded-lg border border-border/50">
                  <p className="text-xl font-mono font-bold text-primary text-center tracking-wider">
                    {roomId}
                  </p>
                </div>
                <Button
                  onClick={handleCopyCode}
                  variant="outline"
                  size="icon"
                  className="shrink-0"
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="bg-background/50 p-4 rounded-lg border border-primary/30">
              <p className="text-sm text-primary mb-2">Invite Link:</p>
              <Button
                onClick={() => {
                  handleCopyLink();
                }}
                variant="outline"
                className="w-full justify-start text-left"
              >
                <Copy className="w-4 h-4 mr-2 shrink-0" />
                <span className="truncate text-xs">
                  {roomId && `${window.location.origin}/two-player?online=true&roomId=${roomId}&isHost=false`}
                </span>
              </Button>
            </div>
          </div>

          <DialogFooter className="sm:justify-center">
            <Button
              onClick={() => setShowRoomCreatedDialog(false)}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}