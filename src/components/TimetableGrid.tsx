import { Plus, X } from 'lucide-react'
import { DAYS, PERIODS, SESSIONS, colorOf, layoutDay, periodCount, weeksLabel, type Course } from '../lib/tkb'

type Props = {
  courses: Course[]
  gvName: (ma: string) => string
  showClass?: boolean
  onRemove?: (c: Course) => void
  onEmptyClick?: (day: number, period: number) => void
  caption: string
}

const LEFT = [64, 48, 60, 60] // Buổi, Tiết, from, to
const STICKY = LEFT.map((_, i) => LEFT.slice(0, i).reduce((a, b) => a + b, 0))
const LANE_MIN = 136

export function TimetableGrid({ courses, gvName, showClass, onRemove, onEmptyClick, caption }: Props) {
  const n = periodCount(courses)
  const days = DAYS.map((_, d) =>
    layoutDay(courses.flatMap((c) => c.slots.filter((s) => s.day === d && s.start <= n).map((slot) => ({ c, slot })))),
  )
  const covered = new Set(days.flatMap((d, i) => d.placed.flatMap(({ slot }) => range(slot.start, Math.min(slot.end, n)).map((p) => `${i}-${p}`))))
  const minWidth = LEFT.reduce((a, b) => a + b, 0) + days.reduce((a, d) => a + d.lanes * LANE_MIN, 0)
  const template = `${LEFT.map((w) => `${w}px`).join(' ')} ${days.map((d) => `minmax(${d.lanes * LANE_MIN}px, ${d.lanes}fr)`).join(' ')}`
  const sticky = (i: number) => ({ position: 'sticky' as const, left: STICKY[i], zIndex: 2 })
  const rowTop = (p: number) => (p === 6 || p === 11 ? 'border-t-slate-300' : 'border-t-line')

  return (
    <div className="overflow-x-auto rounded-xl border border-line" role="region" aria-label={caption} tabIndex={0}>
      <div className="grid text-sm" style={{ gridTemplateColumns: template, gridTemplateRows: `44px repeat(${n}, minmax(50px, auto))`, minWidth }}>
        {['Buổi', 'Tiết'].map((h, i) => (
          <div key={h} style={{ ...sticky(i), gridRow: 1, gridColumn: i + 1 }} className="flex items-center justify-center bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
            {h}
          </div>
        ))}
        <div style={{ ...sticky(2), gridRow: 1, gridColumn: '3 / span 2' }} className="flex items-center justify-center border-r border-line bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
          Giờ học
        </div>
        {DAYS.map((d, i) => (
          <div key={d} style={{ gridRow: 1, gridColumn: 5 + i }} className="flex items-center justify-center border-l border-line bg-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-600">
            {d}
          </div>
        ))}

        {SESSIONS.filter((s) => s.from <= n).map((s) => (
          <div
            key={s.name}
            style={{ ...sticky(0), gridColumn: 1, gridRow: `${s.from + 1} / ${Math.min(s.to, n) + 2}` }}
            className="flex items-center justify-center border-t border-t-slate-300 bg-white font-semibold"
          >
            {s.name}
          </div>
        ))}
        {range(1, n).flatMap((p) => {
          const t = PERIODS[p - 1]
          const cls = `flex items-center justify-center border-t bg-white ${rowTop(p)}`
          return [
            <div key={`p${p}`} style={{ ...sticky(1), gridColumn: 2, gridRow: p + 1 }} className={`${cls} font-semibold`}>{p}</div>,
            <div key={`f${p}`} style={{ ...sticky(2), gridColumn: 3, gridRow: p + 1 }} className={`${cls} tabular-nums text-slate-500`}>{t.from}</div>,
            <div key={`t${p}`} style={{ ...sticky(3), gridColumn: 4, gridRow: p + 1 }} className={`${cls} border-r border-r-line tabular-nums text-slate-500`}>{t.to}</div>,
          ]
        })}

        {days.map((day, d) => (
          <div
            key={d}
            className="grid border-l border-line"
            style={{ gridColumn: 5 + d, gridRow: `2 / ${n + 2}`, gridTemplateRows: 'subgrid', gridTemplateColumns: `repeat(${day.lanes}, minmax(0, 1fr))` }}
          >
            {range(1, n).map((p) => {
              const style = { gridRow: p, gridColumn: '1 / -1' }
              const cls = `border-t ${rowTop(p)}`
              return onEmptyClick && !covered.has(`${d}-${p}`) ? (
                <button
                  key={p}
                  type="button"
                  style={style}
                  aria-label={`Thêm môn vào ${DAYS[d]}, tiết ${p}`}
                  onClick={() => onEmptyClick(d, p)}
                  className={`${cls} group flex items-center justify-center text-slate-400 transition hover:bg-blue-50 hover:text-primary focus-visible:bg-blue-50 focus-visible:outline-none`}
                >
                  <Plus size={16} className="opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" />
                </button>
              ) : (
                <div key={p} style={style} className={cls} />
              )
            })}
            {day.placed.map(({ c, slot, lane }) => {
              const col = colorOf(c.name)
              const meta = [gvName(c.gv), showClass ? `Lớp ${c.cls}` : '', slot.room].filter(Boolean).join(' · ')
              return (
                <div
                  key={`${c.id}-${slot.start}`}
                  style={{ gridRow: `${slot.start} / ${Math.min(slot.end, n) + 1}`, gridColumn: lane + 1, background: col.bg, borderColor: col.border }}
                  className="group relative z-[1] m-[3px] flex flex-col items-center justify-center rounded-lg border px-2.5 py-2 text-center"
                >
                  <p className="text-[13px] font-semibold leading-snug text-ink">{c.name}</p>
                  <p className="mt-1 text-xs leading-snug text-slate-700">{meta}</p>
                  {c.weeks && <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{weeksLabel(c.weeks)}</p>}
                  {onRemove && (
                    <button
                      type="button"
                      aria-label={`Gỡ ${c.name} (${c.id}) khỏi lịch`}
                      title="Gỡ môn này"
                      onClick={() => onRemove(c)}
                      className="absolute right-1 top-1 grid size-7 place-items-center rounded-md bg-white/85 text-slate-600 opacity-0 shadow-sm transition hover:bg-white hover:text-rose-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function range(a: number, b: number) {
  return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i)
}
