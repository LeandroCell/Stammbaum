import { callApi, toError } from "./api";

// The first three reject with a message that can be shown as it is.
export interface Account {
  signIn(name: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  changePassword(currentPassword: string, newPassword: string): Promise<void>;
  // Returns a function that stops listening.
  onSignedOutInOtherTab(listener: () => void): () => void;
}

async function signIn(name: string, password: string): Promise<void> {
  await succeed(callApi("POST", "/api/session", { name, password }));
}

const SIGNED_OUT = "stammbaum-signed-out";

async function signOut(): Promise<void> {
  await succeed(callApi("DELETE", "/api/session"));
  const otherTabs = new BroadcastChannel(SIGNED_OUT);
  otherTabs.postMessage(null);
  otherTabs.close();
}

function onSignedOutInOtherTab(listener: () => void): () => void {
  const otherTabs = new BroadcastChannel(SIGNED_OUT);
  otherTabs.onmessage = listener;
  return () => otherTabs.close();
}

async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await succeed(callApi("PUT", "/api/password", { currentPassword, newPassword }));
}

async function succeed(response: Promise<Response>): Promise<void> {
  const res = await response;
  if (!res.ok) throw await toError(res);
}

export const httpAccount: Account = { signIn, signOut, changePassword, onSignedOutInOtherTab };
