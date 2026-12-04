import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { locale, capitalize } from '../../lib/dates.js';

const TIME_ZONE = 'Europe/Helsinki';
const REFRESH_INTERVAL = 60000;
const REQUEST_TIMEOUT = 10000;

export default function NextTraining() {
  const { t, i18n } = useTranslation();

  const [state, setState] = useState({
    status: 'loading',
    training: null
  });

  useEffect(() => {
    let disposed = false;
    let activeRequest = null;
    let refreshTimer;
    let boundaryTimer;

    async function loadTraining() {
      if (disposed || activeRequest) return;

      clearTimeout(boundaryTimer);

      const controller = new AbortController();
      activeRequest = controller;

      const timeout = setTimeout(
        () => controller.abort(),
        REQUEST_TIMEOUT
      );

      try {
        const response = await fetch(
          '/api/public/next-training',
          {
            method: 'GET',
            headers: { Accept: 'application/json' },
            credentials: 'omit',
            cache: 'no-store',
            signal: controller.signal
          }
        );

        if (!response.ok) {
          throw new Error('trainingUnavailable');
        }

        const data = await response.json();

        if (disposed) return;

        if (data.training === null) {
          setState({
            status: 'empty',
            training: null
          });
          return;
        }

        const training = data.training;

        if (
          !training ||
          typeof training.groupName !== 'string' ||
          !Number.isFinite(Date.parse(training.startsAt)) ||
          !Number.isFinite(Date.parse(training.endsAt)) ||
          Date.parse(training.endsAt) <= Date.parse(training.startsAt)
        ) {
          throw new Error('invalidTraining');
        }

        const remaining =
          Date.parse(training.startsAt) - Date.now();

        if (remaining <= 0) {
          setState({
            status: 'loading',
            training: null
          });

          boundaryTimer = setTimeout(loadTraining, 1000);
          return;
        }

        setState({
          status: 'ready',
          training
        });

        if (remaining <= REFRESH_INTERVAL) {
          boundaryTimer = setTimeout(() => {
            if (disposed) return;

            setState({
              status: 'loading',
              training: null
            });

            loadTraining();
          }, remaining + 100);
        }

      } catch {
        if (!disposed) {
          setState({
            status: 'error',
            training: null
          });
        }
      } finally {
        clearTimeout(timeout);
        activeRequest = null;
      }
    }

    function refreshVisible() {
      if (document.visibilityState === 'visible') {
        loadTraining();
      }
    }

    loadTraining();

    refreshTimer = setInterval(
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

      clearInterval(refreshTimer);
      clearTimeout(boundaryTimer);

      activeRequest?.abort();

      window.removeEventListener('focus', refreshVisible);
      document.removeEventListener(
        'visibilitychange',
        refreshVisible
      );
    };
  }, []);

  const training = state.training;
  const language = locale(i18n.language);

  const dateFormatter = new Intl.DateTimeFormat(language, {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div
      className="flex flex-col gap-1 px-2.5 pb-2 pt-4"
      aria-live="polite"
      aria-busy={state.status === 'loading'}
    >
      <span className="kicker">
        {t('public.home.nextTraining')}
      </span>

      {state.status === 'loading' && (
        <span className="text-sm text-gray-500">
          {t('public.home.trainingLoading')}
        </span>
      )}

      {state.status === 'empty' && (
        <span className="text-sm text-gray-500">
          {t('public.home.noUpcomingTraining')}
        </span>
      )}

      {state.status === 'error' && (
        <span className="text-sm text-gray-500">
          {t('public.home.trainingUnavailable')}
        </span>
      )}

      {state.status === 'ready' && training && (
        <>
          <b className="text-lg">
            {training.groupName}
          </b>

          <span className="text-sm font-semibold">
            {capitalize(dateFormatter.format(
              new Date(training.startsAt)
            ))}
          </span>



        </>
      )}
    </div>
  );
}
