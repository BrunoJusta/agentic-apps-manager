import { useState } from 'react'
import { FileXls } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { importProjects } from '../data/projects'
import type { ImportResult } from '../lib/projects-xlsx'
import { HEALTH } from '../lib/projects'
import { Button, Dialog, Dot } from './ui'

/** Importação única do Excel "Digital Projects Status" (só Admins). */
export function ImportProjectsDialog({ open, onClose, existing }: { open: boolean; onClose: () => void; existing: number }) {
  const { actor } = useAuth()
  const toast = useToast()
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(0)

  const reset = () => {
    setFile(null)
    setResult(null)
    setError(null)
    setDone(0)
  }
  const close = () => {
    if (busy) return
    reset()
    onClose()
  }

  const pick = async (f: File | undefined) => {
    reset()
    if (!f) return
    setFile(f)
    try {
      const { parseProjectsWorkbook } = await import('../lib/projects-xlsx')
      setResult(await parseProjectsWorkbook(await f.arrayBuffer()))
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const run = async () => {
    if (!result) return
    setBusy(true)
    try {
      const n = await importProjects(result.rows, actor, setDone)
      toast(`${n} projetos importados.`, 'success')
      setBusy(false)
      reset()
      onClose()
    } catch (e) {
      setError(`A importação parou: ${(e as Error).message}`)
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Importar projetos do Excel"
      description="Lê a folha do ano do Digital Projects Status e cria um projeto por linha."
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancelar
          </Button>
          <Button variant="primary" onClick={run} loading={busy} disabled={!result?.rows.length}>
            {busy ? `A importar ${done} de ${result?.rows.length ?? 0}` : result ? `Importar ${result.rows.length} projetos` : 'Importar'}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 text-sm">
        <label className="flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3.5 shadow-ring transition-colors hover:bg-surface-2">
          <FileXls size={22} className="shrink-0 text-ink-subtle" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-display font-medium text-ink">{file ? file.name : 'Escolher o ficheiro .xlsx'}</span>
            <span className="block text-[12.5px] text-ink-subtle">Só se lê a folha Projects do ano. As outras ficam de fora.</span>
          </span>
          <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {error ? (
          <p role="alert" className="notice danger text-danger">
            {error}
          </p>
        ) : null}
        {result ? (
          <div>
            <p className="text-ink">
              Folha <span className="font-medium">{result.sheet}</span>: <span className="font-mono tabular">{result.rows.length}</span> projetos.
            </p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-ink-muted">
              {HEALTH.map((h) => {
                const n = result.rows.filter((r) => r.status === h.key).length
                return n ? (
                  <li key={h.key} className="inline-flex items-center gap-1.5">
                    <Dot color={h.color} />
                    {h.key} <span className="font-mono tabular">{n}</span>
                  </li>
                ) : null
              })}
            </ul>
            <p className="mt-3 text-[12.5px] text-ink-subtle">
              O Project Manager entra só com o nome. Enquanto não tiver email ligado, só os Admins editam o projeto. Estados vazios ficam Not Started.
            </p>
          </div>
        ) : null}
        {existing ? (
          <p className="notice warn">
            Já existem {existing} projetos. A importação não os substitui: cria projetos novos ao lado, por isso podes ficar com duplicados.
          </p>
        ) : null}
      </div>
    </Dialog>
  )
}
