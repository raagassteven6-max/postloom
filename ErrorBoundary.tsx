import React from "react";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, message: error instanceof Error ? error.message : "Unknown error" };
  }

  componentDidCatch(error: unknown): void {
    // Never log secrets: errors can carry request context.
    console.error("Unhandled application error:", error);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="auth-screen">
          <div className="auth-card">
            <h1>Something went wrong</h1>
            <p className="sub">{this.state.message}</p>
            <button className="btn btn-block" onClick={() => window.location.reload()}>
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
