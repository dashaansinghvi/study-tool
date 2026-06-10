// Custom lightweight markdown -> Notion blocks converter.
// Handles: H1/H2/H3, paragraph, bullet list, numbered list, todos (- [ ] / - [x]),
// blockquote, fenced code block. Inline formatting is intentionally NOT processed —
// runs of plain text are emitted verbatim.
//
// TODO(post-hackathon): replace with @tryfabric/martian if edge cases (tables,
// nested lists, complex inline formatting, links) start mattering. Custom
// implementation keeps the hackathon bundle slim and predictable.

const NOTION_RICH_TEXT_LIMIT = 2000;

export type NotionRichText = { type: 'text'; text: { content: string } };
export type NotionBlock = {
  object: 'block';
  type: string;
  [key: string]: unknown;
};

function richText(content: string): NotionRichText[] {
  if (content.length === 0) return [];
  if (content.length <= NOTION_RICH_TEXT_LIMIT) {
    return [{ type: 'text', text: { content } }];
  }
  const out: NotionRichText[] = [];
  for (let i = 0; i < content.length; i += NOTION_RICH_TEXT_LIMIT) {
    out.push({ type: 'text', text: { content: content.slice(i, i + NOTION_RICH_TEXT_LIMIT) } });
  }
  return out;
}

const FENCE_RE = /^```(.*)$/;
const HEADING_RE = /^(#{1,3})\s+(.*)$/;
const QUOTE_RE = /^>\s?(.*)$/;
const TODO_RE = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/;
const BULLET_RE = /^\s*[-*+]\s+(.*)$/;
const NUMBERED_RE = /^\s*\d+\.\s+(.*)$/;

function isParagraphBreak(line: string): boolean {
  return (
    /^\s*$/.test(line) ||
    HEADING_RE.test(line) ||
    QUOTE_RE.test(line) ||
    TODO_RE.test(line) ||
    BULLET_RE.test(line) ||
    NUMBERED_RE.test(line) ||
    FENCE_RE.test(line)
  );
}

export function markdownToBlocks(md: string): NotionBlock[] {
  const blocks: NotionBlock[] = [];
  const lines = md.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fenceMatch = FENCE_RE.exec(line);
    if (fenceMatch) {
      const lang = (fenceMatch[1] || '').trim() || 'plain text';
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !FENCE_RE.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing fence
      blocks.push({
        object: 'block',
        type: 'code',
        code: { rich_text: richText(codeLines.join('\n')), language: lang },
      });
      continue;
    }

    if (/^\s*$/.test(line)) {
      i++;
      continue;
    }

    const headingMatch = HEADING_RE.exec(line);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      const text = headingMatch[2];
      const typeKey = `heading_${level}` as const;
      blocks.push({
        object: 'block',
        type: typeKey,
        [typeKey]: { rich_text: richText(text) },
      });
      i++;
      continue;
    }

    if (QUOTE_RE.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const m = QUOTE_RE.exec(lines[i]);
        if (!m) break;
        quoteLines.push(m[1]);
        i++;
      }
      blocks.push({
        object: 'block',
        type: 'quote',
        quote: { rich_text: richText(quoteLines.join('\n')) },
      });
      continue;
    }

    const todoMatch = TODO_RE.exec(line);
    if (todoMatch) {
      const checked = todoMatch[1].toLowerCase() === 'x';
      blocks.push({
        object: 'block',
        type: 'to_do',
        to_do: { rich_text: richText(todoMatch[2]), checked },
      });
      i++;
      continue;
    }

    const bulletMatch = BULLET_RE.exec(line);
    if (bulletMatch && !TODO_RE.test(line)) {
      blocks.push({
        object: 'block',
        type: 'bulleted_list_item',
        bulleted_list_item: { rich_text: richText(bulletMatch[1]) },
      });
      i++;
      continue;
    }

    const numberedMatch = NUMBERED_RE.exec(line);
    if (numberedMatch) {
      blocks.push({
        object: 'block',
        type: 'numbered_list_item',
        numbered_list_item: { rich_text: richText(numberedMatch[1]) },
      });
      i++;
      continue;
    }

    // Paragraph: collapse non-special adjacent lines into one block.
    const paraLines: string[] = [line];
    i++;
    while (i < lines.length && !isParagraphBreak(lines[i])) {
      paraLines.push(lines[i]);
      i++;
    }
    blocks.push({
      object: 'block',
      type: 'paragraph',
      paragraph: { rich_text: richText(paraLines.join(' ')) },
    });
  }

  return blocks;
}
