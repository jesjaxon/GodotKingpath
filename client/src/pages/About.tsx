
import React from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Crown, Target, Users, Zap } from 'lucide-react';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function About() {
  const [, setLocation] = useLocation();

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center p-4 bg-background text-foreground relative overflow-hidden"
      style={{
        backgroundImage: `url(${generatedBg})`,
        backgroundSize: 'cover',
        backgroundBlendMode: 'overlay',
      }}
    >
      <div className="absolute inset-0 bg-background/85 pointer-events-none" />

      <div className="relative z-10 w-full max-w-4xl py-8">
        <div className="flex items-center justify-between mb-6">
          <Button
            onClick={() => setLocation('/home')}
            variant="outline"
            className="border-primary/50 text-primary hover:bg-primary/10"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Button>
        </div>

        <Card className="p-8 bg-card/50 backdrop-blur-sm border border-border/50">
          <div className="flex items-center gap-3 mb-6">
            <Crown className="w-8 h-8 text-primary" />
            <h1 className="text-4xl font-display font-bold text-primary">About King's Path</h1>
          </div>

          <div className="space-y-6 text-accent">
            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Our Story</h2>
              <p className="mb-4">
                King's Path was born from a simple idea: what if chess could be reimagined as a pure strategic
                puzzle, free from memorization and opening theory? Traditional chess has become dominated by
                databases, engines, and thousands of hours of study. We wanted to create something different—a
                game where every move is a puzzle and pure thinking ability determines the winner.
              </p>
              <p>
                The result is a unique chess-inspired puzzle game where your movement changes with each piece you
                land on. Touch a knight? Move like a knight. Land on a queen? Command the board. It's chess
                reimagined for the modern strategic mind.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Our Mission</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <Card className="p-4 bg-background/50 border-primary/30">
                  <Target className="w-6 h-6 text-primary mb-2" />
                  <h3 className="font-bold text-primary mb-2">Pure Strategy</h3>
                  <p className="text-sm">
                    Create puzzles that challenge your ability to think, not your ability to memorize.
                  </p>
                </Card>
                <Card className="p-4 bg-background/50 border-primary/30">
                  <Zap className="w-6 h-6 text-primary mb-2" />
                  <h3 className="font-bold text-primary mb-2">Instant Engagement</h3>
                  <p className="text-sm">
                    Every puzzle is fresh and unique—no databases, no memorization required.
                  </p>
                </Card>
                <Card className="p-4 bg-background/50 border-primary/30">
                  <Users className="w-6 h-6 text-primary mb-2" />
                  <h3 className="font-bold text-primary mb-2">Community Driven</h3>
                  <p className="text-sm">
                    Build a community of strategic thinkers who value creativity over memorization.
                  </p>
                </Card>
                <Card className="p-4 bg-background/50 border-primary/30">
                  <Crown className="w-6 h-6 text-primary mb-2" />
                  <h3 className="font-bold text-primary mb-2">Accessible Excellence</h3>
                  <p className="text-sm">
                    Make strategic gaming accessible to everyone, from beginners to masters.
                  </p>
                </Card>
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Game Modes</h2>
              <ul className="space-y-3">
                <li>
                  <strong className="text-primary">Daily Puzzles:</strong> Fresh challenges every day across
                  multiple grid sizes (4x4, 6x6, 8x8)
                </li>
                <li>
                  <strong className="text-primary">Multiplayer:</strong> Compete against friends or challenge
                  our AI bots with varying difficulty levels
                </li>
                <li>
                  <strong className="text-primary">Chess Labyrinth:</strong> A unique runner mode where strategy
                  meets stealth in a fog-of-war chess variant
                </li>
                <li>
                  <strong className="text-primary">Practice Mode:</strong> Hone your skills on past puzzles and
                  perfect your strategies
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Our Philosophy</h2>
              <p className="mb-4">
                We believe that the best strategic games are those that reward thinking, not memorization. King's
                Path is designed to be:
              </p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Intuitive:</strong> Easy to learn, challenging to master</li>
                <li><strong>Fair:</strong> No pay-to-win mechanics, pure skill-based gameplay</li>
                <li><strong>Engaging:</strong> Every puzzle presents a unique challenge</li>
                <li><strong>Respectful:</strong> Your time and privacy matter to us</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">The Future</h2>
              <p>
                We're constantly working to improve King's Path with new features, game modes, and challenges.
                Our roadmap includes tournament support, advanced matchmaking, custom puzzle creation tools, and
                much more. Join us on this journey to redefine strategic gaming!
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Join Our Community</h2>
              <p>
                Whether you're a casual puzzle solver or a competitive strategist, there's a place for you in
                King's Path. Start your journey today and discover where pure strategic thinking can take you.
              </p>
            </section>
          </div>
        </Card>
      </div>
    </div>
  );
}
