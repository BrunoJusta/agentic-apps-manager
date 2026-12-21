/*
  Mockups da secção Projetos e da nova navegação (Sogrape Projects Hub).
  Não entram no build: servem só para aprovar o desenho antes do desenvolvimento.
  Usam os estilos e componentes reais da app e os dados da folha "Projects 2026".
*/
import './design.css'
import { StrictMode, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import clsx from 'clsx'
import {
  ArrowSquareOut,
  CalendarBlank,
  CaretDown,
  ChatCircle,
  CheckCircle,
  Circle,
  DotsThree,
  FileXls,
  Kanban,
  LinkSimple,
  ListChecks,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Briefcase,
  LockKey,
  Rows,
  Table,
  TrendUp,
  Users,
  X,
} from '@phosphor-icons/react'
import { Avatar, Badge, Button, Dot, Field, IconButton, Input, Kbd, Panel, Select, Textarea } from '../src/components/ui'
import { BrandMark } from '../src/components/Layout'
import raw from './projects.json'

/* ---------- Dados ---------- */

type Health = 'Not Started' | 'On-Track' | 'Delayed' | 'At Risk' | 'On hold' | 'Hypercare' | 'Completed'

/** Estados do Excel, pela ordem do pipeline. Cores da paleta da app, próximas das do Excel. */
const HEALTH: { key: Health; c: string }[] = [
  { key: 'Not Started', c: '#8E91AB' },
  { key: 'On-Track', c: '#39C2EF' },
  { key: 'Delayed', c: '#F08A4B' },
  { key: 'At Risk', c: '#E5484D' },
  { key: 'On hold', c: '#E06FB6' },
  { key: 'Hypercare', c: '#A27BF0' },
  { key: 'Completed', c: '#2FBF8F' },
]
const healthColor = (h: Health) => HEALTH.find((x) => x.key === h)!.c
const TEAM_COLORS: Record<string, string> = { 'D&D': '#39C2EF', IT: '#6C7CF0', 'IT | DD': '#2DB9A5' }

interface Row {
  id: string | null
  macro: string | null
  name: string | null
  team: string | null
  approver1: string | null
  approver2: string | null
  pm: string | null
  forum: string | null
  start: string | null
  end: string | null
  pct: number | null
  status: string | null
  statusDesc: string | null
}

interface Project {
  key: number
  id: string
  macro: string
  name: string
  team: string
  pm: string
  approvers: string[]
  forum: string
  start: string
  end: string
  pct: number
  status: Health
  statusDesc: string
  updated: string
}

const UPDATED = ['há 2 dias', 'há 5 dias', 'há 1 semana', 'há 3 dias', 'ontem', 'há 2 semanas', 'hoje', 'há 4 dias']
const PROJECTS: Project[] = (raw as Row[]).map((r, i) => ({
  key: i,
  id: r.id ?? 'NEW',
  macro: r.macro ?? '',
  name: r.name ?? r.macro ?? '',
  team: r.team ?? '',
  pm: r.pm ?? '',
  approvers: [r.approver1, r.approver2].filter((a, j, all): a is string => !!a && all.indexOf(a) === j),
  forum: (r.forum ?? '?').trim(),
  start: r.start ?? '',
  end: r.end ?? '',
  pct: Math.round((r.pct ?? 0) * 100),
  status: (HEALTH.some((h) => h.key === (r.status ?? '').trim()) ? (r.status ?? '').trim() : 'Not Started') as Health,
  statusDesc: r.statusDesc ?? '',
  updated: UPDATED[i % UPDATED.length],
}))
const HERO = PROJECTS.find((p) => p.name === 'AI Order Processing SV')!

const fmtDate = (iso: string) => (iso ? new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '') : '')
const ORDER = (h: Health) => HEALTH.findIndex((x) => x.key === h)

/* ---------- Peças ---------- */

function HealthLabel({ h, className }: { h: Health; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-2 whitespace-nowrap', className)}>
      <Dot color={healthColor(h)} />
      {h}
    </span>
  )
}

/** Execução: número mono e uma barra curta, na cor do estado. */
function Progress({ pct, h, wide }: { pct: number; h: Health; wide?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label={`${pct}% de execução`}>
      <span aria-hidden className={clsx('relative h-1.5 overflow-hidden rounded-full bg-surface-3', wide ? 'w-full' : 'w-16')}>
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: healthColor(h) }} />
      </span>
      <span className="w-9 text-right font-mono text-[12.5px] text-ink tabular">{pct}%</span>
    </span>
  )
}

function TeamTag({ team }: { team: string }) {
  return team ? <Badge color={TEAM_COLORS[team]}>{team}</Badge> : null
}

/* ---------- Cabeçalho com as duas secções ---------- */

function SectionTab({ active, icon, children }: { active?: boolean; icon: ReactNode; children: ReactNode }) {
  return (
    <a
      href="#"
      onClick={(e) => e.preventDefault()}
      className={clsx(
        'relative flex h-full shrink-0 items-center gap-1.5 px-3 font-display text-[13.5px] font-medium transition-colors duration-150',
        active ? 'text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-accent' : 'text-ink-subtle hover:text-ink',
      )}
    >
      <span aria-hidden className="flex">
        {icon}
      </span>
      {children}
    </a>
  )
}

