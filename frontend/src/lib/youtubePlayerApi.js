const API_URL = 'https://www.youtube.com/iframe_api';
const LOAD_TIMEOUT = 15000;

let loadingPromise = null;

export function loadYouTubePlayerApi() {
  if (typeof window.YT?.Player === 'function') {
    return Promise.resolve(window.YT);
  }

  if (loadingPromise) {
    return loadingPromise;
  }

  loadingPromise = new Promise((resolve, reject) => {
    let settled = false;
    let interval;
    let timeout;
    let script;
    let createdScript = false;

    const previousReady =
      window.onYouTubeIframeAPIReady;

    function cleanup() {
      clearInterval(interval);
      clearTimeout(timeout);

      script?.removeEventListener('error', handleError);

      if (
        window.onYouTubeIframeAPIReady === handleReady
      ) {
        window.onYouTubeIframeAPIReady = previousReady;
      }
    }

    function finish() {
      if (
        settled ||
        typeof window.YT?.Player !== 'function'
      ) {
        return;
      }

      settled = true;
      cleanup();
      resolve(window.YT);
    }

    function fail() {
      if (settled) return;

      settled = true;
      cleanup();

      if (createdScript) {
        script?.remove();
      }

      reject(new Error('YouTube player API unavailable'));
    }

    function handleError() {
      fail();
    }

    function handleReady() {
      try {
        if (typeof previousReady === 'function') {
          previousReady.call(window);
        }
      } finally {
        finish();
      }
    }

    window.onYouTubeIframeAPIReady = handleReady;

    script = Array.from(document.scripts).find(
      element => element.src === API_URL
    );

    if (!script) {
      script = document.createElement('script');
      script.src = API_URL;
      script.async = true;
      createdScript = true;
    }

    script.addEventListener('error', handleError);

    interval = setInterval(finish, 100);
    timeout = setTimeout(fail, LOAD_TIMEOUT);

    if (createdScript) {
      document.head.appendChild(script);
    }

    finish();
  }).catch(error => {
    loadingPromise = null;
    throw error;
  });

  return loadingPromise;
}
