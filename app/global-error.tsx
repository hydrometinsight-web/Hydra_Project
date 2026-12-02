'use client'

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'Inter, Segoe UI, Arial, sans-serif', background: '#0b1220', color: '#e5e7eb' }}>
        <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ maxWidth: 480, textAlign: 'center' }}>
            <div style={{ fontWeight: 800, fontSize: 22, color: '#fff' }}>
              HydroMet<span style={{ color: '#93D419' }}>Insight</span>
            </div>
            <h1 style={{ fontSize: 24, margin: '24px 0 8px', color: '#fff' }}>The site is having a moment</h1>
            <p style={{ color: '#9ca3af', lineHeight: 1.6 }}>Something went wrong while loading HydroMetInsight. Please try again in a few seconds.</p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 24 }}>
              <button
                type="button"
                onClick={reset}
                style={{ background: '#93D419', color: '#0b1220', border: 0, borderRadius: 10, padding: '12px 22px', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}
              >
                Try again
              </button>
              <a href="/" style={{ border: '1px solid #2a3a57', color: '#e5e7eb', borderRadius: 10, padding: '12px 22px', fontWeight: 600, fontSize: 15, textDecoration: 'none' }}>
                Homepage
              </a>
            </div>
          </div>
        </main>
      </body>
    </html>
  )
}
