import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { buildProjectsWorkbook, excelStatus, isoToSerial, parseProjectsWorkbook, serialToIso } from './projects-xlsx'
import { emptyProject, normalizeProject, parseForum, parseHealth, parseTeam, withAccessLists } from './projects'
import type { Project } from './types'

const template = readFileSync(new URL('../../public/projetos-template.xlsx', import.meta.url))

const project = (extra: Partial<Project>): Project => normalizeProject(extra.id ?? 'x', { ...emptyProject(), ...extra })

describe('datas do Excel', () => {
  it('converte números de série e volta', () => {
    expect(serialToIso(46023)).toBe('2026-01-01')
    expect(isoToSerial('2026-01-01')).toBe(46023)
    expect(isoToSerial('')).toBeNull()
  })
})

describe('valores escritos à mão', () => {
  it('lê estados, equipas e fórum com espaços e maiúsculas', () => {
    expect(parseHealth('Not Started ')).toBe('Not Started')
    expect(parseHealth('on track')).toBe('On-Track')
    expect(parseHealth('')).toBe('Not Started')
    expect(parseTeam('IT|DD')).toBe('IT | DD')
    expect(parseTeam('IT')).toBe('IT')
    expect(parseForum('Sim ')).toBe('Sim')
    expect(parseForum('Nao')).toBe('Não')
    expect(parseForum(null)).toBe('?')
    expect(excelStatus('Not Started')).toBe('Not Started ')
  })
  it('o PM com email é membro e editor; editores são sempre membros', () => {
    const p = withAccessLists({ ...emptyProject(), name: 'X', pm: { name: 'Ana', email: 'Ana.Silva@sogrape.pt ' }, editorEmails: ['fora@sogrape.pt'] })
    expect(p.memberEmails).toEqual(['ana.silva@sogrape.pt'])
    expect(p.editorEmails).toEqual(['ana.silva@sogrape.pt'])
  })
})

describe('exportar e voltar a importar', () => {
  const now = new Date(2026, 11, 21)
  const ps = [
    project({ id: 'a', code: 'FD2601', macro: 'AI Agents', name: 'AI Order Processing SV', team: 'D&D', pm: { name: 'Benedita', email: '' }, forum: 'Sim', startDate: '2026-01-12', endDate: '2026-06-30', pct: 95, status: 'On-Track', statusDesc: 'Leitura do SAP <ok> & escrita em testes', approver1: 'Joana', budget: '3 FTE' }),
    project({ id: 'b', code: 'NEW', macro: 'Quadrupedes', name: 'Visitas de H&S', team: 'IT | DD', status: 'Not Started', pct: 0 }),
  ]

  it('mantém a folha, os cabeçalhos e as regras e atualiza a data do estado', async () => {
    const bytes = await buildProjectsWorkbook(ps, template, now)
    const zip = await JSZip.loadAsync(bytes)
    const sheet = await zip.file('xl/worksheets/sheet1.xml')!.async('string')
    const wb = await zip.file('xl/workbook.xml')!.async('string')
    expect(wb).toContain('name="Projects 2026 (ATUALIZAR)"')
    expect(wb).toContain("'Projects 2026 (ATUALIZAR)'!$B$2:$V$4")
    expect(sheet).toContain('Status a 21/12')
    expect(sheet).not.toContain('Status a 09/01')
    expect(sheet).toContain('<dimension ref="B1:AG4"/>')
    expect(sheet).toContain('<autoFilter ref="B2:V4"')
    expect(sheet).toContain('sqref="E3:E4"')
    expect(sheet).toContain('<conditionalFormatting sqref="R3:R4">')
    expect(sheet).toMatch(/<dataValidation [^>]*sqref="R3:R4"/)
    expect(sheet).toContain('<pane xSplit="1" ySplit="2"')
    expect(sheet).toContain('hidden="1"')
    expect(sheet).toContain('>Hypercare<')
    expect(sheet).toContain('Leitura do SAP &lt;ok&gt; &amp; escrita em testes')
  })

  it('o que se exporta importa igual', async () => {
    const bytes = await buildProjectsWorkbook(ps, template, now)
    const { sheet, rows } = await parseProjectsWorkbook(bytes)
    expect(sheet).toBe('Projects 2026 (ATUALIZAR)')
    expect(rows).toHaveLength(2)
    const a = rows.find((r) => r.code === 'FD2601')!
    expect(a).toMatchObject({ macro: 'AI Agents', name: 'AI Order Processing SV', team: 'D&D', forum: 'Sim', startDate: '2026-01-12', endDate: '2026-06-30', pct: 95, status: 'On-Track', approver1: 'Joana', budget: '3 FTE' })
    expect(a.pm).toEqual({ name: 'Benedita', email: '' })
    expect(a.statusDesc).toBe('Leitura do SAP <ok> & escrita em testes')
    const b = rows.find((r) => r.name === 'Visitas de H&S')!
    expect(b).toMatchObject({ code: 'NEW', team: 'IT | DD', status: 'Not Started', pct: 0, startDate: '' })
  })

  it('sem projetos ainda dá um Excel válido', async () => {
    const { rows } = await parseProjectsWorkbook(await buildProjectsWorkbook([], template, now))
    expect(rows).toEqual([])
  })
})
