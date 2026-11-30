import { useMemo, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { Combobox, type Opt } from '../components/Combobox'
import { btn, card, label, select } from '../components/ui'
import { DAYS, SESSIONS, fold, slotLabel, type Course } from '../lib/tkb'

type Props = {
  courses: Course[]
  group: string[]
  gvName: (ma: string) => string
  inPersonal: Set<string>
  onAdd: (c: Course) => void
}

const LIMIT = 200

export function BySubject({ courses, group, gvName, inPersonal, onAdd }: Props) {
  const [pickedScope, setScope] = useState<'group' | 'all'>('group')
  const scope = group.length ? pickedScope : 'all'
  const [subject, setSubject] = useState('')
  const [gvText, setGvText] = useState('')
  const [gvCode, setGvCode] = useState('')
  const [day, setDay] = useState(-1)
  const [session, setSession] = useState('')

  const pool = useMemo(() => (scope === 'group' ? courses.filter((c) => group.includes(c.cls)) : courses), [scope, group, courses])

  const subjectOpts = useMemo<Opt[]>(() => {
    const count = new Map<string, number>()
    for (const c of pool) count.set(c.name, (count.get(c.name) ?? 0) + 1)
    return [...count].sort((a, b) => a[0].localeCompare(b[0], 'vi')).map(([name, n]) => ({ value: name, label: name, hint: `${n} lớp` }))
  }, [pool])

  const gvOpts = useMemo<Opt[]>(() => {
    const count = new Map<string, number>()
    for (const c of pool) count.set(c.gv, (count.get(c.gv) ?? 0) + 1)
    return [...count]
      .map(([ma, n]) => ({ value: ma, label: gvName(ma), hint: `${n} lớp` }))
      .sort((a, b) => a.label.localeCompare(b.label, 'vi'))
  }, [pool, gvName])

  const results = useMemo(() => {
    const q = fold(subject.trim())
    const g = fold(gvText.trim())
    const ses = SESSIONS.find((s) => s.name === session)
    return pool
      .filter((c) => !q || fold(c.name).includes(q) || c.id.includes(q))
      .filter((c) => (gvCode ? c.gv === gvCode : !g || fold(gvName(c.gv)).includes(g) || c.gv.includes(g)))
      .filter((c) => c.slots.some((s) => (day < 0 || s.day === day) && (!ses || (s.start <= ses.to && s.end >= ses.from))) || (day < 0 && !ses))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.cls.localeCompare(b.cls))
  }, [pool, subject, gvText, gvCode, day, session, gvName])

  const filtered = subject || gvText || day >= 0 || session
  const reset = () => {
    setSubject('')
    setGvText('')
    setGvCode('')
    setDay(-1)
    setSession('')
  }

  return (
    <div className="space-y-4">
      <section className={`${card} space-y-4 p-5`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-semibold">Phạm vi:</span>
          {(
            [
              ['group', `Nhóm đã chọn (${group.length} lớp)`],
              ['all', 'Toàn trường'],
            ] as const
          ).map(([v, text]) => (
            <button
              key={v}
              type="button"
              aria-pressed={scope === v}
              disabled={v === 'group' && !group.length}
              onClick={() => setScope(v)}
              className={`h-9 rounded-full border px-4 text-sm font-semibold transition ${scope === v ? 'border-primary bg-primary text-white' : 'border-line bg-white hover:border-slate-300 hover:bg-slate-50'} disabled:opacity-45`}
            >
              {text}
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className={label}>Môn học hoặc mã lớp HP</p>
            <Combobox ariaLabel="Tìm môn học" placeholder="Gõ tên môn, ví dụ: cơ sở dữ liệu" options={subjectOpts} text={subject} onText={setSubject} onPick={(o) => setSubject(o.label)} />
          </div>
          <div className="space-y-2">
            <p className={label}>Giảng viên</p>
            <Combobox
              ariaLabel="Lọc theo giảng viên"
              placeholder="Gõ tên thầy/cô hoặc mã GV"
              options={gvOpts}
              text={gvText}
              onText={(v) => {
                setGvText(v)
                setGvCode('')
              }}
              onPick={(o) => {
                setGvText(o.label)
                setGvCode(o.value)
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-2">
            <span className={`block ${label}`}>Thứ</span>
            <select className={select} value={day} onChange={(e) => setDay(Number(e.target.value))}>
              <option value={-1}>Tất cả các ngày</option>
              {DAYS.map((d, i) => (
                <option key={d} value={i}>{d}</option>
              ))}
            </select>
          </label>
          <label className="space-y-2">
            <span className={`block ${label}`}>Buổi</span>
            <select className={select} value={session} onChange={(e) => setSession(e.target.value)}>
              <option value="">Cả ngày</option>
              {SESSIONS.map((s) => (
                <option key={s.name} value={s.name}>{s.name} (tiết {s.from}-{s.to})</option>
              ))}
            </select>
          </label>
          {filtered && (
            <button type="button" className={btn.ghost} onClick={reset}>
              Bỏ lọc
            </button>
          )}
        </div>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">{results.length} lớp học phần</h2>
          {results.length > LIMIT && <p className="text-sm text-slate-500">Đang hiện {LIMIT} dòng đầu. Thêm bộ lọc để thu hẹp.</p>}
        </div>
        {results.length === 0 ? (
          <p className="px-5 py-10 text-center text-slate-500">Không có lớp nào khớp. Thử bỏ bớt điều kiện lọc.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  {['Mã lớp HP', 'Môn học', 'Lớp', 'Giảng viên', 'Lịch học', 'Tuần học', ''].map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {results.slice(0, LIMIT).map((c) => {
                  const added = inPersonal.has(c.id)
                  return (
                    <tr key={c.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-[13px] text-slate-600">{c.id}</td>
                      <td className="px-4 py-3 font-semibold">{c.name}</td>
                      <td className="px-4 py-3">{c.cls}</td>
                      <td className="px-4 py-3">{gvName(c.gv)}</td>
                      <td className="px-4 py-3">
                        {c.slots.length ? c.slots.map((s) => <div key={s.day}>{slotLabel(s)}</div>) : <span className="text-slate-400">Chưa xếp lịch</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{c.weeks.replaceAll(';', ', ')}</td>
                      <td className="px-4 py-2 text-right">
                        <button
                          type="button"
                          disabled={added || !c.slots.length}
                          onClick={() => onAdd(c)}
                          className={`${btn.ghost} h-9 px-3 ${added ? 'text-excel' : 'text-primary'}`}
                        >
                          {added ? <Check size={16} /> : <Plus size={16} />}
                          {added ? 'Đã có trong lịch' : 'Thêm vào lịch'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
