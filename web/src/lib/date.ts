export function toISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseISODate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function nightsBetween(checkIn: string, checkOut: string): number {
  const start = parseISODate(checkIn).getTime()
  const end = parseISODate(checkOut).getTime()
  return Math.max(0, Math.round((end - start) / (24 * 60 * 60 * 1000)))
}

export function formatDate(value: string): string {
  if (!value) return ''
  const date = parseISODate(value)
  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}
