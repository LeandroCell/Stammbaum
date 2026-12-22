import { Component, type ReactNode } from "react";

interface ErrorBoundaryProps {
  onError: (error: unknown) => void;
  children: ReactNode;
}

// React removes the whole page when drawing it fails. Only a class can catch that.
export class ErrorBoundary extends Component<ErrorBoundaryProps, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.onError(error);
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <div role="alert" className="flex h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-[1.0625rem] font-semibold">Hier ist etwas schiefgegangen.</p>
        <p className="max-w-sm text-balance text-ink-2">Lade die Seite neu. Was schon gespeichert war, ist noch da.</p>
        <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
          Neu laden
        </button>
      </div>
    );
  }
}
