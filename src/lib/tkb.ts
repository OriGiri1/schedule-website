// Pure helpers: decoding the TKB column, weeks, conflicts, colours. No DOM, no xlsx.

export type Slot = { day: number; start: number; end: number; room: string }

export type Course = {
  id: string // MalopHP
  name: string // TenLopHP
  gv: string // MaGV
  cls: string // KyhieulopX
  weeks: string // TuanHoc as written
  slots: Slot[]
}

export const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN']

// shortcut: tiết 11-13 times are a guess (the brief only lists 1-10); fix here if the school publishes them.
export const PERIODS: { p: number; from: string; to: string }[] = [
  { p: 1, from: '07:00', to: '08:00' },
  { p: 2, from: '08:00', to: '09:00' },
  { p: 3, from: '09:00', to: '10:00' },
  { p: 4, from: '10:00', to: '11:00' },
  { p: 5, from: '11:00', to: '12:00' },
  { p: 6, from: '12:30', to: '13:30' },
  { p: 7, from: '13:30', to: '14:30' },
  { p: 8, from: '14:30', to: '15:30' },
  { p: 9, from: '15:30', to: '16:30' },
  { p: 10, from: '16:30', to: '17:30' },
  { p: 11, from: '17:30', to: '18:30' },
  { p: 12, from: '18:30', to: '19:30' },
  { p: 13, from: '19:30', to: '20:30' },
]

export const SESSIONS = [
  { name: 'Sáng', from: 1, to: 5 },
  { name: 'Chiều', from: 6, to: 10 },
  { name: 'Tối', from: 11, to: 13 },
]

/** "8-10,E2.306;;;;;;" -> [{day:0,start:8,end:10,room:"E2.306"}] */
export function decodeTKB(tkb: string): Slot[] {
  const slots: Slot[] = []
  String(tkb ?? '')
    .split(';')
    .slice(0, 7)
    .forEach((part, day) => {
      const m = part.trim().match(/^(\d+)\s*-\s*(\d+)\s*(?:,(.*))?$/)
      if (!m) return
      const a = Number(m[1])
      const b = Number(m[2])
      slots.push({ day, start: Math.min(a, b), end: Math.max(a, b), room: (m[3] ?? '').trim() })
    })
  return slots
}

/** "22-22;29-38" -> {22,29,...,38}. Empty set means "unknown". */
export function parseWeeks(s: string): Set<number> {
  const out = new Set<number>()
  for (const tok of String(s ?? '').split(/[;,]/)) {
    const m = tok.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
    if (!m) continue
    const a = Number(m[1])
    const b = m[2] ? Number(m[2]) : a
    for (let w = Math.min(a, b); w <= Math.max(a, b); w++) out.add(w)
  }
  return out
}

function weeksOverlap(a: string, b: string) {
  const wa = parseWeeks(a)
  const wb = parseWeeks(b)
  if (!wa.size || !wb.size) return true
  for (const w of wa) if (wb.has(w)) return true
  return false
}

export const slotsOverlap = (a: Slot, b: Slot) => a.day === b.day && a.start <= b.end && b.start <= a.end

/** Same day, overlapping periods, and at least one shared week (sequential short courses in one slot don't clash). */
export function clash(a: Course, b: Course): [Slot, Slot] | null {
  if (a.id === b.id) return null
  for (const sa of a.slots)
    for (const sb of b.slots) if (slotsOverlap(sa, sb) && weeksOverlap(a.weeks, b.weeks)) return [sa, sb]
  return null
}

export const slotLabel = (s: Slot) => `${DAYS[s.day]} (Tiết ${s.start}-${s.end})${s.room ? ` · ${s.room}` : ''}`
export const weeksLabel = (w: string) => (w ? `Tuần ${w.replaceAll(';', ', ')}` : '')

export const periodCount = (courses: Course[]) =>
  Math.max(10, ...courses.flatMap((c) => c.slots.map((s) => Math.min(s.end, PERIODS.length))))

export const sessionOf = (p: number) => SESSIONS.find((s) => p >= s.from && p <= s.to)!.name

/** Accent-insensitive lowercase for Vietnamese search. */
export const fold = (s: string) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()

export const PALETTE = [
  { bg: '#FEF08A', border: '#FDE047' },
  { bg: '#BBF7D0', border: '#86EFAC' },
  { bg: '#E9D5FF', border: '#D8B4FE' },
  { bg: '#C7D2FE', border: '#A5B4FC' },
  { bg: '#FED7AA', border: '#FDBA74' },
  { bg: '#FECDD3', border: '#FDA4AF' },
]

/** Stable colour per subject name. */
export function colorOf(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

/** Split the "26N98, 26N99" box into unique upper-case codes. */
export const parseGroup = (s: string) => [...new Set(s.split(/[,\s;]+/).map((x) => x.trim().toUpperCase()).filter(Boolean))]

/** Greedy lane assignment per day so overlapping blocks sit side by side. */
export function layoutDay<T extends { slot: Slot }>(items: T[]) {
  const sorted = [...items].sort((a, b) => a.slot.start - b.slot.start || b.slot.end - a.slot.end)
  const laneEnds: number[] = []
  const placed = sorted.map((it) => {
    let lane = laneEnds.findIndex((end) => end < it.slot.start)
    if (lane === -1) lane = laneEnds.push(0) - 1
    laneEnds[lane] = it.slot.end
    return { ...it, lane }
  })
  return { placed, lanes: Math.max(1, laneEnds.length) }
}
