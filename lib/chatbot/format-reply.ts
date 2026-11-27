export type InlineSegment = {
  text: string;
  strong?: boolean;
};

export type FormattedBlock =
  | { type: 'paragraph'; segments: InlineSegment[] }
  | { type: 'bullet_list'; items: InlineSegment[][] }
  | { type: 'numbered_list'; items: InlineSegment[][] };

/** Extract a clean, title-cased first name from a client's full name. */
export function extractFirstName(fullName?: string | null): string {
  const cleaned = (fullName ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return '';
  const first = cleaned.split(' ')[0]?.replace(/[^a-zA-ZÀ-ÿ'-]/g, '') ?? '';
  if (!first) return '';
  return first
    .split('-')
    .map((part) => (part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : ''))
    .join('-');
}

/**
 * Strips raw markdown noise and repeated opening greetings so Zeni always reads
 * in a clean, formal, polished, and user-friendly voice.
 */
export function sanitizeConciergeText(
  raw: string,
  options: { stripLeadingGreeting?: boolean } = {},
): string {
  let text = raw.replace(/\r\n/g, '\n').trim();

  // Remove markdown heading hashes while preserving the heading text.
  text = text.replace(/^#{1,6}\s+/gm, '');

  // Normalize markdown bullet markers (*   or -  ) to clean bullet lines.
  text = text.replace(/^[ \t]*[*•-][ \t]+/gm, '• ');

  // Normalize excessive whitespace around punctuation and stray unclosed emphasis markers.
  text = text.replace(/\*\*\s*([^*\n]+?)\s*\*\*/g, '$1');
  text = text.replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, '$1');
  text = text.replace(/\*/g, '');
  text = text.replace(/`([^`]+)`/g, '$1');

  // Replace cluttered double-dashes or spaced em-dashes with clean punctuation.
  text = text.replace(/\s*—\s*/g, ', ');
  text = text.replace(/,\s*,/g, ',');

  // If this is an ongoing conversation (already greeted), remove repeated self-introductions.
  if (options.stripLeadingGreeting) {
    const repeatedGreetingPattern =
      /^(?:(?:hello|hi|good\s+(?:day|morning|afternoon|evening)|warm\s+greetings|welcome(?:\s+back)?(?:\s+to\s+zion\s+events\s+place)?)[!,.\s]*)*(?:i['’]?m|i\s+am)\s+zeni(?:,\s*(?:your|zion\s+events\s+place['’]?s)(?:\s+primary)?\s+virtual\s+concierge)?[.!\s]*(?:it\s+would\s+be\s+(?:a|my)\s+pleasure\s+to\s+(?:assist\s+you|welcome\s+you\s+to\s+our\s+venue)[.!\s]*)?/i;
    const stripped = text.replace(repeatedGreetingPattern, '').trim();
    if (stripped.length >= 24) {
      text = stripped.charAt(0).toUpperCase() + stripped.slice(1);
    }
  }

  // Collapse 3+ consecutive blank lines into a single clean paragraph break.
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

function parseInlineSegments(line: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const boldPattern = /\*\*([^*\n]+?)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = boldPattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      const plain = line.slice(lastIndex, match.index).replace(/\*/g, '');
      if (plain) segments.push({ text: plain });
    }
    const boldText = match[1].replace(/\*/g, '').trim();
    if (boldText) segments.push({ text: boldText, strong: true });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < line.length) {
    const tail = line.slice(lastIndex).replace(/\*/g, '');
    if (tail) segments.push({ text: tail });
  }

  // Highlight clean leading "Label: Value" patterns in list items when no bold markup exists.
  if (segments.length === 1 && !segments[0].strong) {
    const labelMatch = segments[0].text.match(/^([A-Za-z0-9 &/()-]{2,42}:)(\s+.+)$/);
    if (labelMatch) {
      return [{ text: labelMatch[1], strong: true }, { text: labelMatch[2] }];
    }
  }

  return segments.length ? segments : [{ text: line.replace(/\*/g, '') }];
}

/**
 * Converts clean message text into semantic blocks (paragraphs, bullet lists, numbered lists)
 * so chat bubbles never display raw markdown characters like asterisks or hashes.
 */
export function parseFormattedBlocks(raw: string): FormattedBlock[] {
  const normalized = raw
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const blocks: FormattedBlock[] = [];
  let paragraphLines: string[] = [];
  let bulletItems: InlineSegment[][] = [];
  let numberedItems: InlineSegment[][] = [];

  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    blocks.push({
      type: 'paragraph',
      segments: parseInlineSegments(paragraphLines.join(' ').trim()),
    });
    paragraphLines = [];
  };

  const flushBullets = () => {
    if (!bulletItems.length) return;
    blocks.push({ type: 'bullet_list', items: bulletItems });
    bulletItems = [];
  };

  const flushNumbered = () => {
    if (!numberedItems.length) return;
    blocks.push({ type: 'numbered_list', items: numberedItems });
    numberedItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushBullets();
      flushNumbered();
      continue;
    }

    const bulletMatch = line.match(/^(?:[*•-])\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      flushNumbered();
      bulletItems.push(parseInlineSegments(bulletMatch[1].trim()));
      continue;
    }

    const numberedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (numberedMatch) {
      flushParagraph();
      flushBullets();
      numberedItems.push(parseInlineSegments(numberedMatch[1].trim()));
      continue;
    }

    flushBullets();
    flushNumbered();
    paragraphLines.push(line);
  }

  flushParagraph();
  flushBullets();
  flushNumbered();

  return blocks;
}
