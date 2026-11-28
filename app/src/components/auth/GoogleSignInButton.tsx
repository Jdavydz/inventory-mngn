import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { useAuthStore } from "../../store/authStore";
import { getApiErrorDetails } from "../../utils/apiErrors";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: Record<string, string | number>,
          ) => void;
          cancel: () => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  mode: "signin" | "signup";
  industry?: string;
}

export function GoogleSignInButton({ mode, industry }: GoogleSignInButtonProps) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

  useEffect(() => {
    if (!clientId || !buttonRef.current) return;
    let mounted = true;

    const renderGoogleButton = () => {
      if (!mounted || !buttonRef.current || !window.google) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          setBusy(true);
          setError("");
          try {
            const { data } = await api.post("/auth/google", {
              credential,
              ...(mode === "signup" && industry ? { industry } : {}),
            });
            useAuthStore.getState().setAuth(data.token, data.user);
            navigate("/dashboard");
          } catch (requestError) {
            const details = getApiErrorDetails(requestError);
            setError(details.message ?? "Google sign-in failed. Please try again.");
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(buttonRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        shape: "rectangular",
        text: mode === "signup" ? "signup_with" : "signin_with",
        width: Math.min(buttonRef.current.clientWidth, 400),
        logo_alignment: "left",
      });
    };

    const existingScript = document.getElementById("google-identity-script");
    if (window.google) {
      renderGoogleButton();
    } else if (existingScript) {
      existingScript.addEventListener("load", renderGoogleButton);
    } else {
      const script = document.createElement("script");
      script.id = "google-identity-script";
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = renderGoogleButton;
      script.onerror = () => setError("Google sign-in could not load. Check your connection and try again.");
      document.head.appendChild(script);
    }

    return () => {
      mounted = false;
      window.google?.accounts.id.cancel();
    };
  }, [clientId, industry, mode, navigate]);

  if (!clientId) {
    return (
      <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center text-sm text-slate-600">
        Google sign-in is unavailable until a Google client ID is configured.
      </div>
    );
  }

  return (
    <div className="mb-6">
      <div
        ref={buttonRef}
        aria-label={mode === "signup" ? "Sign up with Google" : "Sign in with Google"}
        className={`flex min-h-10 justify-center transition-opacity ${busy ? "pointer-events-none opacity-50" : ""}`}
      />
      {busy && <p className="mt-2 text-center text-xs text-slate-500">Verifying your Google account…</p>}
      {error && <p role="alert" className="mt-2 text-center text-sm text-red-600">{error}</p>}
    </div>
  );
}
