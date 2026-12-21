import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core'
import { Flag, FileXls, FolderSimple, Funnel, Kanban, MagnifyingGlass, Plus, Rows, SquaresFour, Table, UploadSimple, User, UserCircle, UsersThree } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProjects } from '../context/ProjectsContext'
import { useToast } from '../context/ToastContext'
import { HEALTH, healthColor, healthRank, isMember, matchesProject, projectRights, TEAM_COLORS, TEAMS } from '../lib/projects'
import { FilterChip } from '../components/FiltersBar'
import { fmtDate } from '../lib/format'
import type { Health, Project, Team } from '../lib/types'
import { PageHeader } from '../components/Layout'
import { HealthLabel, HealthStrip, Progress, ProjectCardBody, ProjectCardLink, TeamTag, UpdateStatusDialog } from '../components/projects'
import { ImportProjectsDialog } from '../components/ImportProjectsDialog'
import { Avatar, Button, buttonClass, Dot, EmptyState, Segmented, Skeleton } from '../components/ui'

type View = 'tabela' | 'kanban'
type FilterKey = 'q' | 'equipa' | 'estado' | 'pm' | 'macro' | 'agrupar' | 'meus' | 'vista'
const CLEAR = { q: '', equipa: '', estado: '', pm: '', macro: '', meus: '' }

/** Filtros no URL, como no board das apps: sobrevivem a refresh e dá para partilhar o link. */
function useProjectFilters() {
  const [params, setParams] = useSearchParams()
  const f = {
    q: params.get('q') ?? '',
    team: (params.get('equipa') ?? '') as Team | '',
    health: (params.get('estado') ?? '') as Health | '',
    pm: params.get('pm') ?? '',
    macro: params.get('macro') ?? '',
    group: params.get('agrupar') !== '0',
    mine: params.get('meus') === '1',
    view: (params.get('vista') === 'kanban' ? 'kanban' : 'tabela') as View,
  }
  const set = useCallback(
    (patch: Partial<Record<FilterKey, string>>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v)
            else next.delete(k)
          }
          return next
        },
        { replace: true },
      ),
    [setParams],
  )
  return { f, set }
}

const NO_PM = '__sem_pm__'

/** Interruptor com o mesmo desenho dos FilterChip: pílula, ícone, acento quando ligado. */
function ToggleChip({ icon, label, on, onToggle }: { icon: ReactNode; label: string; on: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={clsx(
        'flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3 font-display text-[13px] font-medium transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97]',
        on ? 'bg-accent-soft text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]' : 'bg-surface-1 text-ink-muted shadow-ring hover:bg-surface-2 hover:text-ink',
      )}
    >
      <span aria-hidden className={on ? 'text-accent-text' : 'text-ink-subtle'}>
        {icon}
      </span>
      {label}
    </button>
  )
}

const byPipeline = (a: Project, b: Project) => healthRank(a.status) - healthRank(b.status) || (a.endDate || '9999').localeCompare(b.endDate || '9999') || a.name.localeCompare(b.name, 'pt')

