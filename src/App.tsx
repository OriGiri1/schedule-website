import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { CalendarDays, Download, FileSpreadsheet, Users } from 'lucide-react'
import { Combobox } from './components/Combobox'
import { Modal } from './components/Modal'
import { TimetableGrid } from './components/TimetableGrid'
import { btn, card, label, select } from './components/ui'
import { exportClasses, exportPersonal, readGvFile, readTkbFile } from './lib/data'
import { clash, parseGroup, slotLabel, type Course, type Slot } from './lib/tkb'
import { BySubject } from './tabs/BySubject'
import { Personal } from './tabs/Personal'

/** useState mirrored to localStorage; storage failures (private mode, quota) only cost persistence. */
function useStored<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {
      /* keep working without persistence */
    }
  }, [key, v])
  return [v, setV] as const
}

type Tab = 'class' | 'subject' | 'personal'
type Clash = { a: Course; sa: Slot; b: Course; sb: Slot }
type Pending = { fresh: Course[]; clashes: Clash[]; what: string }

const stamp = () => new Date().toLocaleString('vi-VN')

export default function App() {
  const [courses, setCourses] = useStored<Course[]>('tkb.courses', [])
  const [tkbMeta, setTkbMeta] = useStored<{ file: string; at: string } | null>('tkb.meta', null)
  const [gv, setGv] = useStored<Record<string, string>>('tkb.gv', {})
  const [gvMeta, setGvMeta] = useStored<{ file: string; at: string } | null>('tkb.gvMeta', null)
  const [groupText, setGroupText] = useStored('tkb.groupText', '')
  const [group, setGroup] = useStored<string[]>('tkb.group', [])
  const [personal, setPersonal] = useStored<Course[]>('tkb.personal', [])
  const [tab, setTab] = useStored<Tab>('tkb.tab', 'class')
  const [pick, setPick] = useState('all')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState<Pending | null>(null)

  const gvName = useCallback((ma: string) => gv[ma] || `GV ${ma}`, [gv])
  const classes = useMemo(() => [...new Set(courses.map((c) => c.cls))].sort(), [courses])
  const classOpts = useMemo(() => classes.map((c) => ({ value: c, label: c })), [classes])
  const unknown = courses.length ? group.filter((g) => !classes.includes(g)) : []

  async function onTkb(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      const list = await readTkbFile(f)
      setCourses(list)
      setTkbMeta({ file: f.name, at: stamp() })
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function onGv(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      setGv(await readGvFile(f))
      setGvMeta({ file: f.name, at: stamp() })
      setError('')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const apply = () => {
    const g = parseGroup(groupText)
    setGroup(g)
    setGroupText(g.join(', '))
    setPick('all')
  }

  function addCourses(list: Course[], what: string) {
    const fresh = list.filter((c) => c.slots.length && !personal.some((p) => p.id === c.id))
    if (!fresh.length) {
      setNotice(list.length ? `Các môn của ${what} đã có sẵn trong lịch.` : `Không có môn nào để thêm.`)
      return
    }
    const clashes = fresh.flatMap((a) =>
      personal.flatMap((b) => {
        const hit = clash(a, b)
        return hit ? [{ a, sa: hit[0], b, sb: hit[1] }] : []
      }),
    )
    if (clashes.length) setPending({ fresh, clashes, what })
    else commit(fresh, [], what)
  }

  function commit(fresh: Course[], removeIds: string[], what: string) {
    setPersonal((prev) => [...prev.filter((p) => !removeIds.includes(p.id)), ...fresh])
    const gone = removeIds.length ? `, gỡ ${removeIds.length} môn bị trùng` : ''
    setNotice(fresh.length > 1 ? `Đã thêm ${fresh.length} môn của ${what}${gone}.` : `Đã thêm ${fresh[0].name} (lớp ${fresh[0].cls})${gone}.`)
  }

  const groups = group.map((cls) => ({ cls, courses: courses.filter((c) => c.cls === cls) }))
  const shown = groups.filter((g) => pick === 'all' || g.cls === pick)
  const inPersonal = useMemo(() => new Set(personal.map((c) => c.id)), [personal])

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-white">
            <CalendarDays size={20} />
          </span>
          <div>
            <h1 className="text-lg font-bold leading-tight">Thời khóa biểu</h1>
            <p className="text-sm text-slate-500">Xem lịch theo lớp, tra theo môn và tự xếp lịch cá nhân từ file Excel</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <section className={`${card} p-5`} aria-label="Nguồn dữ liệu">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2.5">
              <p className={label}>① File TKB (.xlsx) · bắt buộc</p>
              <label className={`${btn.primary} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary`}>
                <FileSpreadsheet size={16} /> Chọn file TKB .xlsx
                <input type="file" accept=".xlsx,.xls" className="sr-only" onChange={onTkb} />
              </label>
              <details className="group text-sm">
                <summary className="cursor-pointer text-primary hover:text-primary-dark">Yêu cầu cột dữ liệu (bấm xem ví dụ)</summary>
                <div className="mt-2 space-y-2 rounded-lg border border-line bg-slate-50 p-3 text-slate-600">
                  <p>
                    Sheet <code className="font-mono text-ink">LopHocPhan</code> với các cột <code className="font-mono text-ink">MalopHP, TenLopHP, MaGV, TKB, TuanHoc, KyhieulopX</code>.
                  </p>
                  <p>
                    Cột <code className="font-mono text-ink">TKB</code> gồm 7 phần ngăn bởi dấu <code className="font-mono">;</code>, từ Thứ 2 đến CN. Mỗi phần: <code className="font-mono">tiết đầu-tiết cuối,phòng</code>.
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] text-left text-xs">
                      <tbody className="divide-y divide-line">
                        <tr><td className="py-1.5 pr-3 font-mono text-ink">8-10,E2.306;;;;;;</td><td>Thứ 2, tiết 8-10, phòng E2.306</td></tr>
                        <tr><td className="py-1.5 pr-3 font-mono text-ink">;;1-2,E2.106;;;;</td><td>Thứ 4, tiết 1-2, phòng E2.106</td></tr>
                        <tr><td className="py-1.5 pr-3 font-mono text-ink">TuanHoc = 24-25;29-42</td><td>Tuần 24-25 và 29-42</td></tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </details>
            </div>
            <div className="space-y-2.5">
              <p className={label}>② Danh sách GV (.csv) · tùy chọn</p>
              <label className={`${btn.ghost} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary`}>
                <Users size={16} /> Chọn file .csv để hiện tên GV
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={onGv} />
              </label>
              <p className="text-sm text-slate-500">
                Cột <code className="font-mono">MaGV, GiangVien, GhiChu</code>. Không có file hoặc không khớp mã thì hiện mã GV.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 border-t border-line pt-5">
            <p className={label} id="group-label">③ Nhóm lớp cần xem (cách nhau dấu phẩy)</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Combobox
                className="flex-1"
                ariaLabel="Nhóm lớp cần xem"
                placeholder={courses.length ? 'Ví dụ: 26N98, 26N99' : 'Nạp file TKB trước'}
                options={classOpts}
                text={groupText}
                onText={setGroupText}
                term={(t) => t.split(',').pop() ?? ''}
                onPick={(o) => {
                  const parts = groupText.split(',').slice(0, -1).map((s) => s.trim()).filter(Boolean)
                  setGroupText([...parts, o.value].join(', ') + ', ')
                }}
                onEnter={apply}
                limit={12}
              />
              <button type="button" className={`${btn.primary} h-11 px-6`} onClick={apply}>
                Áp dụng
              </button>
            </div>
            {unknown.length > 0 && <p className="text-sm text-amber-700">Không tìm thấy lớp: {unknown.join(', ')}</p>}
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm text-slate-500">
            {tkbMeta ? (
              <>
                <span>
                  Đang xem <b className="font-semibold text-ink">{tkbMeta.file}</b> · nạp lúc {tkbMeta.at} · {courses.length} lớp học phần
                </span>
                <Badge ok>TKB.xlsx</Badge>
                <Badge ok={!!gvMeta}>{gvMeta ? 'GV.csv' : 'Chưa có GV.csv'}</Badge>
              </>
            ) : (
              <span>Chưa nạp dữ liệu.</span>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {error}
            </p>
          )}
        </section>

        <nav className={`${card} flex flex-wrap items-center gap-2 p-3`} aria-label="Chức năng">
          {(
            [
              ['class', 'Xem lịch'],
              ['subject', 'Xem theo môn'],
              ['personal', 'Tự tạo lịch'],
            ] as const
          ).map(([v, text]) => (
            <button
              key={v}
              type="button"
              aria-current={tab === v ? 'page' : undefined}
              onClick={() => {
                setTab(v)
                setNotice('')
              }}
              className={tab === v ? btn.primary : `${btn.ghost} border-transparent`}
            >
              {text}
            </button>
          ))}
          {tab === 'class' && groups.length > 0 && (
            <>
              <span aria-hidden className="mx-1 hidden h-6 w-px bg-line sm:block" />
              <select aria-label="Chọn lớp để xem" className={select} value={pick} onChange={(e) => setPick(e.target.value)}>
                <option value="all">Tất cả {groups.length} lớp</option>
                {groups.map((g) => (
                  <option key={g.cls} value={g.cls}>{g.cls}</option>
                ))}
              </select>
              <button
                type="button"
                className={`${btn.excel} sm:ml-auto`}
                disabled={!shown.some((g) => g.courses.length)}
                onClick={() => exportClasses(shown.filter((g) => g.courses.length), gvName)}
              >
                <Download size={16} /> Xuất Excel lịch
              </button>
            </>
          )}
        </nav>

        {tab === 'class' &&
          (!courses.length ? (
            <Empty>Chưa có dữ liệu. Chọn file TKB ở mục ① để bắt đầu.</Empty>
          ) : !groups.length ? (
            <Empty>Nhập mã lớp ở mục ③ rồi bấm Áp dụng.</Empty>
          ) : (
            shown.map((g) => {
              const noSlot = g.courses.filter((c) => !c.slots.length)
              return (
                <section key={g.cls} className={card}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
                    <h2 className="text-xl font-bold">{g.cls}</h2>
                    <p className="text-sm text-slate-500">{g.courses.length ? `${g.courses.length} học phần` : 'Không có lớp này trong file'}</p>
                  </div>
                  {g.courses.length > 0 && (
                    <div className="space-y-3 p-5">
                      <TimetableGrid caption={`Thời khóa biểu lớp ${g.cls}`} courses={g.courses} gvName={gvName} />
                      {noSlot.length > 0 && <p className="text-sm text-slate-500">Chưa xếp lịch: {noSlot.map((c) => c.name).join(', ')}</p>}
                    </div>
                  )}
                </section>
              )
            })
          ))}

        {tab === 'subject' &&
          (courses.length ? (
            <BySubject
              courses={courses}
              group={group}
              gvName={gvName}
              inPersonal={inPersonal}
              onAdd={(c) => addCourses([c], c.name)}
            />
          ) : (
            <Empty>Chưa có dữ liệu. Chọn file TKB ở mục ① để bắt đầu.</Empty>
          ))}
        {tab === 'subject' && notice && (
          <div className="sticky bottom-4 flex justify-center">
            <p role="status" className="flex items-center gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-lg">
              {notice}
              <button type="button" className="font-semibold text-blue-300 underline-offset-2 hover:underline" onClick={() => setTab('personal')}>
                Mở lịch cá nhân
              </button>
            </p>
          </div>
        )}

        {tab === 'personal' && (
          <Personal
            courses={courses}
            personal={personal}
            group={group}
            gvName={gvName}
            notice={notice}
            onAdd={addCourses}
            onRemove={(c) => {
              setPersonal((prev) => prev.filter((p) => p.id !== c.id))
              setNotice(`Đã gỡ ${c.name} (lớp ${c.cls}).`)
            }}
            onClear={() => {
              setPersonal([])
              setNotice('Đã xóa toàn bộ lịch cá nhân.')
            }}
            onExport={() => exportPersonal(personal, gvName)}
          />
        )}
      </main>

      {pending && (
        <Modal title="Trùng lịch" onClose={() => setPending(null)}>
          <p className="text-slate-600">Môn sắp thêm trùng tiết với môn đã có trong lịch:</p>
          <ul className="mt-3 space-y-2">
            {pending.clashes.map((x, i) => (
              <li key={i} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm">
                <b className="font-semibold">{x.a.name}</b> <span className="text-slate-600">({slotLabel(x.sa)})</span>
                <span className="block text-rose-800">
                  trùng với <b className="font-semibold">{x.b.name}</b> lớp {x.b.cls} ({slotLabel(x.sb)})
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button type="button" className={btn.ghost} onClick={() => setPending(null)}>
              Hủy
            </button>
            <button
              type="button"
              className={btn.primary}
              onClick={() => {
                commit(pending.fresh, [...new Set(pending.clashes.map((x) => x.b.id))], pending.what)
                setPending(null)
              }}
            >
              Thay thế môn đang có
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Badge({ ok, children }: { ok: boolean; children: string }) {
  return (
    <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-line bg-slate-50 text-slate-500'}`}>
      {children}
    </span>
  )
}

function Empty({ children }: { children: string }) {
  return <p className={`${card} px-5 py-14 text-center text-slate-500`}>{children}</p>
}
