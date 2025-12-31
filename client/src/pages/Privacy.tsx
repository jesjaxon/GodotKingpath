
import React from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Shield } from 'lucide-react';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function Privacy() {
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
            <Shield className="w-8 h-8 text-primary" />
            <h1 className="text-4xl font-display font-bold text-primary">Privacy Policy</h1>
          </div>

          <div className="space-y-6 text-accent">
            <p className="text-sm text-accent/70">Last Updated: January 2025</p>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Introduction</h2>
              <p>
                Welcome to King's Path. We respect your privacy and are committed to protecting your personal data.
                This privacy policy will inform you about how we handle your personal data when you use our game.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Information We Collect</h2>
              <p className="mb-2">We collect and process the following data:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li><strong>Device Information:</strong> We generate a unique device ID to track your progress and settings locally.</li>
                <li><strong>Game Statistics:</strong> Your game scores, puzzle completions, and player statistics.</li>
                <li><strong>Player Profile:</strong> Username, rating, and game preferences you set.</li>
                <li><strong>Match History:</strong> Records of games played, including opponents and outcomes.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">How We Use Your Information</h2>
              <p className="mb-2">We use your data to:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Provide and maintain the game experience</li>
                <li>Track your progress and achievements</li>
                <li>Enable multiplayer features and matchmaking</li>
                <li>Improve game balance and difficulty</li>
                <li>Generate daily challenges and puzzles</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Data Storage</h2>
              <p>
                Your game data is stored securely on our servers. We use industry-standard encryption to protect
                your information. Device IDs are used only for authentication and do not contain personally
                identifiable information.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Third-Party Services</h2>
              <p>
                We do not share your personal data with third parties for marketing purposes. We may use analytics
                services to understand how our game is being used, but this data is anonymized.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Your Rights</h2>
              <p className="mb-2">You have the right to:</p>
              <ul className="list-disc pl-6 space-y-2">
                <li>Access your personal data</li>
                <li>Request deletion of your data</li>
                <li>Update or correct your information</li>
                <li>Opt-out of certain data collection</li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Children's Privacy</h2>
              <p>
                Our game is suitable for all ages. We do not knowingly collect personal information from children
                under 13 without parental consent. If you believe we have collected such information, please
                contact us immediately.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Changes to This Policy</h2>
              <p>
                We may update this privacy policy from time to time. We will notify you of any changes by posting
                the new policy on this page and updating the "Last Updated" date.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-primary mb-3">Contact Us</h2>
              <p>
                If you have any questions about this privacy policy, please visit our Contact Us page or reach out
                through the in-game messaging system.
              </p>
            </section>
          </div>
        </Card>
      </div>
    </div>
  );
}
