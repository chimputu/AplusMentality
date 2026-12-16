'use client';

import { useRef, useState } from 'react';

export default function VideoPlayer({ materialId, src, initialPosition = 0 }: {
  materialId: string;
  src: string;
  initialPosition?: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSavedSecond = useRef(-1);
  const [dataSaver, setDataSaver] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);

  function restorePosition() {
    const video = videoRef.current;
    if (!video) return;
    let savedPosition = initialPosition;
    try {
      savedPosition = Math.max(savedPosition, Number(window.localStorage.getItem(`materials:position:${materialId}`)) || 0);
      if (window.localStorage.getItem('materials:data-saver') === 'true') setDataSaver(true);
    } catch {
      savedPosition = initialPosition;
    }
    if (savedPosition > 0 && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(savedPosition, Math.max(0, video.duration - 1));
    }
    video.playbackRate = playbackRate;
  }

  function savePosition() {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.currentTime)) return;
    const position = Math.floor(video.currentTime);
    if (position === lastSavedSecond.current || position % 10 !== 0) return;
    lastSavedSecond.current = position;
    try {
      window.localStorage.setItem(`materials:position:${materialId}`, String(position));
    } catch {
      // Local playback history is optional; the server update remains best effort.
    }
    void fetch(`/api/materials/${encodeURIComponent(materialId)}/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ positionSeconds: position }),
    });
  }

  function changeDataSaver(enabled: boolean) {
    setDataSaver(enabled);
    try {
      window.localStorage.setItem('materials:data-saver', String(enabled));
    } catch {
      // Keep the session preference even when local storage is unavailable.
    }
  }

  function changePlaybackRate(value: string) {
    const rate = Number(value);
    setPlaybackRate(rate);
    if (videoRef.current) videoRef.current.playbackRate = rate;
  }

  return (
    <div className="space-y-3">
      <video
        ref={videoRef}
        controls
        playsInline
        preload={dataSaver ? 'none' : 'metadata'}
        poster="/material-video-poster.svg"
        onLoadedMetadata={restorePosition}
        onTimeUpdate={savePosition}
        className="aspect-video w-full rounded-xl bg-black"
      >
        <source src={src} />
        Your browser does not support embedded video. Use the download option.
      </video>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 items-center gap-2 text-sm text-foreground dark:text-gray-200">
          <input type="checkbox" checked={dataSaver} onChange={(event) => changeDataSaver(event.target.checked)} className="h-4 w-4 rounded border-gray-400 text-primary focus:ring-ring" />
          Data-saver mode
        </label>
        <label className="flex items-center gap-2 text-sm text-foreground dark:text-gray-200">
          Playback speed
          <select value={playbackRate} onChange={(event) => changePlaybackRate(event.target.value)} className="min-h-10 rounded-md border border-control-border bg-white px-2 dark:border-gray-600 dark:bg-card">
            {[0.75, 1, 1.25, 1.5, 1.75, 2].map((rate) => <option key={rate} value={rate}>{rate}×</option>)}
          </select>
        </label>
      </div>
    </div>
  );
}