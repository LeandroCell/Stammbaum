import { callApi, toError } from "./api";

// All of these reject with a message that can be shown as it is.
export async function signIn(name: string, password: string): Promise<void> {
  await succeed(callApi("POST", "/api/session", { name, password }));
}

const SIGNED_OUT = "stammbaum-signed-out";

export async function signOut(): Promise<void> {
  await succeed(callApi("DELETE", "/api/session"));
  const otherTabs = new BroadcastChannel(SIGNED_OUT);
  otherTabs.postMessage(null);
  otherTabs.close();
}

// Returns a function that stops listening.
export function onSignedOutInOtherTab(listener: () => void): () => void {
  const otherTabs = new BroadcastChannel(SIGNED_OUT);
  otherTabs.onmessage = listener;
  return () => otherTabs.close();
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await succeed(callApi("PUT", "/api/password", { currentPassword, newPassword }));
}

async function succeed(response: Promise<Response>): Promise<void> {
  const res = await response;
  if (!res.ok) throw await toError(res);
}
