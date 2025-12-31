
import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ArrowLeft, Mail, MessageSquare, HelpCircle, Bug } from 'lucide-react';
import generatedBg from '@assets/generated_images/subtle_dark_royal_background_pattern.png';

export default function Contact() {
  const [, setLocation] = useLocation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
    category: 'general'
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // In a real application, this would send the form data to a backend
    console.log('Contact form submitted:', formData);
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      setFormData({ name: '', email: '', subject: '', message: '', category: 'general' });
    }, 3000);
  };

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
            <Mail className="w-8 h-8 text-primary" />
            <h1 className="text-4xl font-display font-bold text-primary">Contact Us</h1>
          </div>

          <div className="space-y-8">
            <section>
              <h2 className="text-2xl font-bold text-primary mb-4">Get in Touch</h2>
              <p className="text-accent mb-6">
                We'd love to hear from you! Whether you have questions, feedback, or need support, we're here to
                help. Fill out the form below and we'll get back to you as soon as possible.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                <Card className="p-4 bg-background/50 border-primary/30">
                  <HelpCircle className="w-6 h-6 text-primary mb-2" />
                  <h3 className="font-bold text-primary mb-2">Support</h3>
                  <p className="text-sm text-accent">Need help with the game? We're here for you.</p>
                </Card>
                <Card className="p-4 bg-background/50 border-primary/30">
                  <Bug className="w-6 h-6 text-primary mb-2" />
                  <h3 className="font-bold text-primary mb-2">Bug Reports</h3>
                  <p className="text-sm text-accent">Found a bug? Let us know so we can fix it.</p>
                </Card>
                <Card className="p-4 bg-background/50 border-primary/30">
                  <MessageSquare className="w-6 h-6 text-primary mb-2" />
                  <h3 className="font-bold text-primary mb-2">Feedback</h3>
                  <p className="text-sm text-accent">Share your ideas and suggestions.</p>
                </Card>
              </div>
            </section>

            {submitted ? (
              <Card className="p-6 bg-green-500/10 border-green-500/50">
                <h3 className="text-xl font-bold text-green-500 mb-2">Thank You!</h3>
                <p className="text-accent">
                  Your message has been received. We'll get back to you within 24-48 hours.
                </p>
              </Card>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-primary mb-2">Name</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full p-3 bg-background/50 border border-primary/30 rounded text-primary"
                      placeholder="Your name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-primary mb-2">Email</label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full p-3 bg-background/50 border border-primary/30 rounded text-primary"
                      placeholder="your.email@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-primary mb-2">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full p-3 bg-background/50 border border-primary/30 rounded text-primary"
                  >
                    <option value="general">General Inquiry</option>
                    <option value="support">Technical Support</option>
                    <option value="bug">Bug Report</option>
                    <option value="feedback">Feedback</option>
                    <option value="partnership">Partnership</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-primary mb-2">Subject</label>
                  <input
                    type="text"
                    required
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className="w-full p-3 bg-background/50 border border-primary/30 rounded text-primary"
                    placeholder="Brief description of your message"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-primary mb-2">Message</label>
                  <textarea
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    rows={6}
                    className="w-full p-3 bg-background/50 border border-primary/30 rounded text-primary resize-none"
                    placeholder="Tell us more about your inquiry..."
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-primary to-yellow-500 hover:from-yellow-600 hover:to-primary text-white text-lg py-6"
                >
                  Send Message
                </Button>
              </form>
            )}

            <section className="border-t border-primary/30 pt-6">
              <h2 className="text-xl font-bold text-primary mb-4">Frequently Asked Questions</h2>
              <div className="space-y-4">
                <Card className="p-4 bg-background/30 border-primary/20">
                  <h3 className="font-bold text-primary mb-2">How do I reset my password?</h3>
                  <p className="text-sm text-accent">
                    Visit your Account page and use the "Reset Password" option to receive a reset link.
                  </p>
                </Card>
                <Card className="p-4 bg-background/30 border-primary/20">
                  <h3 className="font-bold text-primary mb-2">Can I create custom puzzles?</h3>
                  <p className="text-sm text-accent">
                    Yes! Access the Puzzle Creator from the Settings menu to design your own challenges.
                  </p>
                </Card>
                <Card className="p-4 bg-background/30 border-primary/20">
                  <h3 className="font-bold text-primary mb-2">Is King's Path free to play?</h3>
                  <p className="text-sm text-accent">
                    Yes, King's Path is completely free with no pay-to-win mechanics. All features are available to everyone.
                  </p>
                </Card>
              </div>
            </section>

            <section>
              <h2 className="text-xl font-bold text-primary mb-3">Other Ways to Reach Us</h2>
              <p className="text-accent mb-4">
                You can also reach us through the in-game messaging system by visiting your Account page and
                selecting "Messages". We typically respond within 24-48 hours during business days.
              </p>
              <p className="text-sm text-accent/70">
                For urgent technical issues, please use the Bug Report category in the form above.
              </p>
            </section>
          </div>
        </Card>
      </div>
    </div>
  );
}
