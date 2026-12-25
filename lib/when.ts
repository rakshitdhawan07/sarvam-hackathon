const MINUTE = 60_000;
const IST = 330 * MINUTE;
const TWO_DAYS = 2 * 24 * 60;

/** Two days on, moved into 9 AM to 9 PM India time so no book rings at night. */
export function callbackTime(now: Date, delayMinutes = TWO_DAYS): Date {
  const due = new Date(now.getTime() + delayMinutes * MINUTE);
  if (delayMinutes < TWO_DAYS) return due; // a shortened delay is for testing
  const local = new Date(due.getTime() + IST); // read its UTC fields as India time
  const hour = local.getUTCHours();
  if (hour >= 9 && hour < 21) return due;
  if (hour >= 21) local.setUTCHours(20, 30, 0, 0);
  else local.setUTCHours(9, 0, 0, 0);
  return new Date(local.getTime() - IST);
}
