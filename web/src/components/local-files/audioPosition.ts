/** 音声の再生位置を端末に覚える。同じパスでもサイズが変われば作り直しとみなして最初から。 */
const PREFIX = 'bdboard.audio-position:';
/** 冒頭と末尾のこの秒数は覚えない (ほぼ最初・聞き終わり)。 */
const EDGE_SECONDS = 5;

export function audioPositionKey(ticketId: string, path: string, size: number | null): string {
  return `${PREFIX}${ticketId}:${size ?? ''}:${path}`;
}

export function saveAudioPosition(key: string, seconds: number, duration: number): void {
  try {
    if (seconds < EDGE_SECONDS || (Number.isFinite(duration) && seconds > duration - EDGE_SECONDS)) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, String(Math.floor(seconds)));
    }
  } catch {
    // 保存できない環境 (プライベートブラウズ等) では覚えないだけ。
  }
}

export function readAudioPosition(key: string): number | null {
  try {
    const value = Number(window.localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}
