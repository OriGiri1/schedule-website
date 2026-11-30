import * as XLSX from 'xlsx'
import { DAYS, PERIODS, SESSIONS, decodeTKB, periodCount, sessionOf, slotLabel, weeksLabel, type Course } from './tkb'

const REQUIRED = ['MalopHP', 'TenLopHP', 'MaGV', 'TKB', 'TuanHoc', 'KyhieulopX']

export async function readTkbFile(file: File): Promise<Course[]> {
  let wb: XLSX.WorkBook
  try {
    wb = XLSX.read(await file.arrayBuffer())
  } catch {
    throw new Error('Không đọc được file. Hãy chọn đúng file Excel (.xlsx).')
  }
  const name = wb.SheetNames.includes('LopHocPhan') ? 'LopHocPhan' : wb.SheetNames[0]
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: '', raw: false })
  if (!rows.length) throw new Error(`Sheet "${name}" không có dòng dữ liệu nào.`)
  const missing = REQUIRED.filter((k) => !(k in rows[0]))
  if (missing.length) throw new Error(`Sheet "${name}" thiếu cột: ${missing.join(', ')}.`)

  return rows
    .filter((r) => String(r.MalopHP).trim())
    .map((r) => ({
      id: String(r.MalopHP).trim(),
      name: String(r.TenLopHP).trim(),
      gv: String(r.MaGV).trim(),
      cls: String(r.KyhieulopX).trim().toUpperCase(),
      weeks: String(r.TuanHoc).trim(),
      slots: decodeTKB(String(r.TKB)),
    }))
}

export async function readGvFile(file: File): Promise<Record<string, string>> {
  const text = (await file.text()).replace(/^﻿/, '')
  const wb = XLSX.read(text, { type: 'string' })
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false })
  if (!rows.length || !('MaGV' in rows[0]) || !('GiangVien' in rows[0]))
    throw new Error('File CSV cần có cột MaGV và GiangVien.')
  const map: Record<string, string> = {}
  for (const r of rows) {
    const ma = String(r.MaGV).trim()
    const ten = String(r.GiangVien).trim()
    if (ma && ten) map[ma] = ten
  }
  return map
}

type Names = (ma: string) => string

/** One sheet laid out like the on-screen grid; overlapping blocks share the first block's cell. */
function gridSheet(title: string, courses: Course[], gvName: Names, showClass: boolean) {
  const n = periodCount(courses)
  const aoa: string[][] = [[title], ['Buổi', 'Tiết', 'Bắt đầu', 'Kết thúc', ...DAYS]]
  for (let p = 1; p <= n; p++) {
    const t = PERIODS[p - 1]
    aoa.push([sessionOf(p), String(p), t.from, t.to, '', '', '', '', '', '', ''])
  }
  const merges: XLSX.Range[] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 10 } }]
  for (const s of SESSIONS) {
    if (s.from > n) continue
    merges.push({ s: { r: 1 + s.from, c: 0 }, e: { r: 1 + Math.min(s.to, n), c: 0 } })
  }
  const owner: (number | undefined)[][] = Array.from({ length: n + 1 }, () => [])
  const blocks = courses
    .flatMap((c) => c.slots.map((slot) => ({ c, slot })))
    .sort((a, b) => a.slot.day - b.slot.day || a.slot.start - b.slot.start)
  for (const { c, slot } of blocks) {
    if (slot.start > n) continue
    const end = Math.min(slot.end, n)
    const col = 4 + slot.day
    const text = [c.name, gvName(c.gv), [showClass ? `Lớp ${c.cls}` : '', slot.room].filter(Boolean).join(' · '), weeksLabel(c.weeks)]
      .filter(Boolean)
      .join('\n')
    const taken = owner[slot.start][col]
    if (taken !== undefined) {
      aoa[1 + taken][col] += `\n—\n${text}`
      continue
    }
    aoa[1 + slot.start][col] = text
    for (let p = slot.start; p <= end; p++) owner[p][col] = slot.start
    if (end > slot.start) merges.push({ s: { r: 1 + slot.start, c: col }, e: { r: 1 + end, c: col } })
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!merges'] = merges
  ws['!cols'] = [{ wch: 8 }, { wch: 5 }, { wch: 8 }, { wch: 8 }, ...DAYS.map(() => ({ wch: 28 }))]
  ws['!rows'] = [{ hpt: 24 }, { hpt: 20 }, ...Array.from({ length: n }, () => ({ hpt: 42 }))]
  return ws
}

function listSheet(courses: Course[], gvName: Names) {
  return XLSX.utils.json_to_sheet(
    courses.map((c) => ({
      'Mã lớp HP': c.id,
      'Tên môn': c.name,
      'Lớp': c.cls,
      'Giảng viên': gvName(c.gv),
      'Lịch học': c.slots.map(slotLabel).join('; ') || 'Chưa xếp lịch',
      'Tuần học': c.weeks,
    })),
  )
}

const safeSheetName = (s: string) => s.replace(/[\\/?*[\]:]/g, '-').slice(0, 31)

export function exportClasses(groups: { cls: string; courses: Course[] }[], gvName: Names) {
  const wb = XLSX.utils.book_new()
  for (const g of groups) XLSX.utils.book_append_sheet(wb, gridSheet(`Thời khóa biểu lớp ${g.cls}`, g.courses, gvName, false), safeSheetName(g.cls))
  const file = groups.length === 1 ? `TKB_${groups[0].cls}.xlsx` : `TKB_${groups.length}_lop.xlsx`
  XLSX.writeFile(wb, file)
}

export function exportPersonal(courses: Course[], gvName: Names) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, gridSheet('Lịch cá nhân', courses, gvName, true), 'Lịch cá nhân')
  XLSX.utils.book_append_sheet(wb, listSheet(courses, gvName), 'Danh sách môn')
  XLSX.writeFile(wb, 'Lich_ca_nhan.xlsx')
}
