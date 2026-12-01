/** All times are shown in India time, matching how the occupancy history defines a "day". */
const TZ = 'Asia/Kolkata'

const dateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: TZ,
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const time = new Intl.DateTimeFormat('en-IN', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})
const day = new Intl.DateTimeFormat('en-IN', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' })

export function formatDateTime(iso: string | null | undefined): string {
  return iso ? dateTime.format(new Date(iso)) : '—'
}

export function formatTime(value: number | Date): string {
  return time.format(value)
}

/** "2026-11-27" (an IST calendar day) -> "Fri 27 Nov". */
export function formatDay(isoDate: string): string {
  return day.format(new Date(`${isoDate}T12:00:00+05:30`))
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-IN')
}
