"use client";

import { useEffect } from "react";
import { track, type TrackEvent } from "@/lib/analytics";

export function TrackView({ event, props }: { event: TrackEvent; props?: Record<string, unknown> }) {
  useEffect(() => {
    track(event, props ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event]);
  return null;
}
