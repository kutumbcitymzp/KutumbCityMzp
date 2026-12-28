"use client";

import { useState } from "react";
import { Modal, fieldInputClass, fieldLabelClass, primaryButtonClass } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/ToastProvider";
import { login } from "@/lib/auth";
import { useAppStore } from "@/store/useAppStore";

export function AdminLoginModal() {
  const isOpen = useAppStore((s) => s.isLoginModalOpen);
  const setLoginModalOpen = useAppStore((s) => s.setLoginModalOpen);
  const setIsAdmin = useAppStore((s) => s.setIsAdmin);
  const { showToast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const problem = await login(email, password);
    setBusy(false);
    if (problem) {
      setError(problem);
      return;
    }
    setIsAdmin(true);
    setLoginModalOpen(false);
    setEmail("");
    setPassword("");
    setError("");
    showToast("Logged in as admin");
  }

  return (
    <Modal open={isOpen} onClose={() => setLoginModalOpen(false)} title="Admin Login">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <label className={fieldLabelClass}>
          Email
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={fieldInputClass}
            placeholder="Enter your email"
          />
        </label>
        <label className={fieldLabelClass}>
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={fieldInputClass}
            placeholder="Enter your password"
          />
        </label>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <button type="submit" disabled={busy} className={`mt-2 ${primaryButtonClass}`}>
          {busy ? "Logging in..." : "Log In"}
        </button>
      </form>
    </Modal>
  );
}
