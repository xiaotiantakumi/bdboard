// bdboard-sso1.5 (PR-B): TicketDetailPanel.tsx の「コメント」表示ブロックを
// 移動しただけのコンポーネント。state・mutation は親(TicketDetailPanel)に残し、
// 値とハンドラを props で受け取る表示専用コンポーネント。JSX・className・
// aria属性・文言・DOM構造は移動前から変えていない。
import type { RefObject } from 'react';
import type { CommentDto } from '../../api';
import { formatAbsoluteTime } from '../../formatAbsoluteTime';
import { describeWriteError } from '../../writeAccessMessage';
import { MarkdownContent } from '../MarkdownContent';
import { CommentImageInput } from './CommentImageInput';
import { CommentImages } from './CommentImages';
import { splitCommentImages } from './commentImageLines';
import { imageFilesFromClipboard, type CommentImagesState } from './useCommentImages';

export interface TicketCommentsSectionMutation {
  isPending: boolean;
  error: unknown;
  mutate: () => void;
}

export interface TicketCommentsSectionProps {
  enabled: boolean;
  loading: boolean;
  error: Error | null;
  comments: CommentDto[] | undefined;
  isTicketOnBoard: (ticketId: string) => boolean;
  onOpenTicket: (ticketId: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  commentText: string;
  onCommentTextChange: (value: string) => void;
  canSubmit: boolean;
  mutation: TicketCommentsSectionMutation;
  images: CommentImagesState;
}

function CommentBody({
  text,
  isTicketOnBoard,
  onOpenTicket,
}: {
  text: string;
  isTicketOnBoard: (ticketId: string) => boolean;
  onOpenTicket: (ticketId: string) => void;
}) {
  const { body, images } = splitCommentImages(text);
  return (
    <>
      {body !== '' && (
        <MarkdownContent
          text={body}
          isTicketOnBoard={isTicketOnBoard}
          onOpenTicket={onOpenTicket}
          className="markdown-detail"
        />
      )}
      <CommentImages images={images} />
    </>
  );
}

export function TicketCommentsSection({
  enabled,
  loading,
  error,
  comments,
  isTicketOnBoard,
  onOpenTicket,
  textareaRef,
  commentText,
  onCommentTextChange,
  canSubmit,
  mutation,
  images,
}: TicketCommentsSectionProps) {
  return (
    <div className="detail-section">
      <h3>コメント</h3>
      {!enabled && <p className="detail-help">コメントはありません</p>}
      {enabled && loading && <p className="loading">読み込み中…</p>}
      {enabled && error !== null && (
        <p className="error-message">
          {error instanceof Error
            ? error.message
            : 'コメントの読み込みに失敗しました'}
        </p>
      )}
      {enabled &&
        !loading &&
        error === null &&
        comments !== undefined &&
        comments.length === 0 && (
          <p className="detail-help">コメントはありません</p>
        )}
      {enabled && comments !== undefined && comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment-item">
              <div className="comment-meta">
                <span className="comment-author">{comment.author}</span>
                <time className="comment-date" dateTime={comment.createdAt}>
                  {formatAbsoluteTime(comment.createdAt)}
                </time>
              </div>
              <CommentBody
                text={comment.text}
                isTicketOnBoard={isTicketOnBoard}
                onOpenTicket={onOpenTicket}
              />
            </li>
          ))}
        </ul>
      )}
      <form
        className="comment-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit || mutation.isPending) {
            return;
          }
          mutation.mutate();
        }}
      >
        <label className="comment-form-label" htmlFor="comment-text">
          コメントを追加
        </label>
        <textarea
          ref={textareaRef}
          id="comment-text"
          className="comment-form-input"
          value={commentText}
          onChange={(event) => onCommentTextChange(event.target.value)}
          onPaste={(event) => {
            const files = imageFilesFromClipboard(event.clipboardData);
            // 画像を含まない貼り付けはブラウザに任せる。
            if (files.length === 0) return;
            event.preventDefault();
            images.add(files);
          }}
          rows={3}
          maxLength={2000}
          disabled={mutation.isPending}
        />
        <CommentImageInput images={images} disabled={mutation.isPending} />
        <button
          type="submit"
          className="btn comment-form-submit"
          disabled={!canSubmit || mutation.isPending}
        >
          {mutation.isPending ? '送信中…' : 'コメントを投稿'}
        </button>
        {mutation.error !== null && (
          <p className="error-message">
            {describeWriteError(
              mutation.error,
              'コメントの投稿に失敗しました',
            )}
          </p>
        )}
      </form>
    </div>
  );
}
