/*
  Excel dos projetos ("Digital Projects Status").
  - Importar: lê a folha "Projects <ano> (ATUALIZAR)" (colunas B..V, cabeçalhos na linha 2).
  - Exportar: parte do molde public/projetos-template.xlsx (formatos, larguras, colunas escondidas,
    painéis fixos, filtro, lista de estados e cores) e escreve os projetos a partir da linha 3.
  Tudo no browser, com JSZip e expressões regulares: não há servidor.
*/
import JSZip from 'jszip'
import { clampPct, emptyProject, parseForum, parseHealth, parseTeam } from './projects'
import type { Health, Project, ProjectInput } from './types'

/* ---------- comum ---------- */

const COLS = 'B C D E F G H I J K L M N O P Q R S T U V'.split(' ')
const STATUS_LIST = ['Completed', 'Delayed', 'On-Track', 'Not Started ', 'On hold', 'At Risk', 'Hypercare']

const unesc = (s: string) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&')
// Tira caracteres de controlo que o XML não aceita (fica \t, \n e \r).
// eslint-disable-next-line no-control-regex
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const EPOCH = Date.UTC(1899, 11, 30)
/** Número de série do Excel para yyyy-mm-dd. */
export function serialToIso(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return ''
  return new Date(EPOCH + Math.round(n) * 86400000).toISOString().slice(0, 10)
}
/** yyyy-mm-dd para número de série do Excel. */
export function isoToSerial(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  return Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - EPOCH) / 86400000)
}
/** Data escrita à mão (dd/mm/aaaa ou aaaa-mm-dd). */
function textToIso(s: string): string {
  const t = s.trim()
  let m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  return ''
}

/* ---------- importar ---------- */

type Cell = { text: string; num: number | null }

function richText(xml: string) {
  return unesc([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''))
}

function readRows(sheetXml: string, strings: string[]): Map<number, Map<string, Cell>> {
  const rows = new Map<number, Map<string, Cell>>()
  for (const rm of sheetXml.matchAll(/<row\b[^>]*?\br="(\d+)"[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const r = Number(rm[1])
    const cells = new Map<string, Cell>()
    for (const cm of (rm[2] ?? '').matchAll(/<c\b[^>]*?\br="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[2]
      const body = cm[3] ?? ''
      const t = /\bt="(\w+)"/.exec(attrs)?.[1] ?? 'n'
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1]
      let text = ''
      let num: number | null = null
      if (t === 's') text = strings[Number(v)] ?? ''
      else if (t === 'inlineStr') text = richText(body)
      else if (t === 'str' || t === 'e') text = unesc(v ?? '')
      else if (t === 'b') text = v === '1' ? 'TRUE' : 'FALSE'
      else if (v != null) {
        num = Number(v)
        text = v
      }
      cells.set(cm[1], { text, num })
    }
    rows.set(r, cells)
  }
  return rows
}

export interface ImportResult {
  sheet: string
  rows: ProjectInput[]
}

/** Lê o Excel e devolve os projetos da folha do ano (a que tem "Projeto" e "Estado Projeto" na linha 2). */
export async function parseProjectsWorkbook(data: ArrayBuffer | Uint8Array): Promise<ImportResult> {
  const zip = await JSZip.loadAsync(data)
  const wb = await zip.file('xl/workbook.xml')?.async('string')
  const rels = await zip.file('xl/_rels/workbook.xml.rels')?.async('string')
  if (!wb || !rels) throw new Error('Este ficheiro não parece um Excel (.xlsx).')
  const sstXml = (await zip.file('xl/sharedStrings.xml')?.async('string')) ?? ''
  const strings = [...sstXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => richText(m[1]))
  const targets = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => [/\bId="([^"]+)"/.exec(m[0])?.[1] ?? '', /\bTarget="([^"]+)"/.exec(m[0])?.[1] ?? '']))
  const sheets = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => ({
    name: unesc(/\bname="([^"]*)"/.exec(m[0])?.[1] ?? ''),
    target: targets.get(/\br:id="([^"]+)"/.exec(m[0])?.[1] ?? '') ?? '',
  }))
  // A folha certa: primeiro a que se chama "Projects <ano>", senão a primeira com os cabeçalhos certos.
  const ordered = [...sheets.filter((s) => /^projects\s+\d{4}/i.test(s.name.trim())), ...sheets]
  for (const sh of ordered) {
    const path = sh.target.startsWith('/') ? sh.target.slice(1) : `xl/${sh.target.replace(/^\.\//, '')}`
    const xml = await zip.file(path)?.async('string')
    if (!xml) continue
    const rows = readRows(xml, strings)
    const head = rows.get(2)
    const h = (c: string) => head?.get(c)?.text.trim().toLowerCase() ?? ''
    if (h('D') !== 'projeto') continue
    if (!h('R').startsWith('estado')) continue
    const out: ProjectInput[] = []
    const keys = [...rows.keys()].filter((r) => r >= 3).sort((a, b) => a - b)
    for (const r of keys) {
      const row = rows.get(r)!
      const t = (c: string) => (row.get(c)?.text ?? '').trim()
      const name = t('D') || t('C')
      if (!name) continue
      const date = (c: string) => {
        const cell = row.get(c)
        if (!cell) return ''
        return cell.num != null ? serialToIso(cell.num) : textToIso(cell.text)
      }
      const pctCell = row.get('Q')
      const pctRaw = pctCell?.num ?? (pctCell?.text ? Number(pctCell.text.replace('%', '').replace(',', '.')) / (pctCell.text.includes('%') ? 100 : 1) : 0)
      out.push({
        ...emptyProject(),
        code: t('B') || 'NEW',
        macro: t('C'),
        name,
        team: parseTeam(t('E')),
        approver1: t('F'),
        approver2: t('G'),
        pm: { name: t('H'), email: '' },
        description: t('I'),
        deliverables: t('J'),
        supporter: t('K'),
        consulted: t('L'),
        steering: t('M'),
        forum: parseForum(t('N')),
        startDate: date('O'),
        endDate: date('P'),
        pct: clampPct((pctRaw > 1 ? pctRaw / 100 : pctRaw) * 100),
        status: parseHealth(t('R')),
        statusDesc: t('S'),
        budget: t('T'),
        impactEst: t('U'),
        impactReal: t('V'),
      })
    }
    return { sheet: sh.name, rows: out }
  }
  throw new Error('Não encontrei a folha dos projetos (com "Projeto" em D2 e "Estado Projeto" em R2).')
}

