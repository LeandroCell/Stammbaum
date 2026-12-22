import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary";

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => vi.restoreAllMocks());

it("explains a crash instead of leaving the page empty, and reports it", () => {
  const error = new TypeError("Erika");
  const onError = vi.fn();
  const Broken = () => {
    throw error;
  };
  render(
    <ErrorBoundary onError={onError}>
      <Broken />
    </ErrorBoundary>
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Hier ist etwas schiefgegangen.");
  expect(screen.getByRole("alert")).not.toHaveTextContent("Erika");
  expect(screen.getByRole("button", { name: "Neu laden" })).toBeInTheDocument();
  expect(onError).toHaveBeenCalledWith(error);
});
