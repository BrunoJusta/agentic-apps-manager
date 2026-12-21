import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ListChecks } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useProjects } from '../context/ProjectsContext'
import { healthColor, isLate, projectRights } from '../lib/projects'
import type { Project, ProjectTodo } from '../lib/types'
import { PageHeader } from '../components/Layout'
import { byDue, TodoRow } from '../components/ProjectTodos'
import { Dot, EmptyState, Panel, Segmented, Skeleton } from '../components/ui'

type Show = 'abertos' | 'feitos'

export function MyTodosPage() {
  const { todos, byId, loading } = useProjects()
  const { email, isAdmin } = useAuth()
  const [show, setShow] = useState<Show>('abertos')

  const mine = useMemo(() => todos.filter((t) => t.assignee?.email === email), [todos, email])
  const open = mine.filter((t) => !t.done)
  const late = open.filter((t) => isLate(t.due)).length
  const list = show === 'abertos' ? open : mine.filter((t) => t.done)

  // Agrupado por projeto; os projetos com o to-do mais urgente primeiro.
  const groups = useMemo(() => {
    const m = new Map<string, ProjectTodo[]>()
    for (const t of list) m.set(t.projectId, [...(m.get(t.projectId) ?? []), t])
    return [...m.entries()]
      .map(([pid, ts]) => ({ p: byId(pid), ts: [...ts].sort(byDue) }))
      .filter((g): g is { p: Project; ts: ProjectTodo[] } => !!g.p)
      .sort((a, b) => (a.ts[0].due || '9999').localeCompare(b.ts[0].due || '9999') || a.p.name.localeCompare(b.p.name, 'pt'))
  }, [list, byId])

  return (
    <>
      <PageHeader title="Os meus to-dos" description="Tudo o que está atribuído a ti, em todos os projetos." />
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Show>
          label="Estado"
          value={show}
          onChange={setShow}
          options={[
            { value: 'abertos', label: 'Por fazer', count: open.length },
            { value: 'feitos', label: 'Feitos', count: mine.length - open.length },
          ]}
        />
        {late ? <span className="text-[13px] text-danger">{late === 1 ? '1 atrasado' : `${late} atrasados`}</span> : null}
      </div>
      {loading ? (
        <Skeleton className="mt-5 h-48 max-w-[880px] rounded-card" />
      ) : !groups.length ? (
        <div className="mt-5 max-w-[880px]">
          <EmptyState
            icon={<ListChecks size={22} />}
            title={show === 'abertos' ? 'Nada por fazer' : 'Ainda não fechaste nenhum to-do'}
            body={show === 'abertos' ? 'Quando alguém te atribuir um to-do num projeto, aparece aqui.' : undefined}
          />
        </div>
      ) : (
        <div className="mt-5 flex max-w-[880px] flex-col gap-4">
          {groups.map(({ p, ts }) => (
            <Panel key={p.id}>
              <Link to={`/projetos/${p.id}?tab=todos`} className="flex items-center gap-2.5 border-b border-hairline px-5 py-3 transition-colors duration-150 hover:bg-surface-2">
                <Dot color={healthColor(p.status)} />
                <span className="min-w-0 flex-1 truncate font-display text-[14px] font-semibold text-ink">{p.name}</span>
                <span className="shrink-0 text-[12.5px] text-ink-subtle">{p.status}</span>
              </Link>
              <ul className="py-1">
                {ts.map((t) => (
                  <TodoRow key={t.id} t={t} can={projectRights(p, email, isAdmin).todos} />
                ))}
              </ul>
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
