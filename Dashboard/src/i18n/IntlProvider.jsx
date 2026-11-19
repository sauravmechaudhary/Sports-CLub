import { IntlProvider as UseIntlProvider } from "use-intl";

import { CLUB_TIME_ZONE } from "@/lib/time";

import messages from "./en.json";
import { formats } from "./formats";

// The app is English-only for now. To add Finnish, create fi.json next to en.json and
// choose the locale here (e.g. from localStorage or the user's profile).
export const locale = "en";

/** All dates and times in the UI are shown in club time, whatever the device's zone is. */
export function IntlProvider({ children }) {
  return (
    <UseIntlProvider
      locale={locale}
      messages={messages}
      formats={formats}
      timeZone={CLUB_TIME_ZONE}
    >
      {children}
    </UseIntlProvider>
  );
}
