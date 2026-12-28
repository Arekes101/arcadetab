import { Component, type ErrorInfo, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ArcadeTab crashed:', error, info.componentStack);
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="splash">
        <strong>Something broke</strong>
        <p>Your saved progress is safe.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload ArcadeTab</button>
      </div>
    );
  }
}
