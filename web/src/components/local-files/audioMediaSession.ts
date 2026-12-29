/** ロック画面・通知の再生操作 (Media Session)。対応していないブラウザでは何もしない。 */
export const AUDIO_SKIP_SECONDS = 15;

export function skipAudio(audio: HTMLAudioElement, seconds: number): void {
  const end = Number.isFinite(audio.duration) ? audio.duration : Number.MAX_SAFE_INTEGER;
  audio.currentTime = Math.min(Math.max(audio.currentTime + seconds, 0), end);
}

/** ロック画面の操作を持っている要素。同時に鳴らすのはこの 1 つだけ。 */
let owner: HTMLAudioElement | null = null;

const ACTIONS: readonly MediaSessionAction[] = ['play', 'pause', 'seekbackward', 'seekforward', 'seekto'];

/** 画面から外した要素の登録を消す。残すとロック画面の再生で、止める部品の無い音が鳴る。 */
export function releaseMediaSession(audio: HTMLAudioElement): void {
  if (owner !== audio) return;
  owner = null;
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = null;
  for (const action of ACTIONS) {
    try {
      navigator.mediaSession.setActionHandler(action, null);
    } catch {
      // この操作に対応していないブラウザは飛ばす。
    }
  }
}

/** いま再生を始めた要素に操作を向ける。前後の曲は登録しない (iOS で秒送りボタンが置き換わるため)。 */
export function bindMediaSession(audio: HTMLAudioElement, title: string, album: string): void {
  if (owner !== null && owner !== audio && !owner.paused) owner.pause();
  owner = audio;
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
