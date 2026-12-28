// A small .xlsx writer: plain tables with a bold, frozen heading row and a filter. No dependencies.
export type SheetData = { name: string; head: string[]; rows: (string | number)[][] }

const enc = new TextEncoder()
const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const col = (i: number): string => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26))
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

/** Files stored without compression, which every spreadsheet program reads. */
function zip(files: [string, string][]): Uint8Array {
  const parts: Uint8Array[] = [], dir: Uint8Array[] = []
  let at = 0
  const u = (vals: [number, 2 | 4][]) => { const b = new Uint8Array(vals.reduce((a, v) => a + v[1], 0)), d = new DataView(b.buffer); let p = 0; for (const [v, n] of vals) { if (n === 2) d.setUint16(p, v, true); else d.setUint32(p, v, true); p += n } return b }
  for (const [name, text] of files) {
    const n = enc.encode(name), b = enc.encode(text), c = crc(b)
    const common: [number, 2 | 4][] = [[20, 2], [0x0800, 2], [0, 2], [0, 2], [0x5c21, 2], [c, 4], [b.length, 4], [b.length, 4], [n.length, 2], [0, 2]]
    const h = u([[0x04034b50, 4], ...common])
    dir.push(u([[0x02014b50, 4], [20, 2], ...common, [0, 2], [0, 2], [0, 2], [0, 4], [at, 4]]), n)
    parts.push(h, n, b); at += h.length + n.length + b.length
  }
  const size = dir.reduce((a, b) => a + b.length, 0)
  const all = [...parts, ...dir, u([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]])]
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0))
  let p = 0
  for (const b of all) { out.set(b, p); p += b.length }
  return out
}

export function toXlsx(sheets: SheetData[]): Uint8Array {
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006'
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
  const cell = (v: string | number, r: number, c: number, s: number) => (typeof v === 'number' ? (isFinite(v) ? `<c r="${col(c)}${r}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>` : '') : v === '' ? '' : `<c r="${col(c)}${r}" t="inlineStr"${s ? ` s="${s}"` : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`)
  const sheet = (d: SheetData) => {
    const w = d.head.map((h, i) => Math.min(48, Math.max(h.length, ...d.rows.map((r) => String(r[i] ?? '').length)) + 3))
    return `${H}<worksheet xmlns="${NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${[d.head, ...d.rows].map((r, i) => `<row r="${i + 1}">${d.head.map((_, c) => cell(r[c] ?? '', i + 1, c, i ? 0 : 1)).join('')}</row>`).join('')}</sheetData><autoFilter ref="A1:${col(d.head.length - 1)}${d.rows.length + 1}"/></worksheet>`
  }
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${PK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${PK}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${PK}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${H}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
  ])
}
