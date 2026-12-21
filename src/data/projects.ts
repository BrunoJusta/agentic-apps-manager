import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { normalizeProject, withAccessLists } from '../lib/projects'
import type { Health, Person, Project, ProjectComment, ProjectInput, ProjectTodo } from '../lib/types'
import type { Actor } from './store'

type Err = (e: Error) => void

/* ---------- Projetos ---------- */

export function subscribeProjects(cb: (rows: Project[]) => void, onErr?: Err): Unsubscribe {
  return onSnapshot(
    collection(db, 'projects'),
    (s) => cb(s.docs.map((d) => normalizeProject(d.id, d.data()))),
    onErr,
  )
}

const stamp = (actor: Actor) => ({ updatedAt: serverTimestamp(), updatedBy: actor.email })

export async function createProject(input: ProjectInput, actor: Actor): Promise<string> {
  const ref = await addDoc(collection(db, 'projects'), {
    ...withAccessLists(input),
    createdAt: serverTimestamp(),
    createdBy: actor.email,
    ...stamp(actor),
  })
  return ref.id
}

/** Grava a ficha. O estado, a % e a descrição do estado mudam só em updateProjectStatus. */
export async function updateProject(id: string, input: ProjectInput, actor: Actor) {
  const { status: _s, pct: _p, statusDesc: _d, ...rest } = withAccessLists(input)
  await updateDoc(doc(db, 'projects', id), { ...rest, ...stamp(actor) })
}

/** Muda estado, % e descrição numa só escrita, e deixa a mudança no histórico dos comentários. */
export async function updateProjectStatus(p: Project, next: { status: Health; pct: number; statusDesc: string }, actor: Actor) {
  const desc = next.statusDesc.trim()
  if (p.status === next.status && p.pct === next.pct && p.statusDesc.trim() === desc) return
  const b = writeBatch(db)
  b.update(doc(db, 'projects', p.id), {
    status: next.status,
    pct: next.pct,
    statusDesc: desc,
    statusAt: serverTimestamp(),
    statusBy: actor.email,
    statusByName: actor.name,
    ...stamp(actor),
  })
  b.set(doc(collection(db, 'projects', p.id, 'comments')), {
    kind: 'status',
    text: desc === p.statusDesc.trim() ? '' : desc,
    from: p.status,
    to: next.status,
    pctFrom: p.pct,
    pctTo: next.pct,
    by: actor.email,
    byName: actor.name,
    at: serverTimestamp(),
  })
  await b.commit()
}

export async function deleteProject(p: Project) {
  for (const sub of ['todos', 'comments'] as const) {
    const snap = await getDocs(collection(db, 'projects', p.id, sub))
    for (let i = 0; i < snap.docs.length; i += 400) {
      const b = writeBatch(db)
      snap.docs.slice(i, i + 400).forEach((d) => b.delete(d.ref))
      await b.commit()
    }
  }
  await deleteDoc(doc(db, 'projects', p.id))
}

/** Importação única do Excel: cria todos os projetos em lotes. */
export async function importProjects(inputs: ProjectInput[], actor: Actor, onProgress?: (n: number) => void): Promise<number> {
  let n = 0
  for (let i = 0; i < inputs.length; i += 200) {
    const b = writeBatch(db)
    for (const input of inputs.slice(i, i + 200)) {
      b.set(doc(collection(db, 'projects')), {
        ...withAccessLists(input),
        createdAt: serverTimestamp(),
        createdBy: actor.email,
        ...stamp(actor),
      })
      n++
    }
    await b.commit()
    onProgress?.(n)
  }
  return n
}

/* ---------- To-dos ---------- */

const toTodo = (id: string, projectId: string, d: Record<string, unknown>): ProjectTodo => {
  const a = d.assignee as Person | null | undefined
  return {
    id,
    projectId,
    text: String(d.text ?? ''),
    assignee: a && (a.email || a.name) ? { name: String(a.name ?? ''), email: String(a.email ?? '').toLowerCase() } : null,
    due: String(d.due ?? ''),
    done: d.done === true,
    doneAt: (d.doneAt as ProjectTodo['doneAt']) ?? null,
    doneBy: String(d.doneBy ?? ''),
    createdAt: (d.createdAt as ProjectTodo['createdAt']) ?? null,
    createdBy: String(d.createdBy ?? ''),
    updatedAt: (d.updatedAt as ProjectTodo['updatedAt']) ?? null,
    updatedBy: String(d.updatedBy ?? ''),
  }
}

/** Todos os to-dos de todos os projetos: dá as contagens e a vista "Os meus to-dos". São poucos. */
export function subscribeAllTodos(cb: (rows: ProjectTodo[]) => void, onErr?: Err): Unsubscribe {
  return onSnapshot(
    collectionGroup(db, 'todos'),
    (s) => cb(s.docs.filter((d) => d.ref.parent.parent?.parent.id === 'projects').map((d) => toTodo(d.id, d.ref.parent.parent!.id, d.data()))),
    onErr,
  )
}

export async function addTodo(projectId: string, t: { text: string; assignee: Person | null; due: string }, actor: Actor) {
  await addDoc(collection(db, 'projects', projectId, 'todos'), {
    projectId,
    text: t.text.trim(),
    assignee: t.assignee,
    due: t.due,
    done: false,
    createdAt: serverTimestamp(),
    createdBy: actor.email,
    ...stamp(actor),
  })
}

export async function updateTodo(t: ProjectTodo, patch: Partial<Pick<ProjectTodo, 'text' | 'assignee' | 'due' | 'done'>>, actor: Actor) {
  const extra = patch.done === undefined ? {} : patch.done ? { doneAt: serverTimestamp(), doneBy: actor.email } : { doneAt: null, doneBy: '' }
  await updateDoc(doc(db, 'projects', t.projectId, 'todos', t.id), { ...patch, ...extra, ...stamp(actor) })
}

export async function deleteTodo(t: ProjectTodo) {
  await deleteDoc(doc(db, 'projects', t.projectId, 'todos', t.id))
}

/* ---------- Comentários ---------- */

export function subscribeComments(projectId: string, cb: (rows: ProjectComment[]) => void, onErr?: Err): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'projects', projectId, 'comments'), orderBy('at', 'desc')),
    (s) =>
      cb(
        s.docs.map((d) => {
          const x = d.data()
          return {
            id: d.id,
            kind: x.kind === 'status' ? 'status' : 'comment',
            text: String(x.text ?? ''),
            by: String(x.by ?? ''),
            byName: String(x.byName ?? ''),
            at: x.at ?? null,
            from: x.from,
            to: x.to,
            pctFrom: x.pctFrom,
            pctTo: x.pctTo,
          } satisfies ProjectComment
        }),
      ),
    onErr,
  )
}

export async function addComment(projectId: string, text: string, actor: Actor) {
  await addDoc(collection(db, 'projects', projectId, 'comments'), {
    kind: 'comment',
    text: text.trim(),
    by: actor.email,
    byName: actor.name,
    at: serverTimestamp(),
  })
}

export async function deleteComment(projectId: string, id: string) {
  await deleteDoc(doc(db, 'projects', projectId, 'comments', id))
}