/* ---------- exportar ---------- */

/** Texto do Excel para um estado: "Not Started" tem um espaço no fim, como na lista do Excel. */
export const excelStatus = (h: Health) => (h === 'Not Started' ? 'Not Started ' : h)

const dm = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`

/** Ordem da folha exportada: por macro projeto e nome, como se agrupa no Excel. */
export function exportOrder(a: Project, b: Project) {
  return (a.macro || a.name).localeCompare(b.macro || b.name, 'pt') || a.name.localeCompare(b.name, 'pt')
}

export async function buildProjectsWorkbook(projects: Project[], template: ArrayBuffer | Uint8Array, now = new Date()): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(template)
  const sheetPath = 'xl/worksheets/sheet1.xml'
  let sheet = await zip.file(sheetPath)!.async('string')
  let wb = await zip.file('xl/workbook.xml')!.async('string')

  const a = sheet.indexOf('<sheetData>')
  const b = sheet.indexOf('</sheetData>')
  const rows = [...sheet.slice(a, b).matchAll(/<row\b[^>]*>[\s\S]*?<\/row>/g)].map((m) => m[0])
  const row1 = rows.find((r) => /\br="1"/.test(r))!
  const row2 = rows.find((r) => /\br="2"/.test(r))!
  const model = rows.find((r) => /\br="3"/.test(r))!
  const styles = Object.fromEntries([...model.matchAll(/<c r="([A-Z]+)3"(?: s="(\d+)")?/g)].map((m) => [m[1], m[2] ?? '']))
  const listCells = [...model.matchAll(/<c r="(A[A-G])3"[\s\S]*?<\/c>/g)].map((m) => m[0])
  const listStyle = /s="(\d+)"/.exec(listCells[0] ?? '')?.[1] ?? ''

  const sAttr = (c: string) => (styles[c] ? ` s="${styles[c]}"` : '')
  const str = (c: string, r: number, v: string) => (v ? `<c r="${c}${r}"${sAttr(c)} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>` : `<c r="${c}${r}"${sAttr(c)}/>`)
  const num = (c: string, r: number, v: number | null) => (v == null ? `<c r="${c}${r}"${sAttr(c)}/>` : `<c r="${c}${r}"${sAttr(c)}><v>${v}</v></c>`)

  const sorted = [...projects].sort(exportOrder)
  const dataRows = sorted.map((p, i) => {
    const r = i + 3
    const cells = [
      str('B', r, p.code),
      str('C', r, p.macro),
      str('D', r, p.name),
      str('E', r, p.team),
      str('F', r, p.approver1),
      str('G', r, p.approver2),
      str('H', r, p.pm.name),
      str('I', r, p.description),
      str('J', r, p.deliverables),
      str('K', r, p.supporter),
      str('L', r, p.consulted),
      str('M', r, p.steering),
      str('N', r, p.forum),
      num('O', r, isoToSerial(p.startDate)),
      num('P', r, isoToSerial(p.endDate)),
      num('Q', r, p.pct / 100),
      str('R', r, excelStatus(p.status)),
      str('S', r, p.statusDesc),
      str('T', r, p.budget),
      str('U', r, p.impactEst),
      str('V', r, p.impactReal),
    ]
    // A lista de estados (AA3:AG3) vive na linha 3, como no Excel original.
    const extra = r === 3 ? listCells.join('') : ''
    return `<row r="${r}" spans="2:33">${cells.join('')}${extra}</row>`
  })
  if (!dataRows.length) dataRows.push(`<row r="3" spans="2:33">${COLS.map((c) => `<c r="${c}3"${sAttr(c)}/>`).join('')}${listCells.join('')}</row>`)
  if (!listCells.length) {
    // Molde sem a lista: escreve-a.
    dataRows[0] = dataRows[0].replace('</row>', STATUS_LIST.map((s, i) => `<c r="A${'ABCDEFG'[i]}3"${listStyle ? ` s="${listStyle}"` : ''} t="inlineStr"><is><t xml:space="preserve">${s}</t></is></c>`).join('') + '</row>')
  }

  const last = Math.max(3, sorted.length + 2)
  const label = `Status a ${dm(now)}`
  const newRow1 = row1.replace(/(<c r="[QR]1"[^>]*><is><t[^>]*>)[\s\S]*?(<\/t>)/g, (_, x: string, y: string) => `${x}${esc(label)}${y}`)

  sheet = sheet.slice(0, a) + '<sheetData>' + newRow1 + row2 + dataRows.join('') + sheet.slice(b)
  sheet = sheet
    .replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="B1:AG${last}"/>`)
    .replace(/<autoFilter ref="B2:V\d+"/, `<autoFilter ref="B2:V${last}"`)
    .replace(/sqref="E3:E\d+"/, `sqref="E3:E${last}"`)
    .replace(/sqref="R3:R\d+"(?=[^>]*>\s*<cfRule)/, `sqref="R3:R${last}"`)
    .replace(/(<dataValidation\b[^>]*?)sqref="R3:R\d+"/, `$1sqref="R3:R${last}"`)
  zip.file(sheetPath, sheet)

  const name = `Projects ${now.getFullYear()} (ATUALIZAR)`
  wb = wb
    .replace(/(<sheet\b[^>]*?\bname=")[^"]*(")/, (_, x: string, y: string) => `${x}${esc(name)}${y}`)
    .replace(/(<definedName\b[^>]*_FilterDatabase[^>]*>)[\s\S]*?(<\/definedName>)/, (_, x: string, y: string) => `${x}'${esc(name)}'!$B$2:$V$${last}${y}`)
  zip.file('xl/workbook.xml', wb)

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

/** Nome do ficheiro exportado: Digital_Projects_Status_2026-12-21.xlsx */
export const exportFileName = (now = new Date()) => {
  const p = (n: number) => String(n).padStart(2, '0')
  return `Digital_Projects_Status_${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.xlsx`
}

/** Exporta no browser: busca o molde, escreve os projetos e descarrega o ficheiro. */
export async function downloadProjectsExcel(projects: Project[], now = new Date()) {
  const res = await fetch('/projetos-template.xlsx')
  if (!res.ok) throw new Error('Não consegui ler o molde do Excel.')
  const bytes = await buildProjectsWorkbook(projects, await res.arrayBuffer(), now)
  const blob = new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = exportFileName(now)
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
