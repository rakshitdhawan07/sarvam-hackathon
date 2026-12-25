/** Same wording on server and browser, always in India time. */
export const callTime = (date: Date | string) =>
  new Intl.DateTimeFormat("en-IN", {
    weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(new Date(date));
