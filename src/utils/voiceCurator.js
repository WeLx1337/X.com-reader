const LANGUAGE_META = {
  en: {
    label: 'English',
    sample: 'Welcome to X Reader. Settle in and enjoy your reading journey.',
  },
  ar: {
    label: 'Arabic',
    sample: 'مرحباً بك في X Reader. استرخِ واستمتع برحلة القراءة.',
  },
  es: {
    label: 'Spanish',
    sample: 'Bienvenido a X Reader. Relájate y disfruta de tu lectura.',
  },
  fr: {
    label: 'French',
    sample: 'Bienvenue sur X Reader. Installez-vous confortablement pour votre lecture.',
  },
  de: {
    label: 'German',
    sample: 'Willkommen bei X Reader. Lehnen Sie sich zurück und genießen Sie das Lesen.',
  },
  pt: {
    label: 'Portuguese',
    sample: 'Bem-vindo ao X Reader. Relaxe e aproveite a sua leitura.',
  },
  it: {
    label: 'Italian',
    sample: 'Benvenuto su X Reader. Rilassati e goditi la tua lettura.',
  },
  tr: {
    label: 'Turkish',
    sample: 'X Reader uygulamasına hoş geldiniz. Rahatlayın ve okumanın tadını çıkarın.',
  },
  nl: {
    label: 'Dutch',
    sample: 'Welkom bij X Reader. Ontspan en geniet van uw leesreis.',
  },
  ru: {
    label: 'Russian',
    sample: 'Добро пожаловать в X Reader. Устраивайтесь поудобнее и наслаждайтесь чтением.',
  },
  ja: {
    label: 'Japanese',
    sample: 'X Readerへようこそ。リラックスして読書をお楽しみください。',
  },
  ko: {
    label: 'Korean',
    sample: 'X Reader에 오신 것을 환영합니다. 편안하게 독서를 즐겨보세요.',
  },
  zh: {
    label: 'Chinese',
    sample: '欢迎来到 X Reader。放松身心，享受您的阅读之旅。',
  },
  hi: {
    label: 'Hindi',
    sample: 'X Reader में आपका स्वागत है। आराम से बैठें और पढ़ने का आनंद लें।',
  },
  pl: {
    label: 'Polish',
    sample: 'Witamy w X Reader. Zrelaksuj się i ciesz się lekturą.',
  },
  sv: {
    label: 'Swedish',
    sample: 'Välkommen till X Reader. Koppla av och njut av din läsning.',
  },
  id: {
    label: 'Indonesian',
    sample: 'Selamat datang di X Reader. Santai dan nikmati perjalanan membaca Anda.',
  },
};

const LATIN_STOPWORDS = {
  en: ['the', 'and', 'that', 'with', 'for', 'this', 'from', 'have', 'are', 'you', 'not', 'but', 'was', 'your', 'about', 'what', 'when'],
  es: ['que', 'los', 'las', 'por', 'con', 'una', 'para', 'del', 'como', 'pero', 'más', 'este', 'esta', 'todo', 'muy', 'sobre'],
  fr: ['les', 'des', 'que', 'est', 'dans', 'pour', 'pas', 'une', 'sur', 'avec', 'plus', 'mais', 'nous', 'vous', 'cette', 'sont'],
  de: ['der', 'die', 'das', 'und', 'ist', 'nicht', 'mit', 'ein', 'eine', 'den', 'von', 'sich', 'auf', 'für', 'auch', 'als', 'wird'],
  pt: ['que', 'com', 'para', 'uma', 'não', 'por', 'mais', 'como', 'mas', 'dos', 'das', 'isso', 'você', 'seu', 'sua', 'está'],
  it: ['che', 'per', 'con', 'una', 'sono', 'della', 'delle', 'degli', 'come', 'anche', 'più', 'questo', 'questa', 'nel', 'nella'],
  tr: ['bir', 've', 'bu', 'için', 'ile', 'olarak', 'daha', 'gibi', 'ama', 'çok', 'olan', 'var', 'ben', 'sen', 'kadar'],
  nl: ['het', 'een', 'van', 'dat', 'voor', 'met', 'zijn', 'niet', 'maar', 'ook', 'aan', 'door', 'naar', 'wordt', 'deze'],
  pl: ['nie', 'się', 'jest', 'jak', 'dla', 'ale', 'tym', 'tego', 'oraz', 'przez', 'które', 'może', 'tylko', 'bardzo'],
  sv: ['och', 'att', 'det', 'som', 'för', 'med', 'inte', 'den', 'har', 'till', 'men', 'kan', 'ett', 'från', 'vara'],
  id: ['yang', 'dan', 'untuk', 'dengan', 'dari', 'tidak', 'ini', 'itu', 'pada', 'adalah', 'dalam', 'bisa', 'akan', 'juga'],
};

