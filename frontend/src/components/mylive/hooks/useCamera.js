// components/mylive/hooks/useCamera.js
import { useEffect, useState } from "react";

export default function useCamera(sourceType, localStream) {
  const [cameraReady, setCameraReady] = useState(false);

  useEffect(() => {
    if (sourceType !== "webcam") return;
    if (localStream.current) return;

    async function initCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 1280, height: 720 },
          audio: true,
        });
        localStream.current = stream;
        setCameraReady(true);
      } catch {
        setCameraReady(false);
      }
    }

    initCamera();
  }, [sourceType]);

  return { cameraReady };
}
