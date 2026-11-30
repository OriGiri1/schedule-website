// Self-check: `npm run check` (Node strips the types itself).
import assert from 'node:assert/strict'
import { clash, decodeTKB, fold, layoutDay, parseGroup, parseWeeks, type Course } from './tkb.ts'

assert.deepEqual(decodeTKB('8-10,E2.306;;;;;;'), [{ day: 0, start: 8, end: 10, room: 'E2.306' }])
assert.deepEqual(decodeTKB(';;1-2,E2.106;;;;'), [{ day: 2, start: 1, end: 2, room: 'E2.106' }])
assert.equal(decodeTKB('1-10,XP;1-10,XP;1-10,XP;1-10,XP;1-10,XP;;').length, 5)
assert.deepEqual(decodeTKB(';;;;;;1-3'), [{ day: 6, start: 1, end: 3, room: '' }])
assert.deepEqual(decodeTKB(';;;;;;'), [])

assert.deepEqual([...parseWeeks('22-22;29-31')], [22, 29, 30, 31])
assert.equal(parseWeeks('').size, 0)

const c = (id: string, tkb: string, weeks = '24-25;29-42'): Course => ({ id, name: id, gv: '1', cls: 'X', weeks, slots: decodeTKB(tkb) })
assert.ok(clash(c('a', ';;1-2,A;;;;'), c('b', ';;2-4,B;;;;')))
assert.equal(clash(c('a', ';;1-2,A;;;;'), c('b', ';;3-4,B;;;;')), null)
assert.equal(clash(c('a', ';;1-2,A;;;;'), c('b', ';1-2,B;;;;;')), null)
assert.equal(clash(c('a', ';;1-3,A;;;;', '31-33'), c('b', ';;1-3,B;;;;', '34-36')), null, 'different weeks do not clash')
assert.ok(clash(c('a', ';;1-3,A;;;;', ''), c('b', ';;1-3,B;;;;', '34-36')), 'unknown weeks count as clash')

assert.equal(fold('Đặng Thiên Bình'), 'dang thien binh')
assert.deepEqual(parseGroup(' 26n98, 26N99 ,26N98'), ['26N98', '26N99'])

const day = layoutDay([{ slot: { day: 0, start: 1, end: 3, room: '' } }, { slot: { day: 0, start: 2, end: 4, room: '' } }, { slot: { day: 0, start: 4, end: 5, room: '' } }])
assert.equal(day.lanes, 2)
assert.deepEqual(day.placed.map((p) => p.lane), [0, 1, 0])

console.log('tkb.check: ok')
