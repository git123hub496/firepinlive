export function formatCountdownTo2027(utcOffsetHours: number, nowMs: number): string {
  // 2027-01-01 00:00:00 local time in UTC milliseconds
  const midnightUtcMs = Date.UTC(2027, 0, 1, 0, 0, 0) - utcOffsetHours * 3600 * 1000;
  const diffMs = midnightUtcMs - nowMs;

  if (diffMs <= 0) {
    return '2027 Celebrated';
  }

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');

  if (days > 0) {
    return `T-${days}d ${hh}:${mm}:${ss}`;
  }
  return `T-${hh}:${mm}:${ss}`;
}
