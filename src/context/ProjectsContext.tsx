import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { subscribeAllTodos, subscribeProjects } from '../data/projects'
import type { Project, ProjectTodo } from '../lib/types'

interface ProjectsState {
  projects: Project[]
  loading: boolean
  error: string | null
  byId: (id: string) => Project | undefined
  /** Projeto a que uma app do Agentic Hub está ligada (no máximo um). */
  projectOfApp: (appId: string) => Project | undefined
  todos: ProjectTodo[]
  /** To-dos por fazer atribuídos a quem tem a sessão aberta. */
  myOpenTodos: number
}

const Ctx = createContext<ProjectsState | null>(null)

export function ProjectsProvider({ children }: { children: ReactNode }) {
  const { status, email } = useAuth()
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [todos, setTodos] = useState<ProjectTodo[]>([])

  useEffect(() => {
    if (status !== 'ready') return
    setLoading(true)
    return subscribeProjects(
      (rows) => {
        setProjects(rows)
        setLoading(false)
        setError(null)
      },
      (e) => {
        setError(e.message)
        setLoading(false)
      },
    )
  }, [status])

  useEffect(() => {
    if (status !== 'ready') return
    return subscribeAllTodos(setTodos, () => setTodos([]))
  }, [status])

  const value = useMemo<ProjectsState>(() => {
    const ids = new Set(projects.map((p) => p.id))
    const live = todos.filter((t) => ids.has(t.projectId))
    return {
      projects,
      loading,
      error,
      byId: (id) => projects.find((p) => p.id === id),
      projectOfApp: (appId) => projects.find((p) => p.appIds.includes(appId)),
      todos: live,
      myOpenTodos: live.filter((t) => !t.done && t.assignee?.email === email).length,
    }
  }, [projects, loading, error, todos, email])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useProjects() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useProjects fora do ProjectsProvider')
  return v
}
