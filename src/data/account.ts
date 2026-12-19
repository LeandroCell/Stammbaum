import { callApi, toError } from "./api";

// All of these reject with a message that can be shown as it is.
export async function signIn(name: string, password: string): Promise<void> {
  await succeed(callApi("POST", "/api/session", { name, password }));
}

export async function signOut(): Promise<void> {
  await succeed(callApi("DELETE", "/api/session"));
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await succeed(callApi("PUT", "/api/password", { currentPassword, newPassword }));
}

async function succeed(response: Promise<Response>): Promise<void> {
  const res = await response;
  if (!res.ok) throw await toError(res);
}
