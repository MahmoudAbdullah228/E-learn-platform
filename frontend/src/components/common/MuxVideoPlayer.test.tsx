import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { MuxVideoPlayer } from './MuxVideoPlayer';

vi.mock('hls.js', () => ({ default: { isSupported: () => false } }));

it('hides the native download control and still notifies the course when the video ends', () => {
  const onEnded = vi.fn();
  render(<MuxVideoPlayer url="https://example.test/lesson.mp4" onEnded={onEnded} />);
  const video = screen.getByLabelText<HTMLVideoElement>('Course video player');
  expect(video).toHaveAttribute('controlslist', 'nodownload');
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  fireEvent.ended(video);
  expect(onEnded).toHaveBeenCalledOnce();
});

it('keeps the protected overlay and restores the selected speed after new playback metadata', async () => {
  const canPlay = vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('probably');
  const user = userEvent.setup();
  const view = render(<MuxVideoPlayer playbackId="demo" token="first" watermark="learner@example.test" />);
  try {
    const video = screen.getByLabelText<HTMLVideoElement>('Course video player');
    expect(screen.getByText('learner@example.test')).toBeInTheDocument();
    expect(video).toHaveAttribute('controlslist', 'nodownload nofullscreen noremoteplayback');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Playback speed' }), '1.5');
    expect(video.playbackRate).toBe(1.5);
    view.rerender(<MuxVideoPlayer playbackId="demo" token="renewed" watermark="learner@example.test" />);
    video.playbackRate = 1;
    fireEvent.loadedMetadata(video);
    expect(video.playbackRate).toBe(1.5);
    view.rerender(<MuxVideoPlayer playbackId="demo" token="preview" />);
    expect(screen.queryByText('learner@example.test')).not.toBeInTheDocument();
  } finally {
    view.unmount();
    canPlay.mockRestore();
  }
});
