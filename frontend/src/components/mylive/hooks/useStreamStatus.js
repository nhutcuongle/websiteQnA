// components/mylive/hooks/useStreamStatus.js
import { useEffect, useState } from "react";

export default function useStreamStatus(sourceType, cameraReady) {
  const [status, setStatus] = useState("idle");

  useEffect(() => {
    if (sourceType === "webcam") {
      setStatus(cameraReady ? "connected" : "connecting");
    }
    if (sourceType === "obs") {
      setStatus("waiting");
    }
  }, [sourceType, cameraReady]);

  return { status, setStatus };
}
