// コメント欄に貼った/選んだ画像の下書き。アップロードは投稿時にまとめて行う
// (途中でやめた画像がサーバーに残らないように)。
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import { uploadTicketAttachment } from '../../api';
import { readFileAsDataUrl } from '../chat/attachments';
import { formatCommentImageLine } from './commentImageLines';

const MAX_COUNT = 4;
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export interface CommentImageDraft {
  id: number;
  file: File;
}

export function imageFilesFromClipboard(data: DataTransfer): File[] {
  return Array.from(data.files).filter((file) => file.type.startsWith('image/'));
}

export function useCommentImages(ticketId: string) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<CommentImageDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const itemsRef = useRef<CommentImageDraft[]>([]);
  const nextIdRef = useRef(0);
  // 投稿に失敗して再送するときに、同じ画像を二重にアップロードしない。
  const uploadedPathsRef = useRef(new Map<number, string>());

  const replace = useCallback((next: CommentImageDraft[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const add = useCallback(
    (files: readonly File[]) => {
      if (files.some((file) => !ALLOWED_TYPES.includes(file.type))) {
        setError('PNG・JPEG・WebP・GIF の画像だけ添付できます。');
        return;
      }
      if (files.some((file) => file.size > MAX_BYTES)) {
        setError('画像は 1 枚 10 MB までです。');
        return;
      }
      if (itemsRef.current.length + files.length > MAX_COUNT) {
        setError(`画像は 1 コメントに ${MAX_COUNT} 枚までです。`);
        return;
      }
      setError(null);
      replace([
        ...itemsRef.current,
        ...files.map((file) => ({ id: (nextIdRef.current += 1), file })),
      ]);
    },
    [replace],
  );

  /** iPhone では textarea の「ペースト」に画像が出ないことがあるので、ボタンから読む。 */
  const pasteFromClipboard = useCallback(async () => {
    try {
      const files: File[] = [];
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((candidate) => ALLOWED_TYPES.includes(candidate));
        if (type !== undefined) {
          files.push(new File([await item.getType(type)], 'clipboard', { type }));
        }
      }
      if (files.length === 0) {
        setError('クリップボードに画像がありません。');
        return;
      }
      add(files);
    } catch {
      setError('クリップボードを読み取れませんでした。「画像を選ぶ」を使ってください。');
    }
  }, [add]);

  const remove = useCallback(
    (id: number) => {
      setError(null);
      replace(itemsRef.current.filter((item) => item.id !== id));
    },
    [replace],
  );

  const clear = useCallback(() => {
    setError(null);
    uploadedPathsRef.current.clear();
    replace([]);
  }, [replace]);

  /** 下書きの画像をアップロードして、コメント本文に足す行を返す (画像が無ければ空文字)。 */
  const uploadAll = useCallback(async () => {
    const targets = itemsRef.current;
    const lines: string[] = [];
    for (const { id, file } of targets) {
      let filePath = uploadedPathsRef.current.get(id);
      if (filePath === undefined) {
        const dataUrl = await readFileAsDataUrl(file);
        const data = dataUrl.slice(dataUrl.indexOf(',') + 1);
        ({ filePath } = await uploadTicketAttachment(ticketId, file.type, data));
        uploadedPathsRef.current.set(id, filePath);
      }
      lines.push(formatCommentImageLine(filePath));
    }
    if (lines.length > 0) {
      await queryClient.invalidateQueries({ queryKey: ['ticket-attachments', ticketId] });
    }
    return lines.join('\n');
  }, [queryClient, ticketId]);

  return { items, error, add, pasteFromClipboard, remove, clear, uploadAll };
}

export type CommentImagesState = ReturnType<typeof useCommentImages>;
