import { useEffect, useRef, useState } from 'react';
import { readFileAsDataUrl } from '../chat/attachments';
import type { CommentImagesState } from './useCommentImages';

function DraftThumbnail({ file }: { file: File }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    void readFileAsDataUrl(file).then((url) => {
      if (!cancelled) setSrc(url);
    });
    return () => {
      cancelled = true;
    };
  }, [file]);
  return <img className="comment-image-draft-thumbnail" src={src} alt="添付する画像" />;
}

export function CommentImageInput({
  images,
  disabled,
}: {
  images: CommentImagesState;
  disabled: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  // clipboard.read は https か localhost でだけ使える。
  const canReadClipboard = typeof navigator.clipboard?.read === 'function';

  return (
    <div className="comment-image-input">
      {images.items.length > 0 && (
        <ul className="comment-image-drafts">
          {images.items.map((item) => (
            <li key={item.id}>
              <DraftThumbnail file={item.file} />
              <button
                type="button"
                className="btn"
                disabled={disabled}
                onClick={() => images.remove(item.id)}
              >
                取り消す
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="comment-image-actions">
        {canReadClipboard && (
          <button
            type="button"
            className="btn"
            disabled={disabled}
            onClick={() => void images.pasteFromClipboard()}
          >
            画像を貼り付け
          </button>
        )}
        <button
          type="button"
          className="btn"
          disabled={disabled}
          onClick={() => fileInputRef.current?.click()}
        >
          画像を選ぶ
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          hidden
          data-testid="comment-image-file"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            if (files.length > 0) images.add(files);
            event.target.value = '';
          }}
        />
      </div>
      {images.error !== null && (
        <p className="error-message" role="alert">
          {images.error}
        </p>
      )}
    </div>
  );
}
