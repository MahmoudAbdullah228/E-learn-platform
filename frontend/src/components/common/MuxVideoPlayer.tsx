import Hls from 'hls.js';
import { Maximize, Minimize } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { translate, useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';

interface MuxVideoPlayerProps {
  playbackId?: string;
  token?: string;
  url?: string;
  expiresAt?: string;
  title?: string;
  watermark?: string;
  onRenewToken?: () => void;
  onEnded?: () => void;
  className?: string;
}

const playbackSpeeds = [1, 1.25, 1.5, 2];

export function MuxVideoPlayer({
  playbackId,
  token,
  url,
  expiresAt,
  title,
  watermark,
  onRenewToken,
  onEnded,
  className,
}: MuxVideoPlayerProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [speed, setSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (url) {
      const position = video.currentTime;
      const isPlaying = !video.paused && !video.ended;
      const restorePlayback = () => {
        if (position > 0) video.currentTime = position;
        if (isPlaying) void video.play().catch(() => {});
      };
      video.addEventListener('loadedmetadata', restorePlayback, { once: true });
      video.src = url;
      return () => video.removeEventListener('loadedmetadata', restorePlayback);
    }
    if (!playbackId || !token) return;

    const sourceUrl = `https://stream.mux.com/${encodeURIComponent(playbackId)}.m3u8?token=${encodeURIComponent(token)}`;
    let hls: Hls | null = null;

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
      });
      hls.loadSource(sourceUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setPlaybackError(translate('public.playbackStreamError'));
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = sourceUrl;
    } else {
      setPlaybackError(translate('public.hlsNotSupported'));
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [playbackId, token, url]);

  useEffect(() => {
    if (!expiresAt || !onRenewToken) return;
    const expiryMs = new Date(expiresAt).getTime();
    if (!Number.isFinite(expiryMs)) return;

    // Renew 60 seconds prior to signed token expiration (maximum 15 min TTL).
    const delayMs = Math.max(5_000, expiryMs - Date.now() - 60_000);
    const timer = window.setTimeout(() => {
      onRenewToken();
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [expiresAt, onRenewToken]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === playerRef.current);
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  function changeSpeed(value: number) {
    const video = videoRef.current;
    if (!video || !playbackSpeeds.includes(value)) return;
    video.defaultPlaybackRate = value;
    video.playbackRate = value;
    setSpeed(value);
  }

  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (document.fullscreenElement === playerRef.current) await document.exitFullscreen();
      else await playerRef.current?.requestFullscreen();
    } catch {
      setFullscreenError(true);
    }
  }

  return (
    <div
      ref={playerRef}
      className={cn(
        'relative aspect-video w-full rounded-lg overflow-hidden bg-video-black',
        className,
      )}
    >
      {playbackError ? (
        <div className="h-full w-full flex items-center justify-center p-md text-center text-[14px] text-on-primary">
          {playbackError}
        </div>
      ) : (
        <>
          <video
            ref={videoRef}
            controls
            playsInline
            controlsList={watermark ? 'nodownload nofullscreen noremoteplayback' : 'nodownload'}
            disablePictureInPicture={Boolean(watermark)}
            disableRemotePlayback={Boolean(watermark)}
            onLoadedMetadata={() => changeSpeed(speed)}
            onEnded={onEnded}
            aria-label={title ?? t('public.courseVideoPlayerAria')}
            className="h-full w-full"
          />
          {watermark && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 left-2 max-w-[calc(100%-7rem)] truncate rounded bg-black/40 px-1.5 py-0.5 text-xs text-white/75 select-none"
            >
              {watermark}
            </span>
          )}
          <div className="absolute top-2 right-2 flex items-center gap-1">
            <select aria-label={t('public.playbackSpeedAria')} value={speed} onChange={event => changeSpeed(Number(event.target.value))}
              className="h-10 rounded-md bg-black/75 px-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-white">
              {playbackSpeeds.map(value => <option key={value} value={value}>{value}x</option>)}
            </select>
            {watermark && document.fullscreenEnabled && (
              <button type="button" aria-label={isFullscreen ? t('public.exitFullscreen') : t('public.enterFullscreen')}
                onClick={() => void toggleFullscreen()} className="grid size-10 place-items-center rounded-md bg-black/75 text-white focus-visible:outline-2 focus-visible:outline-white">
                {isFullscreen ? <Minimize aria-hidden="true" className="size-4" /> : <Maximize aria-hidden="true" className="size-4" />}
              </button>
            )}
          </div>
          {fullscreenError && <p role="status" className="absolute top-14 right-2 rounded bg-black/75 px-2 py-1 text-xs text-white">{t('public.fullscreenUnavailable')}</p>}
        </>
      )}
    </div>
  );
}
