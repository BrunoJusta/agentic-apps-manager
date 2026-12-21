import type { Forum, Health, Person, Project, ProjectInput, Team } from './types'

/** Estados do Excel, pela ordem do pipeline. Cores próximas das da formatação condicional do Excel. */
export const HEALTH: { key: Health; color: string }[] = [
  { key: 'Not Started', color: '#8E91AB' },
  { key: 'On-Track', color: '#39C2EF' },
  { key: 'Delayed', color: '#F08A4B' },
  { key: 'At Risk', color: '#E5484D' },
  { key: 'On hold', color: '#E06FB6' },
  { key: 'Hypercare', color: '#A27BF0' },
  { key: 'Completed', color: '#2FBF8F' },
]
export const healthColor = (h: Health) => HEALTH.find((x) => x.key === h)?.color ?? '#8E91AB'
export const healthRank = (h: Health) => {
  const i = HEALTH.findIndex((x) => x.key === h)
  return i < 0 ? 0 : i
}

export const TEAMS: Team[] = ['D&D', 'IT', 'IT | DD']
export const TEAM_COLORS: Record<Team, string> = { 'D&D': '#39C2EF', IT: '#6C7CF0', 'IT | DD': '#2DB9A5' }
export const FORUMS: Forum[] = ['Sim', 'Não', '?']

/** Lê um estado escrito à mão (espaços, maiúsculas) e devolve um dos 7. Vazio ou desconhecido fica Not Started. */
export function parseHealth(raw: unknown): Health {
  const s = String(raw ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '')
  return HEALTH.find((h) => h.key.toLowerCase().replace(/[\s_-]+/g, '') === s)?.key ?? 'Not Started'
}

export function parseTeam(raw: unknown): Team {
  const s = String(raw ?? '').replace(/\s+/g, '').toUpperCase()
  if (s === 'IT|DD' || s === 'IT|D&D') return 'IT | DD'
  if (s === 'IT') return 'IT'
  return 'D&D'
}

export function parseForum(raw: unknown): Forum {
  const s = String(raw ?? '').trim().toLowerCase()
  if (s === 'sim' || s === 's' || s === 'yes') return 'Sim'
  if (s === 'não' || s === 'nao' || s === 'n' || s === 'no') return 'Não'
  return '?'
}

export const clampPct = (n: unknown) => {
  const v = Math.round(Number(n))
  return Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 0
}

const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const person = (v: unknown): Person => {
  const o = (v ?? {}) as Partial<Person>
  return { name: str(o.name), email: str(o.email).trim().toLowerCase() }
}

export function normalizeProject(id: string, raw: Record<string, unknown>): Project {
  const r = raw as Partial<Project>
  const members = Array.isArray(r.members) ? r.members.map(person).filter((p) => p.email) : []
  return {
    id,
    code: str(r.code) || 'NEW',
    macro: str(r.macro),
    name: str(r.name),
    team: TEAMS.includes(r.team as Team) ? (r.team as Team) : 'D&D',
    description: str(r.description),
    deliverables: str(r.deliverables),
    pm: person(r.pm),
    members,
    memberEmails: Array.isArray(r.memberEmails) ? r.memberEmails.map(String) : [],
    editorEmails: Array.isArray(r.editorEmails) ? r.editorEmails.map(String) : [],
    approver1: str(r.approver1),
    approver2: str(r.approver2),
    supporter: str(r.supporter),
    consulted: str(r.consulted),
    steering: str(r.steering),
    forum: FORUMS.includes(r.forum as Forum) ? (r.forum as Forum) : '?',
    startDate: str(r.startDate),
    endDate: str(r.endDate),
    pct: clampPct(r.pct),
    status: parseHealth(r.status),
    statusDesc: str(r.statusDesc),
    statusAt: r.statusAt ?? null,
    statusBy: str(r.statusBy),
    statusByName: str(r.statusByName),
    budget: str(r.budget),
    impactEst: str(r.impactEst),
    impactReal: str(r.impactReal),
    appIds: Array.isArray(r.appIds) ? r.appIds.map(String) : [],
    createdAt: r.createdAt ?? null,
    createdBy: str(r.createdBy),
    updatedAt: r.updatedAt ?? null,
    updatedBy: str(r.updatedBy),
  }
}

export function emptyProject(): ProjectInput {
  return {
    code: 'NEW',
    macro: '',
    name: '',
    team: 'D&D',
    description: '',
    deliverables: '',
    pm: { name: '', email: '' },
    members: [],
    memberEmails: [],
    editorEmails: [],
    approver1: '',
    approver2: '',
    supporter: '',
    consulted: '',
    steering: '',
    forum: '?',
    startDate: '',
    endDate: '',
    pct: 0,
    status: 'Not Started',
    statusDesc: '',
    budget: '',
    impactEst: '',
    impactReal: '',
    appIds: [],
  }
}

export function toProjectInput(p: Project): ProjectInput {
  const { id: _id, createdAt: _ca, createdBy: _cb, updatedAt: _ua, updatedBy: _ub, statusAt: _sa, statusBy: _sb, statusByName: _sn, ...rest } = p
  return rest
}

/**
 * Acerta as listas de acesso: o PM com email é sempre membro e editor;
 * os editores são sempre membros. Sem duplicados.
 */
export function withAccessLists(input: ProjectInput): ProjectInput {
  const pmEmail = input.pm.email.trim().toLowerCase()
  const members = new Map<string, Person>()
  if (pmEmail) members.set(pmEmail, { name: input.pm.name || pmEmail, email: pmEmail })
  for (const m of input.members) {
    const e = m.email.trim().toLowerCase()
    if (e && !members.has(e)) members.set(e, { name: m.name || e, email: e })
  }
  const memberEmails = [...members.keys()]
  const editors = new Set(input.editorEmails.map((e) => e.trim().toLowerCase()).filter((e) => members.has(e)))
  if (pmEmail) editors.add(pmEmail)
  return { ...input, pm: { name: input.pm.name.trim(), email: pmEmail }, members: [...members.values()], memberEmails, editorEmails: [...editors] }
}

export const isMember = (p: Pick<Project, 'memberEmails'>, email: string) => !!email && p.memberEmails.includes(email.toLowerCase())
export const isProjectEditor = (p: Pick<Project, 'editorEmails'>, email: string) => !!email && p.editorEmails.includes(email.toLowerCase())

/** O que cada pessoa pode fazer num projeto (Q12 e Q14). */
export function projectRights(p: Pick<Project, 'memberEmails' | 'editorEmails'>, email: string, isAdmin: boolean) {
  const member = isMember(p, email)
  return {
    member,
    edit: isAdmin || isProjectEditor(p, email),
    todos: isAdmin || member,
    del: isAdmin,
  }
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export function matchesProject(p: Project, q: string) {
  const t = norm(q.trim())
  if (!t) return true
  return norm([p.code, p.macro, p.name, p.pm.name, p.team, p.statusDesc, p.approver1, p.approver2, ...p.members.map((m) => m.name)].join(' ')).includes(t)
}

/** Data local de hoje em yyyy-mm-dd. */
export function todayIso(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Um to-do está atrasado quando a data já passou (hoje ainda não conta). */
export const isLate = (due: string, today = todayIso()) => !!due && due < today
