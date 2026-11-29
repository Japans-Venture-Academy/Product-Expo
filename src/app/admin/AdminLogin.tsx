"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { adminLogin } from "@/actions/admin";
import { buttonClass, Card, inputClass, labelClass, Notice, Page } from "@/components/ui";

export function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await adminLogin(password);
      if (r.ok) router.refresh();
      else setError("Wrong password.");
    } catch {
      setError("Couldn't reach the server.");
    }
    setBusy(false);
  }

  return (
    <Page title="Admin" eyebrow="Product Expo · control room">
      <Card>
        <form onSubmit={onSubmit}>
          <label htmlFor="admin-password" className={labelClass}>
            Admin password
          </label>
          <input
            id="admin-password"
            type="password"
            className={`${inputClass} mb-4 mt-1`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" className={buttonClass} disabled={busy}>
            Log in
          </button>
        </form>
      </Card>
    </Page>
  );
}
