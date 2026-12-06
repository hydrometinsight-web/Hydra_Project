'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Status = { enabled: boolean; backupCodesLeft: number; email: string }

export default function SecurityPage() {
  const router = useRouter()
  const [status, setStatus] = useState<Status | null>(null)
  const [setup, setSetup] = useState<{ secret: string; qr: string } | null>(null)
  const [code, setCode] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const load = async () => {
    const res = await fetch('/api/admin/2fa', { cache: 'no-store' })
    if (res.status === 401) return router.push('/admin')
    setStatus(await res.json())
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const call = async (action: string, extra: Record<string, string> = {}) => {
    setBusy(true)
    setErr('')
    setMsg('')
    try {
      const res = await fetch('/api/admin/2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Something went wrong')
      return data
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Something went wrong')
      return null
    } finally {
      setBusy(false)
    }
  }

  const start = async () => {
    const d = await call('setup')
    if (d) setSetup({ secret: d.secret, qr: d.qr })
  }
  const enable = async () => {
    const d = await call('enable', { code })
    if (d) {
      setCodes(d.backupCodes)
      setSetup(null)
      setCode('')
      setMsg('Two-factor sign-in is on. From your next sign-in you will be asked for a code.')
      load()
    }
  }
  const regenerate = async () => {
    const d = await call('regenerate', { code })
    if (d) {
      setCodes(d.backupCodes)
      setCode('')
      setMsg('New backup codes created. The old ones no longer work.')
      load()
    }
  }
  const disable = async () => {
    if (!confirm('Turn off two-factor sign-in? Anyone with your password could then sign in.')) return
    const d = await call('disable', { code })
    if (d) {
      setCode('')
      setCodes(null)
      setMsg('Two-factor sign-in is off.')
      load()
    }
  }
  const signOutEverywhere = async () => {
    if (!confirm('Sign out on every device, including this one?')) return
    await fetch('/api/admin/sessions', { method: 'DELETE' })
    localStorage.removeItem('adminToken')
    localStorage.removeItem('adminSession')
    router.push('/admin')
  }

  const downloadCodes = () => {
    if (!codes) return
    const blob = new Blob(
      [`HydroMetInsight admin backup codes\nEach code works once. Keep them somewhere safe.\n\n${codes.join('\n')}\n`],
      { type: 'text/plain' }
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'hydrometinsight-backup-codes.txt'
    a.click()
  }

  const codeInput = (
    <input
      inputMode="numeric"
      autoComplete="one-time-code"
      value={code}
      onChange={(e) => setCode(e.target.value)}
      placeholder="6-digit code"
      aria-label="Authentication code"
      className="w-44 border border-gray-300 rounded-lg px-3 py-2 tracking-widest"
    />
  )

  return (
    <div className="p-6 max-w-3xl">
      <h1 className="text-3xl font-bold text-gray-900">Security</h1>
      <p className="mt-1 text-sm text-gray-600">Your password is not changed here. These settings add protection on top of it.</p>

      {msg && <p role="status" className="mt-4 rounded-lg bg-lime-50 border border-lime-200 p-3 text-sm text-lime-900">{msg}</p>}
      {err && <p role="alert" className="mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">{err}</p>}

      <section className="mt-6 bg-white rounded-lg shadow-md p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Two-factor sign-in</h2>
            <p className="text-sm text-gray-600">A 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password) after your password.</p>
          </div>
          {status && (
            <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${status.enabled ? 'bg-lime-100 text-lime-800' : 'bg-amber-100 text-amber-800'}`}>
              {status.enabled ? 'On' : 'Off'}
            </span>
          )}
        </div>

        {status && !status.enabled && !setup && !codes && (
          <button type="button" onClick={start} disabled={busy} className="mt-5 bg-[#93D419] text-gray-900 px-4 py-2 rounded-lg font-semibold hover:bg-[#7fb315] disabled:opacity-50">
            Set up two-factor sign-in
          </button>
        )}

        {setup && (
          <div className="mt-5 grid gap-6 sm:grid-cols-[240px_1fr]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={setup.qr} alt="QR code to add HydroMetInsight to your authenticator app" width={240} height={240} className="rounded border" />
            <div>
              <ol className="list-decimal pl-5 text-sm text-gray-700 space-y-2">
                <li>Open your authenticator app and add an account by scanning this QR code.</li>
                <li>
                  Can&apos;t scan? Enter this key by hand:
                  <code className="mt-1 block break-all rounded bg-gray-100 px-2 py-1 text-xs">{setup.secret}</code>
                </li>
                <li>Type the 6-digit code the app shows, then confirm.</li>
              </ol>
              <div className="mt-4 flex gap-3">
                {codeInput}
                <button type="button" onClick={enable} disabled={busy || code.trim().length < 6} className="bg-gray-900 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50">
                  Confirm and turn on
                </button>
              </div>
            </div>
          </div>
        )}

        {codes && (
          <div className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <h3 className="font-bold text-amber-900">Save your backup codes now</h3>
            <p className="text-sm text-amber-900">If you lose your phone, each code lets you sign in once. They are shown only this time.</p>
            <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm sm:grid-cols-5">
              {codes.map((c) => (
                <li key={c} className="rounded bg-white px-2 py-1 text-center border">{c}</li>
              ))}
            </ul>
            <div className="mt-3 flex gap-3">
              <button type="button" onClick={downloadCodes} className="bg-gray-900 text-white px-3 py-1.5 rounded-lg text-sm font-semibold">Download as .txt</button>
              <button type="button" onClick={() => setCodes(null)} className="px-3 py-1.5 rounded-lg text-sm font-semibold border">I have saved them</button>
            </div>
          </div>
        )}

        {status?.enabled && !codes && (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-gray-700">Backup codes left: <b>{status.backupCodesLeft}</b></p>
            <div className="flex flex-wrap items-center gap-3">
              {codeInput}
              <button type="button" onClick={regenerate} disabled={busy || !code.trim()} className="border px-4 py-2 rounded-lg font-semibold disabled:opacity-50">New backup codes</button>
              <button type="button" onClick={disable} disabled={busy || !code.trim()} className="border border-red-300 text-red-700 px-4 py-2 rounded-lg font-semibold disabled:opacity-50">Turn off</button>
            </div>
            <p className="text-xs text-gray-500">Both actions ask for a current code from your app.</p>
          </div>
        )}
      </section>

      <section className="mt-6 bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-bold text-gray-900">Sessions</h2>
        <p className="text-sm text-gray-600">
          Sessions last at most one hour and are stored in a secure cookie that page scripts cannot read. Signing out ends every session on every device.
        </p>
        <button type="button" onClick={signOutEverywhere} className="mt-4 border px-4 py-2 rounded-lg font-semibold">Sign out everywhere</button>
      </section>

      <section className="mt-6 bg-white rounded-lg shadow-md p-6">
        <h2 className="text-lg font-bold text-gray-900">Sign-in protection</h2>
        <p className="text-sm text-gray-600">After 5 wrong attempts for an email (or 20 from one network) sign-in is locked for 15 minutes.</p>
      </section>
    </div>
  )
}
