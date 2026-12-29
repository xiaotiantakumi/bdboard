import { useEffect, useRef, useState } from 'react';
import { localFileRawUrl } from '../../api/local-files';
import { localFileNameOf } from '../../localFileViewerRoute';
import { AUDIO_SKIP_SECONDS, bindMediaSession, skipAudio } from './audioMediaSession';
import { audioPositionKey, readAudioPosition, saveAudioPosition } from './audioPosition';

/** 再生中に位置を書き残す間隔 (秒)。画面を消したまま閉じられても、ここまでは戻らない。 */
const SAVE_EVERY_SECONDS = 5;

export interface LocalAudioPlayerProps {
  readonly ticketId: string;
  readonly path: string;
  readonly size?: number | null;
}

/**
 * チケットが指す音声の再生部品。素の <audio> だけを使う (Web Audio を通したり、画面が隠れたときに
 * 止めたりすると、スマホの画面を消した間に音が切れる)。
 */
export function LocalAudioPlayer({ ticketId, path, size = null }: LocalAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastSaved = useRef(0);
  const [failed, setFailed] = useState(false);
  const key = audioPositionKey(ticketId, path, size);
  const name = localFileNameOf(path);

  const save = () => {
    const audio = audioRef.current;
    // 読み込み前の currentTime (0) で覚えた位置を消さない。
    if (audio === null || audio.readyState === 0) return;
    lastSaved.current = audio.currentTime;
    saveAudioPosition(key, audio.currentTime, audio.duration);
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    const audio = audioRef.current;
    const onPageHide = () => saveRef.current();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      saveRef.current();
      // DOM から外れた <audio> は鳴り続けることがあるので、閉じたら止める。
      if (audio !== null && !audio.isConnected && !audio.paused) audio.pause();
    };
  }, []);

  return (
    <div className="local-audio-player">
      <audio
        ref={audioRef}
        className="local-file-viewer-media"
        aria-label={name}
        controls
        preload="metadata"
        src={localFileRawUrl(ticketId, path)}
        onLoadedMetadata={(event) => {
          const position = readAudioPosition(key);
          if (position !== null && position < event.currentTarget.duration) {
            event.currentTarget.currentTime = position;
          }
        }}
        onPlay={(event) => bindMediaSession(event.currentTarget, name, ticketId)}
        onPause={save}
        onSeeked={save}
        onEnded={save}
        onTimeUpdate={(event) => {
          if (Math.abs(event.currentTarget.currentTime - lastSaved.current) >= SAVE_EVERY_SECONDS) save();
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
