import { useEffect, useId, useState } from 'react'
import { Trash, TrendUp } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { addComment, deleteComment, subscribeComments } from '../data/projects'
import { fmtDateTime, fmtRelative } from '../lib/format'
import type { Project, ProjectComment } from '../lib/types'
import { HealthLabel } from './projects'
import { Avatar, Button, ConfirmDialog, IconButton, Panel, Skeleton, Textarea } from './ui'

export function useProjectComments(projectId: string) {
  const [rows, setRows] = useState<ProjectComment[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    setRows(null)
    return subscribeComments(projectId, setRows, (e) => setError(e.message))
  }, [projectId])
  return { rows, error }
}

function When({ at }: { at: ProjectComment['at'] }) {
  if (!at) return <span className="text-ink-subtle">agora</span>
  return (
    <time dateTime={at.toDate().toISOString()} title={fmtDateTime(at)} className="text-ink-subtle">
      {fmtRelative(at)}
    </time>
  )
}

export function ProjectComments({ project, rows, error }: { project: Project; rows: ProjectComment[] | null; error: string | null }) {
  const { actor, email, name, isAdmin } = useAuth()
  const toast = useToast()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [toDelete, setToDelete] = useState<ProjectComment | null>(null)
  const [deleting, setDeleting] = useState(false)
  const id = useId()

  const publish = async () => {
    if (!text.trim()) return
    setBusy(true)
    try {
      await addComment(project.id, text, actor)
      setText('')
    } catch (e) {
      toast(`Não deu para publicar: ${(e as Error).message}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteComment(project.id, toDelete.id)
      setToDelete(null)
    } catch (e) {
      toast(`Não deu para apagar: ${(e as Error).message}`, 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="max-w-[760px]">
      <Panel className="p-4">
        <div className="flex gap-3">
          <Avatar name={name} className="size-8 text-[11px]" />
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="sr-only">
              Comentário
            </label>
            <Textarea
              id={id}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) publish()
              }}
              maxLength={5000}
              placeholder="Escrever um comentário"
              className="min-h-20"
            />
            <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
              <span className="mr-auto text-[12px] text-ink-subtle">Visível para toda a gente com acesso à app</span>
              <Button variant="primary" size="sm" onClick={publish} loading={busy} disabled={!text.trim()}>
                Publicar
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      {error ? <p className="notice danger mt-6 text-sm text-danger">Não foi possível carregar os comentários: {error}</p> : null}
      {!rows && !error ? (
        <div className="mt-6 flex flex-col gap-4">
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : null}
      {rows && !rows.length ? <p className="mt-6 text-[13.5px] text-ink-subtle">Ainda não há comentários. As mudanças de estado também aparecem aqui.</p> : null}

      {rows?.length ? (
        <ol className="mt-6 flex flex-col">
          {rows.map((e, i) => {
            const canDelete = isAdmin || (e.kind === 'comment' && e.by === email)
            return (
              <li key={e.id} className="group relative flex gap-3 pb-6 last:pb-0">
                {i < rows.length - 1 ? <span aria-hidden className="absolute top-9 bottom-0 left-4 w-px bg-hairline" /> : null}
                {e.kind === 'comment' ? (
                  <>
                    <Avatar name={e.byName || e.by} className="relative size-8 text-[11px]" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-[13px]">
                        <span className="font-display font-semibold text-ink">{e.byName || e.by}</span>
                        <When at={e.at} />
                        {canDelete ? (
                          <IconButton label="Apagar comentário" onClick={() => setToDelete(e)} className="ml-auto size-7 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100">
                            <Trash size={14} aria-hidden />
                          </IconButton>
                        ) : null}
                      </p>
                      <div className="mt-1.5 rounded-xl bg-surface-1 px-4 py-3 text-[14px] leading-relaxed break-words whitespace-pre-wrap text-ink shadow-e2">{e.text}</div>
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
                        <span className="font-display font-semibold text-ink">{e.byName || e.by}</span>
                        {e.from && e.to && e.from !== e.to ? (
                          <>
                            mudou o estado
                            <span className="inline-flex items-center gap-1.5 text-ink">
                              <HealthLabel h={e.from} className="text-ink-subtle" />
                              <span className="text-ink-tertiary">para</span>
                              <HealthLabel h={e.to} />
                            </span>
                          </>
                        ) : (
                          <>atualizou o estado</>
                        )}
                        {e.pctFrom !== undefined && e.pctTo !== undefined && e.pctFrom !== e.pctTo ? (
                          <span className="font-mono text-[12px] tabular">
                            {e.pctFrom}% <span className="text-ink-tertiary">para</span> {e.pctTo}%
                          </span>
                        ) : null}
                        <When at={e.at} />
                        {canDelete ? (
                          <IconButton label="Apagar do histórico" onClick={() => setToDelete(e)} className="ml-auto size-7 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100">
                            <Trash size={14} aria-hidden />
                          </IconButton>
                        ) : null}
                      </p>
                      {e.text ? <p className="mt-1.5 border-l-2 border-hairline-strong pl-3 text-[13.5px] break-words whitespace-pre-wrap text-ink-muted">{e.text}</p> : null}
                    </div>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      ) : null}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={deleting}
        danger
        title={toDelete?.kind === 'status' ? 'Apagar esta entrada do histórico?' : 'Apagar este comentário?'}
        body="Não dá para desfazer."
        confirmLabel="Apagar"
      />
    </div>
  )
}
