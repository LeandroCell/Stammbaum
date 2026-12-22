import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createErrorReporter, placeOf } from "./errorReport";

const failed = (name: string, stack: string) => Object.assign(new Error("Erika Mustermann"), { name, stack });

describe("error reports from the browser", () => {
  const send = vi.fn(async () => new Response());
  beforeEach(() => vi.stubGlobal("fetch", send));
  afterEach(() => {
    vi.unstubAllGlobals();
    send.mockClear();
  });
  const bodies = () => send.mock.calls.map(([, init]: unknown[]) => JSON.parse((init as RequestInit).body as string));

  it("reads the place in the code from what Chrome and Safari write", () => {
    const chrome = "TypeError: Erika\n    at nt (https://a.app/assets/index-BMY0ytJK.js:12:345)\n    at https://a.app/assets/index-BMY0ytJK.js:1:2";
    expect(placeOf(failed("TypeError", chrome))).toBe("index-BMY0ytJK.js:12:345");
    expect(placeOf(failed("TypeError", "nt@https://a.app/assets/index-BMY0ytJK.js:12:345\n"))).toBe("index-BMY0ytJK.js:12:345");
    expect(placeOf(failed("TypeError", "Mustermann"))).toBeUndefined();
  });

  it("sends kind and place, never the message", () => {
    createErrorReporter()(failed("TypeError", "at https://a.app/assets/index-BMY0ytJK.js:1:2"));
    expect(bodies()).toEqual([{ name: "TypeError", place: "index-BMY0ytJK.js:1:2" }]);
  });

  it("sends each error once and at most five", () => {
    const report = createErrorReporter();
    for (let i = 0; i < 3; i++) report(failed("TypeError", "at index-BMY0ytJK.js:1:2"));
    expect(send).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 20; i++) report(failed("TypeError", `at index-BMY0ytJK.js:1:${i + 10}`));
    expect(send).toHaveBeenCalledTimes(5);
  });

  it("stays quiet about anything but errors and when sending fails", async () => {
    send.mockRejectedValueOnce(new Error("offline"));
    const report = createErrorReporter();
    report(undefined);
    expect(send).not.toHaveBeenCalled();
    report(new RangeError("x"));
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);
  });
});
