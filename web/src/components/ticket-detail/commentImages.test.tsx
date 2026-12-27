import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { postTicketComment, uploadTicketAttachment } from '../../api';
import { formatCommentImageLine, splitCommentImages } from './commentImageLines';
import { useTicketComment } from './useTicketComment';

vi.mock('../../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../api')>()),
  postTicketComment: vi.fn(),
  uploadTicketAttachment: vi.fn(),
}));

const FILE_NAME = '1758300000000-a1b2c3d4e5f6a7b8.png';
const FILE_PATH = `/srv/my data/attachments/proj-1234abcd/bd-1/${FILE_NAME}`;

function renderComment() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useTicketComment('bd-1'), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe('splitCommentImages', () => {
  it('turns attachment path lines into image URLs and drops them from the body', () => {
    expect(splitCommentImages(`見て\n\n${formatCommentImageLine(FILE_PATH)}`)).toEqual({
      body: '見て',
      images: [{ fileName: FILE_NAME, url: `/api/tickets/bd-1/attachments/${FILE_NAME}` }],
    });
  });

  it('leaves other text untouched', () => {
    const text = '  添付画像: /tmp/photo.png\n';
    expect(splitCommentImages(text)).toEqual({ body: text, images: [] });
  });
});

describe('useTicketComment with images', () => {
  beforeEach(() => {
    vi.mocked(postTicketComment).mockReset().mockResolvedValue(undefined);
    vi.mocked(uploadTicketAttachment)
      .mockReset()
      .mockResolvedValue({
        fileName: FILE_NAME,
        url: '',
        byteLength: 3,
        createdAt: '',
        filePath: FILE_PATH,
      });
  });

  it('uploads on submit and posts an image-only comment', async () => {
    const { result } = renderComment();
    act(() => result.current.images.add([new File(['abc'], 'a.png', { type: 'image/png' })]));
    expect(result.current.canSubmitComment).toBe(true);
    expect(uploadTicketAttachment).not.toHaveBeenCalled();

    act(() => result.current.mutation.mutate());

    await waitFor(() => expect(result.current.images.items).toHaveLength(0));
    expect(uploadTicketAttachment).toHaveBeenCalledWith('bd-1', 'image/png', 'YWJj');
    expect(postTicketComment).toHaveBeenCalledWith('bd-1', formatCommentImageLine(FILE_PATH));
  });

  it('does not upload the same image twice when posting is retried', async () => {
    vi.mocked(postTicketComment).mockRejectedValueOnce(new Error('down'));
    const { result } = renderComment();
    act(() => result.current.images.add([new File(['abc'], 'a.png', { type: 'image/png' })]));

    act(() => result.current.mutation.mutate());
    await waitFor(() => expect(result.current.mutation.error).not.toBeNull());
    act(() => result.current.mutation.mutate());

    await waitFor(() => expect(result.current.images.items).toHaveLength(0));
    expect(uploadTicketAttachment).toHaveBeenCalledTimes(1);
  });
});
