"use client";

// Replaces the root layout when it fails, so it brings its own document and plain styles.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0f1419", color: "#e2e8f0", fontFamily: "Arial, Helvetica, sans-serif" }}>
        <title>Kutumb City</title>
        <main
          style={{
            minHeight: "100dvh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 16,
            padding: 32,
            textAlign: "center",
          }}
        >
          <h1 style={{ fontSize: 20, color: "#fcd34d", margin: 0 }}>Something went wrong</h1>
          <p style={{ fontSize: 14, margin: 0 }}>Please try again.</p>
          <button
            onClick={() => retry()}
            style={{
              padding: "10px 16px",
              borderRadius: 12,
              border: 0,
              background: "#f59e0b",
              color: "#020617",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
