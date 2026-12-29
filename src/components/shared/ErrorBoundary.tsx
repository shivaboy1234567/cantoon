import React from 'react';
import { RefreshCw } from 'lucide-react';
import { PipMascot } from './Primitives.tsx';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = 'Something unexpected happened while loading Cantoon.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        friendly = 'We ran into a cloud sync permission issue. Your local progress is safe.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        friendly = error.message;
      }
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Cantoon ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#FCF7EE] flex items-center justify-center p-6">
        <div className="w-full max-w-[440px] cantoon-card p-6 text-center space-y-4">
          <div className="flex justify-center">
            <PipMascot mood="encourage" size={84} ring />
          </div>
          <h1 className="font-display text-2xl font-semibold text-[#2B2623]">
            Oops — Pip hit a snag
          </h1>
          <p className="text-sm font-semibold text-[#5C554E] leading-relaxed">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cantoon-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 text-sm min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Reload Cantoon</span>
          </button>
        </div>
      </div>
    );
  }
}
