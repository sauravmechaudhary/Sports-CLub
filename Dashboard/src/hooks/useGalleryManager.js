// State management for the browser-local Gallery demonstration.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  createGalleryClient,
  GALLERY_BRIDGE_URL,
} from "@/lib/galleryClient";

export function useGalleryManager() {
  const clientRef = useRef(null);
  const busyRef = useRef(false);

  const [items, setItems] = useState([]);
  const [limits, setLimits] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;

    const frame = document.createElement("iframe");

    frame.hidden = true;
    frame.title = "Local Gallery storage bridge";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;

    const client = createGalleryClient(frame);

    clientRef.current = client;
    busyRef.current = false;

    setLoading(true);
    setBusy(false);
    setConnected(false);
    setError(null);
    setItems([]);
    setLimits(null);

    async function initialize() {
      try {
        frame.src = GALLERY_BRIDGE_URL;
        document.body.appendChild(frame);

        const storageLimits = await client.connect();
        const media = await client.list();

        if (!active) return;

        setLimits(storageLimits);
        setItems(media);
        setConnected(true);
      } catch (err) {
        if (!active) return;

        setError(err.message || "storageError");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      active = false;

      client.dispose();
      frame.remove();

      if (clientRef.current === client) {
        clientRef.current = null;
        busyRef.current = false;
      }
    };
  }, [revision]);

  const perform = useCallback(async (operation) => {
    const client = clientRef.current;

    if (!client || busyRef.current || !connected) {
      return false;
    }

    busyRef.current = true;
    setBusy(true);
    setError(null);

    try {
      await operation(client);

      if (clientRef.current !== client) {
        return false;
      }

      const media = await client.list();

      if (clientRef.current !== client) {
        return false;
      }

      setItems(media);
      return true;
    } catch (err) {
      if (clientRef.current === client) {
        setError(err.message || "storageError");

        // A timed-out mutation may have succeeded.
        // Reconnect and reload before allowing another write.
        setConnected(false);
      }

      return false;
    } finally {
      if (clientRef.current === client) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }, [connected]);

  const refresh = useCallback(
    () => perform(async () => {}),
    [perform]
  );

  const reconnect = useCallback(() => {
    if (busyRef.current) return;

    setRevision(value => value + 1);
  }, []);

  const addMedia = useCallback(
    (file, metadata) =>
      perform(client => client.add(file, metadata)),
    [perform]
  );

  const addYouTubeMedia = useCallback(
    (url, metadata) =>
      perform(client => client.addYouTube(url, metadata)),
    [perform]
  );

  const updateMedia = useCallback(
    (id, metadata) =>
      perform(client => client.update(id, metadata)),
    [perform]
  );

  const publishMedia = useCallback(
    (id, published) =>
      perform(client => client.publish(id, published)),
    [perform]
  );

  const removeMedia = useCallback(
    id => perform(client => client.remove(id)),
    [perform]
  );

  const publishedCount = items.filter(
    item => item.published
  ).length;

  const usage = {
    itemCount: items.length,
    publishedCount,
    draftCount: items.length - publishedCount,
    totalBytes: items.reduce(
      (total, item) => total + item.size,
      0
    ),
    limits,
  };

  return {
    items,
    limits,
    usage,
    loading,
    busy,
    connected,
    error,
    refresh,
    reconnect,
    addMedia,
    addYouTubeMedia,
    updateMedia,
    publishMedia,
    removeMedia,
  };
}
