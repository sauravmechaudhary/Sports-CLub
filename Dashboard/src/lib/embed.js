import { SITE_URL } from "@/lib/site";

/**
 * Pop-up mode. The public website (frontend/) shows the login pages in a pop-up over
 * itself: an <iframe> with this app inside, covering the whole window. In that mode the
 * login pages look the same, but see-through around the box (the website darkens the
 * page behind), and they tell the website what to do with these messages:
 *
 *   { type: "ready" }            the pop-up is drawn: the website shows it
 *   { type: "close" }            Esc, or a click outside the box: close the pop-up
 *   { type: "close", home: true }  "Back to home": close it and show the website's Home
 *   { type: "open", path }       leave the pop-up and open this page of the Dashboard in
 *                                the whole window (after logging in: /calendar)
 *   { type: "lang", lang }       the language was changed in the pop-up
 *
 * The website's side is frontend/src/components/public/LoginPopup.jsx.
 */
export const IN_POPUP = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

// Messages go only to the website, never to another page that puts this app in a frame.
const SITE_ORIGIN = new URL(SITE_URL).origin;

/** Sends a message to the website. Does nothing outside pop-up mode. */
export function tellSite(message) {
  if (IN_POPUP) {
    window.parent.postMessage(
      { from: "sports-club-dashboard", ...message },
      SITE_ORIGIN,
    );
  }
}
