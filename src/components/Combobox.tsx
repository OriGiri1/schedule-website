import { useId, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { fold } from '../lib/tkb'

export type Opt = { value: string; label: string; hint?: string }

type Props = {
  options: Opt[]
  text: string
  onText: (v: string) => void
  onPick: (o: Opt) => void
  placeholder?: string
  ariaLabel: string
  /** Part of the text the options are matched against (default: all of it). */
  term?: (text: string) => string
  onEnter?: () => void
  limit?: number
  className?: string
}

export function Combobox({ options, text, onText, onPick, placeholder, ariaLabel, term = (t) => t, onEnter, limit = 80, className = '' }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const q = fold(term(text).trim())
  const list = useMemo(() => {
    const hit = q ? options.filter((o) => fold(o.label).includes(q) || fold(o.value).includes(q)) : options
    return hit.slice(0, limit)
  }, [options, q, limit])
  const show = open && list.length > 0

  const pick = (o: Opt) => {
    onPick(o)
    setActive(-1)
    setOpen(false)
  }

  return (
    <div className={`relative ${className}`}>
      <input
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={show}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={show && active >= 0 ? `${id}-${active}` : undefined}
        className="h-11 w-full rounded-lg border border-line bg-white pl-3.5 pr-10 text-[15px] outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-3 focus:ring-primary/15"
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          onText(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
            setActive((a) => Math.min(a + 1, list.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, -1))
          } else if (e.key === 'Enter') {
            if (show && active >= 0) {
              e.preventDefault()
              pick(list[active])
            } else {
              setOpen(false)
              onEnter?.()
            }
          } else if (e.key === 'Escape') setOpen(false)
        }}
      />
      {text && (
        <button
          type="button"
          aria-label="Xóa nội dung ô"
          className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          onClick={() => onText('')}
        >
          <X size={16} />
        </button>
      )}
      {show && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-lg shadow-slate-900/5"
        >
          {list.map((o, i) => (
            <li
              key={o.value + i}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`flex cursor-pointer items-baseline justify-between gap-3 px-3.5 py-2.5 text-[15px] ${i === active ? 'bg-blue-50 text-primary-dark' : 'hover:bg-slate-50'}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(o)}
            >
              <span>{o.label}</span>
              {o.hint && <span className="shrink-0 text-xs text-slate-500">{o.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
