import { useEffect, useState } from 'react'
import type { Task } from './taskData'
import styles from './LabelTimeChart.module.css'

type Props = { tasks: Task[] }
type Range = '1w' | '2w' | '4w' | '3m' | '6m' | '1y' | '5y' | 'all' | 'custom'
type ChartMode = 'bar' | 'line'
const rangeOptions: { value: Range; label: string; days: number | null }[] = [
  { value: '1w', label: '1 week', days: 7 },
  { value: '2w', label: '2 weeks', days: 14 },
  { value: '4w', label: '4 weeks', days: 28 },
  { value: '3m', label: '3 months', days: 91 },
  { value: '6m', label: '6 months', days: 183 },
  { value: '1y', label: '1 year', days: 365 },
  { value: '5y', label: '5 years', days: 1825 },
  { value: 'all', label: 'All time', days: null },
  { value: 'custom', label: 'Custom range', days: null },
]
const palette = ['#6c5ce7', '#16a085', '#f39c5a', '#e15b75', '#4186e0', '#a66bd4']
const totalColor = '#27324b'
const parseDate = (date: string) => new Date(`${date}T12:00:00`)
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const formatDate = (date: string) => parseDate(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export default function LabelTimeChart({ tasks }: Props) {
  const [visibleLabels, setVisibleLabels] = useState<string[] | null>(null)
  const [range, setRange] = useState<Range>('4w')
  const [chartMode, setChartMode] = useState<ChartMode>('bar')
  const [viewportWidth, setViewportWidth] = useState(() => typeof window === 'undefined' ? 1024 : window.innerWidth)
  const [customStart, setCustomStart] = useState(() => { const date = new Date(); date.setDate(date.getDate() - 6); return dateKey(date) })
  const [customEnd, setCustomEnd] = useState(() => dateKey(new Date()))
  const option = rangeOptions.find((item) => item.value === range)!
  useEffect(() => {
    const updateViewport = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', updateViewport)
    return () => window.removeEventListener('resize', updateViewport)
  }, [])
  const today = new Date()
  today.setHours(12, 0, 0, 0)
  const rangeStart = range === 'custom' ? parseDate(customStart) : option.days === null ? null : new Date(today.getFullYear(), today.getMonth(), today.getDate() - option.days + 1, 12)
  const rangeEnd = range === 'custom' ? parseDate(customEnd) : today
  const chartTasks = tasks.filter((task) => {
    const chartDate = task.completedAt ?? task.taskDate
    if (!chartDate || task.minutesSpent <= 0) return false
    const taskDate = parseDate(chartDate)
    return (!rangeStart || taskDate >= rangeStart) && taskDate <= rangeEnd
  })
  const labels = [...new Set(chartTasks.map((task) => task.label))]
  const shownLabels = visibleLabels === null ? labels : visibleLabels.filter((label) => labels.includes(label))

  const grouped = new Map<string, Map<string, number>>()
  chartTasks.forEach((task) => {
    const key = task.completedAt ?? task.taskDate
    const bucket = grouped.get(key) ?? new Map<string, number>()
    bucket.set(task.label, (bucket.get(task.label) ?? 0) + task.minutesSpent)
    grouped.set(key, bucket)
  })

  let firstDate: Date | null = rangeStart
  if (!firstDate && chartTasks.length) {
    const earliest = chartTasks.reduce((min, task) => {
      const chartDate = task.completedAt ?? task.taskDate
      return chartDate < min ? chartDate : min
    }, chartTasks[0].completedAt ?? chartTasks[0].taskDate)
    firstDate = parseDate(earliest)
  }
  const buckets: { date: string; minutes: Map<string, number> }[] = []
  if (firstDate) {
    const cursor = new Date(firstDate)
    while (cursor <= rangeEnd) {
      const key = dateKey(cursor)
      buckets.push({ date: key, minutes: grouped.get(key) ?? new Map<string, number>() })
      cursor.setDate(cursor.getDate() + 1)
    }
  }

  const cappedHours = (minutes: number) => Math.min(minutes / 60, 24)
  const totalHours = (bucket: { minutes: Map<string, number> }) => cappedHours([...bucket.minutes.values()].reduce((total, minutes) => total + minutes, 0))
  const maxHours = Math.max(1, ...buckets.flatMap((bucket) => [...bucket.minutes.values()].map(cappedHours)), ...buckets.map(totalHours))
  const yMax = Math.min(24, Math.ceil(maxHours * 1.2 * 2) / 2)
  const yTicks = Array.from({ length: 5 }, (_, index) => (yMax * (4 - index)) / 4)
  const chartWidth = Math.max(256, Math.min(920, viewportWidth <= 640 ? viewportWidth - 64 : viewportWidth * 0.86 - 60))
  const chartHeight = 280
  const left = 46
  const right = 16
  const top = 16
  const bottom = 42
  const bucketSpacing = (chartWidth - left - right) / Math.max(1, buckets.length - 1)
  const dateLabelInterval = Math.max(1, Math.ceil(52 / bucketSpacing))
  const innerWidth = chartWidth - left - right
  const innerHeight = chartHeight - top - bottom
  const dateX = (index: number) => chartMode === 'bar'
    ? left + ((index + 0.5) * innerWidth) / Math.max(1, buckets.length)
    : left + (buckets.length < 2 ? innerWidth / 2 : (index * innerWidth) / (buckets.length - 1))
  const hoursY = (hours: number) => top + innerHeight - (hours / yMax) * innerHeight
  const plottedLabels = labels.filter((label) => shownLabels.includes(label))
  const barCount = plottedLabels.length + 1
  const barGap = Math.min(2, (bucketSpacing / barCount) * 0.2)
  const barWidth = Math.max(0.5, Math.min(18, (bucketSpacing / barCount - barGap) * 0.82))
  const barX = (center: number, index: number) => center + (index - (barCount - 1) / 2) * (barWidth + barGap) - barWidth / 2
  const periodTotalHours = buckets.reduce((total, bucket) => total + totalHours(bucket), 0)
  const averageHoursPerDay = buckets.length ? periodTotalHours / buckets.length : 0

  const toggleLabel = (label: string) => {
    setVisibleLabels((current) => {
      const selected = current === null ? labels : current.filter((item) => labels.includes(item))
      return selected.includes(label) ? selected.filter((item) => item !== label) : [...selected, label]
    })
  }

  return (
    <section className={styles.card} aria-labelledby="label-time-title">
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>WORK INSIGHTS</p>
          <h2 id="label-time-title">Time by label</h2>
          <p className={styles.subtitle}>Daily task time by label</p>
        </div>
        <div className={styles.chartControls}>
          <label className={styles.rangeControl}>SHOW
            <select value={range} onChange={(event) => setRange(event.target.value as Range)} aria-label="Chart date range">
              {rangeOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className={styles.rangeControl}>VIEW
            <select value={chartMode} onChange={(event) => setChartMode(event.target.value as ChartMode)} aria-label="Graph mode">
              <option value="bar">Bar graph</option>
              <option value="line">Line graph</option>
            </select>
          </label>
          {range === 'custom' && <div className={styles.customRange}>
            <label className={styles.rangeControl}>FROM<input type="date" value={customStart} max={customEnd} onChange={(event) => event.target.value && setCustomStart(event.target.value)} /></label>
            <label className={styles.rangeControl}>TO<input type="date" value={customEnd} min={customStart} onChange={(event) => event.target.value && setCustomEnd(event.target.value)} /></label>
          </div>}
        </div>
      </div>
      <div className={styles.chartStats} aria-label="Selected period statistics">
        <div className={styles.statCard}><span>Total time</span><strong>{periodTotalHours.toFixed(1)}h</strong><small>for {range === 'custom' ? `${formatDate(customStart)} – ${formatDate(customEnd)}` : option.label.toLowerCase()}</small></div>
        <div className={styles.statCard}><span>Daily average</span><strong>{averageHoursPerDay.toFixed(1)}h</strong><small>per day in period</small></div>
      </div>
      {labels.length === 0 ? <div className={styles.empty}>No tasks with time recorded in this range. Add a task or choose a wider range.</div> : <>
        <div className={styles.legend} aria-label="Graph series controls">
          <details className={styles.labelDropdown}>
            <summary>Labels: {shownLabels.length === labels.length ? 'All labels' : `${shownLabels.length} selected`} <span aria-hidden="true">⌄</span></summary>
            <div className={styles.labelMenu}>
              <label className={styles.labelOption}><input type="checkbox" checked={shownLabels.length === labels.length} onChange={(event) => setVisibleLabels(event.target.checked ? null : [])} />Select all labels</label>
              {labels.map((label, index) => <label className={styles.labelOption} key={label}><input type="checkbox" checked={shownLabels.includes(label)} onChange={() => toggleLabel(label)} /><span className={styles.dot} style={{ backgroundColor: palette[index % palette.length] }} />{label}</label>)}
            </div>
          </details>
          <span className={styles.legendItem}><span className={styles.dot} style={{ backgroundColor: totalColor }} />Total (max 24h)</span>
        </div>
        <div className={styles.chartScroll}>
          <svg className={styles.chart} style={{ width: '100%' }} viewBox={`0 0 ${chartWidth} ${chartHeight}`} preserveAspectRatio="none" role="img" aria-label={`${chartMode === 'bar' ? 'Bar' : 'Line'} graph showing daily hours spent per task label for ${option.label.toLowerCase()}`}>
            {yTicks.map((tick) => {
              const y = hoursY(tick)
              return <g key={tick}><line x1={left} x2={chartWidth - right} y1={y} y2={y} className={styles.grid} /><text x={left - 10} y={y + 4} textAnchor="end" className={styles.axisText}>{tick.toFixed(tick % 1 ? 1 : 0)}h</text></g>
            })}
            {buckets.map((bucket, index) => index % dateLabelInterval === 0 || index === buckets.length - 1 ? <text key={bucket.date} x={dateX(index)} y={chartHeight - 13} textAnchor="middle" className={styles.axisText}>{formatDate(bucket.date)}</text> : null)}
            {chartMode === 'bar' ? buckets.map((bucket, bucketIndex) => {
              const center = dateX(bucketIndex)
              const total = totalHours(bucket)
              return <g key={`bars-${bucket.date}`}>
                {plottedLabels.map((label, labelIndex) => {
                  const hours = cappedHours(bucket.minutes.get(label) ?? 0)
                  if (hours <= 0) return null
                  const y = hoursY(hours)
                  return <rect key={label} x={barX(center, labelIndex)} y={y} width={barWidth} height={top + innerHeight - y} rx="2" fill={palette[labels.indexOf(label) % palette.length]}><title>{`${label}: ${hours.toFixed(1)} hours on ${formatDate(bucket.date)}`}</title></rect>
                })}
                {total > 0 && (() => {
                  const y = hoursY(total)
                  return <rect x={barX(center, plottedLabels.length)} y={y} width={barWidth} height={top + innerHeight - y} rx="2" fill={totalColor}><title>{`Total: ${total.toFixed(1)} hours (capped at 24) on ${formatDate(bucket.date)}`}</title></rect>
                })()}
              </g>
            }) : <g>
              {plottedLabels.map((label) => {
                const color = palette[labels.indexOf(label) % palette.length]
                const points = buckets.map((bucket, index) => ({ x: dateX(index), y: hoursY(cappedHours(bucket.minutes.get(label) ?? 0)), hours: cappedHours(bucket.minutes.get(label) ?? 0), date: bucket.date }))
                return <g key={label}>
                  <polyline fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
                  {points.filter(({ hours }) => hours > 0).map(({ x, y, hours, date }) => <circle key={`${label}-${date}`} cx={x} cy={y} r="3.5" fill={color}><title>{`${label}: ${hours.toFixed(1)} hours on ${formatDate(date)}`}</title></circle>)}
                </g>
              })}
              {(() => {
                const points = buckets.map((bucket, index) => ({ x: dateX(index), y: hoursY(totalHours(bucket)), hours: totalHours(bucket), date: bucket.date }))
                return <g>
                  <polyline fill="none" stroke={totalColor} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
                  {points.filter(({ hours }) => hours > 0).map(({ x, y, hours, date }) => <circle key={`total-${date}`} cx={x} cy={y} r="4" fill={totalColor}><title>{`Total: ${hours.toFixed(1)} hours (capped at 24) on ${formatDate(date)}`}</title></circle>)}
                </g>
              })()}
            </g>}
          </svg>
        </div>
      </>}
      <p className={styles.note}>Open tasks use their scheduled date; completed tasks use their completion date. Daily totals are capped at 24 hours.</p>
    </section>
  )
}









