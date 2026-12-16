export function utcDateString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addUtcDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return utcDateString(result);
}
