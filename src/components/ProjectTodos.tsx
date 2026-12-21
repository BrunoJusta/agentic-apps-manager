import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { CaretDown, CheckCircle, Circle, Plus, Trash } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { addTodo, deleteTodo, updateTodo } from '../data/projects'
import { isLate, todayIso } from '../lib/projects'
import { fmtDate } from '../lib/format'
import type { Person, Project, ProjectTodo } from '../lib/types'
import { Avatar, Button, IconButton, Panel, Select } from './ui'

const shortDate = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short' })
export const fmtDue = (iso: string) => {
  if (!iso) return ''
  const d = new Date(iso + 'T00:00:00')
  return d.getFullYear() === new Date().getFullYear() ? shortDate.format(d).replace('.', '') : fmtDate(iso)
}

/** Ordem: por fazer primeiro com data mais próxima; sem data no fim. */
export const byDue = (a: ProjectTodo, b: ProjectTodo) => (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0)

export function TodoRow({ t, can, project }: { t: ProjectTodo; can: boolean; project?: Project }) {
  const { actor } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const late = !t.done && isLate(t.due)
  const toggle = async () => {
    setBusy(true)
    try {
      await updateTodo(t, { done: !t.done }, actor)
    } catch (e) {
      toast(`Não deu para mudar: ${(e as Error).message}`, 'error')
    } finally {
      setBusy(false)
    }
  }
  const remove = async () => {
    try {
      await deleteTodo(t)
      toast('To-do apagado.', 'success')
    } catch (e) {
      toast(`Não deu para apagar: ${(e as Error).message}`, 'error')
    }
  }
  return (
    <li className="group flex items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-surface-2">
      {can ? (
        <button type="button" onClick={toggle} disabled={busy} aria-label={t.done ? `Marcar por fazer: ${t.text}` : `Marcar feito: ${t.text}`} className="flex shrink-0 rounded-full text-ink-tertiary transition-[color,transform] duration-150 hover:text-ink active:scale-[0.92]">
          {t.done ? <CheckCircle size={20} weight="fill" className="text-success" /> : <Circle size={20} />}
        </button>
      ) : (
        <span className="flex shrink-0 text-ink-tertiary" aria-label={t.done ? 'Feito' : 'Por fazer'} role="img">
          {t.done ? <CheckCircle size={20} weight="fill" className="text-success" /> : <Circle size={20} />}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className={clsx('text-[14px] break-words', t.done ? 'text-ink-subtle line-through decoration-ink-tertiary' : 'text-ink')}>{t.text}</p>
        {project ? (
          <Link to={`/projetos/${project.id}?tab=todos`} className="mt-0.5 block truncate text-[12.5px] text-ink-subtle hover:text-ink">
            {project.name}
          </Link>
        ) : null}
      </div>
      {t.assignee ? (
        <span className="hidden shrink-0 items-center gap-1.5 text-[12.5px] text-ink-muted sm:flex" title={t.assignee.email}>
          <Avatar name={t.assignee.name || t.assignee.email} className="size-5 text-[9px]" />
          {(t.assignee.name || t.assignee.email).split(' ')[0]}
        </span>
      ) : (
        <span className="hidden shrink-0 text-[12.5px] text-ink-tertiary sm:inline">Sem responsável</span>
      )}
      <span className={clsx('w-16 shrink-0 text-right font-mono text-[12px] tabular', late ? 'text-danger' : 'text-ink-subtle')} title={late ? 'Atrasado' : undefined}>
        {fmtDue(t.due)}
      </span>
      {can ? (
        <IconButton label={`Apagar: ${t.text}`} onClick={remove} className="-mr-2 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100">
          <Trash size={15} aria-hidden />
        </IconButton>
      ) : null}
    </li>
  )
}

function NewTodo({ project }: { project: Project }) {
  const { actor, email } = useAuth()
  const toast = useToast()
  const [text, setText] = useState('')
  const [who, setWho] = useState('')
  const [due, setDue] = useState('')
  const [busy, setBusy] = useState(false)
  const id = useId()
  const people: Person[] = project.members
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try {
      const assignee = people.find((p) => p.email === who) ?? null
      await addTodo(project.id, { text, assignee, due }, actor)
      setText('')
      setDue('')
    } catch (err) {
      toast(`Não deu para criar: ${(err as Error).message}`, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap items-center gap-2 border-b border-hairline px-5 py-3">
      <Plus size={16} className="shrink-0 text-ink-tertiary" aria-hidden />
      <label htmlFor={id} className="sr-only">
        Novo to-do
      </label>
      <input id={id} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Novo to-do" className="h-9 min-w-40 flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-tertiary focus-visible:outline-none" autoComplete="off" />
      <Select aria-label="Responsável" value={who} onChange={(e) => setWho(e.target.value)} wrapperClassName="w-44" className="h-[34px]">
        <option value="">Sem responsável</option>
        {people.map((p) => (
          <option key={p.email} value={p.email}>
            {p.email === email ? `${p.name} (eu)` : p.name}
          </option>
        ))}
      </Select>
      <input type="date" aria-label="Data" value={due} min={todayIso()} onChange={(e) => setDue(e.target.value)} className="h-[34px] rounded-lg border border-hairline bg-surface-1 px-2 font-mono text-[12.5px] text-ink-muted focus:border-accent focus:outline-none" />
      <Button type="submit" variant="primary" size="sm" loading={busy} disabled={!text.trim()}>
        Juntar
      </Button>
    </form>
  )
}

export function ProjectTodos({ project, todos, can }: { project: Project; todos: ProjectTodo[]; can: boolean }) {
  const [showDone, setShowDone] = useState(false)
  const open = todos.filter((t) => !t.done).sort(byDue)
  const done = todos.filter((t) => t.done).sort((a, b) => (b.doneAt?.toMillis?.() ?? 0) - (a.doneAt?.toMillis?.() ?? 0))
  return (
    <div className="max-w-[880px]">
      <Panel>
        {can ? <NewTodo project={project} /> : null}
        <h2 className="px-5 pt-3.5 pb-1 font-display text-[13px] font-semibold text-ink-subtle">
          Por fazer <span className="count ml-1">{open.length}</span>
        </h2>
        {open.length ? (
          <ul>
            {open.map((t) => (
              <TodoRow key={t.id} t={t} can={can} />
            ))}
          </ul>
        ) : (
          <p className="px-5 pt-1 pb-4 text-[13.5px] text-ink-subtle">{todos.length ? 'Tudo feito.' : 'Ainda não há to-dos neste projeto.'}</p>
        )}
        {done.length ? (
          <>
            <button
              type="button"
              aria-expanded={showDone}
              onClick={() => setShowDone((s) => !s)}
              className="flex w-full items-center gap-1.5 border-t border-hairline px-5 py-3 text-left font-display text-[13px] font-semibold text-ink-subtle hover:text-ink"
            >
              <CaretDown size={12} aria-hidden className={clsx('transition-transform duration-150', !showDone && '-rotate-90')} /> Feitos <span className="count ml-1">{done.length}</span>
            </button>
            {showDone ? (
              <ul className="pb-2">
                {done.map((t) => (
                  <TodoRow key={t.id} t={t} can={can} />
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </Panel>
      <p className="mt-3 text-[12.5px] text-ink-subtle">Os membros do projeto criam e fecham to-dos. Quem não é membro vê a lista, mas não a muda.</p>
    </div>
  )
}
