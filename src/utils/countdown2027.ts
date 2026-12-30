export function formatCountdownToNewYear(utcOffsetHours: number, nowMs: number): string {
  // Find the next January 1 at midnight in the target location's local time.
  const targetLocalYear = new Date(nowMs + utcOffsetHours * 3600000).getUTCFullYear() + 1;
  const midnightUtcMs = Date.UTC(targetLocalYear, 0, 1, 0, 0, 0) - utcOffsetHours * 3600000;
  const totalSec = Math.max(0, Math.floor((midnightUtcMs - nowMs) / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return days > 0 ? 'T-' + days + 'd ' + hh + ':' + mm + ':' + ss : 'T-' + hh + ':' + mm + ':' + ss;
}

// Backward-compatible alias for components that still import the old name.
export function formatCountdownTo2027(utcOffsetHours: number, nowMs: number): string {
  return formatCountdownToNewYear(utcOffsetHours, nowMs);
}
