// Storage can be blocked by the browser; settings then last until reload.
export function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(`stammbaum.${key}`);
  } catch {
    return null;
  }
}

export function writeSetting(key: string, value: string) {
  try {
    localStorage.setItem(`stammbaum.${key}`, value);
  } catch {
    // See readSetting.
  }
}
