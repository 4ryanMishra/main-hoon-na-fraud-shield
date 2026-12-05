import { ExtractedSignal, TacticType } from './types';

interface PatternRule {
  tactic: TacticType;
  regex: RegExp;
  confidence: number;
}

const COERCIVE_RULES: PatternRule[] = [
  {
    tactic: 'ARREST_THREAT',
    regex:
      /\b(digital\s+arrest|arrest\s+warrant|non[-\s]?bailable\s+warrant|warrant\s+(?:has\s+been\s+)?issued|custody|under\s+arrest|money\s+laundering\s+case|narcotics\s+parcel|freeze\s+(?:all\s+)?your\s+(?:bank\s+)?accounts?|fir\s+(?:has\s+been\s+)?(?:filed|registered)|seize\s+your\s+assets)\b/gi,
    confidence: 0.92,
  },
  {
    tactic: 'AUTHORITY',
    regex:
      /\b(cbi|central\s+bureau\s+of\s+investigation|cyber\s*crime(?:\s+(?:branch|cell|division|unit))?|enforcement\s+directorate|\bed\s+officer\b|narcotics\s+control\s+bureau|\bncb\b|inspector\s+[a-z]+|sub[-\s]?inspector|superintendent\s+of\s+police|customs\s+(?:officer|department)|trai\s+(?:officer|department)|rbi\s+(?:officer|department|verification|audit)|supreme\s+court|high\s+court|magistrate|police\s+(?:headquarters|station|commissioner|officer)|income\s+tax\s+(?:officer|department))\b/gi,
    confidence: 0.90,
  },
  {
    tactic: 'SECRECY_ISOLATION',
    regex:
      /\b((?:do\s+not|don'?t|never)\s+(?:tell|inform|speak\s+to|talk\s+to|call|contact|share\s+(?:this|anything)\s+with)\s+(?:anyone|anybody|your\s+(?:family|son|daughter|husband|wife|dad|mom|parents)|others)|(?:do\s+not|don'?t)\s+(?:disconnect|hang\s+up|cut\s+the\s+call|leave\s+the\s+(?:call|video|room))|stay\s+on\s+(?:the\s+)?(?:line|video\s+call|call)|keep\s+(?:this|it)\s+(?:strictly\s+)?(?:secret|confidential|between\s+us)|nobody\s+(?:must|should)\s+know|confidential\s+inquiry)\b/gi,
    confidence: 0.90,
  },
  {
    tactic: 'RELATIVE_DISTRESS',
    regex:
      /\b((?:mom|mumma|mama|dad|papa|mother|father|ma|bhai|didi)\b[^.!?;]{0,45}\b(?:accident|hospital|icu|injured|bleeding|police\s+station|arrested|detained|stranded|crash|emergency|hurt|bail)\b|(?:accident|hospital|icu|injured|bleeding|detained|crash|emergency)\b[^.!?;]{0,45}\b(?:mom|mumma|mama|dad|papa|mother|father)\b)\b/gi,
    confidence: 0.92,
  },
  {
    tactic: 'TRANSFER_DEMAND',
    regex:
      /\b((?:transfer|send|pay|deposit|wire|remit)\s+(?:rs\.?|inr|₹|\$)?\s*[\d,]+|(?:transfer|send|move|deposit)\s+(?:your\s+)?(?:money|funds|amount|savings|balance)|safe\s+account|verification\s+(?:transfer|account|deposit)|escrow\s+account|upi\s+(?:transfer|payment|id)|clear\s+your\s+name\s+(?:by|via)\s+(?:transfer|paying))\b/gi,
    confidence: 0.90,
  },
  {
    tactic: 'CREDENTIAL_ASK',
    regex:
      /\b(otp|one[-\s]?time\s+password|atm\s+pin|upi\s+pin|\bpin\b|cvv|card\s+number|netbanking\s+password|bank\s+password|aadhaar\s+otp|kyc\s+pin)\b/gi,
    confidence: 0.92,
  },
  {
    tactic: 'REMOTE_ACCESS',
    regex:
      /\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*[-\s]?shar(?:e|ing)|remote\s+(?:access|desktop|support|control)\s+(?:app|tool|link|session)|install\s+(?:this|the)\s+(?:apk|support\s+app))\b/gi,
    confidence: 0.92,
  },
  {
    tactic: 'URGENCY',
    regex:
      /\b(urgently|right\s+now|immediately|within\s+\d+\s+(?:minutes?|mins?|seconds?|hours?)|before\s+(?:they\s+refuse|it'?s\s+too\s+late|the\s+court\s+order|your\s+account\s+is\s+frozen)|no\s+time\s+to\s+waste|act\s+fast|deadline|without\s+delay|at\s+once)\b/gi,
    confidence: 0.85,
  },
];

const ADVISORY_FRAMING_REGEX =
  /\b(security\s+advisory|fraud\s+(?:prevention|alert|awareness|warning)|automated\s+(?:security\s+)?advisory|official\s+bank\s+advisory|public\s+awareness|safety\s+reminder)\b/i;

const NEGATION_AND_ADVISORY_TOKENS = new Set([
  'never',
  'not',
  'dont',
  "don't",
  'beware',
  'warning',
  'warn',
  'avoid',
  'refuse',
  'fraudster',
  'fraudsters',
  'scammer',
  'scammers',
  'fake',
  'impersonator',
  'impersonators',
]);

const NEGATION_BIGRAMS = [
  'do not',
  'never ask',
  'never share',
  'never transfer',
  'never conduct',
  'never forbid',
  'will never',
  'no bank',
  'no police',
  'no officer',
  'fraudsters will',
  'scammers will',
  'fraudsters may',
  'scammers may',
];

const META_ADVISORY_MARKERS = [
  'beware',
  'warning',
  'fraudster',
  'fraudsters',
  'scammer',
  'scammers',
  'never forbid',
  'no bank',
  'no police',
  'no officer',
  'real banks',
  'real officials',
  'advisory',
];

const CLAUSE_ADVISORY_PREFIX_REGEX =
  /^\s*(?:please\s+remember\s*:?\s*)?(?:never\b|do\s+not\b|don'?t\b|beware\b|warning\b|fraudsters\b|scammers\b|no\s+(?:bank|police|officer|official)\b|real\s+(?:banks?|officials?|police)\s+(?:will\s+)?never\b)/i;

interface WordToken {
  normalized: string;
  start: number;
  end: number;
}

function tokenizeWords(clause: string): WordToken[] {
  const tokens: WordToken[] = [];
  const wordRegex = /[a-z0-9'’]+/gi;
  let match: RegExpExecArray | null;
  while ((match = wordRegex.exec(clause)) !== null) {
    tokens.push({
      normalized: match[0].toLowerCase().replace(/’/g, "'"),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

function findTriggerWordIndex(tokens: WordToken[], charIndex: number): number {
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].end > charIndex) {
      return i;
    }
  }
  return tokens.length;
}

/**
 * Checks a 6-word pre-trigger window (and clause-level advisory framing)
 * to distinguish benign bank/official warnings from coercive demands.
 */
function isNegatedOrAdvisory(
  clause: string,
  tokens: WordToken[],
  triggerCharIndex: number,
  tactic: TacticType
): boolean {
  if (ADVISORY_FRAMING_REGEX.test(clause)) {
    return true;
  }

  const triggerWordIdx = findTriggerWordIndex(tokens, triggerCharIndex);
  const windowStart = Math.max(0, triggerWordIdx - 6);
  const preTokens = tokens.slice(windowStart, triggerWordIdx);
  const preText = preTokens.map((t) => t.normalized).join(' ');

  if (tactic === 'SECRECY_ISOLATION') {
    // Secrecy commands inherently start with "do not tell" / "don't hang up",
    // so only flip to warning when explicit meta-advisory framing is present.
    return (
      META_ADVISORY_MARKERS.some((marker) => preText.includes(marker)) ||
      /\b(?:beware|warning|fraudsters?|scammers?|never\s+forbid|real\s+(?:officials?|banks?))\b/i.test(
        clause
      )
    );
  }

  for (const tok of preTokens) {
    const bare = tok.normalized.replace(/'/g, '');
    if (
      NEGATION_AND_ADVISORY_TOKENS.has(tok.normalized) ||
      NEGATION_AND_ADVISORY_TOKENS.has(bare)
    ) {
      return true;
    }
  }

  for (const bigram of NEGATION_BIGRAMS) {
    if (preText.includes(bigram)) {
      return true;
    }
  }

  // Propagate clause-initial imperative negation across coordinated lists
  // e.g. "Never share your OTP, PIN, or transfer money to any safe account"
  if (CLAUSE_ADVISORY_PREFIX_REGEX.test(clause)) {
    return true;
  }

  return false;
}

/**
 * Deterministic negation-scoped lexical transducer.
 * Runs locally with zero network dependency as Layer 4 & offline fallback oracle.
 */
export function extractFallbackSignals(text: string): ExtractedSignal[] {
  const trimmed = text.trim();
  if (!trimmed) {
    return [];
  }

  const clauses = trimmed
    .split(/[.!?;+\n]+/)
    .map((c) => c.trim())
    .filter((c) => c.length > 0);

  const signals: ExtractedSignal[] = [];
  const seenKeys = new Set<string>();

  for (const clause of clauses) {
    const tokens = tokenizeWords(clause);
    let clauseHadCoerciveMatch = false;
    let clauseHadWarningFlip = false;

    for (const rule of COERCIVE_RULES) {
      rule.regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = rule.regex.exec(clause)) !== null) {
        clauseHadCoerciveMatch = true;
        const span = match[0].trim();
        const negated = isNegatedOrAdvisory(
          clause,
          tokens,
          match.index,
          rule.tactic
        );

        if (negated) {
          clauseHadWarningFlip = true;
          const key = `BENIGN_ADVISORY:warning:${span.toLowerCase()}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            signals.push({
              tactic: 'BENIGN_ADVISORY',
              speakerRole: 'caller',
              polarity: 'warning',
              confidence: 0.9,
              evidenceSpan: span,
            });
          }
        } else {
          const key = `${rule.tactic}:request:${span.toLowerCase()}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            signals.push({
              tactic: rule.tactic,
              speakerRole: 'caller',
              polarity: 'request',
              confidence: rule.confidence,
              evidenceSpan: span,
            });
          }
        }
      }
    }

    if (
      !clauseHadCoerciveMatch &&
      !clauseHadWarningFlip &&
      ADVISORY_FRAMING_REGEX.test(clause)
    ) {
      const match = clause.match(ADVISORY_FRAMING_REGEX);
      const span = match ? match[0] : clause.slice(0, 60);
      const key = `BENIGN_ADVISORY:warning:${span.toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        signals.push({
          tactic: 'BENIGN_ADVISORY',
          speakerRole: 'caller',
          polarity: 'warning',
          confidence: 0.85,
          evidenceSpan: span,
        });
      }
    }
  }

  return signals;
}
