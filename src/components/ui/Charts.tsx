import { MONTHS_SHORT, WEEKDAYS, hourLabel } from '../../lib/format'

/** 7×24 grid, Monday at the top. `values` is [weekday][hour], any scale. */
export function Heatmap({ values, color = 'var(--color-rose)' }: { values: number[][]; color?: string }) {
  const max = Math.max(1e-9, ...values.flat())
  return (
    <div>
      <div className="grid grid-cols-[auto_1fr] gap-x-2">
        <div className="grid grid-rows-7 gap-[3px] font-mono text-[9px] leading-none text-mute">
          {WEEKDAYS.map((d) => (
            <span key={d} className="flex items-center">
              {d[0]}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(24,minmax(0,1fr))] gap-[3px]">
          {values.flatMap((row, d) =>
            row.map((v, h) => (
              <span
                key={`${d}-${h}`}
                title={`${WEEKDAYS[d]} ${hourLabel(h)}`}
                className="aspect-square rounded-[3px]"
                style={{ background: `color-mix(in oklab, ${color} ${Math.round((v / max) * 100)}%, rgb(255 255 255 / 0.04))` }}
              />
            )),
          )}
        </div>
      </div>
      <div className="mt-2 flex justify-between pl-4 font-mono text-[10px] text-mute">
        <span>12am</span>
        <span>6am</span>
        <span>12pm</span>
        <span>6pm</span>
        <span>11pm</span>
      </div>
    </div>
  )
}

/** Twelve bars, January to December. */
export function MonthBars({ values, gradient, label }: { values: number[]; gradient: string; label: (v: number) => string }) {
  const max = Math.max(1e-9, ...values)
  const peak = values.indexOf(Math.max(...values))
  return (
    <div className="flex h-32 items-end gap-1.5">
      {values.map((v, m) => (
        <div key={m} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={label(v)}>
          <div
            className={`w-full rounded-md ${m === peak ? gradient : 'bg-white/15'}`}
            style={{ height: `${Math.max(3, (v / max) * 100)}%` }}
          />
          <span className="font-mono text-[10px] text-mute">{MONTHS_SHORT[m]}</span>
        </div>
      ))}
    </div>
  )
}
