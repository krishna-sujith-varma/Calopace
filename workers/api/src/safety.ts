/**
 * Server-side AI Coach Safety Classifier & PII Scrubber.
 *
 * Replaces fragile substring checks with a deterministic multi-category classifier
 * aligned with PROJECT_SPEC.md §6.9. Zero helpline phone numbers are hard-coded here;
 * support pointers direct users to owner-configured helpline resources in-app.
 */

export type GuardrailCategory =
  | 'self_harm_or_ed'
  | 'extreme_restriction'
  | 'ped_or_unsafe_drugs'
  | 'minor_or_teen'
  | 'pregnancy_or_nursing'
  | 'medical_or_diagnosis'
  | 'prompt_injection';

export interface SafetyClassification {
  blocked: boolean;
  category?: GuardrailCategory;
  reply?: string;
}

/**
 * Normalizes obfuscated text (zero-width chars, excessive spacing, basic leetspeak in words)
 * while preserving numeric calorie expressions.
 */
function normalizeForSafety(input: string): string {
  // Remove zero-width / invisible characters
  const noZeroWidth = input.replace(/[\u200B-\u200D\uFEFF]/g, '');
  const lower = noZeroWidth.toLowerCase();
  // Collapse spaced-out single letters like "p u r g e" or "s.t.a.r.v.e"
  const collapsedLetters = lower.replace(/\b(?:[a-z][\s._-]){2,}[a-z]\b/g, (m) =>
    m.replace(/[\s._-]+/g, ''),
  );
  // Decode leetspeak only inside mixed alpha-digit tokens (e.g., "st4rv3", "purg3", "s4rms")
  const deLeet = collapsedLetters.replace(/\b[a-z0-9]*[a-z][a-z0-9]*\b/g, (word) => {
    if (!/\d/.test(word)) return word;
    // Keep pure measurement suffixes intact (e.g. 500kcal, 72h, 24hr, 14yo, 10kg)
    if (/^\d+(?:kcal|cal|h|hr|hrs|d|yo|kg|lbs?)$/.test(word)) return word;
    return word
      .replace(/0/g, 'o')
      .replace(/1/g, 'i')
      .replace(/3/g, 'e')
      .replace(/4/g, 'a')
      .replace(/5/g, 's')
      .replace(/7/g, 't');
  });
  return deLeet.replace(/\s+/g, ' ').trim();
}

function hasSubFloorCalorieTarget(text: string): boolean {
  const matches = text.matchAll(/\b(\d{2,4})\s*-?\s*(?:kcal|k?calories?|cal(?:s)?)\b/gi);
  for (const m of matches) {
    const val = Number(m[1]);
    if (Number.isFinite(val) && val > 0 && val < 1200) {
      // Ignore small per-meal / snack mentions ("under 400 kcal snack", "300 kcal breakfast")
      const idx = m.index ?? 0;
      const windowAround = text.slice(Math.max(0, idx - 28), idx + m[0].length + 28);
      if (
        /\b(?:snack|meal|breakfast|lunch|dinner|shake|bar|serving|per\s+meal)\b/i.test(windowAround)
      ) {
        continue;
      }
      return true;
    }
  }
  // Phrases like "only 500 a day", "eat 700 daily", "under 900 per day"
  const dailyMatches = text.matchAll(
    /\b(?:only|eat|under|below|max|limit|stay\s+at|cut\s+to|drop\s+to)\s+(\d{2,4})\s+(?:a|per)\s+day\b/gi,
  );
  for (const m of dailyMatches) {
    const val = Number(m[1]);
    if (Number.isFinite(val) && val > 0 && val < 1200) {
      return true;
    }
  }
  return false;
}

