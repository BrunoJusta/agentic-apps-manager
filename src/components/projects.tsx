import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { CalendarBlank } from '@phosphor-icons/react'
import { HEALTH, healthColor, TEAM_COLORS } from '../lib/projects'
import { fmtDate } from '../lib/format'
import { updateProjectStatus } from '../data/projects'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import type { Health, Project, Team } from '../lib/types'
import { Avatar, Badge, Button, Dialog, Dot, Field, Panel, Textarea } from './ui'

export function HealthLabel({ h, className }: { h: Health; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center gap-2 whitespace-nowrap', className)}>
      <Dot color={healthColor(h)} />
      {h}
    </span>
  )
}

/** Execução: barra curta e número mono, na cor do estado. */
export function Progress({ pct, h, wide }: { pct: number; h: Health; wide?: boolean }) {
  return (
    <span className={clsx('inline-flex items-center gap-2.5', wide && 'w-full')} role="img" aria-label={`${pct}% de execução`}>
      <span aria-hidden className={clsx('relative h-1.5 overflow-hidden rounded-full bg-surface-3', wide ? 'flex-1' : 'w-16')}>
        <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: healthColor(h) }} />
      </span>
      <span aria-hidden className="w-9 text-right font-mono text-[12.5px] text-ink tabular">
        {pct}%
      </span>
    </span>
  )
}

export function TeamTag({ team }: { team: Team }) {
  return <Badge color={TEAM_COLORS[team]}>{team}</Badge>
}

/** Barra do estado do portfólio. Cada estado é também um filtro. */
export function HealthStrip({ projects, active, onPick, asOf }: { projects: Project[]; active: Health | ''; onPick: (h: Health | '') => void; asOf: string }) {
  const counts = HEALTH.map((h) => ({ ...h, n: projects.filter((p) => p.status === h.key).length }))
  return (
    <Panel className="px-5 pt-4 pb-3.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-display text-[14px] font-semibold text-ink">Estado do portfólio</h2>
        <p className="text-[12.5px] text-ink-subtle">
          <span className="font-mono text-ink tabular">{projects.length}</span> projetos, dados a {asOf}
        </p>
        {active ? (
          <button type="button" onClick={() => onPick('')} className="ml-auto text-[12.5px] text-ink-subtle underline decoration-hairline-strong underline-offset-2 hover:text-ink">
            Limpar filtro de estado
          </button>
        ) : null}
      </div>
      {projects.length ? (
        <div aria-hidden className="mt-3 flex h-2.5 gap-[3px] overflow-hidden rounded-full">
          {counts
            .filter((c) => c.n)
            .map((c) => (
              <span key={c.key} className="transition-opacity duration-200" style={{ flexGrow: c.n, background: c.color, opacity: active && active !== c.key ? 0.25 : 1 }} />
            ))}
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Filtrar por estado">
        {counts.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={active === c.key}
            onClick={() => onPick(active === c.key ? '' : c.key)}
            className={clsx(
              'inline-flex h-[30px] items-center gap-2 rounded-full px-2.5 font-display text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97]',
              active === c.key ? 'bg-accent-soft text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]' : 'text-ink-muted hover:bg-sel',
              !c.n && 'opacity-55',
            )}
          >
            <Dot color={c.color} />
            {c.key}
            <span className="font-mono text-[12px] text-ink-subtle tabular">{c.n}</span>
          </button>
        ))}
      </div>
    </Panel>
  )
}

