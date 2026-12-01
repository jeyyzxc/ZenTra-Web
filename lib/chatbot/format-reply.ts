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

/**
 * Safely trims long text to at most `maxLength` characters without ever cutting
 * mid-word, mid-sentence, or leaving an orphaned heading/bullet marker behind.
 */
export function truncateAtCompleteSentence(raw: string, maxLength: number): string {
  const text = raw.trim();
  if (!text || text.length <= maxLength) return text;
  if (maxLength < 20) return text.slice(0, maxLength).trim();

  const window = text.slice(0, maxLength);
  const minAcceptable = Math.floor(maxLength * 0.5);

  const cleanTrailingFragment = (candidate: string): string => {
    let result = candidate.trimEnd();
    // Remove an orphaned trailing heading line like "Quick Summary of Differences:"
    const lines = result.split('\n');
    while (lines.length > 1) {
      const last = lines[lines.length - 1].trim();
      if (!last || /^[*•-]\s*$/.test(last) || /:\s*$/.test(last)) {
        lines.pop();
      } else {
        break;
      }
    }
    result = lines.join('\n').trimEnd();
    return result;
  };

  // 1. Prefer a clean paragraph break (double newline)
  const lastParagraphBreak = window.lastIndexOf('\n\n');
  if (lastParagraphBreak >= minAcceptable) {
    const candidate = cleanTrailingFragment(window.slice(0, lastParagraphBreak));
    if (candidate.length >= minAcceptable) return candidate;
  }

  // 2. Prefer a newline whose preceding line ends with terminal punctuation
  let searchPos = window.length;
  while (searchPos > minAcceptable) {
    const nl = window.lastIndexOf('\n', searchPos - 1);
    if (nl < minAcceptable) break;
    const before = window.slice(0, nl).trimEnd();
    if (/[.!?]["')\]”’]?$/.test(before)) {
      const candidate = cleanTrailingFragment(before);
      if (candidate.length >= minAcceptable) return candidate;
    }
    searchPos = nl;
  }

  // 3. Otherwise end cleanly at the last complete sentence boundary (. ! ?)
  const sentenceMatches = [...window.matchAll(/[.!?]["')\]”’]?(?=\s|$)/g)];
  for (let i = sentenceMatches.length - 1; i >= 0; i -= 1) {
    const match = sentenceMatches[i];
    const endIdx = (match.index ?? 0) + match[0].length;
    if (endIdx >= minAcceptable) {
      return cleanTrailingFragment(window.slice(0, endIdx));
    }
  }

  // 4. Last resort: cut cleanly at a word boundary (never mid-word) with an ellipsis
  const lastSpace = window.lastIndexOf(' ');
  const cut = lastSpace > 0 ? window.slice(0, lastSpace).trimEnd() : window.trimEnd();
  return `${cut.replace(/[,;:\-–—]+$/, '')}…`;
}

export type ReplyVerbosity = 'concise' | 'balanced' | 'detailed';

/**
 * Determines whether a visitor's question is best served by a short, direct, accurate
 * answer (1-3 sentences) or a richer, consultative response (comparisons, multi-part
 * questions, recommendations, or detailed package/planning breakdowns).
 */
export function classifyReplyVerbosity(question: string): ReplyVerbosity {
  const q = question.trim();
  if (!q) return 'balanced';
  const lower = q.toLowerCase();

  // Explicit detailed / consultative demands always stay thorough
  if (
    /\b(compare|comparison|difference|differences|differentiate|versus|\bvs\.?\b|recommend|suggest|which\s+(?:package|tier|one)|full\s+(?:details|list|inclusions)|all\s+inclusions|breakdown|explain|tell\s+me\s+(?:everything|all|more|about\s+(?:all|your)\s+packages)|step\s+by\s+step|plan\s+(?:my|our)|budget\s+(?:is|of))\b/i.test(
      lower,
    )
  ) {
    return 'detailed';
  }

  // Multiple questions or compound multi-topic queries need complete multi-point answers
  const questionMarks = (q.match(/\?/g) ?? []).length;
  if (questionMarks >= 2) return 'detailed';

  const topicHits = [
    /\b(pet|pets|dog|dogs|cat|cats)\b/i,
    /\b(parking|cars?|vehicles?)\b/i,
    /\b(rain|backup\s+venue|weather)\b/i,
    /\b(generator|power|brownout)\b/i,
    /\b(corkage|lechon|alcohol|liquor|food\s*cart)\b/i,
    /\b(visiting\s+hours|open(?:ing)?\s+hours|monday|when\s+are\s+you\s+open)\b/i,
    /\b(location|located|address|where\s+(?:are\s+you|is\s+zion)|directions?|map|saan)\b/i,
    /\b(payment\s+schedule|due\s+date|down\s*payment|reservation\s+fee)\b/i,
    /\b(modes?\s+of\s+payment|payment\s+methods?|gcash|bank\s+transfer|credit\s+card)\b/i,
    /\b(security\s+deposit|damage\s+deposit)\b/i,
    /\b(reschedul\w*|rebook\w*)\b/i,
    /\b(cancel\w*|refund\w*)\b/i,
    /\b(overtime|extension\s+fee)\b/i,
    /\b(capacity|how\s+many\s+(?:guests|pax)|max(?:imum)?\s+(?:guests|pax))\b/i,
    /\b(contact|phone|number|email)\b/i,
  ].filter((pattern) => pattern.test(lower)).length;

  if (topicHits >= 2) return 'detailed';

  // Single-topic factual or yes/no questions should get a direct, concise answer
  const isShortSingleFact =
    q.length <= 140 &&
    (topicHits === 1 ||
      /^(?:are|is|do|does|can|will|what(?:'s|\s+is|\s+are)|when|where|how\s+much|how\s+many|magkano|saan|pwede\s+ba|mayroon\s+ba|may)\b/i.test(
        lower,
      ));

  if (
    isShortSingleFact &&
    !/\b(package\w*|inclusions?|about\s+zion|story|history|facilities|spaces)\b/i.test(lower)
  ) {
    return 'concise';
  }

  return 'balanced';
}

export type ConversationTone = 'playful' | 'sympathetic' | 'empathetic' | 'celebratory' | 'neutral';

/**
 * Recognizes emotional nuance and playful banter so Zeni can respond with genuine
 * sympathy during difficult moments, calm empathy during planning stress, heartfelt joy
 * for milestones, or lighthearted wit when the client jokes around.
 */
export function detectConversationTone(question: string): ConversationTone {
  const q = question.trim();
  if (!q) return 'neutral';

  // 1. Grief, loss, serious illness, or painful family circumstances -> sincere sympathy first
  if (
    /\b(passed\s+away|passed\s+on|died|death|funeral|memorial\s+for|grieving|grief|mourning|bereave\w*|lost\s+(?:my|our)\s+(?:mom|mother|dad|father|parent|grandma|grandpa|lola|lolo|sister|brother|child|husband|wife|partner|friend|loved\s+one)|in\s+the\s+hospital|hospitalized|diagnosed\s+with|cancer|family\s+emergency|heartbroken|broken\s+heart|devastated|going\s+through\s+(?:a\s+)?(?:really\s+)?(?:hard|tough|rough|difficult)\s+time)\b/i.test(
      q,
    )
  ) {
    return 'sympathetic';
  }

  // 2. Planning overwhelm, stress, jitters, exhaustion, or budget anxiety -> warm empathy
  if (
    /\b(so\s+stressed|stressed\s+out|feeling\s+stressed|overwhelmed|overwhelming|anxious|anxiety|nervous|panicking|panic|exhausted|so\s+tired|burnt\s*out|burned\s*out|drained|rough\s+day|hard\s+day|long\s+day|don'?t\s+know\s+where\s+to\s+start|no\s+idea\s+where\s+to\s+start|wedding\s+jitters|cold\s+feet|feeling\s+lost|scared\s+we\s+can'?t\s+afford|worried\s+about\s+(?:the\s+)?(?:cost|budget|money|everything)|pressure\s+from\s+family)\b/i.test(
      q,
    )
  ) {
    return 'empathetic';
  }

  // 3. Silly jokes, knock-knock, playful teasing, or humorous hypotheticals -> playful wit
  if (
    /\b(knock\s+knock|tell\s+(?:me\s+)?a(?:\s+\w+){0,2}\s+joke|got\s+any\s+jokes?|(?:\w+\s+)?joke\s+(?:for\s+me|lang|only)?|just\s+kidding|kidding\s+aside|\bjk\b|haha+|hehe+|hihi+|lol\b|lmao\b|rofl\b|charot|eme\s+lang|accept\s+(?:hugs|kisses|smiles|exposure|love|kidney|soul)|pay\s+(?:with|in)\s+(?:hugs|kisses|smiles|exposure|love|monopoly|good\s+vibes)|(?:rent|book)\s+.*(?:for\s+)?(?:1|5|10|20|50)\s*pesos?|marry\s+myself|will\s+you\s+marry\s+me|are\s+you\s+single|do\s+you\s+(?:sleep|eat|have\s+a\s+boyfriend|have\s+a\s+crush)|crash\s+(?:the|my)\s+wedding|runaway\s+(?:bride|groom)|zombie\s+apocalypse|alien\s+invasion|why\s+did\s+the\s+(?:bride|groom|cake|wedding|chicken))\b/i.test(
      q,
    )
  ) {
    return 'playful';
  }

  // 4. Big joyous announcements -> warm celebratory hospitality
  if (
    /\b(just\s+got\s+engaged|we'?re\s+engaged|she\s+said\s+yes|he\s+proposed|finally\s+getting\s+married|expecting\s+a\s+baby|we'?re\s+pregnant|turning\s+(?:18|50|60|70)|golden\s+anniversary|so\s+excited)\b/i.test(
      q,
    )
  ) {
    return 'celebratory';
  }

  return 'neutral';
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
