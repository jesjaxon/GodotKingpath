
import { useEffect, useState } from 'react';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Mail, MailOpen } from 'lucide-react';

interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
  sender?: {
    id: string;
    playerName: string;
    rating: number;
  };
}

export function BotMessagesInbox({ botId }: { botId: string }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadMessages();
  }, [botId]);

  const loadMessages = async () => {
    try {
      const response = await fetch(`/api/player/${botId}/inbox`);
      const data = await response.json();
      setMessages(data);
    } catch (error) {
      console.error('Error loading messages:', error);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (messageId: string) => {
    try {
      await fetch(`/api/messages/${messageId}/read`, {
        method: 'PUT'
      });
      loadMessages();
    } catch (error) {
      console.error('Error marking message as read:', error);
    }
  };

  if (loading) {
    return <div className="text-sm text-accent">Loading...</div>;
  }

  if (messages.length === 0) {
    return <div className="text-sm text-accent">No messages</div>;
  }

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto">
      {messages.map((message) => (
        <Card 
          key={message.id} 
          className={`p-3 ${message.isRead ? 'bg-background/20' : 'bg-primary/10 border-primary/30'}`}
        >
          <div className="flex items-start gap-2">
            <div className="mt-1">
              {message.isRead ? (
                <MailOpen className="w-4 h-4 text-accent" />
              ) : (
                <Mail className="w-4 h-4 text-primary" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-primary text-sm">
                  {message.sender?.playerName || 'Unknown'}
                </span>
                <span className="text-xs text-accent">
                  {new Date(message.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-sm text-foreground whitespace-pre-wrap">
                {message.content}
              </p>
              {!message.isRead && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-2 text-xs"
                  onClick={() => markAsRead(message.id)}
                >
                  Mark as Read
                </Button>
              )}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}
