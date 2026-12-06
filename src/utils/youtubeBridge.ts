export interface YouTubeBridgeEvent {
  type: 'ready' | 'state' | 'time';
  playerState?: number;
  currentTime?: number;
}

export function buildYouTubeEmbedUrl(
  baseUrl: string,
  options?: { autoplay?: boolean; startSeconds?: number }
): string {
  try {
    const url = new URL(baseUrl);
    url.searchParams.set('enablejsapi', '1');
    url.searchParams.set('rel', '0');
    url.searchParams.set('modestbranding', '1');
    url.searchParams.set('playsinline', '1');
    if (typeof window !== 'undefined' && window.location.origin) {
      url.searchParams.set('origin', window.location.origin);
    }
    if (options?.autoplay) {
      url.searchParams.set('autoplay', '1');
    } else {
      url.searchParams.delete('autoplay');
    }
    if (options?.startSeconds && options.startSeconds > 1) {
      url.searchParams.set('start', String(Math.floor(options.startSeconds)));
    } else {
      url.searchParams.delete('start');
    }
    return url.toString();
  } catch {
    return baseUrl;
  }
}

export function subscribeYouTubeIframe(
  iframe: HTMLIFrameElement | null,
  playerId: string
): void {
  const win = iframe?.contentWindow;
  if (!win) return;
  try {
    win.postMessage(
      JSON.stringify({ event: 'listening', id: playerId, channel: 'widget' }),
      '*'
    );
    win.postMessage(
      JSON.stringify({
        event: 'command',
        func: 'addEventListener',
        args: ['onStateChange']
      }),
      '*'
    );
  } catch {
    // Ignore cross-origin posting edge errors
  }
}

export function sendYouTubeCommand(
  iframe: HTMLIFrameElement | null,
  func: 'playVideo' | 'pauseVideo' | 'seekTo',
  args: unknown[] = []
): void {
  const win = iframe?.contentWindow;
  if (!win) return;
  try {
    win.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      '*'
    );
  } catch {
    // Ignore cross-origin posting edge errors
  }
}

export function parseYouTubeMessage(
  event: MessageEvent,
  expectedId?: string
): YouTubeBridgeEvent | null {
  if (
    typeof event.origin === 'string' &&
    !event.origin.includes('youtube.com') &&
    !event.origin.includes('youtube-nocookie.com')
  ) {
    return null;
  }

  let data: unknown = event.data;
  if (typeof data === 'string') {
    if (!data.startsWith('{')) return null;
    try {
      data = JSON.parse(data);
    } catch {
      return null;
    }
  }

  if (!data || typeof data !== 'object') return null;
  const payload = data as {
    id?: string;
    event?: string;
    info?: number | { playerState?: number; currentTime?: number };
  };

  if (expectedId && payload.id && payload.id !== expectedId) {
    return null;
  }

  if (payload.event === 'onReady') {
    return { type: 'ready' };
  }

  if (payload.event === 'onStateChange' && typeof payload.info === 'number') {
    return { type: 'state', playerState: payload.info };
  }

  if (payload.event === 'infoDelivery' && payload.info && typeof payload.info === 'object') {
    if (typeof payload.info.playerState === 'number') {
      return {
        type: 'state',
        playerState: payload.info.playerState,
        currentTime:
          typeof payload.info.currentTime === 'number'
            ? payload.info.currentTime
            : undefined
      };
    }
    if (typeof payload.info.currentTime === 'number') {
      return { type: 'time', currentTime: payload.info.currentTime };
    }
  }

  return null;
}
