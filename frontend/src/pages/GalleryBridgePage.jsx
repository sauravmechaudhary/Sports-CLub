// Dedicated browser-local Gallery bridge.
// No public layout, authentication tokens or server uploads.

import { useEffect } from 'react';
import { startGalleryBridge } from '../lib/galleryBridge.js';

export default function GalleryBridgePage() {
  useEffect(() => {
    return startGalleryBridge();
  }, []);

  return null;
}
