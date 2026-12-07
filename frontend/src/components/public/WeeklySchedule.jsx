import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import LevelBadge from '../LevelBadge.jsx';
import { locale, capitalize } from '../../lib/dates.js';

const REFRESH_INTERVAL = 60000;
const REQUEST_TIMEOUT = 10000;
const CLUB_TIME_ZONE = 'Europe/Helsinki';

const STANDARD_LEVELS = {
  1: 'Beginner',
  2: 'Intermediate',
  3: 'Advanced',
};

function isValidSlot(slot) {
  return (
    slot &&
    typeof slot.startsAt === 'string' &&
    typeof slot.endsAt === 'string' &&
    Number.isFinite(Date.parse(slot.startsAt)) &&
    Number.isFinite(Date.parse(slot.endsAt)) &&
    Date.parse(slot.endsAt) > Date.parse(slot.startsAt) &&
    Number.isInteger(slot.level) &&
    typeof slot.levelName === 'string' &&
    slot.levelName.trim().length > 0
  );
}

export default function WeeklySchedule() {
  const { t, i18n } = useTranslation();

  const [state, setState] = useState({
    status: 'loading',
    schedule: [],
  });

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let disposed = false;
    let activeRequest = null;
    let clockOffset = 0;
    let expiryTimes = [];

    function currentTime() {
      return Date.now() + clockOffset;
    }

    async function loadSchedule() {
      if (disposed || activeRequest) return;

      const controller = new AbortController();
      activeRequest = controller;

      const timeout = setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT
      );

      try {
        const response = await fetch(
          '/api/public/weekly-schedule',
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            credentials: 'omit',
            cache: 'no-store',
            signal: controller.signal,
          }
        );

        if (!response.ok) {
          throw new Error('scheduleUnavailable');
        }

        const data = await response.json();

        if (
          !Array.isArray(data.schedule) ||
          data.schedule.length > 5 ||
          !data.schedule.every(isValidSlot) ||
          typeof data.serverTime !== 'string' ||
          !Number.isFinite(Date.parse(data.serverTime))
        ) {
          throw new Error('invalidSchedule');
        }

        if (disposed) return;

        clockOffset =
          Date.parse(data.serverTime) - Date.now();

        const updatedNow = currentTime();

        const schedule = data.schedule.filter(
          slot => Date.parse(slot.endsAt) > updatedNow
        );

        expiryTimes = schedule.map(
          slot => Date.parse(slot.endsAt)
        );

        setNow(updatedNow);

        setState({
          status: schedule.length ? 'ready' : 'empty',
          schedule,
        });

      } catch {
        if (!disposed) {
          expiryTimes = [];

          setState({
            status: 'error',
            schedule: [],
          });
        }
      } finally {
        clearTimeout(timeout);
        activeRequest = null;
      }
    }

    function refreshVisible() {
      if (document.visibilityState === 'visible') {
        setNow(currentTime());
        loadSchedule();
      }
    }

    function tick() {
      if (disposed) return;

      const updatedNow = currentTime();
      setNow(updatedNow);

      if (
        document.visibilityState === 'visible' &&
        !activeRequest &&
        expiryTimes.some(end => end <= updatedNow)
      ) {
        expiryTimes = expiryTimes.filter(
          end => end > updatedNow
        );

        loadSchedule();
      }
    }

    loadSchedule();

    const clockTimer = setInterval(tick, 1000);

    const refreshTimer = setInterval(
      refreshVisible,
      REFRESH_INTERVAL
    );

    window.addEventListener('focus', refreshVisible);

    document.addEventListener(
      'visibilitychange',
      refreshVisible
    );

    return () => {
      disposed = true;

      clearInterval(clockTimer);
      clearInterval(refreshTimer);
      activeRequest?.abort();

      window.removeEventListener(
        'focus',
        refreshVisible
      );

      document.removeEventListener(
        'visibilitychange',
        refreshVisible
      );
    };
  }, []);

  const language = locale(
    i18n.language.startsWith('fi') ? 'fi' : 'en'
  );

  const weekdayFormatter = new Intl.DateTimeFormat(
    language,
    {
      weekday: 'long',
      timeZone: CLUB_TIME_ZONE,
    }
  );

  const dateFormatter = new Intl.DateTimeFormat(
    language,
    {
      day: 'numeric',
      month: 'short',
      timeZone: CLUB_TIME_ZONE,
    }
  );

  const timeFormatter = new Intl.DateTimeFormat(
    language,
    {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: CLUB_TIME_ZONE,
    }
  );

  function formatTime(value) {
    const parts = timeFormatter.formatToParts(
      new Date(value)
    );

    const hour = parts.find(
      part => part.type === 'hour'
    ).value;

    const minute = parts.find(
      part => part.type === 'minute'
    ).value;

    return `${hour}:${minute}`;
  }

  const visibleSchedule = state.schedule.filter(
    slot => Date.parse(slot.endsAt) > now
  );

  return (
    <div
      className="overflow-x-auto"
      aria-live="polite"
      aria-busy={state.status === 'loading'}
    >
      {state.status === 'loading' && (
        <p className="text-sm text-gray-500">
          {t('public.home.scheduleLoading')}
        </p>
      )}

      {(
        state.status === 'empty' ||
        (
          state.status === 'ready' &&
          visibleSchedule.length === 0
        )
      ) && (
        <p className="text-sm text-gray-500">
          {t('public.home.scheduleEmpty')}
        </p>
      )}

      {state.status === 'error' && (
        <p className="text-sm text-gray-500">
          {t('public.home.scheduleUnavailable')}
        </p>
      )}

      {visibleSchedule.length > 0 && (
        <table className="w-full text-[15px]">
          <thead>
            <tr className="border-b-2 border-brand text-left text-xs uppercase tracking-wider text-gray-500">
              <th scope="col" className="px-3 py-2.5">
                {t('public.home.day')}
              </th>
              <th scope="col" className="px-3 py-2.5">
                {t('public.home.time')}
              </th>
              <th scope="col" className="px-3 py-2.5">
                {t('common.level')}
              </th>
            </tr>
          </thead>

          <tbody>
            {visibleSchedule.map((slot, index) => {
              const start = new Date(slot.startsAt);
              const inSession =
                Date.parse(slot.startsAt) <= now &&
                now < Date.parse(slot.endsAt);

              return (
                <tr
                  key={JSON.stringify([
                    slot.startsAt,
                    slot.endsAt,
                    slot.level,
                    slot.levelName,
                    index,
                  ])}
                  className="border-b border-line"
                >
                  <td className="whitespace-nowrap px-3 py-3">
                    <div>
                      {capitalize(
                        weekdayFormatter.format(start)
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      {dateFormatter.format(start)}
                    </div>
                  </td>

                  <td className="px-3 py-3">
                    <div className="whitespace-nowrap font-semibold tabular-nums">
                      {formatTime(slot.startsAt)}
                      –
                      {formatTime(slot.endsAt)}
                    </div>

                    {inSession && (
                      <div className="mt-1 flex items-start gap-1.5 text-xs font-medium text-green-700">
                        <span
                          aria-hidden="true"
                          className="mt-1 h-2 w-2 shrink-0 rounded-full bg-green-600"
                        />
                        <span>
                          {t('public.home.trainingInSession')}
                        </span>
                      </div>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-3 py-3">
                    {STANDARD_LEVELS[slot.level] === slot.levelName ? (
                      <LevelBadge level={slot.level} />
                    ) : (
                      <span className="text-sm font-semibold">
                        {slot.levelName}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
