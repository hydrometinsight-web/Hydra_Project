// RFC 6238 TOTP (SHA-1, 6 digits, 30 s), compatible with Google Authenticator, 1Password, Authy etc.
import crypto from 'crypto'

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32Encode(buf: Buffer): string {
  let bits = 0
  let value = 0
  let out = ''
  for (let k = 0; k < buf.length; k++) {
    value = (value << 8) | buf[k]
    bits += 8
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31]
  return out
}

export function base32Decode(s: string): Buffer {
  const clean = s.replace(/=+$/, '').replace(/\s+/g, '').toUpperCase()
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const ch of clean) {
    const idx = B32.indexOf(ch)
    if (idx === -1) continue
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

export function newTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20))
}

function hotp(secret: Buffer, counter: number): string {
  const buf = Buffer.alloc(8)
  buf.writeBigUInt64BE(BigInt(counter))
  const h = crypto.createHmac('sha1', secret).update(buf).digest()
  const off = h[h.length - 1] & 0xf
  const code = ((h[off] & 0x7f) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3]
  return (code % 1_000_000).toString().padStart(6, '0')
}

/** Accepts the current code and one step either side to allow for clock drift. */
export function verifyTotp(secretB32: string, code: string, now = Date.now()): boolean {
  const c = String(code || '').replace(/\s+/g, '')
  if (!/^\d{6}$/.test(c)) return false
  const secret = base32Decode(secretB32)
  const step = Math.floor(now / 1000 / 30)
  for (const d of [-1, 0, 1]) {
    const candidate = hotp(secret, step + d)
    if (crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(c))) return true
  }
  return false
}

export function otpauthUrl(secretB32: string, account: string, issuer = 'HydroMetInsight') {
  const label = encodeURIComponent(`${issuer}:${account}`)
  return `otpauth://totp/${label}?secret=${secretB32}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`
}

/** Ten one-time backup codes like "k7f2-9qxm". Store only their hashes. */
export function newBackupCodes(n = 10): string[] {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: n }, () => {
    const bytes = crypto.randomBytes(8)
    const s = Array.from(bytes).map((b) => alphabet[b % alphabet.length]).join('')
    return `${s.slice(0, 4)}-${s.slice(4)}`
  })
}

export function hashBackupCode(code: string): string {
  return crypto.createHash('sha256').update(code.trim().toLowerCase()).digest('hex')
}
