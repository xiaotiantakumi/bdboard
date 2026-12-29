import { useEffect, useRef, useState } from 'react';
import { localFileRawUrl } from '../../api/local-files';
import { localFileNameOf } from '../../localFileViewerRoute';
import {
  AUDIO_SKIP_SECONDS,
  bindMediaSession,
  releaseMediaSession,
  skipAudio,
} from './audioMediaSession';
import { audioPositionKey, readAudioPosition, saveAudioPosition } from './audioPosition';

/** 再生中に位置を書き残す間隔 (秒)。画面を消したまま閉じられても、ここまでは戻らない。 */
const SAVE_EVERY_SECONDS = 5;

export interface LocalAudioPlayerProps {
  readonly ticketId: string;
  readonly path: string;
  readonly size?: number | null;
  /** 音声が多いときは 'none' にして、押すまで読み込まない。 */
  readonly preload?: 'metadata' | 'none';
}

/**
 * チケットが指す音声の再生部品。素の <audio> だけを使う (Web Audio を通したり、画面が隠れたときに
 * 止めたりすると、スマホの画面を消した間に音が切れる)。
 */
export function LocalAudioPlayer({ ticketId, path, size = null, preload = 'metadata' }: LocalAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastSaved = useRef(0);
  const [failed, setFailed] = useState(false);
  const key = audioPositionKey(ticketId, path, size);
  const name = localFileNameOf(path);

  // この部品で再生かシークをしたあとだけ書く。開いただけの部品が、別の画面で進めた位置を戻さないように。
  const dirty = useRef(false);
  const restoring = useRef(false);

  // ref は effect の後始末より先に null になるので、要素は引数で受け取る。
  const save = (audio: HTMLAudioElement) => {
    if (!dirty.current || audio.readyState === 0) return;
    dirty.current = false;
    lastSaved.current = audio.currentTime;
    saveAudioPosition(key, audio.currentTime, audio.duration);
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    const audio = audioRef.current;
    if (audio === null) return undefined;
    const onPageHide = () => saveRef.current(audio);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      saveRef.current(audio);
      // DOM から外れた <audio> は鳴り続けることがあるので、閉じたら止める。
      if (audio.isConnected) return;
      if (!audio.paused) audio.pause();
      releaseMediaSession(audio);
    };
  }, []);

  return (
    <div className="local-audio-player">
      <audio
        ref={audioRef}
        className="local-file-viewer-media"
        aria-label={name}
        controls
        preload={preload}
        src={localFileRawUrl(ticketId, path)}
        onLoadedMetadata={(event) => {
          const position = readAudioPosition(key);
          if (position !== null && position < event.currentTarget.duration) {
            restoring.current = true;
            event.currentTarget.currentTime = position;
          }
        }}
        onPlay={(event) => bindMediaSession(event.currentTarget, name, ticketId)}
        onPlaying={() => setFailed(false)}
        onPause={(event) => save(event.currentTarget)}
        onSeeked={(event) => {
          if (restoring.current) {
            restoring.current = false;
            return;
          }
          dirty.current = true;
          save(event.currentTarget);
        }}
        onEnded={(event) => save(event.currentTarget)}
        onTimeUpdate={(event) => {
          const audio = event.currentTarget;
          if (audio.paused) return;
          dirty.current = true;
          if (Math.abs(audio.currentTime - lastSaved.current) >= SAVE_EVERY_SECONDS) save(audio);
        }}
        onError={() => setFailed(true)}
      />
      <div className="local-audio-skip">
        {[-AUDIO_SKIP_SECONDS, AUDIO_SKIP_SECONDS].map((seconds) => (
          <button
            key={seconds}
            className="btn"
            type="button"
            onClick={() => {
              if (audioRef.current !== null) skipAudio(audioRef.current, seconds);
            }}
          >
            {Math.abs(seconds)}秒{seconds < 0 ? '戻る' : '進む'}
          </button>
        ))}
      </div>
      {failed && (
        <p className="local-file-note" role="alert">
          音声を再生できませんでした。
        </p>
      )}
    </div>
  );
}
