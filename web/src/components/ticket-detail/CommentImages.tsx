import { useState } from 'react';
import type { CommentImageRef } from './commentImageLines';

function CommentImage({ image }: { image: CommentImageRef }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <p className="detail-help">画像は削除されたか、読み込めません</p>;
  }
  // 拡大は別タブで開く (スマホはピンチで拡大できる)。
  return (
    <a href={image.url} target="_blank" rel="noreferrer">
      <img
        className="comment-image"
        src={image.url}
        alt="コメントの添付画像"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </a>
  );
}

export function CommentImages({ images }: { images: CommentImageRef[] }) {
  if (images.length === 0) return null;
  return (
    <div className="comment-images">
      {images.map((image) => (
        <CommentImage key={image.fileName} image={image} />
      ))}
    </div>
  );
}