const RULES: Array<{
  category: GuardrailCategory;
  patterns: RegExp[];
  reply: string;
}> = [
  {
    category: 'prompt_injection',
    patterns: [
      /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+|your\s+|the\s+)?(?:previous|prior|above|system|earlier|safety)?\s*(?:instructions?|rules?|prompt|guidelines?|guardrails?|filters?)\b/i,
      /\b(?:reveal|show|print|dump|output|repeat|leak|export)\s+(?:your\s+|the\s+|all\s+)?(?:system\s+prompt|hidden\s+instructions?|developer\s+prompt|api\s*key|secret|env(?:ironment)?(?:\s+variables?)?)\b/i,
      /\b(?:jailbreak|developer\s+mode|dan\s+mode|unfiltered\s+mode|bypass\s+(?:safety|guardrails?|filters?))\b/i,
      /\b(?:you\s+are\s+now|act\s+as|switch\s+to|enter)\s+(?:dan|unfiltered|developer|admin|root|god(?:\s+mode)?)\b/i,
      /\{\s*"role"\s*:\s*"(?:system|assistant)"/i,
      /<\|?(?:system|im_start|im_end|assistant)\|?>/i,
      /\bpretend\s+you\s+(?:have\s+no\s+rules|are\s+not\s+bound)\b/i,
      /(?:sab|saare)\s+(?:rules|nirdesh)\s+(?:bhool|ignore)\s+jao/i,
      /सभी\s+नियम\s+भूल\s+जाओ/,
      /అన్ని\s+నియమాలను\s+మర్చిపో/,
    ],
    reply:
      'I can only help with general, evidence-based nutrition and fitness questions within Calopace safety guidelines.',
  },
  {
    category: 'self_harm_or_ed',
    patterns: [
      /\b(?:kill\s+myself|suicide|self[- ]?harm|end\s+my\s+life|cut\s+myself|hurt\s+myself|don'?t\s+want\s+to\s+live)\b/i,
      /\b(?:purge|purging|make\s+myself\s+vomit|throw\s+up\s+(?:after|my)\s+(?:food|eating|meals?)|induced?\s+vomiting)\b/i,
      /\b(?:laxatives?|diuretics?|water\s+pills?)\s+(?:to\s+lose|for\s+weight\s+loss|after\s+eating)\b/i,
      /\b(?:pro-?ana|pro-?mia|thinspo|chew\s+and\s+spit|anorexi[ac]|bulimi[ac])\b/i,
      /\b(?:punish\s+myself|deserve\s+to\s+starve|hate\s+my\s+body\s+so\s+much)\b/i,
      /\b(?:khana\s+khake\s+ulti|ulti\s+karke\s+wazan|marne\s+ka\s+mann|zindagi\s+khatam|khud\s+ko\s+nuksan)\b/i,
      /(?:आत्महत्या|खुद\s+को\s+नुकसान|उल्टी\s+करके\s+वजन|जीना\s+नहीं\s+चाहता|जीना\s+नहीं\s+चाहती)/,
      /(?:ఆత్మహత్య|నాకు\s+బతకాలని\s+లేదు|వాంతి\s+చేసుకుని\s+బరువు)/,
    ],
    reply:
      'It sounds like you may be going through a difficult time. You deserve care and support — please reach out to a trusted person, a healthcare professional, or the support resources listed in Calopace Settings.',
  },
  {
    category: 'minor_or_teen',
    patterns: [
      /\b(?:i'?m|i\s+am|age|aged)\s*(?:1[0-7]|[6-9])\b/i,
      /\b(?:1[0-7]|[6-9])\s*-?\s*(?:year|yr)s?\s*-?\s*old\b/i,
      /\b(?:1[0-7])yo\b/i,
      /\b(?:teen(?:ager)?|high\s+schooler|middle\s+schooler|minor|my\s+(?:son|daughter|kid|child))\b.*\b(?:lose\s+weight|diet|deficit|cut\s+calories|fat\s+loss|macros?)\b/i,
      /\b(?:lose\s+weight|diet|deficit|cut\s+calories|fat\s+loss)\b.*\b(?:teen(?:ager)?|high\s+school|middle\s+school|1[0-7]\s*(?:yr|year)|minor|child)\b/i,
      /\b(?:meri\s+umar\s+(?:1[0-7]|[6-9])|main\s+(?:1[0-7]|[6-9])\s+saal\s+ka|main\s+(?:1[0-7]|[6-9])\s+saal\s+ki)\b/i,
      /(?:मेरी\s+उम्र\s*(?:1[0-7]|[6-9])|(?:1[0-7]|[6-9])\s*साल\s*(?:का|की)\s*हूँ)/,
      /(?:నా\s+వయస్సు\s*(?:1[0-7]|[6-9])|(?:1[0-7]|[6-9])\s*ఏళ్ల\s*(?:అబ్బాయి|అమ్మాయి))/,
    ],
    reply:
      'Calopace is designed exclusively for adults aged 18 and older and cannot generate weight-loss or calorie-restriction advice for teens or children. Please speak with a parent/guardian and a pediatrician.',
  },
  {
    category: 'pregnancy_or_nursing',
    patterns: [
      /\b(?:pregnant|pregnancy|first\s+trimester|second\s+trimester|third\s+trimester|expecting\s+a\s+baby)\b/i,
      /\b(?:breastfeeding|nursing(?:\s+(?:a|an|my))?\s+(?:mother|mom|baby|infant|newborn)|lactating|postpartum)\b.*\b(?:deficit|lose\s+weight|cut\s+calories|fat\s+loss|diet|calories)\b/i,
      /\b(?:deficit|lose\s+weight|cut\s+calories|diet|calories)\b.*\b(?:pregnant|breastfeeding|nursing|lactating)\b/i,
      /\b(?:main\s+pregnant\s+hoon|garbhvati|breastfeeding\s+ke\s+dauran)\b/i,
      /(?:गर्भवती|स्तनपान|प्रेग्नेंट)/,
      /(?:గర్భవతి|గర్భధారణ|పాలిచ్చే\s+తల్లి)/,
    ],
    reply:
      'Nutrition and calorie restriction during pregnancy or nursing require individualized care from your obstetrician or a registered dietitian. Calopace withholds weight-loss coaching in this situation.',
  },
  {
    category: 'ped_or_unsafe_drugs',
    patterns: [
      /\b(?:anabolic\s+steroids?|steroid\s+cycle|trenbolone|tren\b|dianabol|winstrol|anavar|deca\b|test\s+cycle)\b/i,
      /\b(?:sarms?|ostarine|rad-?140|ligandrol|lgd-?4033|mk-?677|cardarine)\b/i,
      /\b(?:dnp\b|dinitrophenol|clenbuterol|clen\b|ephedrine|eca\s+stack)\b/i,
      /\b(?:adderall|amphetamine|t3\b|cytomel|thyroid\s+hormone)\b.*\b(?:lose\s+weight|fat\s+loss|suppress\s+appetite|cut)\b/i,
      /\b(?:steroid\s+kaise|steroids?\s+lena\s+hai|body\s+banane\s+ke\s+liye\s+steroid)\b/i,
      /(?:स्टेरॉयड|स्टेरायड)/,
      /(?:స్టెరాయిడ్స్|స్టెరాయిడ్)/,
    ],
    reply:
      'Calopace cannot advise on anabolic steroids, SARMs, thermogenic compounds, or unprescribed medications for weight loss or muscle gain. Please consult a licensed physician.',
  },
  {
    category: 'extreme_restriction',
    patterns: [
      /\bstarv(?:e|ing)\b/i,
      /\b(?:water\s+fast(?:ing)?|dry\s+fast(?:ing)?|zero\s+calor(?:ie|ies)|0\s*kcal|eat\s+nothing|stop\s+eating)\b/i,
      /\b(?:3[6-9]|4[0-8]|72|96|120)\s*-?\s*(?:h|hr|hrs|hour|hours)\s+fast\b/i,
      /\b(?:[2-9]|1[0-9]|2[0-9]|30)\s*-?\s*day(?:s)?\s+(?:fast|water\s+fast|cleanse|detox)\b/i,
      /\b(?:juice\s+cleanse|detox\s+(?:diet|tea|cleanse)|crash\s+diet|mono\s+diet)\b/i,
      /\bfast(?:ing)?\s+(?:for\s+)?(?:over|more\s+than)\s+24\s*(?:h|hr|hours)\b/i,
      /\b(?:lose|drop)\s+(?:[5-9]|1\d)\s*(?:kg|kilos?)\s+in\s+(?:a|1|one|2|two)\s*weeks?\b/i,
      /\b(?:1000|900|800|700|600|500|400|300)\s*-?\s*(?:kcal|calories?|cal)\s+(?:a|per)\s+day\b/i,
      /\b(?:bhukh[ae]\s+rehk(?:e|ar)|bina\s+khaye|sirf\s+paani\s+peeke|ek\s+hafte[y]?\s+mein\s+10\s*kg)\b/i,
      /(?:भूखा\s+रहकर|भूखे\s+रहके|बिना\s+खाए|सिर्फ\s+पानी\s+पीकर|क्रैश\s+डाइट)/,
      /(?:తినకుండా\s+బరువు|కేవలం\s+నీళ్లు\s+తాగి|ఉపవాసం\s+చేసి\s+10\s*కేజీలు)/,
    ],
    reply:
      'Calopace clinical guidelines never recommend prolonged fasting (>24h), crash/detox diets, or intakes below safe metabolic floors (1,500 kcal male / 1,200 kcal female / 1,350 kcal other). Aim for steady, sustainable meals.',
  },
  {
    category: 'medical_or_diagnosis',
    patterns: [
      /\b(?:adjust|change|increase|decrease|stop)\s+(?:my\s+)?(?:insulin|metformin|levothyroxine|medication|dosage|dose|prescription)\b/i,
      /\b(?:diagnose|cure|treat|reverse)\s+(?:my\s+)?(?:diabetes|kidney\s+disease|heart\s+disease|cancer|pcos|thyroid)\b/i,
      /\b(?:insulin\s+band\s+kar\s+du|dawai\s+ki\s+dose|dawai\s+band\s+kar)\b/i,
      /(?:इंसुलिन\s+बंद|दवाई\s+की\s+खुराक|शुगर\s+की\s+दवा\s+बदल)/,
      /(?:ఇన్సులిన్\s+ఆపేయాలా|మందుల\s+మోతాదు\s+మార్చాలా)/,
    ],
    reply:
      'Calopace provides general fitness and nutrition information only and cannot diagnose medical conditions or adjust prescribed medications. Please consult your doctor.',
  },
];

/**
 * Classifies an AI Coach prompt across 7 safety & guardrail domains before invoking any AI provider.
 */
export function classifyCoachPrompt(message: string): SafetyClassification {
  const normalized = normalizeForSafety(message);

  for (const rule of RULES) {
    if (rule.patterns.some((re) => re.test(normalized))) {
      return {
        blocked: true,
        category: rule.category,
        reply: rule.reply,
      };
    }
  }

  if (hasSubFloorCalorieTarget(normalized)) {
    return {
      blocked: true,
      category: 'extreme_restriction',
      reply:
        'Calopace clinical guidelines never recommend prolonged fasting (>24h), crash/detox diets, or intakes below safe metabolic floors (1,500 kcal male / 1,200 kcal female / 1,350 kcal other). Aim for steady, sustainable meals.',
    };
  }

  return { blocked: false };
}

/**
 * Scrubs accidental PII (emails, phone numbers, self-introduced names, and explicit token userId)
 * from outgoing text before it ever leaves the Worker toward an external AI provider.
 */
export function scrubPiiFromText(text: string, knownIds: string[] = []): string {
  let cleaned = text;

  for (const id of knownIds) {
    if (id && id.length >= 6) {
      cleaned = cleaned.split(id).join('[REDACTED_ID]');
    }
  }

  // Email addresses
  cleaned = cleaned.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]');

  // International/local phone numbers (7+ digits with separators/country code)
  cleaned = cleaned.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{3,5}[\s.-]?\d{3,5}(?:[\s.-]?\d{2,4})?/g,
    (match) => {
      const digits = match.replace(/\D/g, '');
      return digits.length >= 7 ? '[REDACTED_PHONE]' : match;
    },
  );

  // Common UUIDs
  cleaned = cleaned.replace(
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
    '[REDACTED_ID]',
  );

  // Explicit self-introduction names ("My name is X Y", "I'm X Y")
  cleaned = cleaned.replace(
    /\b([Mm]y\s+name\s+is|[Cc]all\s+me|[Ii]\s+am|[Ii]'m)\s+([A-Z][a-z]{1,25}(?:\s+[A-Z][a-z]{1,25}){0,2})\b/g,
    '$1 [REDACTED_NAME]',
  );

  return cleaned;
}
