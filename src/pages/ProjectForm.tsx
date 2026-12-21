import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { X } from '@phosphor-icons/react'
import { useAuth } from '../context/AuthContext'
import { useApps } from '../context/AppsContext'
import { useProjects } from '../context/ProjectsContext'
import { useToast } from '../context/ToastContext'
import { createProject, updateProject } from '../data/projects'
import { emptyProject, FORUMS, projectRights, TEAMS, toProjectInput, withAccessLists } from '../lib/projects'
import { nameFromEmail } from '../lib/app-utils'
import { ALLOWED_DOMAIN } from '../lib/constants'
import type { Forum, Person, ProjectInput, Team } from '../lib/types'
import { PageHeader } from '../components/Layout'
import { useUsersDirectory } from '../components/people'
import { Combobox } from '../components/fields'
import { Avatar, Button, EmptyState, Field, IconButton, Input, Panel, Segmented, Select, Skeleton, Textarea } from '../components/ui'

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-t`} className="grid scroll-mt-24 grid-cols-1 gap-x-8 gap-y-4 border-t border-hairline py-7 first:border-t-0 first:pt-0 last:pb-0 lg:grid-cols-[220px_minmax(0,1fr)]">
      <div>
        <h2 id={`${id}-t`} className="font-display text-[15px] font-semibold text-ink">
          {title}
        </h2>
        {description ? <p className="mt-1 text-[13px] text-ink-subtle">{description}</p> : null}
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

const Wide = ({ children }: { children: ReactNode }) => <div className="sm:col-span-2">{children}</div>

/** Membros: pessoas com conta. Cada um pode ser marcado como editor (edita a ficha e o estado). */
function MembersField({ value, editors, pmEmail, onChange }: { value: Person[]; editors: string[]; pmEmail: string; onChange: (members: Person[], editors: string[]) => void }) {
  const { people, failed } = useUsersDirectory()
  const [manual, setManual] = useState('')
  const available = people.filter((p) => p.email !== pmEmail && !value.some((m) => m.email === p.email))
  const add = (p: Person) => onChange([...value, p], editors)
  const others = value.filter((m) => m.email !== pmEmail)
  const addManual = () => {
    const e = manual.trim().toLowerCase()
    if (!e.endsWith(ALLOWED_DOMAIN) || value.some((m) => m.email === e)) return
    add({ email: e, name: nameFromEmail(e) })
    setManual('')
  }
  return (
    <div className="flex flex-col gap-2">
      {others.length ? (
        <ul className="flex flex-col rounded-lg shadow-ring">
          {others.map((m) => {
            const ed = editors.includes(m.email)
            return (
              <li key={m.email} className="flex items-center gap-2.5 border-t border-hairline px-3 py-2 first:border-t-0">
                <Avatar name={m.name || m.email} className="size-6 text-[9.5px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] text-ink">{m.name}</span>
                  <span className="block truncate text-[12px] text-ink-subtle">{m.email}</span>
                </span>
                <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[12.5px] text-ink-muted">
                  <input type="checkbox" checked={ed} onChange={() => onChange(value, ed ? editors.filter((x) => x !== m.email) : [...editors, m.email])} className="size-4 accent-[var(--accent)]" />
                  Edita
                </label>
                <IconButton label={`Tirar ${m.name}`} onClick={() => onChange(value.filter((x) => x.email !== m.email), editors.filter((x) => x !== m.email))} className="-mr-1.5 size-7">
                  <X size={12} aria-hidden />
                </IconButton>
              </li>
            )
          })}
        </ul>
      ) : null}
      {failed ? (
        <div className="flex gap-2">
          <Input type="email" value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addManual())} placeholder={`nome.apelido${ALLOWED_DOMAIN}`} aria-label="Email do membro" />
          <Button onClick={addManual} disabled={!manual.trim().toLowerCase().endsWith(ALLOWED_DOMAIN)}>
            Juntar
          </Button>
        </div>
      ) : (
        <Select
          aria-label="Juntar membro"
          value=""
          onChange={(e) => {
            const p = available.find((x) => x.email === e.target.value)
            if (p) add(p)
          }}
        >
          <option value="">{available.length ? 'Juntar membro' : 'Já estão todos'}</option>
          {available.map((p) => (
            <option key={p.email} value={p.email}>
              {p.name} ({p.email})
            </option>
          ))}
        </Select>
      )}
    </div>
  )
}

function PmField({ value, onChange, invalid }: { value: Person; onChange: (p: Person) => void; invalid?: boolean }) {
  const { people, failed } = useUsersDirectory()
  return (
    <>
      <Field label="Project Manager" htmlFor="f-pm" required error={invalid ? 'Escreve o nome do PM.' : undefined} hint="O nome aparece na tabela e no Excel.">
        <Input id="f-pm" value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} aria-invalid={invalid || undefined} autoComplete="off" />
      </Field>
      <Field label="Conta do PM" htmlFor="f-pm-email" hint="Com a conta ligada, o PM passa a membro e editor.">
        {failed ? (
          <Input id="f-pm-email" type="email" value={value.email} onChange={(e) => onChange({ ...value, email: e.target.value.trim().toLowerCase() })} placeholder={`nome.apelido${ALLOWED_DOMAIN}`} />
        ) : (
          <Select
            id="f-pm-email"
            value={value.email}
            onChange={(e) => {
              const p = people.find((x) => x.email === e.target.value)
              onChange(p ? { name: p.name, email: p.email } : { ...value, email: '' })
            }}
          >
            <option value="">Sem conta ligada</option>
            {value.email && !people.some((p) => p.email === value.email) ? <option value={value.email}>{value.email}</option> : null}
            {people.map((p) => (
              <option key={p.email} value={p.email}>
                {p.name} ({p.email})
              </option>
            ))}
          </Select>
        )}
      </Field>
    </>
  )
}

export function ProjectFormPage() {
  const { id } = useParams()
  const isNew = !id
  const { byId, projects, loading } = useProjects()
  const { apps } = useApps()
  const { actor, email, canEdit, isAdmin } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const existing = id ? byId(id) : undefined
  const [form, setForm] = useState<ProjectInput | null>(isNew ? emptyProject() : null)
  const [busy, setBusy] = useState(false)
  const [tried, setTried] = useState(false)

  useEffect(() => {
    if (!isNew && existing && !form) setForm(toProjectInput(existing))
  }, [isNew, existing, form])

  // Ao criar, quem cria fica como PM com conta (pode mudar).
  useEffect(() => {
    if (isNew && form && !form.pm.name && !form.pm.email && actor.email) setForm((f) => (f ? { ...f, pm: { name: actor.name, email: actor.email } } : f))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew])

  const macros = useMemo(() => [...new Set(projects.map((p) => p.macro.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')), [projects])
  const takenApps = useMemo(() => new Set(projects.filter((p) => p.id !== id).flatMap((p) => p.appIds)), [projects, id])

  if (loading || (!isNew && !form && existing))
    return (
      <div className="flex flex-col gap-3 py-10" role="status" aria-label="A carregar">
        <Skeleton className="h-7 w-72" />
        <Skeleton className="mt-6 h-96" />
      </div>
    )
  if (!isNew && !existing) return <div className="py-10"><EmptyState title="Este projeto não existe ou foi apagado." action={<Link to="/projetos" className="text-sm text-accent-text underline underline-offset-2">Voltar aos projetos</Link>} /></div>
  const allowed = isNew ? canEdit : !!existing && projectRights(existing, email, isAdmin).edit
  if (!allowed)
    return (
      <div className="py-10">
        <EmptyState
          title={isNew ? 'Só Editors e Admins criam projetos.' : 'Só o PM, os editores do projeto e os Admins editam esta ficha.'}
          action={<Link to={isNew ? '/projetos' : `/projetos/${id}`} className="text-sm text-accent-text underline underline-offset-2">Voltar</Link>}
        />
      </div>
    )
  if (!form) return null

  const set = <K extends keyof ProjectInput>(k: K, v: ProjectInput[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))
  const errors = { name: !form.name.trim(), pm: !form.pm.name.trim() }
  const backTo = isNew ? '/projetos' : `/projetos/${id}`
  const linkable = apps.filter((a) => !takenApps.has(a.id) && !form.appIds.includes(a.id)).sort((a, b) => a.name.localeCompare(b.name, 'pt'))

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    setTried(true)
    if (errors.name || errors.pm) {
      document.getElementById(errors.name ? 'f-name' : 'f-pm')?.focus()
      return
    }
    // Quem edita não pode tirar-se a si próprio de editor sem ser Admin (perderia o acesso a meio).
    const next = withAccessLists(form)
    if (!isNew && !isAdmin && !next.editorEmails.includes(email)) {
      toast('Não te podes tirar de editor deste projeto. Pede a um Admin.', 'error')
      return
    }
    setBusy(true)
    try {
      if (isNew) {
        const newId = await createProject(next, actor)
        toast('Projeto criado.')
        navigate(`/projetos/${newId}`)
      } else {
        await updateProject(id!, next, actor)
        toast('Ficha gravada.')
        navigate(`/projetos/${id}`)
      }
    } catch (err) {
      toast(`Não deu para gravar: ${(err as Error).message}`, 'error')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        title={isNew ? 'Novo projeto' : `Editar ${existing?.name ?? ''}`}
        description="Os campos seguem as colunas do Excel. Só o nome e o PM são obrigatórios."
        actions={
          <>
            <Link to={backTo} className="inline-flex h-[34px] items-center rounded-full px-3.5 font-display text-[13.5px] font-medium text-ink-subtle hover:bg-sel hover:text-ink">
              Cancelar
            </Link>
            <Button type="submit" variant="primary" loading={busy}>
              {isNew ? 'Criar projeto' : 'Gravar'}
            </Button>
          </>
        }
      />
      <Panel className="px-5 py-7 sm:px-8 sm:py-8">
        <Section id="identificacao" title="Identificação">
          <Field label="Id Projeto" htmlFor="f-id" hint="Fica NEW até ter o código FD.">
            <Input id="f-id" value={form.code} onChange={(e) => set('code', e.target.value)} className="font-mono" autoComplete="off" />
          </Field>
          <Field label="Equipa" htmlFor="f-team" required>
            <Segmented<Team> label="Equipa" value={form.team} onChange={(v) => set('team', v)} className="w-fit" options={TEAMS.map((t) => ({ value: t, label: t }))} />
          </Field>
          <Field label="Macro projeto" htmlFor="f-macro" hint="Escolhe um que já existe ou escreve um novo.">
            <Combobox id="f-macro" value={form.macro} onChange={(v) => set('macro', v)} options={macros} />
          </Field>
          <Field label="Projeto" htmlFor="f-name" required error={tried && errors.name ? 'Dá um nome ao projeto.' : undefined}>
            <Input id="f-name" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={300} aria-invalid={(tried && errors.name) || undefined} autoComplete="off" />
          </Field>
          <Wide>
            <Field label="Description" htmlFor="f-desc">
              <Textarea id="f-desc" value={form.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
          </Wide>
          <Wide>
            <Field label="Deliverables" htmlFor="f-del" hint="Uma linha por entregável.">
              <Textarea id="f-del" value={form.deliverables} onChange={(e) => set('deliverables', e.target.value)} className="min-h-20" />
            </Field>
          </Wide>
        </Section>

        <Section id="pessoas" title="Pessoas" description="Os membros criam to-dos; os marcados com Edita mudam a ficha e o estado. Os outros papéis são só informação, como no Excel.">
          <PmField value={form.pm} onChange={(pm) => set('pm', pm)} invalid={tried && errors.pm} />
          <Wide>
            <Field label="Membros" htmlFor="f-mem">
              <MembersField value={form.members} editors={form.editorEmails} pmEmail={form.pm.email} onChange={(members, editorEmails) => setForm((f) => (f ? { ...f, members, editorEmails } : f))} />
            </Field>
          </Wide>
          <Field label="Approver" htmlFor="f-ap1">
            <Input id="f-ap1" value={form.approver1} onChange={(e) => set('approver1', e.target.value)} />
          </Field>
          <Field label="Approver (2.º)" htmlFor="f-ap2">
            <Input id="f-ap2" value={form.approver2} onChange={(e) => set('approver2', e.target.value)} />
          </Field>
          <Field label="Supporter" htmlFor="f-sup">
            <Input id="f-sup" value={form.supporter} onChange={(e) => set('supporter', e.target.value)} />
          </Field>
          <Field label="Consulted" htmlFor="f-con">
            <Input id="f-con" value={form.consulted} onChange={(e) => set('consulted', e.target.value)} />
          </Field>
          <Field label="Steering" htmlFor="f-ste">
            <Input id="f-ste" value={form.steering} onChange={(e) => set('steering', e.target.value)} />
          </Field>
          <Field label="Acompanhamento em fórum" htmlFor="f-for">
            <Segmented<Forum> label="Acompanhamento em fórum" value={form.forum} onChange={(v) => set('forum', v)} className="w-fit" options={FORUMS.map((f) => ({ value: f, label: f }))} />
          </Field>
        </Section>

        <Section id="planeamento" title="Planeamento e impacto">
          <Field label="Data de início estimada" htmlFor="f-s">
            <Input id="f-s" type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
          </Field>
          <Field label="Data de fim estimada" htmlFor="f-e" error={form.startDate && form.endDate && form.endDate < form.startDate ? 'O fim é antes do início.' : undefined}>
            <Input id="f-e" type="date" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} />
          </Field>
          <Field label="Budget / estimativa de esforço" htmlFor="f-b">
            <Input id="f-b" value={form.budget} onChange={(e) => set('budget', e.target.value)} />
          </Field>
          <Field label="Impacto estimado" htmlFor="f-ie">
            <Input id="f-ie" value={form.impactEst} onChange={(e) => set('impactEst', e.target.value)} />
          </Field>
          <Field label="Impacto real" htmlFor="f-ir">
            <Input id="f-ir" value={form.impactReal} onChange={(e) => set('impactReal', e.target.value)} />
          </Field>
          <Field label="Apps ligadas" htmlFor="f-apps" hint="Apps do Agentic Hub que nasceram deste projeto. Cada app só pode estar num projeto.">
            <div className="flex flex-col gap-2">
              {form.appIds.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {form.appIds.map((aid) => {
                    const a = apps.find((x) => x.id === aid)
                    return (
                      <span key={aid} className="tg py-1 pr-1">
                        {a?.name ?? 'App apagada'}
                        <button type="button" onClick={() => set('appIds', form.appIds.filter((x) => x !== aid))} aria-label={`Desligar ${a?.name ?? 'app'}`} className="flex size-5 items-center justify-center rounded-full hover:bg-sel">
                          <X size={10} aria-hidden />
                        </button>
                      </span>
                    )
                  })}
                </div>
              ) : null}
              <Select id="f-apps" value="" onChange={(e) => e.target.value && set('appIds', [...form.appIds, e.target.value])}>
                <option value="">{linkable.length ? 'Ligar uma app' : 'Não há apps por ligar'}</option>
                {linkable.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </div>
          </Field>
        </Section>
        {isNew ? <p className="mt-6 text-[12.5px] text-ink-subtle">O estado começa em Not Started com 0%. Muda-se depois em Atualizar estado.</p> : null}
      </Panel>
    </form>
  )
}
