import type { ExtractedSignal, TacticType } from './types';

interface TriggerRule {
  tactic: Exclude<TacticType, 'BENIGN_ADVISORY'>;
  confidence: number;
  pattern: RegExp;
}

const CLAUSE_ADVISORY_FRAME =
  /\b(?:fraudsters?|scammers?|con\s+artists?|criminals?|impersonators?)\s+(?:will|may|might|often|can|try\s+to|could)\b|\b(?:if\s+(?:anyone|someone)\s+(?:asks|tells|pressures|threatens|forces)\s+you)\b|\b(?:beware|fraud\s+alert|security\s+advisory|fraud\s+awareness|safety\s+reminder|official\s+advisory|bank\s+advisory|public\s+notice)\b|\b(?:our\s+bank|real\s+banks?|genuine\s+banks?|indian\s+police|cbi|rbi|officials?)\s+(?:will\s+)?never\b|\bwe\s+never\s+(?:ask|request|demand|conduct|call)\b|\b(?:never|do\s+not|don'?t)\s+(?:share|ask|give|disclose|reveal|transfer|send|pay|install|download|provide|tell\s+(?:anyone\s+)?(?:your\s+)?(?:otp|pin|password|cvv))\b/i;

const PRE_TRIGGER_NEGATION_MARKERS = [
  'never',
  'do not',
  "don't",
  'dont',
  'beware',
  'warning',
  'never ask',
  'never share',
  'fraudsters will ask',
  'do not transfer',
  "don't transfer",
  'never transfer',
  'do not share',
  "don't share",
  'never disclose',
  'never reveal',
  'do not pay',
  "don't pay",
  'never pay',
  'do not install',
  "don't install",
  'never install',
];

// Secrecy/isolation phrases are coercive commands even though they contain "don't" / "do not" / "never".
const SECRECY_COMMAND_PATTERN =
  /\b(?:don'?t|do\s+not|never)\s+(?:tell|inform|call|speak\s+to|talk\s+to|mention(?:\s+this)?\s+to|hang\s+up|disconnect|leave\s+the\s+(?:call|video)|involve)\b|\b(?:keep\s+(?:this|it)\s+(?:strictly\s+)?(?:confidential|secret|private)|secret\s+(?:investigation|inquiry|case)|nobody\s+(?:should|must|can)\s+know|stay\s+on\s+(?:the\s+)?(?:line|call|video\s+call)|do\s+not\s+cut\s+the\s+call|don'?t\s+cut\s+the\s+call|keep\s+(?:your\s+)?camera\s+on)\b/gi;

const TRIGGER_RULES: TriggerRule[] = [
  {
    tactic: 'ARREST_THREAT',
    confidence: 0.92,
    pattern:
      /\b(?:digital\s+arrest|arrest\s+warrant|non[-\s]?bailable\s+warrant|warrant\s+(?:issued|against)|money\s+laundering|narcotics\s+parcel|illegal\s+parcel|custody|frozen\s+assets|freeze\s+(?:all\s+)?your\s+accounts?|put\s+you\s+under\s+arrest|judicial\s+custody|supreme\s+court\s+order)\b/gi,
  },
  {
    tactic: 'AUTHORITY',
    confidence: 0.86,
    pattern:
      /\b(?:cbi|central\s+bureau\s+of\s+investigation|cyber\s+crime\s+(?:branch|cell|police)|crime\s+branch|narcotics\s+control\s+bureau|ncb|enforcement\s+directorate|ed\s+officer|rbi\s+(?:officer|verification|department)|trai|income\s+tax|customs\s+department|inspector\s+[a-z]+|deputy\s+commissioner|dcp|superintendent\s+of\s+police|police\s+headquarters|magistrate|high\s+court)\b/gi,
  },
  {
    tactic: 'CREDENTIAL_ASK',
    confidence: 0.95,
    pattern:
      /\b(?:otp|one[-\s]?time\s+password|atm\s+pin|upi\s+pin|mpin|cvv|card\s+number|netbanking\s+password|read\s+(?:out\s+)?the\s+(?:\d+[-\s]?digit\s+)?code|share\s+(?:your\s+)?(?:pin|otp|password|passcode))\b/gi,
  },
  {
    tactic: 'REMOTE_ACCESS',
    confidence: 0.95,
    pattern:
      /\b(?:anydesk|teamviewer|quicksupport|rustdesk|screen\s*[-\s]?shar(?:e|ing)|remote\s+(?:access|support)\s+app|download\s+(?:this\s+)?apk)\b/gi,
  },
  {
    tactic: 'TRANSFER_DEMAND',
    confidence: 0.9,
    pattern:
      /\b(?:transfer\s+(?:money|funds|amount|\u20B9|rs\.?|inr)?|send\s+(?:money|\u20B9|rs\.?|inr)|upi\s+transfer|neft|rtgs|imps|safe\s+account|verification\s+(?:account|transfer|deposit)|escrow\s+account|security\s+deposit|bail\s+amount|hospital\s+deposit|\u20B9\s*\d[\d,]*|\brs\.?\s*\d[\d,]*)\b/gi,
  },
  {
    tactic: 'RELATIVE_DISTRESS',
    confidence: 0.88,
    pattern:
      /\b(?:mom[,!]?\s+it'?s\s+me|mummy[,!]?\s+it'?s\s+me|i'?m\s+in\s+(?:a\s+)?(?:terrible\s+)?(?:car\s+)?accident|in\s+an\s+accident|bleeding|in\s+the\s+hospital|arrested\s+me|kidnapped|my\s+phone\s+(?:broke|is\s+dead)|calling\s+from\s+(?:a\s+)?(?:friend'?s|stranger'?s|police)\s+(?:phone|number)|please\s+help\s+me[,!]?\s+mom)\b/gi,
  },
  {
    tactic: 'URGENCY',
    confidence: 0.82,
    pattern:
      /\b(?:immediately|urgently|right\s+now|within\s+\d+\s+minutes?|before\s+it'?s\s+too\s+late|time\s+is\s+running\s+out|last\s+chance|no\s+time\s+to\s+waste|right\s+away|without\s+delay)\b/gi,
  },
];

interface WordToken {
  normalized: string;
  start: number;
  end: number;
}

function tokenizeWords(text: string): WordToken[] {
  const tokens: WordToken[] = [];
  const regex = /[a-z0-9']+|[.,!?;]/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    tokens.push({
      normalized: match[0].toLowerCase(),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

/**
 * Checks a 6-word pre-trigger window (ignoring punctuation tokens for word counting,
 * but stopping at hard sentence boundaries [.!?;]) for negation/advisory markers.
 */
function hasPreTriggerNegation(
  tokens: WordToken[],
  matchStartIndex: number,
  sentenceText: string,
): boolean {
  if (CLAUSE_ADVISORY_FRAME.test(sentenceText)) {
    return true;
  }

  // Find tokens strictly before matchStartIndex within the current sentence
  const priorWords: string[] = [];
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    const tok = tokens[i];
    if (tok.start >= matchStartIndex) continue;
    if (tok.normalized === '.' || tok.normalized === '!' || tok.normalized === '?' || tok.normalized === ';') {
      break;
    }
    if (/^[a-z0-9']+$/.test(tok.normalized)) {
      priorWords.unshift(tok.normalized);
      if (priorWords.length >= 6) break;
    }
  }

  const windowPhrase = priorWords.join(' ');

  for (const marker of PRE_TRIGGER_NEGATION_MARKERS) {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'i');
    if (re.test(windowPhrase)) {
      return true;
    }
  }

  return false;
}

/**
 * Splits input into sentence-level segments while preserving character offsets.
 */
function splitSentences(text: string): Array<{ text: string; offset: number }> {
  const segments: Array<{ text: string; offset: number }> = [];
  const regex = /[^.!?\n;]+[.!?\n;]?/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const trimmed = match[0].trim();
    if (trimmed.length > 0) {
      segments.push({ text: match[0], offset: match.index });
    }
  }
  return segments;
}

/**
 * Negation-scoped lexical transducer operating completely offline.
 * Scans a 6-word pre-trigger window for negation/advisory markers so genuine bank
 * fraud warnings ("Never share your OTP, PIN, or transfer money...") classify strictly
 * as `polarity: 'warning'` (`BENIGN_ADVISORY`) rather than coercive requests.
 */
export function extractFallbackSignals(rawText: string): ExtractedSignal[] {
  const text = rawText.trim();
  if (!text) return [];

  const signals: ExtractedSignal[] = [];
  const seenKeys = new Set<string>();

  const pushSignal = (signal: ExtractedSignal) => {
    const key = `${signal.tactic}:${signal.polarity}:${signal.evidenceSpan.toLowerCase()}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      signals.push(signal);
    }
  };

  const sentences = splitSentences(text);

  for (const sentence of sentences) {
    const sentText = sentence.text;
    const isAdvisorySentence = CLAUSE_ADVISORY_FRAME.test(sentText);
    const tokens = tokenizeWords(sentText);

    // 1. Secrecy / Isolation commands (evaluated first because phrases like "don't tell Dad"
    //    contain a negation token yet are coercive isolation demands unless framed as a bank warning).
    SECRECY_COMMAND_PATTERN.lastIndex = 0;
    let secMatch: RegExpExecArray | null;
    while ((secMatch = SECRECY_COMMAND_PATTERN.exec(sentText)) !== null) {
      if (isAdvisorySentence) {
        pushSignal({
          tactic: 'BENIGN_ADVISORY',
          speakerRole: 'caller',
          polarity: 'warning',
          confidence: 0.9,
          evidenceSpan: secMatch[0].trim(),
        });
      } else {
        pushSignal({
          tactic: 'SECRECY_ISOLATION',
          speakerRole: 'caller',
          polarity: 'request',
          confidence: 0.9,
          evidenceSpan: secMatch[0].trim(),
        });
      }
    }

    // 2. Remaining coercion tactics with 6-word pre-trigger negation/advisory scoping
    for (const rule of TRIGGER_RULES) {
      rule.pattern.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.pattern.exec(sentText)) !== null) {
        const negatedOrAdvisory = hasPreTriggerNegation(
          tokens,
          match.index,
          sentText,
        );

        if (negatedOrAdvisory) {
          pushSignal({
            tactic: 'BENIGN_ADVISORY',
            speakerRole: 'caller',
            polarity: 'warning',
            confidence: 0.9,
            evidenceSpan: match[0].trim(),
          });
        } else {
          pushSignal({
            tactic: rule.tactic,
            speakerRole: 'caller',
            polarity: 'request',
            confidence: rule.confidence,
            evidenceSpan: match[0].trim(),
          });
        }
      }
    }

    // 3. Explicit standalone advisory statements with no scam trigger words inside them
    if (isAdvisorySentence && signals.length === 0) {
      pushSignal({
        tactic: 'BENIGN_ADVISORY',
        speakerRole: 'caller',
        polarity: 'warning',
        confidence: 0.85,
        evidenceSpan: sentText.trim().slice(0, 120),
      });
    }
  }

  return signals;
}
