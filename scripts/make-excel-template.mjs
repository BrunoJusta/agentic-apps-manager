// Gera public/projetos-template.xlsx a partir do Excel "Digital Projects Status".
// O molde fica só com a folha do ano, os cabeçalhos, os formatos e a lista de estados:
// nenhum projeto, nenhum texto antigo (sharedStrings), nenhuma ligação ao SharePoint.
// Uso: node scripts/make-excel-template.mjs <caminho/para/Digital_Projects_Status.xlsx>
import { readFileSync, writeFileSync } from 'node:fs'
import JSZip from 'jszip'

const src = process.argv[2]
if (!src) throw new Error('Indica o caminho do Excel original.')
const zin = await JSZip.loadAsync(readFileSync(src))

const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Textos partilhados (só para converter os cabeçalhos em texto inline).
const sst = await zin.file('xl/sharedStrings.xml').async('string')
const strings = [...sst.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => unesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join('')))

let sheet = await zin.file('xl/worksheets/sheet1.xml').async('string')
const a = sheet.indexOf('<sheetData>')
const b = sheet.indexOf('</sheetData>')
const head = sheet.slice(0, a)
const tail = sheet.slice(b + '</sheetData>'.length)
const rows = [...sheet.slice(a, b).matchAll(/<row [^>]*>[\s\S]*?<\/row>/g)].map((m) => m[0])

const cells = (row) => [...row.matchAll(/<c r="([A-Z]+)(\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map((m) => ({ col: m[1], attrs: m[3], body: m[4] ?? '' }))
const styleOf = (attrs) => attrs.match(/ s="(\d+)"/)?.[1]
const inline = (col, r, s, text) => `<c r="${col}${r}"${s ? ` s="${s}"` : ''} t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`
const valueOf = (c) => {
  const v = c.body.match(/<v>([\s\S]*?)<\/v>/)?.[1]
  return / t="s"/.test(c.attrs) ? strings[Number(v)] : v
}

// Linhas 1 e 2: cabeçalhos, como texto inline.
const keepRow = (row, r) => {
  const open = row.match(/<row [^>]*>/)[0]
  return open + cells(row).map((c) => inline(c.col, r, styleOf(c.attrs), valueOf(c) ?? '')).join('') + '</row>'
}

// Estilo de cada coluna B..V: o mais comum nas linhas de dados.
const DATA_COLS = 'B C D E F G H I J K L M N O P Q R S T U V'.split(' ')
const count = {}
for (const row of rows.slice(2)) for (const c of cells(row)) {
  if (!DATA_COLS.includes(c.col)) continue
  const s = styleOf(c.attrs)
  if (!s) continue
  count[c.col] ??= {}
  count[c.col][s] = (count[c.col][s] ?? 0) + 1
}
const colStyle = Object.fromEntries(DATA_COLS.map((c) => [c, Object.entries(count[c] ?? {}).sort((x, y) => y[1] - x[1])[0]?.[0] ?? '']))

// Linha 3: linha-modelo vazia com os estilos de cada coluna, mais a lista de estados em AA3:AG3.
const row3 = rows[2]
const list = cells(row3).filter((c) => /^A[A-G]$/.test(c.col))
const model =
  '<row r="3" spans="2:33">' +
  DATA_COLS.map((c) => `<c r="${c}3"${colStyle[c] ? ` s="${colStyle[c]}"` : ''}/>`).join('') +
  list.map((c) => inline(c.col, 3, styleOf(c.attrs), valueOf(c))).join('') +
  '</row>'

const newHead = head
  .replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="B1:AG3"/>')
  .replace(/topLeftCell="[^"]*"/, 'topLeftCell="B3"')
  .replace(/<selection [^>]*\/>/g, '')
  .replace(/ tabSelected="1"/, ' tabSelected="1"')
const newTail = tail
  .replace(/<sortState[\s\S]*?<\/sortState>/, '')
  .replace(/<dataValidation [^>]*sqref="E67:E68"[\s\S]*?<\/dataValidation>/, '')
  .replace(/<dataValidations count="2">/, '<dataValidations count="1">')
  .replace(/ r:id="rId1"/, '')

sheet = newHead + '<sheetData>' + keepRow(rows[0], 1) + keepRow(rows[1], 2) + model + '</sheetData>' + newTail

const sheetName = (await zin.file('xl/workbook.xml').async('string')).match(/<sheet name="([^"]+)" sheetId="\d+" r:id="rId1"\/>/)[1]

const zout = new JSZip()
zout.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`)
zout.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`)
zout.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Digital Projects Status</dc:title><dc:creator>Sogrape Projects Hub</dc:creator></cp:coreProperties>`)
zout.file('docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Sogrape Projects Hub</Application></Properties>`)
zout.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>`)
zout.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><workbookPr/><bookViews><workbookView/></bookViews><sheets><sheet name="${esc(sheetName)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${esc(sheetName)}'!$B$2:$V$3</definedName></definedNames><calcPr calcId="191028"/></workbook>`)
zout.file('xl/styles.xml', await zin.file('xl/styles.xml').async('string'))
zout.file('xl/theme/theme1.xml', await zin.file('xl/theme/theme1.xml').async('string'))
zout.file('xl/worksheets/sheet1.xml', sheet)

writeFileSync(new URL('../public/projetos-template.xlsx', import.meta.url), await zout.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }))
console.log('Molde gravado. Folha:', sheetName, 'Estilos por coluna:', colStyle)
