
import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { UserPlus, Check, X } from 'lucide-react';

interface FriendRequest {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: string;
  createdAt: string;
  requester?: {
    id: string;
    playerName: string;
    rating: number;
  };
}

export function BotFriendRequests({ botId }: { botId: string }) {
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadRequests();
  }, [botId]);

  const loadRequests = async () => {
    try {
      const response = await fetch(`/api/player/${botId}/friend-requests`);
      const data = await response.json();
      setRequests(data);
    } catch (error) {
      console.error('Error loading friend requests:', error);
      setRequests([]);
    } finally {
      setLoading(false);
    }
  };

  const handleRequest = async (requestId: string, status: 'accepted' | 'rejected') => {
    try {
      await fetch(`/api/friends/${requestId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      loadRequests();
    } catch (error) {
      console.error('Error handling friend request:', error);
    }
  };

  if (loading) {
    return <div className="text-sm text-accent">Loading...</div>;
  }

  if (requests.length === 0) {
    return <div className="text-sm text-accent">No pending friend requests</div>;
  }

  return (
    <div className="space-y-2 max-h-48 overflow-y-auto">
      {requests.map((request) => (
        <Card key={request.id} className="p-3 bg-background/30">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <div className="font-semibold text-primary">
                {request.requester?.playerName || 'Unknown'}
              </div>
              <div className="text-xs text-accent">
                Rating: {request.requester?.rating || 500}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-green-500/50 text-green-500 hover:bg-green-500/10"
                onClick={() => handleRequest(request.id, 'accepted')}
              >
                <Check className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-red-500/50 text-red-500 hover:bg-red-500/10"
                onClick={() => handleRequest(request.id, 'rejected')}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
