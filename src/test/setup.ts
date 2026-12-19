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

// jsdom has no modal dialogs yet. Focus and Escape are tested in the browser.
// Server tests run without a page.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.open = false;
  };
}
