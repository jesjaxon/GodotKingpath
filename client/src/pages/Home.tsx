import React from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Crown, ArrowRight, MousePointerClick, Shield, Zap, Users } from 'lucide-react';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function Home() {
  const [, setLocation] = useLocation();

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center p-4 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      {/* Dark Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-background/90 via-background/95 to-background pointer-events-none" />

      <div className="relative z-10 max-w-3xl w-full flex flex-col items-center text-center space-y-8 animate-in fade-in zoom-in duration-700">

        <div className="space-y-4">
          <div className="inline-flex items-center justify-center p-4 rounded-full bg-primary/10 border border-primary/20 mb-4 ring-1 ring-primary/30 shadow-[0_0_30px_rgba(234,179,8,0.2)]">
            <Crown className="w-16 h-16 text-primary" />
          </div>
          <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight text-foreground drop-shadow-xl">
            King's Path
          </h1>
          <p className="text-xl md:text-2xl text-accent font-light max-w-2xl mx-auto">
            A strategic chess conversion puzzle. Conquer the board, one tile at a time.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full max-w-4xl text-left">
          <FeatureCard
            icon={<MousePointerClick className="w-6 h-6 text-accent" />}
            title="Move & Convert"
            desc="Every tile you pass converts to a King. Fill the board to win."
          />
          <FeatureCard
            icon={<Zap className="w-6 h-6 text-accent" />}
            title="Adopt Abilities"
            desc="Your movement changes based on the piece you land on."
          />
          <FeatureCard
            icon={<Shield className="w-6 h-6 text-accent" />}
            title="Strategic Reset"
            desc="Landing on a King resets you to standard movement."
          />
        </div>

        <div className="pt-8 flex flex-col md:flex-row gap-4">
          <Button
            onClick={() => setLocation('/bot-game')}
            className="w-full h-16 bg-gradient-to-r from-orange-500 to-red-500 hover:from-orange-600 hover:to-red-600 text-white"
          >
            <Users className="w-6 h-6 mr-3" />
            <span className="text-lg font-semibold">🤖 Play vs Bot</span>
          </Button>

          <Button
            onClick={() => setLocation('/two-player')}
            className="w-full h-16 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600 text-white"
          >
            <Users className="w-6 h-6 mr-3" />
            <span className="text-lg font-semibold">Two Player Mode</span>
          </Button>
        </div>

      </div>
    </div>
  );
}

function FeatureCard({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Card className="p-6 bg-card/30 border-border/30 backdrop-blur-sm hover:bg-card/50 transition-colors">
      <div className="mb-3">{icon}</div>
      <h3 className="text-lg font-bold mb-2 font-serif text-primary">{title}</h3>
      <p className="text-sm text-primary leading-relaxed">{desc}</p>
    </Card>
  );
}