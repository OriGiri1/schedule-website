const base =
  'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition active:translate-y-px disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

export const btn = {
  primary: `${base} bg-primary text-white hover:bg-primary-dark`,
  excel: `${base} bg-excel text-white hover:bg-excel-dark`,
  ghost: `${base} border border-line bg-white text-ink hover:border-slate-300 hover:bg-slate-50`,
  danger: `${base} bg-rose-600 text-white hover:bg-rose-700`,
}

export const card = 'rounded-xl border border-line bg-white'
export const select =
  'h-10 rounded-lg border border-line bg-white pl-3 pr-8 text-sm font-medium text-ink outline-none focus:border-primary focus:ring-3 focus:ring-primary/15'
export const label = 'text-[13px] font-semibold uppercase tracking-wide text-slate-600'
