/** Asks this browser to let the book ring. Returns why not, if it can't. */
export async function allowRinging(): Promise<PushSubscriptionJSON | "unsupported" | "install-first" | "denied" | "failed"> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // iPads call themselves Macs, but no Mac has a touch screen.
    const iPad = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
    return iPad || /iPhone|iPad/.test(navigator.userAgent) ? "install-first" : "unsupported";
  }
  if ((await Notification.requestPermission()) !== "granted") return "denied";
  try {
    await navigator.serviceWorker.register("/sw.js");
    const registration = await navigator.serviceWorker.ready;
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      }));
    return subscription.toJSON();
  } catch (error) {
    console.error(error);
    return "failed";
  }
}
