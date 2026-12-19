import { useState, type FormEvent } from "react";

interface LoginScreenProps {
  // Rejects with a message for the user when signing in fails.
  onLogin: (name: string, password: string) => Promise<void>;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await onLogin(name, password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex h-dvh items-center justify-center overflow-y-auto p-4">
      <form onSubmit={handleSubmit} className="my-auto w-full max-w-sm rounded-[22px] bg-card p-6">
        <h1 className="text-[1.75rem] leading-tight font-semibold">Stammbaum</h1>
        <p className="mt-1 text-ink-2">Melde dich an, um die Familie zu sehen.</p>

        <label className="label mt-4">
          Name
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field"
          />
        </label>

        <label className="label mt-4">
          Passwort
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="field"
          />
        </label>

        {error && (
          <p role="alert" className="mt-3 text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn btn-primary mt-6 w-full"
        >
          {isSubmitting ? "Wird angemeldet …" : "Anmelden"}
        </button>
      </form>
    </main>
  );
}