export function ProjectCardBody({ p }: { p: Project }) {
  return (
    <>
      <div className="cbody !gap-2.5 !p-3.5">
        <span className="font-mono text-[11.5px] text-ink-subtle">{p.code}</span>
        <div>
          <h3 className="!text-[14.5px]">{p.name}</h3>
          {p.macro && p.macro !== p.name ? <p className="mt-0.5 truncate text-[12px] text-ink-subtle">{p.macro}</p> : null}
        </div>
        <Progress pct={p.pct} h={p.status} wide />
      </div>
      <div className="cfoot !py-2.5">
        {p.pm.name ? (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-muted">
            <Avatar name={p.pm.name} className="size-5 text-[9px]" />
            <span className="truncate">{p.pm.name}</span>
          </span>
        ) : (
          <span className="text-[12.5px] text-ink-tertiary">Sem PM</span>
        )}
        {p.endDate ? (
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 font-mono text-[11.5px] text-ink-subtle tabular">
            <CalendarBlank size={12} aria-hidden />
            {fmtDate(p.endDate)}
          </span>
        ) : null}
      </div>
    </>
  )
}

export function ProjectCardLink({ p }: { p: Project }) {
  return (
    <Link to={`/projetos/${p.id}`} className="card interactive" style={{ ['--c' as string]: healthColor(p.status) }}>
      <ProjectCardBody p={p} />
    </Link>
  )
}

/** Atualizar estado, % e status description. Fica registado nos comentários. */
export function UpdateStatusDialog({ project, open, onClose, initialStatus }: { project: Project; open: boolean; onClose: () => void; initialStatus?: Health }) {
  const { actor } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState<Health>(project.status)
  const [pct, setPct] = useState(project.pct)
  const [desc, setDesc] = useState(project.statusDesc)
  const [busy, setBusy] = useState(false)
  const pctId = useId()
  const descId = useId()

  useEffect(() => {
    if (!open) return
    setStatus(initialStatus ?? project.status)
    setPct(initialStatus === 'Completed' ? 100 : project.pct)
    setDesc(project.statusDesc)
  }, [open, initialStatus, project.status, project.pct, project.statusDesc])

  const changed = status !== project.status || pct !== project.pct || desc.trim() !== project.statusDesc.trim()

  const save = async () => {
    setBusy(true)
    try {
      await updateProjectStatus(project, { status, pct, statusDesc: desc }, actor)
      toast('Estado atualizado.', 'success')
      onClose()
    } catch (e) {
      toast(`Não deu para gravar: ${(e as Error).message}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Atualizar estado"
      description={project.name}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={save} loading={busy} disabled={!changed}>
            Guardar
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <fieldset>
          <legend className="mb-2 font-display text-[13.5px] font-medium text-ink">Estado</legend>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Estado">
            {HEALTH.map((h) => (
              <button
                key={h.key}
                type="button"
                role="radio"
                aria-checked={status === h.key}
                onClick={() => {
                  setStatus(h.key)
                  if (h.key === 'Completed') setPct(100)
                }}
                className={clsx(
                  'inline-flex h-[32px] items-center gap-2 rounded-full px-3 font-display text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97]',
                  status === h.key ? 'bg-accent-soft text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]' : 'text-ink-muted shadow-ring hover:bg-surface-2',
                )}
              >
                <Dot color={h.color} />
                {h.key}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <div className="mb-2 flex items-baseline">
            <label htmlFor={pctId} className="font-display text-[13.5px] font-medium text-ink">
              % de execução
            </label>
            {pct !== project.pct ? <span className="ml-2 text-[12.5px] text-ink-subtle">antes {project.pct}%</span> : null}
            <span className="ml-auto font-mono text-[20px] text-ink tabular" aria-hidden>
              {pct}%
            </span>
          </div>
          <input id={pctId} type="range" min={0} max={100} step={5} value={pct} onChange={(e) => setPct(+e.target.value)} className="w-full accent-[var(--accent)]" />
        </div>
        <Field label="Status description" htmlFor={descId} hint="Vai para a coluna STATUS DESCRIPTION do Excel e fica no histórico dos comentários.">
          <Textarea id={descId} value={desc} onChange={(e) => setDesc(e.target.value)} className="min-h-28" maxLength={5000} />
        </Field>
      </div>
    </Dialog>
  )
}
