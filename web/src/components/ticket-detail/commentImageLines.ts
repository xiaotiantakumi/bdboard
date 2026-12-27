// コメントに貼った画像は「添付画像: <サーバー上の絶対パス>」の行として本文に残す。
// AI エージェントは bd のコメントからこのパスを読んで画像を開き、Web UI は同じ行を
// 画像表示に置き換える。

const PREFIX = '添付画像: ';

// 保存先は <dir>/<projectKey>/<ticketId>/<epochMs>-<16桁hex>.<ext> (attachment-routes.ts)。
const LINE_PATTERN =
  /^添付画像: .*[/\\]([A-Za-z0-9._-]+)[/\\]([0-9]{1,20}-[0-9a-f]{16}\.(?:png|jpg|webp|gif))\s*$/;

export interface CommentImageRef {
  fileName: string;
  url: string;
}

export function formatCommentImageLine(filePath: string): string {
  return `${PREFIX}${filePath}`;
}

export function splitCommentImages(text: string): { body: string; images: CommentImageRef[] } {
  const images: CommentImageRef[] = [];
  const rest = text.split('\n').filter((line) => {
    const match = LINE_PATTERN.exec(line);
    if (match === null) return true;
    const [, ticketId = '', fileName = ''] = match;
    images.push({
      fileName,
      url: `/api/tickets/${encodeURIComponent(ticketId)}/attachments/${fileName}`,
    });
    return false;
  });
  return { body: images.length === 0 ? text : rest.join('\n').trim(), images };
}
