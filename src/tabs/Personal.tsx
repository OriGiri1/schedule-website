import { useMemo, useState } from 'react'
import { ArrowLeft, Download, Plus, RotateCcw, Search } from 'lucide-react'
import { Modal } from '../components/Modal'
import { TimetableGrid } from '../components/TimetableGrid'
import { btn, card, label, select } from '../components/ui'
import { DAYS, clash, fold, slotLabel, type Course } from '../lib/tkb'

type Props = {
  courses: Course[]
  personal: Course[]
  group: string[]
  gvName: (ma: string) => string
  notice: string
  onAdd: (list: Course[], label: string) => void
  onRemove: (c: Course) => void
  onClear: () => void
  onExport: () => void
}

type Dialog = { kind: 'pick' } | { kind: 'cell'; day: number; period: number } | { kind: 'clear' } | null

export function Personal({ courses, personal, group, gvName, notice, onAdd, onRemove, onClear, onExport }: Props) {
  const classes = useMemo(() => [...new Set(courses.map((c) => c.cls))].sort(), [courses])
  const [cls, setCls] = useState('')
  const [dialog, setDialog] = useState<Dialog>(null)
  const noData = !courses.length
  const unscheduled = personal.filter((c) => !c.slots.length)

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold">Lịch cá nhân</h2>
          <p className="text-sm text-slate-500">
            {personal.length ? `${personal.length} học phần · tự lưu trên trình duyệt này` : 'Chưa có môn nào. Nạp một lớp hoặc bấm vào ô trống để thêm.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.ghost} disabled={!personal.length} onClick={() => setDialog({ kind: 'clear' })}>
            <RotateCcw size={16} /> Làm mới
          </button>
          <button type="button" className={btn.excel} disabled={!personal.length} onClick={onExport}>
            <Download size={16} /> Xuất Excel lịch
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        <div className="divide-y divide-line rounded-xl border border-line bg-slate-50/60">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <span className={`${label} sm:w-44`}>Nạp toàn bộ 1 lớp</span>
            <div className="flex flex-1 flex-wrap gap-2">
              <select aria-label="Chọn mã lớp để nạp" className={`${select} min-w-48 flex-1 sm:flex-none`} value={cls} onChange={(e) => setCls(e.target.value)} disabled={noData}>
                <option value="">Chọn mã lớp</option>
                {group.length > 0 && (
                  <optgroup label="Nhóm đang xem">
                    {group.filter((g) => classes.includes(g)).map((g) => <option key={`g${g}`} value={g}>{g}</option>)}
                  </optgroup>
                )}
                <optgroup label="Tất cả lớp">
                  {classes.map((c) => <option key={c} value={c}>{c}</option>)}
                </optgroup>
              </select>
              <button
                type="button"
                className={btn.primary}
                disabled={!cls}
                onClick={() => onAdd(courses.filter((c) => c.cls === cls), `lớp ${cls}`)}
              >
                Nạp lịch lớp này
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <span className={`${label} sm:w-44`}>Thêm lẻ 1 môn</span>
            <button type="button" className={`${btn.ghost} justify-start sm:w-80`} disabled={noData} onClick={() => setDialog({ kind: 'pick' })}>
              <Search size={16} className="text-slate-400" /> Chọn môn để thêm…
            </button>
          </div>
        </div>

        {noData && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">Nạp file TKB ở mục ① để thêm môn. Lịch đã lưu vẫn hiện bên dưới.</p>}
        <p aria-live="polite" className={notice ? 'rounded-lg bg-blue-50 px-4 py-3 text-sm text-primary-dark' : 'sr-only'}>{notice}</p>

        <TimetableGrid
          caption="Lưới lịch cá nhân"
          courses={personal}
          gvName={gvName}
          showClass
          onRemove={onRemove}
          onEmptyClick={noData ? undefined : (day, period) => setDialog({ kind: 'cell', day, period })}
        />
        {unscheduled.length > 0 && <p className="text-sm text-slate-500">Chưa có lịch trên lưới: {unscheduled.map((c) => c.name).join(', ')}</p>}
      </div>

      {dialog?.kind === 'clear' && (
        <Modal title="Xóa toàn bộ lịch cá nhân?" onClose={() => setDialog(null)}>
          <p className="text-slate-600">{personal.length} học phần sẽ bị gỡ khỏi lịch. Không hoàn tác được.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className={btn.ghost} onClick={() => setDialog(null)}>Giữ lại</button>
            <button
              type="button"
              className={btn.danger}
              onClick={() => {
                onClear()
                setDialog(null)
              }}
            >
              Xóa hết
            </button>
          </div>
        </Modal>
      )}
      {(dialog?.kind === 'pick' || dialog?.kind === 'cell') && (
        <AddDialog
          mode={dialog}
          courses={courses}
          personal={personal}
          group={group}
          gvName={gvName}
          onClose={() => setDialog(null)}
          onAdd={(c) => {
            setDialog(null)
            onAdd([c], c.name)
          }}
        />
      )}
    </section>
  )
}

type AddProps = {
  mode: { kind: 'pick' } | { kind: 'cell'; day: number; period: number }
  courses: Course[]
  personal: Course[]
  group: string[]
  gvName: (ma: string) => string
  onClose: () => void
  onAdd: (c: Course) => void
}

function AddDialog({ mode, courses, personal, group, gvName, onClose, onAdd }: AddProps) {
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState('')
  const has = new Set(personal.map((c) => c.id))
  const fq = fold(q.trim())
  const hit = (c: Course) => !fq || fold(c.name).includes(fq) || fold(gvName(c.gv)).includes(fq) || c.id.includes(fq) || fold(c.cls).includes(fq)
  const byGroup = (a: Course, b: Course) => Number(group.includes(b.cls)) - Number(group.includes(a.cls)) || a.name.localeCompare(b.name, 'vi') || a.cls.localeCompare(b.cls)

  const count = new Map<string, number>()
  if (mode.kind === 'pick' && !subject) for (const c of courses) if (c.slots.length && hit(c)) count.set(c.name, (count.get(c.name) ?? 0) + 1)
  const subjects = [...count].sort((a, b) => a[0].localeCompare(b[0], 'vi'))

  let title = 'Thêm môn vào lịch'
  let sections: Course[] = []
  if (mode.kind === 'cell') {
    title = `Môn học vào ${DAYS[mode.day]}, tiết ${mode.period}`
    sections = courses
      .filter((c) => !has.has(c.id) && c.slots.some((s) => s.day === mode.day && s.start <= mode.period && s.end >= mode.period))
      .filter((c) => !personal.some((p) => clash(c, p)))
      .filter(hit)
      .sort(byGroup)
  } else if (subject) {
    const nameHit = !fq || fold(subject).includes(fq)
    sections = courses.filter((c) => c.name === subject && c.slots.length && (nameHit || hit(c))).sort(byGroup)
  }

  const search = (placeholder: string) => (
    <div className="relative">
      <Search size={16} className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" />
      <input
        autoFocus
        aria-label={placeholder}
        className="h-11 w-full rounded-lg border border-line pl-10 pr-3 text-[15px] outline-none placeholder:text-slate-400 focus:border-primary focus:ring-3 focus:ring-primary/15"
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </div>
  )

  return (
    <Modal title={title} onClose={onClose} wide>
      {mode.kind === 'pick' && (
        <ol className="mb-4 flex items-center gap-3 text-sm font-semibold">
          <li className={`rounded-full px-3 py-1 ${subject ? 'bg-slate-100 text-slate-500' : 'bg-primary text-white'}`}>1. Chọn môn</li>
          <li aria-hidden className="h-px flex-1 bg-line" />
          <li className={`rounded-full px-3 py-1 ${subject ? 'bg-primary text-white' : 'bg-slate-100 text-slate-500'}`}>2. Chọn lớp học phần</li>
        </ol>
      )}

      {mode.kind === 'pick' && !subject ? (
        <>
          {search('Tên môn, tên giảng viên hoặc mã lớp')}
          <p className={`mt-4 mb-2 ${label}`}>{subjects.length} môn</p>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {subjects.slice(0, 150).map(([name, n]) => (
              <li key={name}>
                <button type="button" onClick={() => setSubject(name)} className="flex w-full items-baseline justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50 focus-visible:bg-blue-50 focus-visible:outline-none">
                  <span>{name}</span>
                  <span className="shrink-0 text-xs text-slate-500">{n} lớp HP</span>
                </button>
              </li>
            ))}
          </ul>
          {subjects.length > 150 && <p className="mt-2 text-sm text-slate-500">Gõ thêm để thu hẹp danh sách.</p>}
        </>
      ) : (
        <>
          {mode.kind === 'pick' ? (
            <div className="mb-3 flex items-center gap-2">
              <button type="button" className={`${btn.ghost} h-9 px-3`} onClick={() => setSubject('')}>
                <ArrowLeft size={16} /> Đổi môn
              </button>
              <p className="font-semibold">{subject}</p>
            </div>
          ) : (
            <div className="mb-3">{search('Lọc theo tên môn, giảng viên, mã lớp')}</div>
          )}
          {mode.kind === 'cell' && <p className="mb-2 text-sm text-slate-500">{sections.length} lớp học phần có tiết này và không trùng lịch hiện tại.</p>}
          {sections.length === 0 ? (
            <p className="py-8 text-center text-slate-500">Không có lớp học phần phù hợp.</p>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {sections.slice(0, 150).map((c) => {
                const other = personal.find((p) => clash(c, p))
                const added = has.has(c.id)
                return (
                  <li key={c.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="font-semibold text-ink">
                        {mode.kind === 'cell' ? c.name : `Lớp ${c.cls}`}{' '}
                        <span className="font-mono text-xs font-normal text-slate-500">{c.id}</span>
                      </p>
                      <p className="text-slate-600">{[mode.kind === 'cell' ? `Lớp ${c.cls}` : '', gvName(c.gv), c.weeks && `Tuần ${c.weeks.replaceAll(';', ', ')}`].filter(Boolean).join(' · ')}</p>
                      <p className="text-slate-600">{c.slots.map(slotLabel).join(' | ')}</p>
                      {other && !added && <p className="mt-1 text-rose-700">Trùng với {other.name} (lớp {other.cls})</p>}
                    </div>
                    <button type="button" disabled={added} className={`${btn.ghost} h-9 shrink-0 px-3 text-primary`} onClick={() => onAdd(c)}>
                      <Plus size={16} /> {added ? 'Đã có' : 'Thêm'}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </Modal>
  )
}
