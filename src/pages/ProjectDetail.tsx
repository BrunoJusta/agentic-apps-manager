import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { ArrowLeft, ArrowSquareOut, ChatCircleText, Circle, Info, ListChecks, PencilSimple, Trash, TrendUp } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useApps } from '../context/AppsContext'
import { useProjects } from '../context/ProjectsContext'
import { useToast } from '../context/ToastContext'
import { deleteProject } from '../data/projects'
import { healthColor, isLate, projectRights } from '../lib/projects'
import { fmtDate } from '../lib/format'
import { maturityLabel, statusLabel } from '../lib/constants'
import type { Project } from '../lib/types'
import { TeamTag, UpdateStatusDialog } from '../components/projects'
import { byDue, fmtDue, ProjectTodos } from '../components/ProjectTodos'
import { ProjectComments, useProjectComments } from '../components/ProjectComments'
import { AppIcon } from '../components/AppCard'
import { Avatar, Button, buttonClass, ConfirmDialog, EmptyState, IconButton, Panel, Skeleton } from '../components/ui'

const TABS = [
  { key: 'geral', label: 'Visão geral', icon: Info },
  { key: 'todos', label: 'To-dos', icon: ListChecks },
  { key: 'comentarios', label: 'Comentários', icon: ChatCircleText },
] as const
type TabKey = (typeof TABS)[number]['key']

