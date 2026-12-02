// Converts a teacher-entered local date ("YYYY-MM-DD") and time ("HH:mm") into a UTC ms timestamp.
// `tzOffsetMins` is the client's Date#getTimezoneOffset() (minutes to add to local time to get UTC).
export function toTimestamp(date?: string, time?: string, tzOffsetMins = 0): number | null {
  if (!date) return null;
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = (time || '00:00').split(':').map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d, hh || 0, mm || 0) + tzOffsetMins * 60_000;
}

export function getTestWindow(test: any, tzOffsetMins = 0) {
  return {
    opensAt: toTimestamp(test.examDate, test.startTime, tzOffsetMins),
    closesAt: toTimestamp(test.deadlineDate, test.deadlineTime, tzOffsetMins),
  };
}