export function detectArticleLanguage(blocks = [], title = '') {
  const textSample = [
    title || '',
    ...blocks
      .filter((b) => b.text && b.type !== 'image' && b.type !== 'code')
      .slice(0, 12)
      .map((b) => b.text),
  ]
    .join(' ')
    .trim();

  if (!textSample) {
    return { code: 'en', ...LANGUAGE_META.en };
  }

  // 1. Non-Latin script detection (fast & reliable)
  const scriptChecks = [
    { code: 'ar', regex: /[\u0600-\u06FF]/g },
    { code: 'ja', regex: /[\u3040-\u30FF]/g },
    { code: 'ko', regex: /[\uAC00-\uD7AF]/g },
    { code: 'ru', regex: /[\u0400-\u04FF]/g },
    { code: 'hi', regex: /[\u0900-\u097F]/g },
    { code: 'zh', regex: /[\u4E00-\u9FFF]/g },
  ];

  const totalLetters = (textSample.match(/\p{L}/gu) || []).length || 1;
  for (const { code, regex } of scriptChecks) {
    const matches = (textSample.match(regex) || []).length;
    if (matches / totalLetters >= 0.18 || (code === 'ja' && matches >= 4)) {
      return { code, ...LANGUAGE_META[code] };
    }
  }

  // 2. Latin-script stopword scoring
  const words = textSample
    .toLowerCase()
    .replace(/[^\p{L}\s']/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  let bestCode = 'en';
  let bestScore = 0;

  for (const [code, stopwords] of Object.entries(LATIN_STOPWORDS)) {
    const set = new Set(stopwords);
    let score = 0;
    for (const w of words) {
      if (set.has(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCode = code;
    }
  }

  return {
    code: bestCode,
    ...(LANGUAGE_META[bestCode] || LANGUAGE_META.en),
  };
}

const NOVELTY_REGEX =
  /albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox|espeak/i;

function scoreVoice(voice) {
  const name = voice.name || '';
  let score = 0;

  if (NOVELTY_REGEX.test(name)) return -100;

  if (/online\s*\(natural\)|natural/i.test(name)) score += 110;
  else if (/neural|premium|enhanced|siri/i.test(name)) score += 95;
  else if (/^google /i.test(name)) score += 80;
  else if (/aria|jenny|andrew|ava|brian|emma|guy|sonia|ryan|samantha|daniel|karen|moira|salma|shakir|hamed|zariyah|alvaro|elvira|denise|henri|katja|conrad|nanami|sunhi|xiaoxiao|yunxi/i.test(name)) {
    score += 75;
  } else if (/microsoft|apple/i.test(name)) {
    score += 45;
  } else {
    score += 25;
  }

  // Slight preference for high-quality flagship actors
  if (/aria|andrew|ava|brian|emma|jenny|sonia|salma|shakir|hamed|zariyah|alvaro|denise|katja|nanami|xiaoxiao|samantha|daniel/i.test(name)) {
    score += 18;
  }

  // Slight preference for common regional accents when scores tie
  if (/en-US|en-GB|ar-SA|ar-EG|es-ES|es-MX|fr-FR|de-DE|pt-BR|it-IT|tr-TR|ja-JP|ko-KR|zh-CN|ru-RU|hi-IN/i.test(voice.lang)) {
    score += 8;
  }

  return score;
}

export function formatVoiceActor(voice) {
  const raw = voice.name || 'Voice';
  // Clean "Microsoft Aria Online (Natural) - English (United States)" -> "Aria"
  let shortName = raw
    .replace(/^Microsoft\s+/i, '')
    .replace(/^Google\s+/i, '')
    .replace(/\s+Online\s*\(Natural\)/i, '')
    .replace(/\s*\(Natural\)/i, '')
    .replace(/\s+Desktop/i, '')
    .replace(/\s+Mobile/i, '')
    .replace(/\s*-\s*.*$/, '')
    .trim();

  if (!shortName) shortName = raw;

  const isNatural = /natural|neural|premium|enhanced|siri|^google/i.test(raw);
  const regionPart = (voice.lang || '').split(/[-_]/)[1]?.toUpperCase() || '';

  let tag = '';
  if (isNatural && regionPart) tag = `Natural · ${regionPart}`;
  else if (isNatural) tag = 'Natural';
  else if (regionPart) tag = regionPart;
  else tag = voice.lang || 'Standard';

  return {
    voiceURI: voice.voiceURI,
    voice,
    name: shortName,
    tag,
    isNatural,
    lang: voice.lang,
  };
}

/**
 * Filters voices strictly to the article's detected language and returns
 * the top curated actors (up to maxCount).
 */
export function curateVoicesForLanguage(allVoices = [], langCode = 'en', maxCount = 4) {
  if (!allVoices || allVoices.length === 0) {
    return { actors: [], matchedLanguage: false };
  }

  const prefix = String(langCode || 'en').toLowerCase();
  const matching = allVoices.filter((v) => {
    const vLang = String(v.lang || '').toLowerCase();
    return vLang === prefix || vLang.startsWith(`${prefix}-`) || vLang.startsWith(`${prefix}_`);
  });

  const pool = matching.length > 0 ? matching : allVoices;
  const matchedLanguage = matching.length > 0;

  const ranked = [...pool]
    .map((v) => ({ voice: v, score: scoreVoice(v) }))
    .filter((item) => item.score > -50)
    .sort((a, b) => b.score - a.score);

  const seenNames = new Set();
  const curated = [];

  for (const { voice } of ranked) {
    const formatted = formatVoiceActor(voice);
    const dedupeKey = `${formatted.name.toLowerCase()}-${formatted.tag.toLowerCase()}`;
    if (seenNames.has(dedupeKey)) continue;
    seenNames.add(dedupeKey);
    curated.push(formatted);
    if (curated.length >= maxCount) break;
  }

  return { actors: curated, matchedLanguage };
}