function Dl({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] gap-x-4 gap-y-3 text-[13.5px]">
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-ink-subtle">{k}</dt>
          <dd className="min-w-0 break-words text-ink">{v || <span className="text-ink-tertiary">Por definir</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

function PersonRow({ name, email, role }: { name: string; email?: string; role?: string }) {
  return (
    <li className="flex items-center gap-2.5 py-1.5">
      <Avatar name={name || email || '?'} className="size-7 text-[10.5px]" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] text-ink">{name || email}</span>
        {email ? (
          <a href={`mailto:${email}`} className="block truncate text-[12px] text-ink-subtle hover:text-accent-text">
            {email}
          </a>
        ) : null}
      </span>
      {role ? <span className="shrink-0 text-[12px] text-ink-subtle">{role}</span> : null}
    </li>
  )
}

const H2 = ({ children }: { children: ReactNode }) => <h2 className="font-display text-[15px] font-semibold text-ink">{children}</h2>

function Overview({ p, canEdit, goTodos }: { p: Project; canEdit: boolean; goTodos: () => void }) {
  const { byId } = useApps()
  const { todos } = useProjects()
  const open = todos.filter((t) => t.projectId === p.id && !t.done).sort(byDue)
  const deliverables = p.deliverables
    .split('\n')
    .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean)
  const apps = p.appIds.map((id) => byId(id)).filter((a): a is NonNullable<typeof a> => !!a)
  const approvers = [p.approver1, p.approver2].filter((a, i, all) => a && all.indexOf(a) === i).join(', ')
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        <Panel className="px-6 py-5">
          <H2>Descrição</H2>
          {p.description ? <p className="mt-2 max-w-[75ch] text-[14px] leading-relaxed whitespace-pre-wrap text-ink-muted">{p.description}</p> : <p className="mt-2 text-[14px] text-ink-tertiary">Sem descrição.</p>}
          <div className="mt-5">
            <H2>Deliverables</H2>
          </div>
          {deliverables.length ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] text-ink-muted marker:text-ink-tertiary">
              {deliverables.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[14px] text-ink-tertiary">Por definir.</p>
          )}
        </Panel>
        <Panel className="px-6 py-5">
          <H2>Planeamento</H2>
          <div className="mt-3">
            <Dl
              items={[
                ['Início estimado', p.startDate ? <span key="s" className="font-mono tabular">{fmtDate(p.startDate)}</span> : ''],
                ['Fim estimado', p.endDate ? <span key="e" className="font-mono tabular">{fmtDate(p.endDate)}</span> : ''],
                ['Budget / esforço', p.budget],
                ['Impacto estimado', p.impactEst],
                ['Impacto real', p.impactReal],
              ]}
            />
          </div>
        </Panel>
        <Panel className="px-6 py-5">
          <div className="flex items-center gap-2">
            <H2>Apps ligadas</H2>
            <span className="text-[12.5px] text-ink-subtle">no Agentic Hub</span>
          </div>
          {apps.length ? (
            <ul className="mt-3 flex flex-col gap-2">
              {apps.map((a) => (
                <li key={a.id}>
                  <Link to={`/apps/${a.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 shadow-ring transition-colors duration-150 hover:bg-surface-2">
                    <AppIcon app={a} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-[14px] font-semibold text-ink">{a.name}</span>
                      <span className="block text-[12.5px] text-ink-subtle">
                        {statusLabel(a.status)}, {maturityLabel(a.maturity)}
                      </span>
                    </span>
                    <ArrowSquareOut size={15} className="text-ink-tertiary" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13.5px] text-ink-subtle">{canEdit ? 'Nenhuma app ligada. Liga em Editar.' : 'Nenhuma app ligada.'}</p>
          )}
        </Panel>
      </div>
      <aside className="flex min-w-0 flex-col gap-6">
        <Panel className="px-5 py-4">
          <div className="flex items-center">
            <H2>Equipa</H2>
            {canEdit ? (
              <Link to={`/projetos/${p.id}/editar#pessoas`} className={buttonClass('ghost', 'sm', 'ml-auto -mr-2')}>
                Mudar
              </Link>
            ) : null}
          </div>
          <ul className="mt-2">
            {p.pm.name || p.pm.email ? <PersonRow name={p.pm.name} email={p.pm.email} role="PM" /> : null}
            {p.members
              .filter((m) => m.email !== p.pm.email)
              .map((m) => (
                <PersonRow key={m.email} name={m.name} email={m.email} role={p.editorEmails.includes(m.email) ? 'Edita' : undefined} />
              ))}
          </ul>
          {!p.members.length ? <p className="mt-1 text-[12.5px] text-ink-subtle">Ainda sem membros com conta. Enquanto o PM não tiver email ligado, só os Admins editam.</p> : null}
        </Panel>
        <Panel className="px-5 py-4">
          <H2>Governação</H2>
          <div className="mt-3">
            <Dl
              items={[
                ['Approver', approvers],
                ['Supporter', p.supporter],
                ['Consulted', p.consulted],
                ['Steering', p.steering],
                ['Fórum', p.forum === '?' ? '' : p.forum],
              ]}
            />
          </div>
          <p className="mt-3 text-[12px] text-ink-subtle">Estes papéis são texto livre, como no Excel. Não dão acesso a nada.</p>
        </Panel>
        <Panel className="px-5 py-4">
          <div className="flex items-center">
            <H2>Próximos to-dos</H2>
            {open.length ? (
              <button type="button" onClick={goTodos} className="ml-auto text-[12.5px] text-ink-subtle hover:text-ink">
                Ver {open.length === 1 ? 'o único' : `os ${open.length}`}
              </button>
            ) : null}
          </div>
          {open.length ? (
            <ul className="mt-2">
              {open.slice(0, 3).map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 py-1.5 text-[13.5px]">
                  <Circle size={16} className="mt-0.5 shrink-0 text-ink-tertiary" aria-hidden />
                  <span className="min-w-0 flex-1 break-words text-ink">{t.text}</span>
                  <span className={clsx('shrink-0 font-mono text-[11.5px] tabular', isLate(t.due) ? 'text-danger' : 'text-ink-subtle')}>{fmtDue(t.due)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13.5px] text-ink-subtle">Nada por fazer.</p>
          )}
        </Panel>
      </aside>
    </div>
  )
}

export function ProjectDetailPage() {
  const { id = '' } = useParams()
  const { byId, loading, todos } = useProjects()
  const { email, isAdmin } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [updateOpen, setUpdateOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const comments = useProjectComments(id)
  const tab = (TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'geral') as TabKey
  const setTab = (t: TabKey) =>
    setParams(
      (prev) => {
        const n = new URLSearchParams(prev)
        if (t === 'geral') n.delete('tab')
        else n.set('tab', t)
        return n
      },
      { replace: true },
    )

  const p = byId(id)
  if (loading)
    return (
      <div className="flex flex-col gap-3 py-10" role="status" aria-label="A carregar">
        <Skeleton className="h-7 w-72" />
        <Skeleton className="mt-6 h-40" />
      </div>
    )
  if (!p)
    return (
      <div className="py-10">
        <EmptyState title="Este projeto não existe ou foi apagado." action={<Link to="/projetos" className="text-sm text-accent-text underline underline-offset-2">Voltar aos projetos</Link>} />
      </div>
    )

  const rights = projectRights(p, email, isAdmin)
  const projectTodos = todos.filter((t) => t.projectId === p.id)
  const openTodos = projectTodos.filter((t) => !t.done).length
  const pmName = p.pm.name || 'o PM'

  return (
    <div className="enter" style={{ ['--c' as string]: healthColor(p.status) }}>
      <nav aria-label="Caminho" className="flex flex-wrap items-center gap-x-1.5 pt-8 text-[13px] text-ink-subtle">
        <Link to="/projetos" className="inline-flex items-center gap-1 font-display font-medium hover:text-ink">
          <ArrowLeft size={14} aria-hidden />
          Projetos
        </Link>
        {p.macro && p.macro !== p.name ? (
          <>
            <span className="text-ink-tertiary">/</span>
            <Link to={`/projetos?q=${encodeURIComponent(p.macro)}`} className="hover:text-ink">
              {p.macro}
            </Link>
          </>
        ) : null}
      </nav>
      <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tg mn">{p.code}</span>
            <TeamTag team={p.team} />
            {p.forum === 'Sim' ? <span className="tg">Acompanhado em fórum</span> : null}
          </div>
          <h1 className="mt-2.5 font-display text-[26px] leading-8 font-semibold tracking-[-0.03em] text-ink min-[760px]:text-[32px] min-[760px]:leading-10">{p.name}</h1>
        </div>
        {rights.edit || rights.del ? (
          <div className="flex items-center gap-2 pt-1">
            {rights.edit ? (
              <>
                <Link to={`/projetos/${p.id}/editar`} className={buttonClass('secondary')}>
                  <PencilSimple size={15} aria-hidden />
                  Editar
                </Link>
                <Button variant="primary" onClick={() => setUpdateOpen(true)}>
                  <TrendUp size={15} aria-hidden />
                  Atualizar estado
                </Button>
              </>
            ) : null}
            {rights.del ? (
              <IconButton ring label="Apagar projeto" onClick={() => setConfirmDelete(true)} className="text-danger hover:bg-danger-soft hover:text-danger">
                <Trash size={15} aria-hidden />
              </IconButton>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Bloco de estado: o momento de cor da ficha. */}
      <Panel className="mt-6 overflow-hidden">
        <div className="grid grid-cols-1 gap-x-10 gap-y-4 px-6 py-5 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="tg ar !text-[13px]">{p.status}</span>
              <span className="text-[12.5px] text-ink-subtle">{p.statusAt ? `Atualizado a ${fmtDate(p.statusAt)}${p.statusByName ? ` por ${p.statusByName}` : ''}` : 'Ainda sem atualizações na app'}</span>
            </div>
            {p.statusDesc ? <p className="mt-3 max-w-[78ch] text-[14.5px] leading-relaxed whitespace-pre-wrap text-ink">{p.statusDesc}</p> : <p className="mt-3 text-[14.5px] text-ink-tertiary">Sem status description.</p>}
          </div>
          <div className="flex flex-col justify-center gap-2 border-hairline sm:w-56 sm:border-l sm:pl-8">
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

      {!rights.edit ? (
        <p className="notice mt-5 text-[13.5px]">
          {rights.member
            ? `És membro deste projeto: crias e fechas to-dos e comentas. Para editar a ficha ou o estado, pede a ${pmName} para te marcar como editor.`
            : p.pm.email
              ? `Não és membro deste projeto. Podes ver tudo e comentar. Para editar, pede a ${pmName} (PM) para te juntar à equipa.`
              : 'Não és membro deste projeto. Podes ver tudo e comentar. O PM ainda não tem conta ligada, por isso só os Admins o editam.'}
        </p>
      ) : null}

      <div role="tablist" aria-label="Secções do projeto" className="scroll-x mt-6 flex h-11 items-stretch gap-1 overflow-x-auto border-b border-hairline">
        {TABS.map((t) => {
          const n = t.key === 'todos' ? openTodos : t.key === 'comentarios' ? comments.rows?.length ?? 0 : 0
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls={`panel-${t.key}`}
              onClick={() => setTab(t.key)}
              className={clsx(
                'relative flex shrink-0 items-center gap-1.5 px-3 font-display text-[13.5px] font-medium transition-colors duration-150 first:pl-0',
                tab === t.key ? 'text-ink after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:bg-accent first:after:left-0' : 'text-ink-subtle hover:text-ink',
              )}
            >
              <t.icon size={15} aria-hidden />
              {t.label}
              {n ? <span className="count">{n}</span> : null}
            </button>
          )
        })}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="py-6">
        {tab === 'geral' ? <Overview p={p} canEdit={rights.edit} goTodos={() => setTab('todos')} /> : null}
        {tab === 'todos' ? <ProjectTodos project={p} todos={projectTodos} can={rights.todos} /> : null}
        {tab === 'comentarios' ? <ProjectComments project={p} rows={comments.rows} error={comments.error} /> : null}
      </div>

      {rights.edit ? <UpdateStatusDialog project={p} open={updateOpen} onClose={() => setUpdateOpen(false)} /> : null}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Apagar ${p.name}?`}
        body="O projeto, os to-dos e os comentários são apagados de vez. As apps ligadas continuam no Agentic Hub."
        confirmLabel="Apagar de vez"
        danger
        loading={deleting}
        onConfirm={async () => {
          setDeleting(true)
          try {
            await deleteProject(p)
            toast('Projeto apagado.')
            navigate('/projetos')
          } catch (e) {
            toast((e as Error).message, 'error')
            setDeleting(false)
          }
        }}
      />
    </div>
  )
}
