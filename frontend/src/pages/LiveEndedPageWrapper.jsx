import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LiveEndedPageHost from "./LiveEndedPageHost";
import LiveEndedPageViewer from "./LiveEndedPageViewer";
import React, { useEffect, useState } from "react";
export default function LiveEndedPageWrapper({
  setHideFloatingButtons,
  setHideSidebar,
}) {
  const { state } = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    if (setHideFloatingButtons) setHideFloatingButtons(true);
    if (setHideSidebar) setHideSidebar(true);
    return () => {
      if (setHideFloatingButtons) setHideFloatingButtons(false);
      if (setHideSidebar) setHideSidebar(false);
    };
  }, [setHideFloatingButtons, setHideSidebar]);


  if (!state?.stream) return null;

  const { stream, isHost: forcedIsHost } = state;

  // ưu tiên isHost truyền từ state (host)
  const isHost = forcedIsHost || stream?.host?._id === user?._id;

  return isHost ? <LiveEndedPageHost /> : <LiveEndedPageViewer />;
}
