/** ロック画面・通知の再生操作 (Media Session)。対応していないブラウザでは何もしない。 */
export const AUDIO_SKIP_SECONDS = 15;

export function skipAudio(audio: HTMLAudioElement, seconds: number): void {
  const end = Number.isFinite(audio.duration) ? audio.duration : Number.MAX_SAFE_INTEGER;
  audio.currentTime = Math.min(Math.max(audio.currentTime + seconds, 0), end);
}

/** いま再生を始めた要素に操作を向ける。前後の曲は登録しない (iOS で秒送りボタンが置き換わるため)。 */
export function bindMediaSession(audio: HTMLAudioElement, title: string, album: string): void {
  if (!('mediaSession' in navigator)) return;
  if (typeof MediaMetadata !== 'undefined') {
    navigator.mediaSession.metadata = new MediaMetadata({ title, album, artist: 'bdboard' });
  }
  const handlers: ReadonlyArray<readonly [MediaSessionAction, MediaSessionActionHandler]> = [
    ['play', () => void audio.play()],
    ['pause', () => audio.pause()],
    ['seekbackward', (details) => skipAudio(audio, -(details.seekOffset ?? AUDIO_SKIP_SECONDS))],
    ['seekforward', (details) => skipAudio(audio, details.seekOffset ?? AUDIO_SKIP_SECONDS)],
    ['seekto', (details) => {
      if (details.seekTime !== undefined) audio.currentTime = details.seekTime;
    }],
  ];
  for (const [action, handler] of handlers) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // この操作に対応していないブラウザは飛ばす。
    }
  }
}
