'use client';

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en"><body style={{ margin: 0, background: '#fff', color: '#1D1D1F', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ maxWidth: 440, textAlign: 'center' }}>
          <div style={{ fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', color: '#6E6E73', fontWeight: 700 }}>Axiora</div>
          <h1 style={{ fontSize: 28, letterSpacing: '-.04em', margin: '10px 0' }}>Something went wrong.</h1>
          <p style={{ fontSize: 14, lineHeight: 1.6, color: '#6E6E73' }}>Your shop data is safe. Reload the page. If this continues, contact support.</p>
          <button onClick={reset} style={{ marginTop: 16, border: 0, borderRadius: 999, background: '#1D1D1F', color: '#fff', padding: '12px 20px', fontWeight: 600, cursor: 'pointer' }}>Try again</button>
        </div>
      </div>
    </body></html>
  );
}
