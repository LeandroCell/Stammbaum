import "@testing-library/jest-dom/vitest";
import { vi, beforeEach } from "vitest";

// No test may reach a real server. Tests that need one use stubTreeServer()
// or stub `fetch` themselves.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("fetch not mocked in this test")))
  );
});