export function ProjectsPage() {
  const { projects, loading, error } = useProjects()
  const { email, canEdit, isAdmin } = useAuth()
  const toast = useToast()
  const { f, set } = useProjectFilters()
  const [importOpen, setImportOpen] = useState(false)
  const [exporting, setExporting] = useState(false)

  // Base: pesquisa, equipa, PM, macro e "só os meus". O estado filtra por cima (a barra mostra as contagens da base).
  const base = useMemo(
    () =>
      projects.filter(
        (p) =>
          (!f.team || p.team === f.team) &&
          (!f.pm || (f.pm === NO_PM ? !p.pm.name : p.pm.name === f.pm)) &&
          (!f.macro || (p.macro || p.name) === f.macro) &&
          matchesProject(p, f.q) &&
          (!f.mine || isMember(p, email) || p.createdBy === email),
      ),
    [projects, f.team, f.pm, f.macro, f.q, f.mine, email],
  )
  const visible = useMemo(() => base.filter((p) => (f.health ? p.status === f.health : p.status !== 'Completed')).sort(byPipeline), [base, f.health])
  const hiddenCompleted = f.health ? 0 : base.filter((p) => p.status === 'Completed').length
  const pms = useMemo(() => [...new Set(projects.map((p) => p.pm.name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')), [projects])
  const macros = useMemo(() => [...new Set(projects.map((p) => p.macro).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')), [projects])
  const activeCount = [f.q, f.team, f.health, f.pm, f.macro, f.mine ? '1' : ''].filter(Boolean).length
  const filtering = activeCount > 0

  const [asOf] = useState(() => fmtDate(new Date()))

  const exportExcel = async () => {
    setExporting(true)
    try {
      const { downloadProjectsExcel } = await import('../lib/projects-xlsx')
      await downloadProjectsExcel(projects)
    } catch (e) {
      toast(`Não deu para exportar: ${(e as Error).message}`, 'error')
    } finally {
      setExporting(false)
    }
  }

  const header = (
    <PageHeader
      title="Projetos"
      description="Todos os projetos de D&D e IT. Toda a gente vê tudo; só os membros de cada projeto o editam."
      actions={
        <>
          {isAdmin ? (
            <Button variant="ghost" onClick={() => setImportOpen(true)} className="hidden sm:inline-flex">
              <UploadSimple size={15} aria-hidden />
              Importar Excel
            </Button>
          ) : null}
          <Button variant="secondary" onClick={exportExcel} loading={exporting} disabled={!projects.length}>
            <FileXls size={16} aria-hidden />
            Exportar Excel
          </Button>
          {canEdit ? (
            <Link to="/projetos/novo" className={buttonClass('primary')}>
              <Plus size={15} weight="bold" aria-hidden />
              Novo projeto
            </Link>
          ) : null}
        </>
      }
    />
  )

  if (error) {
    return (
      <>
        {header}
        <EmptyState title="Não foi possível carregar os projetos" body={error} />
      </>
    )
  }

  return (
    <>
      {header}
      {loading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[118px] w-full rounded-card" />
          <Skeleton className="h-[420px] w-full rounded-card" />
        </div>
      ) : !projects.length ? (
        <EmptyState
          title="Ainda não há projetos"
          body={isAdmin ? 'Importa a folha do ano do Excel Digital Projects Status, ou cria o primeiro projeto à mão.' : 'Quando houver projetos aparecem aqui.'}
          action={
            isAdmin ? (
              <Button variant="primary" onClick={() => setImportOpen(true)}>
                <UploadSimple size={15} aria-hidden />
                Importar Excel
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <HealthStrip projects={base} active={f.health} onPick={(h) => set({ estado: h })} asOf={asOf} />
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <MagnifyingGlass size={14} aria-hidden className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-tertiary" />
              <input
                type="search"
                value={f.q}
                onChange={(e) => set({ q: e.target.value })}
                placeholder="Filtrar projetos…"
                aria-label="Filtrar projetos por nome, código, pessoa ou descrição"
                className="h-[34px] w-full rounded-full bg-surface-1 pr-3 pl-8 text-[13px] text-ink shadow-ring transition-[box-shadow] duration-150 placeholder:text-ink-tertiary focus:shadow-[0_0_0_1px_var(--accent),0_0_0_4px_var(--accent-tint)] focus:outline-none focus-visible:outline-none"
                autoComplete="off"
              />
            </div>
            <span aria-hidden className="mx-1 hidden h-5 w-px bg-hairline-strong sm:block" />
            <FilterChip icon={<Flag size={14} />} label="Estado" value={f.health} allLabel="Todos (sem Completed)" options={HEALTH.map((h) => ({ value: h.key, label: h.key, color: h.color }))} onChange={(v) => set({ estado: v })} />
            <FilterChip icon={<UsersThree size={14} />} label="Equipa" value={f.team} options={TEAMS.filter((t) => projects.some((p) => p.team === t)).map((t) => ({ value: t, label: t, color: TEAM_COLORS[t] }))} onChange={(v) => set({ equipa: v })} />
            <FilterChip icon={<UserCircle size={14} />} label="PM" value={f.pm} allLabel="Todos" searchable options={[...pms.map((n) => ({ value: n, label: n })), { value: NO_PM, label: 'Por definir' }]} onChange={(v) => set({ pm: v })} />
            {macros.length ? <FilterChip icon={<FolderSimple size={14} />} label="Macro projeto" value={f.macro} allLabel="Todos" searchable options={macros.map((m) => ({ value: m, label: m }))} onChange={(v) => set({ macro: v })} /> : null}
            <ToggleChip icon={<User size={14} />} label="Só os meus" on={f.mine} onToggle={() => set({ meus: f.mine ? '' : '1' })} />
            {filtering ? (
              <button type="button" onClick={() => set(CLEAR)} className="flex h-[30px] shrink-0 items-center gap-1 rounded-full px-2.5 font-display text-[12.5px] font-medium whitespace-nowrap text-ink-subtle transition-colors hover:bg-sel hover:text-ink">
                <Funnel size={13} aria-hidden />
                Limpar ({activeCount})
              </button>
            ) : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="text-[13px] text-ink-subtle" aria-live="polite">
              <span className="font-mono text-ink">{visible.length}</span> {visible.length === 1 ? 'projeto' : 'projetos'}
              {hiddenCompleted ? <span className="text-ink-tertiary">, sem os {hiddenCompleted} Completed</span> : null}
            </p>
            <div className="ml-auto" />
            {f.view === 'tabela' ? <ToggleChip icon={<SquaresFour size={14} />} label="Agrupar por macro" on={f.group} onToggle={() => set({ agrupar: f.group ? '0' : '' })} /> : null}
            <Segmented<View>
              label="Vista"
              value={f.view}
              onChange={(v) => set({ vista: v === 'tabela' ? '' : v })}
              options={[
                { value: 'tabela', label: (<><Table size={14} aria-hidden /> Tabela</>) },
                { value: 'kanban', label: (<><Kanban size={14} aria-hidden /> Kanban</>) },
              ]}
            />
          </div>

          {f.view === 'tabela' ? <ProjectsTable rows={visible} group={f.group} /> : <ProjectsKanban rows={visible} showCompleted={f.health === 'Completed'} completedCount={hiddenCompleted} onShowCompleted={() => set({ estado: 'Completed' })} />}

          {!visible.length ? (
            <div className="mt-4">
              <EmptyState icon={<Rows size={22} />} title="Nenhum projeto com estes filtros" action={<Button onClick={() => set(CLEAR)}>Limpar filtros</Button>} />
            </div>
          ) : null}
          {hiddenCompleted && f.view === 'tabela' ? (
            <p className="mt-3 text-[12.5px] text-ink-subtle">
              {hiddenCompleted === 1 ? 'O projeto Completed está escondido.' : `Os ${hiddenCompleted} projetos Completed estão escondidos.`}{' '}
              <button type="button" onClick={() => set({ estado: 'Completed' })} className="underline decoration-hairline-strong underline-offset-2 hover:text-ink">
                Ver os Completed
              </button>
            </p>
          ) : null}
        </>
      )}
      <ImportProjectsDialog open={importOpen} onClose={() => setImportOpen(false)} existing={projects.length} />
    </>
  )
}

/* ---------- Tabela (como o Excel, agrupada por macro projeto) ---------- */

function ProjectsTable({ rows, group }: { rows: Project[]; group: boolean }) {
  const groups = useMemo(() => {
    if (!group) return [['', rows] as const]
    const m = new Map<string, Project[]>()
    for (const p of rows) {
      const k = p.macro || p.name
      m.set(k, [...(m.get(k) ?? []), p])
    }
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], 'pt'))
  }, [rows, group])
  if (!rows.length) return null
  return (
    <div className="scroll-x mt-4 overflow-x-auto rounded-card bg-surface-1 shadow-e2">
      <table className="w-full min-w-[1080px] text-[13px]">
        <thead className="bg-surface-2 text-[12px]">
          <tr className="[&>th]:px-3.5 [&>th]:py-2.5 [&>th]:text-left [&>th]:font-display [&>th]:font-medium [&>th]:text-ink-subtle">
            <th scope="col" className="!pl-4">
              Id
            </th>
            <th scope="col">Projeto</th>
            <th scope="col">Equipa</th>
            <th scope="col">Project Manager</th>
            <th scope="col">Fim estimado</th>
            <th scope="col">Execução</th>
            <th scope="col">Estado</th>
            <th scope="col" className="!pr-4">
              Status description
            </th>
          </tr>
        </thead>
        {groups.map(([macro, ps]) => (
          <tbody key={macro || 'all'} className="[&>tr]:border-t [&>tr]:border-hairline">
            {group ? (
              <tr className="bg-canvas">
                <th colSpan={8} scope="rowgroup" className="py-2 pr-4 pl-4 text-left">
                  <span className="font-display text-[13px] font-semibold text-ink">{macro}</span>
                  <span className="count ml-2">{ps.length}</span>
                </th>
              </tr>
            ) : null}
            {ps.map((p) => (
              <tr key={p.id} className="relative transition-colors duration-150 hover:bg-surface-2">
                <td className="py-[11px] pr-3.5 pl-4 font-mono text-[12px] whitespace-nowrap text-ink-subtle">{p.code === 'NEW' ? <span className="tg new mn">NEW</span> : p.code}</td>
                <td className="max-w-72 px-3.5 py-[11px]">
                  <Link to={`/projetos/${p.id}`} className="block truncate font-display font-semibold text-ink hover:underline" title={p.name}>
                    {p.name}
                  </Link>
                </td>
                <td className="px-3.5 py-[11px]">
                  <TeamTag team={p.team} />
                </td>
                <td className="px-3.5 py-[11px] whitespace-nowrap text-ink-muted">
                  {p.pm.name ? (
                    <span className="inline-flex items-center gap-2">
                      <Avatar name={p.pm.name} />
                      {p.pm.name}
                    </span>
                  ) : (
                    <span className="text-ink-tertiary">Por definir</span>
                  )}
                </td>
                <td className="px-3.5 py-[11px] font-mono text-[12.5px] whitespace-nowrap text-ink-muted tabular">{fmtDate(p.endDate) || <span className="text-ink-tertiary">Sem data</span>}</td>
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
  )
}

/* ---------- Kanban por estado ---------- */

const PAGE = 6

function DraggableProject({ p, can }: { p: Project; can: boolean }) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id: p.id, disabled: !can })
  const { role: _role, ...attrs } = attributes
  return (
    <div ref={setNodeRef} {...attrs} {...listeners} aria-roledescription={can ? 'cartão arrastável' : undefined} className={clsx('outline-none', isDragging && 'opacity-30')}>
      <ProjectCardLink p={p} />
    </div>
  )
}

function Column({ h, rows, can, onShowCompleted, completedCount }: { h: (typeof HEALTH)[number]; rows: Project[]; can: (p: Project) => boolean; onShowCompleted?: () => void; completedCount?: number }) {
  const { setNodeRef, isOver } = useDroppable({ id: h.key })
  const [limit, setLimit] = useState(PAGE)
  const collapsed = !rows.length
  return (
    <section
      ref={setNodeRef}
      aria-label={`${h.key}, ${rows.length} projetos`}
      className={clsx('flex shrink-0 flex-col rounded-[16px] bg-surface-2/70 p-2.5 transition-[background-color,box-shadow] duration-200', collapsed ? 'w-[132px] gap-1' : 'w-[264px] gap-2.5', isOver && 'drop-glow')}
    >
      <header className="flex items-center gap-2 px-1.5 pt-1">
        <Dot color={h.color} />
        <h2 className="truncate font-display text-[13.5px] font-semibold text-ink">{h.key}</h2>
        {rows.length ? <span className="count">{rows.length}</span> : null}
      </header>
      {onShowCompleted ? (
        <>
          <p className="px-1.5 font-mono text-[22px] text-ink tabular">{completedCount}</p>
          <Button size="sm" variant="ghost" onClick={onShowCompleted} className="self-start">
            Mostrar
          </Button>
        </>
      ) : collapsed ? (
        <p className="px-1.5 text-[12.5px] text-ink-tertiary">Nenhum projeto</p>
      ) : (
        <>
          {rows.slice(0, limit).map((p) => (
            <DraggableProject key={p.id} p={p} can={can(p)} />
          ))}
          {rows.length > limit ? (
            <Button size="sm" variant="ghost" className="self-start" onClick={() => setLimit((l) => l + PAGE * 2)}>
              Mais {rows.length - limit}
            </Button>
          ) : null}
        </>
      )}
    </section>
  )
}

function ProjectsKanban({ rows, showCompleted, completedCount, onShowCompleted }: { rows: Project[]; showCompleted: boolean; completedCount: number; onShowCompleted: () => void }) {
  const { email, isAdmin } = useAuth()
  const [dragging, setDragging] = useState<Project | null>(null)
  const [move, setMove] = useState<{ p: Project; to: Health } | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))
  const can = (p: Project) => projectRights(p, email, isAdmin).edit
  const cols = showCompleted ? HEALTH.filter((h) => h.key === 'Completed') : HEALTH.filter((h) => h.key !== 'Completed')

  const onDragStart = (e: DragStartEvent) => setDragging(rows.find((p) => p.id === e.active.id) ?? null)
  const onDragEnd = (e: DragEndEvent) => {
    setDragging(null)
    const p = rows.find((x) => x.id === e.active.id)
    const to = e.over?.id as Health | undefined
    if (!p || !to || p.status === to) return
    setMove({ p, to })
  }

  if (!rows.length && !completedCount) return null
  return (
    <>
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="scroll-x -mx-2 mt-4 flex items-start gap-3 overflow-x-auto px-2 pb-4">
          {cols.map((h) => (
            <Column key={h.key} h={h} rows={rows.filter((p) => p.status === h.key)} can={can} />
          ))}
          {!showCompleted ? <Column h={HEALTH.find((h) => h.key === 'Completed')!} rows={[]} can={can} onShowCompleted={onShowCompleted} completedCount={completedCount} /> : null}
        </div>
        <DragOverlay dropAnimation={null}>
          {dragging ? (
            <div className="card w-[244px] rotate-[1.5deg] shadow-panel" style={{ ['--c' as string]: healthColor(dragging.status) }}>
              <ProjectCardBody p={dragging} />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      <p className="mt-1 text-[12.5px] text-ink-subtle">Arrastar um cartão para outra coluna abre a atualização do estado. Só se arrastam os projetos que podes editar.</p>
      {move ? <UpdateStatusDialog project={move.p} initialStatus={move.to} open onClose={() => setMove(null)} /> : null}
    </>
  )
}
