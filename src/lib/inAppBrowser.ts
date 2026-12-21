// Google refuses to sign people in from apps' built-in browsers ("embedded webviews"):
// the sign-in window shows "403 disallowed_useragent". Share links mostly get opened in
// exactly those browsers (Instagram, Facebook, Messenger…), so we detect them and point
// people to their real browser instead of letting sign-in fail.
//
// Only browsers known to be webviews are listed. Apps that open links in Safari View
// Controller or Chrome Custom Tabs (WhatsApp, most others) are fine and aren't matched.

const IN_APP_BROWSERS: [RegExp, string][] = [
  [/Instagram/i, 'Instagram'],
  [/FBAN|FBAV|FB_IAB|FBIOS/i, 'Facebook'],
  [/MessengerForiOS|Messenger/i, 'Messenger'],
  [/musical_ly|BytedanceWebview|TikTok/i, 'TikTok'],
  [/Snapchat/i, 'Snapchat'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/\bLine\//i, 'LINE'],
  [/Twitter/i, 'X'],
  [/Pinterest/i, 'Pinterest'],
];

/** Name of the app whose built-in browser this is, or null in a regular browser. */
export function inAppBrowserName(ua = navigator.userAgent): string | null {
  for (const [pattern, name] of IN_APP_BROWSERS) {
    if (pattern.test(ua)) return name;
  }
  // Generic Android WebView (Chrome adds "; wv)" to embedded webviews).
  if (/Android/i.test(ua) && /;\s*wv\)/i.test(ua)) return 'this app';
  return null;
}

/** "Safari" or "Chrome": what to call the device's regular browser in instructions. */
export function regularBrowserName(ua = navigator.userAgent): string {
  return /iPhone|iPad|iPod/i.test(ua) ? 'Safari' : 'Chrome';
}
