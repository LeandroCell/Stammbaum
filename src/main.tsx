import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary/ErrorBoundary";
import { reportError } from "./data/repository";
import "./index.css";

window.addEventListener("error", (event) => reportError(event.error));
window.addEventListener("unhandledrejection", (event) => reportError(event.reason));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary onError={reportError}>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