function Header({ section, tab }: { section: 'projetos' | 'hub'; tab: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-hairline backdrop-blur-[10px]" style={{ background: 'color-mix(in srgb, var(--canvas) 88%, transparent)' }}>
      <div className="flex h-[60px] items-center gap-4" style={{ paddingInline: 'var(--gutter)' }}>
        <a href="#" className="flex shrink-0 items-center gap-2.5 rounded-lg">
          <BrandMark />
          <span className="font-display text-[15px] font-semibold tracking-[-0.02em] text-ink">Sogrape Projects Hub</span>
        </a>
        <div role="radiogroup" aria-label="Secção" className="seg ml-1">
          <button type="button" role="radio" aria-checked={section === 'projetos'}>
            Projetos
          </button>
          <button type="button" role="radio" aria-checked={section === 'hub'}>
            Agentic Hub
          </button>
        </div>
        <nav aria-label="Principal" className="flex h-full items-stretch">
          {section === 'projetos' ? (
            <>
              <SectionTab active={tab === 'projetos'} icon={<Rows size={15} />}>
                Todos os projetos
              </SectionTab>
              <SectionTab active={tab === 'meus'} icon={<ListChecks size={15} />}>
                Os meus to-dos
                <span className="count ml-1">5</span>
              </SectionTab>
            </>
          ) : (
            <>
              <SectionTab active icon={<Kanban size={15} />}>
                Lifecycle
              </SectionTab>
              <SectionTab icon={<Briefcase size={15} />}>Portfolio</SectionTab>
              <SectionTab icon={<LockKey size={15} />}>Vault</SectionTab>
            </>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="flex h-[34px] w-56 items-center gap-2 rounded-full bg-surface-1 px-3 text-[13px] text-ink-subtle shadow-ring">
            <MagnifyingGlass size={14} aria-hidden />
            <span className="flex-1 text-left font-sans">Procurar…</span>
            <Kbd>Ctrl K</Kbd>
          </button>
          <IconButton label="Access Control" ring>
            <Users size={16} aria-hidden />
          </IconButton>
          <Avatar name="Bruno Justa" className="size-[30px] text-[11px]" />
        </div>
      </div>
    </header>
  )
}

function Page({ section = 'projetos', tab = 'projetos', children }: { section?: 'projetos' | 'hub'; tab?: string; children: ReactNode }) {
  return (
    <div className="min-h-[100dvh] bg-canvas">
      <Header section={section} tab={tab} />
      <main className="pb-16" style={{ paddingInline: 'var(--gutter)' }}>
        {children}
      </main>
    </div>
  )
}

function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-x-4 gap-y-3 pt-10 pb-6">
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[32px] leading-10 font-semibold tracking-[-0.03em] text-ink">{title}</h1>
        {description ? <p className="mt-1.5 max-w-[70ch] text-sm text-ink-subtle">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

/* ---------- Saúde do portfólio: a barra que também filtra ---------- */

function HealthStrip({ projects, active }: { projects: Project[]; active?: Health }) {
  const counts = HEALTH.map((h) => ({ ...h, n: projects.filter((p) => p.status === h.key).length }))
  const total = projects.length
  return (
    <Panel className="px-5 pt-4 pb-3.5">
      <div className="flex items-baseline gap-3">
        <p className="font-display text-[14px] font-semibold text-ink">Estado do portfólio</p>
        <p className="text-[12.5px] text-ink-subtle">
          <span className="font-mono text-ink tabular">{total}</span> projetos, dados a 21 dez 2026
        </p>
      </div>
      <div aria-hidden className="mt-3 flex h-2.5 gap-[3px] overflow-hidden rounded-full">
        {counts
          .filter((c) => c.n)
          .map((c) => (
            <span key={c.key} style={{ flexGrow: c.n, background: c.c, opacity: active && active !== c.key ? 0.25 : 1 }} />
          ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {counts.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={active === c.key}
            className={clsx(
              'inline-flex h-[30px] items-center gap-2 rounded-full px-2.5 font-display text-[13px] font-medium transition-colors',
              active === c.key ? 'bg-accent-soft text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]' : 'text-ink-muted hover:bg-sel',
              !c.n && 'opacity-55',
            )}
          >
            <Dot color={c.c} />
            {c.key}
            <span className="font-mono text-[12px] text-ink-subtle tabular">{c.n}</span>
          </button>
        ))}
      </div>
    </Panel>
  )
}

function Filters({ mode, team = 'Todas' }: { mode: 'tabela' | 'kanban'; team?: string }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <div className="relative w-64">
        <MagnifyingGlass size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-tertiary" />
        <Input placeholder="Filtrar projetos" className="pl-8" />
      </div>
      <div role="radiogroup" aria-label="Equipa" className="seg">
        <button type="button" role="radio" aria-checked={team === 'Todas'}>
          Todas <span className="sc">107</span>
        </button>
        <button type="button" role="radio" aria-checked={team === 'D&D'}>
          D&amp;D <span className="sc">37</span>
        </button>
        <button type="button" role="radio" aria-checked={false}>
          IT <span className="sc">69</span>
        </button>
      </div>
      <Button size="md" variant="secondary">
        Agrupar por macro projeto
        <CaretDown size={12} aria-hidden />
      </Button>
      <Button size="md" variant="ghost">
        Só os meus
      </Button>
      <div className="ml-auto" />
      <div role="radiogroup" aria-label="Vista" className="seg">
        <button type="button" role="radio" aria-checked={mode === 'tabela'}>
          <Table size={14} aria-hidden /> Tabela
        </button>
        <button type="button" role="radio" aria-checked={mode === 'kanban'}>
          <Kanban size={14} aria-hidden /> Kanban
        </button>
      </div>
    </div>
  )
}

const listActions = (
  <>
    <Button variant="secondary">
      <FileXls size={16} aria-hidden />
      Exportar Excel
    </Button>
    <Button variant="primary">
      <Plus size={15} weight="bold" aria-hidden />
      Novo projeto
    </Button>
  </>
)

/* ---------- 1. Tabela ---------- */

function TableScreen() {
  const rows = useMemo(() => [...PROJECTS].sort((a, b) => ORDER(a.status) - ORDER(b.status) || a.end.localeCompare(b.end)).filter((p) => p.status !== 'Completed'), [])
  // Agrupado por macro projeto, como no Excel.
  const groups = useMemo(() => {
    const m = new Map<string, Project[]>()
    for (const p of rows) m.set(p.macro, [...(m.get(p.macro) ?? []), p])
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 6)
  }, [rows])
  return (
    <Page>
      <PageHeader title="Projetos" description="Todos os projetos de D&D e IT. Toda a gente vê tudo; só os membros de cada projeto o editam." actions={listActions} />
      <HealthStrip projects={PROJECTS} />
      <Filters mode="tabela" />
      <div className="scroll-x mt-4 overflow-x-auto rounded-card bg-surface-1 shadow-e2">
        <table className="w-full min-w-[1080px] text-[13px]">
          <thead className="bg-surface-2 text-[12px]">
            <tr className="[&>th]:px-3.5 [&>th]:py-2.5 [&>th]:text-left [&>th]:font-display [&>th]:font-medium [&>th]:text-ink-subtle">
              <th className="!pl-4">Id</th>
              <th>Projeto</th>
              <th>Equipa</th>
              <th>Project Manager</th>
              <th>Fim estimado</th>
              <th>Execução</th>
              <th>Estado</th>
              <th className="!pr-4">Status description</th>
            </tr>
          </thead>
          {groups.map(([macro, ps]) => (
            <tbody key={macro} className="[&>tr]:border-t [&>tr]:border-hairline">
              <tr className="bg-canvas">
                <th colSpan={8} scope="rowgroup" className="py-2 pr-4 pl-4 text-left">
                  <span className="font-display text-[13px] font-semibold text-ink">{macro}</span>
                  <span className="count ml-2">{ps.length}</span>
                </th>
              </tr>
              {ps.map((p) => (
                <tr key={p.key} className="transition-colors duration-150 hover:bg-surface-2">
                  <td className="py-[11px] pr-3.5 pl-4 font-mono text-[12px] whitespace-nowrap text-ink-subtle">{p.id === 'NEW' ? <span className="tg new mn">NEW</span> : p.id}</td>
                  <td className="max-w-72 px-3.5 py-[11px]">
                    <a href="#ficha" className="block truncate font-display font-semibold text-ink hover:underline">
                      {p.name}
                    </a>
                  </td>
                  <td className="px-3.5 py-[11px]">
                    <TeamTag team={p.team} />
                  </td>
                  <td className="px-3.5 py-[11px] whitespace-nowrap text-ink-muted">
                    <span className="inline-flex items-center gap-2">
                      <Avatar name={p.pm} />
                      {p.pm || <span className="text-ink-tertiary">Por definir</span>}
                    </span>
                  </td>
                  <td className="px-3.5 py-[11px] font-mono text-[12.5px] whitespace-nowrap text-ink-muted tabular">{fmtDate(p.end)}</td>
                  <td className="px-3.5 py-[11px]">
                    <Progress pct={p.pct} h={p.status} />
                  </td>
                  <td className="px-3.5 py-[11px] text-ink-muted">
                    <HealthLabel h={p.status} />
                  </td>
                  <td className="max-w-64 py-[11px] pr-4 pl-3.5">
                    <span className="block truncate text-ink-subtle" title={p.statusDesc}>
                      {p.statusDesc || <span className="text-ink-tertiary">Sem descrição</span>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="mt-3 text-[12.5px] text-ink-subtle">Os 29 projetos Completed estão escondidos. Para os ver, carrega em Completed na barra de estado.</p>
    </Page>
  )
}

/* ---------- 2. Kanban ---------- */

function ProjectCard({ p }: { p: Project }) {
  return (
    <a href="#ficha" className="card interactive" style={{ ['--c' as string]: healthColor(p.status) }}>
      <div className="cbody !gap-2.5 !p-3.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11.5px] text-ink-subtle">{p.id}</span>
          
        </div>
        <div>
          <h3 className="!text-[14.5px]">{p.name}</h3>
          {p.macro !== p.name ? <p className="mt-0.5 truncate text-[12px] text-ink-subtle">{p.macro}</p> : null}
        </div>
        <Progress pct={p.pct} h={p.status} wide />
      </div>
      <div className="cfoot !py-2.5">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-muted">
          <Avatar name={p.pm} className="size-5 text-[9px]" />
          <span className="truncate">{p.pm}</span>
        </span>
        <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11.5px] text-ink-subtle tabular">
          <CalendarBlank size={12} aria-hidden />
          {fmtDate(p.end)}
        </span>
      </div>
    </a>
  )
}

function KanbanScreen() {
  const cols = HEALTH.filter((h) => h.key !== 'Completed')
  return (
    <Page>
      <PageHeader title="Projetos" description="Todos os projetos de D&D e IT. Toda a gente vê tudo; só os membros de cada projeto o editam." actions={listActions} />
      <HealthStrip projects={PROJECTS} />
      <Filters mode="kanban" team="D&D" />
      <div className="scroll-x -mx-2 mt-4 flex gap-3 overflow-x-auto px-2 pb-4">
        {cols.map((h) => {
          const all = PROJECTS.filter((p) => p.status === h.key && p.team === 'D&D')
          if (!all.length)
            return (
              <section key={h.key} className="flex w-[132px] shrink-0 flex-col gap-1 rounded-[16px] bg-surface-2/70 p-2.5">
                <header className="flex items-center gap-2 px-1.5 pt-1">
                  <Dot color={h.c} />
                  <h2 className="font-display text-[13.5px] font-semibold text-ink">{h.key}</h2>
                </header>
                <p className="px-1.5 text-[12.5px] text-ink-tertiary">Nenhum projeto</p>
              </section>
            )
          const ps = all.slice(0, 5)
          return (
            <section key={h.key} className="flex w-[264px] shrink-0 flex-col gap-2.5 rounded-[16px] bg-surface-2/70 p-2.5">
              <header className="flex items-center gap-2 px-1.5 pt-1">
                <Dot color={h.c} />
                <h2 className="font-display text-[13.5px] font-semibold text-ink">{h.key}</h2>
                <span className="count">{all.length}</span>
              </header>
              {ps.map((p) => (
                <ProjectCard key={p.key} p={p} />
              ))}
              {all.length > ps.length ? (
                <Button size="sm" variant="ghost" className="self-start">
                  Mais {all.length - ps.length}
                </Button>
              ) : null}
            </section>
          )
        })}
        <section className="flex w-[132px] shrink-0 flex-col items-start gap-1 rounded-[16px] bg-surface-2/70 p-2.5">
          <header className="flex items-center gap-2 px-1.5 pt-1">
            <Dot color={healthColor('Completed')} />
            <h2 className="font-display text-[13.5px] font-semibold text-ink">Completed</h2>
          </header>
          <p className="px-1.5 font-mono text-[22px] text-ink tabular">{PROJECTS.filter((p) => p.status === 'Completed' && p.team === 'D&D').length}</p>
          <Button size="sm" variant="ghost">
            Mostrar
          </Button>
        </section>
      </div>
      <p className="mt-1 text-[12.5px] text-ink-subtle">Filtro ativo: equipa D&amp;D. Arrastar um cartão para outra coluna muda o estado e abre o diálogo de atualização.</p>
    </Page>
  )
}

/* ---------- 3. Ficha do projeto ---------- */

const MEMBERS = ['Benedita Azevedo', 'Bruno Justa', 'Sérgio Silva', 'Inês Carola']

function DetailHeader({ member, tab }: { member: boolean; tab: 'geral' | 'todos' | 'mural' }) {
  const p = HERO
  return (
    <>
      <nav aria-label="Caminho" className="pt-8 text-[13px] text-ink-subtle">
        <a href="#tabela" className="hover:text-ink">
          Projetos
        </a>
        <span className="mx-1.5 text-ink-tertiary">/</span>
        <span>{p.macro}</span>
      </nav>
      <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tg mn">{p.id}</span>
            <TeamTag team={p.team} />
            <span className="tg">Acompanhado em fórum</span>
          </div>
          <h1 className="mt-2.5 font-display text-[32px] leading-10 font-semibold tracking-[-0.03em] text-ink">{p.name}</h1>
        </div>
        {member ? (
          <div className="flex items-center gap-2 pt-1">
            <Button variant="secondary">
              <PencilSimple size={15} aria-hidden />
              Editar
            </Button>
            <Button variant="primary">
              <TrendUp size={15} aria-hidden />
              Atualizar estado
            </Button>
            <IconButton label="Mais ações" ring>
              <DotsThree size={18} weight="bold" aria-hidden />
            </IconButton>
          </div>
        ) : null}
      </div>

      {/* Bloco de estado: o momento de cor da ficha. */}
      <Panel className="mt-6 overflow-hidden" style={{ ['--c' as string]: healthColor(p.status) }}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-10 gap-y-4 px-6 py-5">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="tg ar !text-[13px]">{p.status}</span>
              <span className="text-[12.5px] text-ink-subtle">Atualizado a 18 dez 2026 por Benedita Azevedo</span>
            </div>
            <p className="mt-3 max-w-[78ch] text-[14.5px] leading-relaxed text-ink">{p.statusDesc}</p>
          </div>
          <div className="flex w-56 flex-col justify-center gap-2 border-l border-hairline pl-8">
            <span className="text-[12.5px] text-ink-subtle">Execução</span>
            <span className="font-display text-[44px] leading-none font-semibold tracking-[-0.03em] text-ink tabular">
              {p.pct}
              <span className="text-[22px] text-ink-tertiary">%</span>
            </span>
            <span aria-hidden className="relative h-1.5 overflow-hidden rounded-full bg-surface-3">
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${p.pct}%`, background: 'var(--c)' }} />
            </span>
          </div>
        </div>
      </Panel>

      <div role="tablist" className="mt-6 flex h-11 items-stretch gap-1 border-b border-hairline">
        {(
          [
            ['geral', 'Visão geral', null],
            ['todos', 'To-dos', '4'],
            ['mural', 'Comentários', '5'],
          ] as const
        ).map(([k, label, n]) => (
          <a
            key={k}
            href={`#${k === 'geral' ? 'ficha' : k}`}
            role="tab"
            aria-selected={tab === k}
            className={clsx(
              'relative flex items-center gap-1.5 px-3 font-display text-[13.5px] font-medium',
              tab === k ? 'text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-accent' : 'text-ink-subtle hover:text-ink',
            )}
          >
            {label}
            {n ? <span className="count">{n}</span> : null}
          </a>
        ))}
      </div>
    </>
  )
}

function Dl({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[140px_minmax(0,1fr)] gap-x-4 gap-y-3 text-[13.5px]">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-subtle">{k}</dt>
          <dd className="text-ink">{v || <span className="text-ink-tertiary">Por definir</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

function PersonChip({ name, role }: { name: string; role?: string }) {
  return (
    <li className="flex items-center gap-2.5 py-1.5">
      <Avatar name={name} className="size-7 text-[10.5px]" />
      <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink">{name}</span>
      {role ? <span className="text-[12px] text-ink-subtle">{role}</span> : null}
    </li>
  )
}

function OverviewScreen({ member }: { member: boolean }) {
  const p = HERO
  return (
    <Page>
      <DetailHeader member={member} tab="geral" />
      {!member ? (
        <p className="notice mt-5 text-[13.5px]">Não és membro deste projeto. Podes ver tudo e comentar. Para editar, pede à Benedita Azevedo (PM) para te juntar à equipa.</p>
      ) : null}
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_340px] gap-6">
        <div className="flex flex-col gap-6">
          <Panel className="px-6 py-5">
            <h2 className="font-display text-[15px] font-semibold text-ink">Descrição</h2>
            <p className="mt-2 max-w-[75ch] text-[14px] leading-relaxed text-ink-muted">
              Ler as encomendas que chegam por email à equipa de Sales e criá-las no SAP sem intervenção manual. Fase SV: leitura do SAP em produção e escrita de encomendas em ambiente de testes.
            </p>
            <h2 className="mt-5 font-display text-[15px] font-semibold text-ink">Deliverables</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] text-ink-muted marker:text-ink-tertiary">
              <li>Integração de leitura com o SAP</li>
              <li>Integração de escrita de encomendas</li>
              <li>Painel de validação para a equipa de Customer Service</li>
            </ul>
          </Panel>
          <Panel className="px-6 py-5">
            <h2 className="font-display text-[15px] font-semibold text-ink">Planeamento</h2>
            <div className="mt-3">
              <Dl
                items={[
                  ['Início estimado', <span className="font-mono tabular">{fmtDate(p.start)}</span>],
                  ['Fim estimado', <span className="font-mono tabular">{fmtDate(p.end)}</span>],
                  ['Budget / esforço', '3 FTE durante 4 meses'],
                  ['Impacto estimado', '-60% no tempo de registo de encomendas'],
                  ['Impacto real', ''],
                ]}
              />
            </div>
          </Panel>
          <Panel className="px-6 py-5">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-[15px] font-semibold text-ink">Apps ligadas</h2>
              <span className="text-[12.5px] text-ink-subtle">no Agentic Hub</span>
            </div>
            <a href="#" className="mt-3 flex items-center gap-3 rounded-xl px-3 py-2.5 shadow-ring hover:bg-surface-2">
              <span className="flex size-9 items-center justify-center rounded-[10px] bg-ink font-display text-[13px] font-semibold text-white">OP</span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[14px] font-semibold text-ink">Order Processing Agent</span>
                <span className="block text-[12.5px] text-ink-subtle">In Development, MVP</span>
              </span>
              <ArrowSquareOut size={15} className="text-ink-tertiary" aria-hidden />
            </a>
          </Panel>
        </div>
        <aside className="flex flex-col gap-6">
          <Panel className="px-5 py-4">
            <div className="flex items-center">
              <h2 className="font-display text-[15px] font-semibold text-ink">Equipa</h2>
              {member ? (
                <Button size="sm" variant="ghost" className="ml-auto -mr-2">
                  <Plus size={13} aria-hidden /> Juntar
                </Button>
              ) : null}
            </div>
            <ul className="mt-2">
              <PersonChip name="Benedita Azevedo" role="PM" />
              {MEMBERS.slice(1).map((m) => (
                <PersonChip key={m} name={m} role={m === 'Bruno Justa' ? 'Edita' : undefined} />
              ))}
            </ul>
          </Panel>
          <Panel className="px-5 py-4">
            <h2 className="font-display text-[15px] font-semibold text-ink">Governação</h2>
            <div className="mt-3">
              <Dl
                items={[
                  ['Approver', p.approvers.join(', ')],
                  ['Supporter', 'Sérgio Silva'],
                  ['Consulted', 'Customer Service'],
                  ['Steering', ''],
                  ['Fórum', 'Sim'],
                ]}
              />
            </div>
            <p className="mt-3 text-[12px] text-ink-subtle">Estes papéis são texto livre, como no Excel. Não dão acesso a nada.</p>
          </Panel>
          <Panel className="px-5 py-4">
            <div className="flex items-center">
              <h2 className="font-display text-[15px] font-semibold text-ink">Próximos to-dos</h2>
              <a href="#todos" className="ml-auto text-[12.5px] text-ink-subtle hover:text-ink">
                Ver os 4
              </a>
            </div>
            <ul className="mt-2">
              {TODOS.filter((t) => !t.done)
                .slice(0, 3)
                .map((t) => (
                  <li key={t.text} className="flex items-start gap-2.5 py-1.5 text-[13.5px]">
                    <Circle size={16} className="mt-0.5 shrink-0 text-ink-tertiary" aria-hidden />
                    <span className="min-w-0 flex-1 text-ink">{t.text}</span>
                    <span className={clsx('shrink-0 font-mono text-[11.5px] tabular', t.late ? 'text-danger' : 'text-ink-subtle')}>{t.due}</span>
                  </li>
                ))}
            </ul>
          </Panel>
        </aside>
      </div>
    </Page>
  )
}

/* ---------- 4. To-dos do projeto ---------- */

const TODOS = [
  { text: 'Pedir à equipa de SAP datas para a integração de escrita', who: 'Benedita Azevedo', due: '15 dez', late: true, done: false },
  { text: 'Corrigir o mapeamento de moradas de entrega com vários armazéns', who: 'Bruno Justa', due: '23 dez', late: false, done: false },
  { text: 'Preparar a demo para o fórum de janeiro', who: 'Benedita Azevedo', due: '9 jan', late: false, done: false },
  { text: 'Rever com Customer Service os casos rejeitados em novembro', who: '', due: '', late: false, done: false },
  { text: 'Validar acessos da Evaton ao ambiente de testes', who: 'Sérgio Silva', due: '28 nov', late: false, done: true },
  { text: 'Fechar a lista de campos obrigatórios da encomenda', who: 'Bruno Justa', due: '14 nov', late: false, done: true },
]

function TodoRow({ t, project }: { t: (typeof TODOS)[number]; project?: string }) {
  return (
    <li className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2">
      <button type="button" aria-label={t.done ? 'Marcar por fazer' : 'Marcar feito'} className="flex shrink-0 text-ink-tertiary hover:text-ink">
        {t.done ? <CheckCircle size={20} weight="fill" className="text-success" /> : <Circle size={20} />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={clsx('text-[14px]', t.done ? 'text-ink-subtle line-through decoration-ink-tertiary' : 'text-ink')}>{t.text}</p>
        {project ? <p className="mt-0.5 truncate text-[12.5px] text-ink-subtle">{project}</p> : null}
      </div>
      {t.who ? (
        <span className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-ink-muted">
          <Avatar name={t.who} className="size-5 text-[9px]" />
          {t.who.split(' ')[0]}
        </span>
      ) : (
        <span className="shrink-0 text-[12.5px] text-ink-tertiary">Sem responsável</span>
      )}
      <span className={clsx('w-16 shrink-0 text-right font-mono text-[12px] tabular', t.late && !t.done ? 'text-danger' : 'text-ink-subtle')}>{t.due || ' '}</span>
    </li>
  )
}

function TodosScreen() {
  return (
    <Page>
      <DetailHeader member tab="todos" />
      <div className="mt-6 max-w-[880px]">
        <Panel>
          <div className="flex items-center gap-2 border-b border-hairline px-5 py-3">
            <Plus size={16} className="text-ink-tertiary" aria-hidden />
            <input placeholder="Novo to-do" className="min-w-0 flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-tertiary focus:outline-none" />
            <Button size="sm" variant="ghost">
              <Users size={14} aria-hidden /> Responsável
            </Button>
            <Button size="sm" variant="ghost">
              <CalendarBlank size={14} aria-hidden /> Data
            </Button>
          </div>
          <p className="px-5 pt-3.5 pb-1 font-display text-[13px] font-semibold text-ink-subtle">
            Por fazer <span className="count ml-1">4</span>
          </p>
          <ul>
            {TODOS.filter((t) => !t.done).map((t) => (
              <TodoRow key={t.text} t={t} />
            ))}
          </ul>
          <button type="button" className="flex w-full items-center gap-1.5 border-t border-hairline px-5 py-3 text-left font-display text-[13px] font-semibold text-ink-subtle hover:text-ink">
            <CaretDown size={12} aria-hidden /> Feitos <span className="count ml-1">2</span>
          </button>
          <ul className="pb-2">
            {TODOS.filter((t) => t.done).map((t) => (
              <TodoRow key={t.text} t={t} />
            ))}
          </ul>
        </Panel>
        <p className="mt-3 text-[12.5px] text-ink-subtle">Os membros do projeto criam e fecham to-dos. Quem não é membro vê a lista, mas não a muda.</p>
      </div>
    </Page>
  )
}

/* ---------- 5. Comentários (com o histórico do estado) ---------- */

type Entry =
  | { kind: 'comment'; who: string; when: string; text: string }
  | { kind: 'status'; who: string; when: string; from: Health; to: Health; pctFrom: number; pctTo: number; desc?: string }

const MURAL: Entry[] = [
  { kind: 'comment', who: 'Sérgio Silva', when: 'há 2 horas', text: 'A equipa de SAP confirmou que só consegue começar a escrita depois do fecho de ano. Proponho apontarmos para a segunda semana de janeiro.' },
  { kind: 'status', who: 'Benedita Azevedo', when: '18 dez', from: 'Delayed', to: 'On-Track', pctFrom: 90, pctTo: 97, desc: 'Leitura do SAP em fase final, com correções a alguns temas identificados.' },
  { kind: 'comment', who: 'Bruno Justa', when: '12 dez', text: 'Os casos com vários armazéns de entrega estão a falhar no mapeamento. Abri um to-do para isto.' },
  { kind: 'status', who: 'Benedita Azevedo', when: '2 dez', from: 'On-Track', to: 'Delayed', pctFrom: 90, pctTo: 90, desc: 'A aguardar disponibilidade da equipa de SAP para a integração de escrita.' },
  { kind: 'comment', who: 'Luís Martins', when: '28 nov', text: 'Obrigado pela demo de ontem. Conseguimos ter isto também para Espanha no próximo ano?' },
]

function MuralScreen({ member }: { member: boolean }) {
  return (
    <Page>
      <DetailHeader member={member} tab="mural" />
      <div className="mt-6 max-w-[760px]">
        <Panel className="p-4">
          <div className="flex gap-3">
            <Avatar name="Bruno Justa" className="size-8 text-[11px]" />
            <div className="min-w-0 flex-1">
              <Textarea placeholder="Escrever um comentário" className="min-h-20" />
              <div className="mt-2 flex items-center justify-end gap-2">
                <span className="mr-auto text-[12px] text-ink-subtle">Visível para toda a gente com acesso à app</span>
                <Button variant="primary" size="sm">
                  Publicar
                </Button>
              </div>
            </div>
          </div>
        </Panel>
        <ol className="mt-6 flex flex-col">
          {MURAL.map((e, i) => (
            <li key={i} className="relative flex gap-3 pb-6 last:pb-0">
              {i < MURAL.length - 1 ? <span aria-hidden className="absolute top-9 bottom-0 left-4 w-px bg-hairline" /> : null}
              {e.kind === 'comment' ? (
                <>
                  <Avatar name={e.who} className="relative size-8 text-[11px]" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px]">
                      <span className="font-display font-semibold text-ink">{e.who}</span>
                      <span className="ml-2 text-ink-subtle">{e.when}</span>
                    </p>
                    <div className="mt-1.5 rounded-xl bg-surface-1 px-4 py-3 text-[14px] leading-relaxed text-ink shadow-e2">{e.text}</div>
                  </div>
                </>
              ) : (
                <>
                  <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-canvas">
                    <span className="flex size-6 items-center justify-center rounded-full bg-surface-2 shadow-ring">
                      <TrendUp size={13} className="text-ink-subtle" aria-hidden />
                    </span>
                  </span>
                  <div className="min-w-0 flex-1 pt-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-muted">
                      <span className="font-display font-semibold text-ink">{e.who}</span>
                      atualizou o estado
                      <span className="inline-flex items-center gap-1.5 text-ink">
                        <HealthLabel h={e.from} className="text-ink-subtle" />
                        <span className="text-ink-tertiary">para</span>
                        <HealthLabel h={e.to} />
                      </span>
                      {e.pctFrom !== e.pctTo ? (
                        <span className="font-mono text-[12px] tabular">
                          {e.pctFrom}% <span className="text-ink-tertiary">para</span> {e.pctTo}%
                        </span>
                      ) : null}
                      <span className="text-ink-subtle">{e.when}</span>
                    </p>
                    {e.desc ? <p className="mt-1.5 border-l-2 border-hairline-strong pl-3 text-[13.5px] text-ink-muted">{e.desc}</p> : null}
                  </div>
                </>
              )}
            </li>
          ))}
        </ol>
      </div>
    </Page>
  )
}

/* ---------- 6. Atualizar estado ---------- */

function UpdateScreen() {
  const [pct, setPct] = useState(97)
  return (
    <div className="relative">
      <OverviewScreen member />
      <div className="fixed inset-0 z-40 flex items-center justify-center" style={{ background: 'var(--scrim)' }}>
        <div role="dialog" aria-labelledby="upd" className="w-[560px] overflow-hidden rounded-modal bg-surface-1 shadow-panel">
          <div className="flex items-start gap-3 border-b border-hairline px-5 py-[18px]">
            <div className="min-w-0 flex-1">
              <h2 id="upd" className="font-display text-lg font-semibold tracking-[-0.02em] text-ink">
                Atualizar estado
              </h2>
              <p className="mt-1 text-sm text-ink-subtle">{HERO.name}</p>
            </div>
            <IconButton label="Fechar">
              <X size={16} aria-hidden />
            </IconButton>
          </div>
          <div className="flex flex-col gap-5 px-5 py-[18px]">
            <fieldset>
              <legend className="mb-2 font-display text-[13.5px] font-medium text-ink">Estado</legend>
              <div className="flex flex-wrap gap-1.5">
                {HEALTH.map((h) => (
                  <button
                    key={h.key}
                    type="button"
                    aria-pressed={h.key === 'On-Track'}
                    className={clsx(
                      'inline-flex h-[32px] items-center gap-2 rounded-full px-3 font-display text-[13px] font-medium',
                      h.key === 'On-Track' ? 'bg-accent-soft text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]' : 'text-ink-muted shadow-ring hover:bg-surface-2',
                    )}
                  >
                    <Dot color={h.c} />
                    {h.key}
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <div className="mb-2 flex items-baseline">
                <label htmlFor="pct" className="font-display text-[13.5px] font-medium text-ink">
                  % de execução
                </label>
                <span className="ml-2 text-[12.5px] text-ink-subtle">antes 90%</span>
                <span className="ml-auto font-mono text-[20px] text-ink tabular">{pct}%</span>
              </div>
              <input id="pct" type="range" min={0} max={100} step={5} value={pct} onChange={(e) => setPct(+e.target.value)} className="w-full" />
            </div>
            <Field label="Status description" htmlFor="sd" hint="Vai para a coluna STATUS DESCRIPTION do Excel e fica no histórico dos comentários.">
              <Textarea id="sd" defaultValue={HERO.statusDesc} className="min-h-28" />
            </Field>
          </div>
          <div className="flex items-center justify-end gap-2 border-t border-hairline px-5 py-3.5">
            <Button variant="ghost">Cancelar</Button>
            <Button variant="primary">Guardar</Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ---------- 7. Os meus to-dos ---------- */

function MyTodosScreen() {
  const groups: { p: string; h: Health; items: (typeof TODOS)[number][] }[] = [
    { p: 'AI Order Processing SV', h: 'On-Track', items: [TODOS[1]] },
    {
      p: 'Quadrupede nas visitas periódicas de Higiene & Segurança',
      h: 'On-Track',
      items: [
        { text: 'Confirmar data da demonstração com a equipa de SST', who: 'Bruno Justa', due: '19 dez', late: true, done: false },
        { text: 'Pedir orçamento do segundo robô ao fornecedor', who: 'Bruno Justa', due: '8 jan', late: false, done: false },
      ],
    },
    {
      p: 'Workflow de recrutamento',
      h: 'Not Started',
      items: [
        { text: 'Mapear o processo atual com a Mariana', who: 'Bruno Justa', due: '6 jan', late: false, done: false },
        { text: 'Levantar requisitos de RGPD para dados de candidatos', who: 'Bruno Justa', due: '', late: false, done: false },
      ],
    },
  ]
  return (
    <Page tab="meus">
      <PageHeader title="Os meus to-dos" description="Tudo o que está atribuído a ti, em todos os projetos." />
      <div className="flex items-center gap-2">
        <div role="radiogroup" aria-label="Estado" className="seg">
          <button type="button" role="radio" aria-checked>
            Por fazer <span className="sc">5</span>
          </button>
          <button type="button" role="radio" aria-checked={false}>
            Feitos <span className="sc">12</span>
          </button>
        </div>
        <span className="ml-2 text-[13px] text-danger">1 atrasado</span>
      </div>
      <div className="mt-5 flex max-w-[880px] flex-col gap-4">
        {groups.map((g) => (
          <Panel key={g.p}>
            <a href="#ficha" className="flex items-center gap-2.5 border-b border-hairline px-5 py-3 hover:bg-surface-2">
              <Dot color={healthColor(g.h)} />
              <span className="min-w-0 flex-1 truncate font-display text-[14px] font-semibold text-ink">{g.p}</span>
              <LinkSimple size={14} className="text-ink-tertiary" aria-hidden />
            </a>
            <ul className="py-1">
              {g.items.map((t) => (
                <TodoRow key={t.text} t={t} />
              ))}
            </ul>
          </Panel>
        ))}
      </div>
    </Page>
  )
}

/* ---------- 8. Novo projeto ---------- */

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[240px_minmax(0,1fr)] gap-8 border-t border-hairline py-7 first:border-t-0 first:pt-0">
      <div>
        <h2 className="font-display text-[15px] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-1 text-[13px] text-ink-subtle">{description}</p> : null}
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-4">{children}</div>
    </section>
  )
}

function FormScreen() {
  return (
    <Page>
      <PageHeader
        title="Novo projeto"
        description="Os campos seguem as colunas do Excel. Só o nome, a equipa e o PM são obrigatórios."
        actions={
          <>
            <Button variant="ghost">Cancelar</Button>
            <Button variant="primary">Criar projeto</Button>
          </>
        }
      />
      <Panel className="px-8 py-8">
        <Section title="Identificação">
          <Field label="Id Projeto" htmlFor="f-id" hint="Fica NEW até ter o código FD.">
            <Input id="f-id" defaultValue="NEW" className="font-mono" />
          </Field>
          <Field label="Equipa" htmlFor="f-team" required>
            <Select id="f-team" defaultValue="D&D">
              <option>D&amp;D</option>
              <option>IT</option>
              <option>IT | DD</option>
            </Select>
          </Field>
          <Field label="Macro projeto" htmlFor="f-macro" hint="Escolhe um que já existe ou escreve um novo.">
            <Input id="f-macro" defaultValue="Quadrupedes" />
          </Field>
          <Field label="Projeto" htmlFor="f-name" required>
            <Input id="f-name" placeholder="Nome do projeto" />
          </Field>
          <div className="col-span-2">
            <Field label="Description" htmlFor="f-desc">
              <Textarea id="f-desc" />
            </Field>
          </div>
          <div className="col-span-2">
            <Field label="Deliverables" htmlFor="f-del" hint="Uma linha por entregável.">
              <Textarea id="f-del" className="min-h-20" />
            </Field>
          </div>
        </Section>
        <Section title="Pessoas" description="Os membros podem editar. Os outros papéis são só informação, como no Excel.">
          <Field label="Project Manager" htmlFor="f-pm" required hint="Da lista de utilizadores. Passa a membro.">
            <Input id="f-pm" defaultValue="Bruno Justa" />
          </Field>
          <Field label="Membros" htmlFor="f-mem">
            <div className="flex min-h-[38px] flex-wrap items-center gap-1.5 rounded-lg border border-hairline bg-surface-1 px-2 py-1.5">
              {['Inês Carola', 'Joana Domingues'].map((m) => (
                <span key={m} className="tg !py-1 !pr-1.5">
                  {m}
                  <X size={11} aria-hidden />
                </span>
              ))}
              <input id="f-mem" placeholder="Juntar" className="min-w-16 flex-1 bg-transparent text-sm focus:outline-none" />
            </div>
          </Field>
          <Field label="Approver" htmlFor="f-ap1">
            <Input id="f-ap1" defaultValue="Joana Domingues" />
          </Field>
          <Field label="Approver (2.º)" htmlFor="f-ap2">
            <Input id="f-ap2" />
          </Field>
          <Field label="Supporter" htmlFor="f-sup">
            <Input id="f-sup" />
          </Field>
          <Field label="Consulted" htmlFor="f-con">
            <Input id="f-con" />
          </Field>
          <Field label="Steering" htmlFor="f-ste">
            <Input id="f-ste" />
          </Field>
          <Field label="Acompanhamento em fórum" htmlFor="f-for">
            <div role="radiogroup" className="seg w-fit">
              <button type="button" role="radio" aria-checked>
                Sim
              </button>
              <button type="button" role="radio" aria-checked={false}>
                Não
              </button>
              <button type="button" role="radio" aria-checked={false}>
                ?
              </button>
            </div>
          </Field>
        </Section>
        <Section title="Planeamento e impacto">
          <Field label="Data de início estimada" htmlFor="f-s">
            <Input id="f-s" type="date" defaultValue="2027-01-11" />
          </Field>
          <Field label="Data de fim estimada" htmlFor="f-e">
            <Input id="f-e" type="date" defaultValue="2027-04-30" />
          </Field>
          <Field label="Budget / estimativa de esforço" htmlFor="f-b">
            <Input id="f-b" />
          </Field>
          <Field label="Impacto estimado" htmlFor="f-ie">
            <Input id="f-ie" />
          </Field>
          <Field label="Impacto real" htmlFor="f-ir">
            <Input id="f-ir" />
          </Field>
          <Field label="Apps ligadas" htmlFor="f-apps" hint="Apps do Agentic Hub que nasceram deste projeto.">
            <Input id="f-apps" placeholder="Procurar app" />
          </Field>
        </Section>
        <p className="text-[12.5px] text-ink-subtle">O estado começa em Not Started com 0%. Muda-se depois em Atualizar estado.</p>
      </Panel>
    </Page>
  )
}

/* ---------- 9. Cabeçalho do Agentic Hub ---------- */

function HubScreen() {
  return (
    <Page section="hub">
      <PageHeader title="Lifecycle Management" description="O Agentic Hub fica igual: só ganha o seletor de secção no cabeçalho." />
    </Page>
  )
}

/* ---------- Router por hash ---------- */

const SCREENS: Record<string, () => ReactNode> = {
  tabela: () => <TableScreen />,
  kanban: () => <KanbanScreen />,
  ficha: () => <OverviewScreen member />,
  'ficha-viewer': () => <OverviewScreen member={false} />,
  todos: () => <TodosScreen />,
  mural: () => <MuralScreen member />,
  estado: () => <UpdateScreen />,
  meus: () => <MyTodosScreen />,
  form: () => <FormScreen />,
  hub: () => <HubScreen />,
}

const SCREEN_LABELS: Record<string, string> = {
  tabela: 'Tabela',
  kanban: 'Kanban',
  ficha: 'Ficha',
  'ficha-viewer': 'Ficha (não membro)',
  todos: 'To-dos',
  mural: 'Comentários',
  estado: 'Atualizar estado',
  meus: 'Os meus to-dos',
  form: 'Novo projeto',
  hub: 'Agentic Hub',
}

function Mockups() {
  const [hash, setHash] = useState(() => location.hash.slice(1) || 'tabela')
  useEffect(() => {
    const on = () => setHash(location.hash.slice(1) || 'tabela')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const current = SCREENS[hash] ? hash : 'tabela'
  return (
    <>
      {SCREENS[current]()}
      <nav aria-label="Ecrãs do mockup" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-1 rounded-full bg-ink p-1 shadow-panel">
        {Object.keys(SCREENS).map((k) => (
          <a
            key={k}
            href={`#${k}`}
            onClick={() => window.scrollTo(0, 0)}
            aria-current={k === current ? 'page' : undefined}
            className={clsx('rounded-full px-3 py-1.5 font-display text-[12.5px] font-medium whitespace-nowrap', k === current ? 'bg-white text-ink' : 'text-white/75 hover:text-white')}
          >
            {SCREEN_LABELS[k]}
          </a>
        ))}
      </nav>
    </>
  )
}

void ChatCircle
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Mockups />
  </StrictMode>,
)
