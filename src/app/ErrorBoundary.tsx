import React from "react";
interface State { hasError: boolean; }
export class ErrorBoundary extends React.Component<React.PropsWithChildren, State> {
  override state: State = { hasError: false };
  static getDerivedStateFromError(): State { return { hasError: true }; }
  override render(): React.ReactNode {
    if (this.state.hasError) return (
      <div className="auth-screen"><div className="auth-card">
        <h1>Something went wrong</h1>
        <p className="sub">Postloom encountered an unexpected problem. Reload the application or try again later.</p>
        <button className="btn btn-block" onClick={() => window.location.reload()}>Reload application</button>
      </div></div>
    );
    return this.props.children;
  }
}
