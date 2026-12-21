import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { CaretDown, Check, Flag, Funnel, GithubLogo, Gauge, MagnifyingGlass, MapPin, SquaresFour, Stack, User, UserCircle, Warning, X } from '@phosphor-icons/react'
import { useApps } from '../context/AppsContext'
import { allTags } from '../lib/app-utils'
import { Dot } from './ui'
import { isFinished, MATURITIES, PRIORITIES, REPO_ACCOUNTS, STATUSES } from '../lib/constants'
import { areaColor, STATUS_COLORS } from '../lib/colors'
import { NO_OWNER, useFilters, type GroupBy } from '../lib/filters'

interface Option {
  value: string
  label: string
  color?: string
}

/**
 * Chip com menu. Mostra o nome do filtro e, quando ativo, o valor escolhido em destaque.
 * O menu fecha com Esc, com clique fora, ou ao escolher.
 */
export function FilterChip({
  icon,
  label,
  value,
  options,
  onChange,
  allLabel = 'Todas',
  clearable = true,
  searchable,
  align = 'left',
}: {
  icon: ReactNode
  label: string
  value: string
  options: Option[]
  onChange: (v: string) => void
  allLabel?: string
  clearable?: boolean
  searchable?: boolean
  align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  // Abre para cima quando não há espaço por baixo (por exemplo, no fim da página).
  const [up, setUp] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const active = value !== ''
  const highlighted = active && clearable
  const current = options.find((o) => o.value === value)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        ref.current?.querySelector<HTMLButtonElement>('button')?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    requestAnimationFrame(() => {
      const el = listRef.current?.querySelector<HTMLElement>(searchable ? 'input' : '[aria-checked="true"], [role="menuitemradio"]')
      el?.focus()
    })
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, searchable])

  const shown = searchable && q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options
  const pick = (v: string) => {
    onChange(v)
    setOpen(false)
    setQ('')
  }

  const moveFocus = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])
    const i = items.indexOf(document.activeElement as HTMLElement)
    const next = e.key === 'ArrowDown' ? items[Math.min(i + 1, items.length - 1)] : items[Math.max(i - 1, 0)]
    next?.focus()
  }

  return (
    <div ref={ref} className="relative shrink-0">
      <div
        className={clsx(
          'flex h-[34px] items-center rounded-full font-display text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150',
          highlighted ? 'bg-accent-soft text-ink shadow-[inset_0_0_0_1px_var(--accent-line)]' : 'bg-surface-1 text-ink-muted shadow-ring hover:bg-surface-2 hover:text-ink',
        )}
      >
        <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => {
            if (!open && ref.current) {
              const r = ref.current.getBoundingClientRect()
              const need = Math.min(options.length * 38 + (searchable ? 48 : 0) + 24, 360)
              setUp(window.innerHeight - r.bottom < need && r.top > window.innerHeight - r.bottom)
            }
            setOpen((o) => !o)
          }} className={clsx('flex h-full items-center gap-1.5 rounded-full pl-3 transition-transform active:scale-[0.97]', active && clearable ? 'pr-1.5' : 'pr-3')}>
          <span aria-hidden className={highlighted ? 'text-accent-text' : 'text-ink-subtle'}>
            {icon}
          </span>
          <span className={active ? (highlighted ? 'text-accent-text' : 'text-ink-subtle') : ''}>{label}</span>
          {active ? (
            <span className={clsx('flex max-w-40 items-center gap-1.5 truncate', highlighted ? 'text-ink' : 'text-ink')}>
              {current?.color ? <Dot color={current.color} /> : null}
              {current?.label ?? value}
            </span>
          ) : null}
          {!active || !clearable ? <CaretDown size={11} className={highlighted ? 'text-accent-text' : 'text-ink-tertiary'} aria-hidden /> : null}
        </button>
        {active && clearable ? (
          <button type="button" onClick={() => onChange('')} aria-label={`Limpar ${label}`} className="mr-1.5 flex size-6 items-center justify-center rounded-full text-accent-text hover:bg-white hover:text-ink">
            <X size={11} weight="bold" aria-hidden />
          </button>
        ) : null}
      </div>

      {open ? (
        <div ref={listRef} role="menu" aria-label={label} onKeyDown={moveFocus} className={clsx('enter absolute z-40', up ? 'bottom-full mb-2' : 'top-full mt-2', align === 'right' ? 'right-0' : 'left-0', 'w-60 overflow-hidden rounded-xl bg-surface-1 p-1.5 shadow-panel')}>
          {searchable ? (
            <div className="mb-1 flex items-center gap-2 border-b border-hairline px-2 pb-1.5">
              <MagnifyingGlass size={13} className="text-ink-tertiary" aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && shown[0]) pick(shown[0].value)
                  moveFocus(e)
                }}
                placeholder={`Procurar ${label.toLowerCase()}…`}
                aria-label={`Procurar ${label.toLowerCase()}`}
                className="h-7 w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-none"
                autoComplete="off"
              />
            </div>
          ) : null}
          <div className="max-h-64 overflow-y-auto overscroll-contain pt-1">
            {clearable ? (
              <MenuItem checked={value === ''} onClick={() => pick('')}>
                {allLabel}
              </MenuItem>
            ) : null}
            {shown.map((o) => (
              <MenuItem key={o.value} checked={value === o.value} onClick={() => pick(o.value)} color={o.color}>
                {o.label}
              </MenuItem>
            ))}
            {shown.length === 0 ? <p className="px-2.5 py-2 text-[12px] text-ink-subtle">Sem resultados</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** Interruptor com o desenho dos FilterChip: pílula, ícone, acento quando ligado. */
export function ToggleChip({ icon, label, on, onToggle }: { icon: ReactNode; label: string; on: boolean; onToggle: () => void }) {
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

/** Botão "Limpar (n)" no fim das barras de filtros. */
export function ClearFilters({ count, onClear }: { count: number; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} className="flex h-[30px] shrink-0 items-center gap-1 rounded-full px-2.5 font-display text-[12.5px] font-medium whitespace-nowrap text-ink-subtle transition-colors hover:bg-sel hover:text-ink">
      <Funnel size={13} aria-hidden />
      Limpar ({count})
    </button>
  )
}

function MenuItem({ checked, onClick, children, color }: { checked: boolean; onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      onClick={onClick}
      className={clsx('flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left font-display text-[13px] font-medium outline-none focus-visible:bg-sel', checked ? 'text-ink' : 'text-ink-muted hover:bg-sel hover:text-ink')}
    >
      <span className="flex size-3.5 shrink-0 items-center justify-center text-ink" aria-hidden>
        {checked ? <Check size={13} weight="bold" /> : null}
      </span>
      {color ? <Dot color={color} /> : null}
      <span className="truncate">{children}</span>
    </button>
  )
}

export function GroupByChip() {
  const { filters: f, set } = useFilters()
  return (
    <FilterChip
      icon={<SquaresFour size={14} />}
      label="Agrupar por"
      value={f.group}
      clearable={false}
      align="right"
      options={[
        { value: 'status', label: 'Estado' },
        { value: 'maturity', label: 'Maturidade' },
        { value: 'account', label: 'Repositório' },
        { value: 'area', label: 'Área' },
      ]}
      onChange={(v) => set({ group: v as GroupBy })}
    />
  )
}

export function FiltersBar({ trailing, summary }: { trailing?: ReactNode; summary?: ReactNode }) {
  const { filters: f, set, count, clear } = useFilters()
  const { apps } = useApps()
  // O board só mostra apps em curso, por isso as opções vêm só dessas.
  const live = useMemo(() => apps.filter((a) => !isFinished(a.status)), [apps])
  const sortPt = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'))
  const tags = useMemo(() => sortPt(live.flatMap(allTags)), [live])
  const owners = useMemo(() => sortPt(live.map((a) => a.owner.name.trim())), [live])
  const areas = useMemo(() => sortPt(live.map((a) => a.area.trim())), [live])

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-56">
          <MagnifyingGlass size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-tertiary" aria-hidden />
          <input
            type="search"
            value={f.q}
            onChange={(e) => set({ q: e.target.value })}
            placeholder="Filtrar apps…"
            aria-label="Filtrar apps por nome, pessoa ou stack"
            className="h-[34px] w-full rounded-full bg-surface-1 pr-3 pl-8 text-[13px] text-ink shadow-ring placeholder:text-ink-tertiary transition-[box-shadow] duration-150 focus:shadow-[0_0_0_1px_var(--accent),0_0_0_4px_var(--accent-tint)] focus:outline-none focus-visible:outline-none"
            autoComplete="off"
          />
        </div>

        <span aria-hidden className="mx-1 hidden h-5 w-px bg-hairline-strong sm:block" />

        <FilterChip icon={<Flag size={14} />} label="Estado" value={f.status} allLabel="Todos" options={STATUSES.filter((s) => !isFinished(s.key)).map((s) => ({ value: s.key, label: s.label, color: STATUS_COLORS[s.key] }))} onChange={(v) => set({ status: v as never })} />
        <FilterChip icon={<UserCircle size={14} />} label="Owner" value={f.owner} allLabel="Todos" searchable options={[...owners.map((n) => ({ value: n, label: n })), { value: NO_OWNER, label: 'Sem owner' }]} onChange={(v) => set({ owner: v })} />
        {areas.length ? <FilterChip icon={<MapPin size={14} />} label="Área" value={f.area} allLabel="Todas" searchable options={areas.map((a) => ({ value: a, label: a, color: areaColor(a) }))} onChange={(v) => set({ area: v })} /> : null}
        <FilterChip icon={<Gauge size={14} />} label="Maturidade" value={f.maturity} options={MATURITIES.map((m) => ({ value: m.key, label: m.label }))} onChange={(v) => set({ maturity: v as never })} />
        <FilterChip icon={<Warning size={14} />} label="Prioridade" value={f.priority} options={PRIORITIES.map((m) => ({ value: m.key, label: m.label }))} onChange={(v) => set({ priority: v as never })} />
        <FilterChip
          icon={<GithubLogo size={14} />}
          label="Repositório"
          value={f.account}
          allLabel="Todos"
          options={[...REPO_ACCOUNTS.map((m) => ({ value: m.key as string, label: m.label })), { value: 'none', label: 'Sem conta definida' }]}
          onChange={(v) => set({ account: v as never })}
        />
        {tags.length ? <FilterChip icon={<Stack size={14} />} label="Stack" value={f.tag} allLabel="Toda a stack" options={tags.map((t) => ({ value: t, label: t }))} onChange={(v) => set({ tag: v })} searchable /> : null}
        <ToggleChip icon={<User size={14} />} label="Só as minhas" on={f.mine} onToggle={() => set({ mine: !f.mine })} />
        {count ? <ClearFilters count={count} onClear={clear} /> : null}
      </div>

      {summary || trailing ? (
        <div className="flex flex-wrap items-center gap-2">
          {summary ? <div className="text-[13px] text-ink-subtle" aria-live="polite">{summary}</div> : null}
          {trailing ? <div className="ml-auto shrink-0">{trailing}</div> : null}
        </div>
      ) : null}
    </div>
  )
}
