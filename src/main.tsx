import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { CatalogProvider } from "./catalog/CatalogContext";
import "./styles.css";

function ErrorFallback({ error }: { error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div className="container">
      <div className="panel">
        <div className="panelHeader">
          <div className="title">Wall-EZ crash report</div>
          <div className="badge">Fix products.json or layout</div>
        </div>
        <div className="panelBody">
          <div className="notice bad">
            <strong>Error</strong>
            <div style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{message}</div>
          </div>
          <div className="notice">
            Ensure <code>src/data/products.json</code> uses numeric values and that each family has cabinet sizes for the optimiser.
          </div>
        </div>
      </div>
    </div>
  );
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: unknown | null }> {
  state = { error: null as unknown | null };
  static getDerivedStateFromError(error: unknown) { return { error }; }
  render() {
    if (this.state.error) return <ErrorFallback error={this.state.error} />;
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <CatalogProvider>
        <App />
      </CatalogProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
