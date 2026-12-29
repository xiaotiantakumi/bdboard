// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalAudioPlayer } from './LocalAudioPlayer';
import { audioPositionKey } from './audioPosition';

const KEY = audioPositionKey('bd-1', 'out/talk.mp3', 100);

function setup() {
  const view = render(<LocalAudioPlayer ticketId="bd-1" path="out/talk.mp3" size={100} />);
  const audio = screen.getByLabelText('talk.mp3') as HTMLAudioElement;
  Object.defineProperty(audio, 'duration', { value: 600 });
  Object.defineProperty(audio, 'readyState', { value: 4 });
  return { ...view, audio };
}

describe('LocalAudioPlayer', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(cleanup);

  it('resumes from the remembered position and remembers on pause', () => {
    window.localStorage.setItem(KEY, '120');
    const { audio } = setup();
    fireEvent.loadedMetadata(audio);
    expect(audio.currentTime).toBe(120);
    audio.currentTime = 200;
    fireEvent.pause(audio);
    expect(window.localStorage.getItem(KEY)).toBe('200');
  });

  it('forgets the position once played to the end', () => {
    window.localStorage.setItem(KEY, '120');
    const { audio } = setup();
    audio.currentTime = 600;
    fireEvent.ended(audio);
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('skips 15 seconds and stays inside the track', () => {
    const { audio } = setup();
    fireEvent.click(screen.getByRole('button', { name: '15秒戻る' }));
    expect(audio.currentTime).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: '15秒進む' }));
    expect(audio.currentTime).toBe(15);
  });
});
