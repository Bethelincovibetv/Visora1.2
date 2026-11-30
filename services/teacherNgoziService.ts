export const NGOZI_BRAND_NAME = "Teacher Ngozi's Little Learners";
export const NGOZI_BRAND_TAGLINE = 'READ • SPEAK • LEARN • GROW!';

export type NgoziLineType =
  | 'intro'
  | 'letter_sound'
  | 'word_blend'
  | 'question'
  | 'practice'
  | 'outro';

export type NgoziSfxType = 'none' | 'pop' | 'sparkle' | 'whoosh' | 'ding';
export type NgoziCameraMove = 'zoom-in' | 'pan-left' | 'pan-right' | 'bounce' | 'steady';

export type NgoziAnimationTheme =
  | 'phonics_classroom'
  | 'counting_garden'
  | 'space_galaxy'
  | 'animal_safari'
  | 'rainbow_colors'
  | 'shapes_world'
  | 'ocean_adventure';

export type NgoziMotionPreset =
  | '3d_flip_pop'
  | 'orbit_float'
  | 'elastic_drop'
  | 'rainbow_arc'
  | 'confetti_burst'
  | 'spotlight_zoom'
  | 'wave_sway';

export const NGOZI_ANIMATION_THEMES: Array<{
  id: NgoziAnimationTheme;
  label: string;
  description: string;
  accentHex: string;
}> = [
  {
    id: 'phonics_classroom',
    label: '3D Phonics Classroom',
    description: 'Sunny storybook hills, floating 3D alphabet blocks & gold sparkles',
    accentHex: '#F59E0B'
  },
  {
    id: 'counting_garden',
    label: '3D Counting Garden',
    description: 'Bouncing 3D number balloons, garden blossoms & counting bubbles',
    accentHex: '#10B981'
  },
  {
    id: 'space_galaxy',
    label: '3D Space & Planets',
    description: 'Orbiting 3D ringed planets, twinkling cosmos & flying rocket trails',
    accentHex: '#6366F1'
  },
  {
    id: 'animal_safari',
    label: '3D Sunny Safari',
    description: 'Warm savanna sky, playful animal friends & rhythmic bounce motion',
    accentHex: '#EA580C'
  },
  {
    id: 'rainbow_colors',
    label: '3D Rainbow Studio',
    description: 'Sweeping glowing 3D rainbow arch & floating glossy color orbs',
    accentHex: '#EC4899'
  },
  {
    id: 'shapes_world',
    label: '3D Shapes Playroom',
    description: 'Rotating 3D cubes, spheres, pyramids & bright geometric stars',
    accentHex: '#8B5CF6'
  },
  {
    id: 'ocean_adventure',
    label: '3D Ocean Adventure',
    description: 'Turquoise waves, rising 3D bubbles & swimming ocean friends',
    accentHex: '#0EA5E9'
  }
];

export const NGOZI_MOTION_PRESETS: Array<{ id: NgoziMotionPreset; label: string }> = [
  { id: '3d_flip_pop', label: '3D Flip & Pop' },
  { id: 'orbit_float', label: '3D Orbit Float' },
  { id: 'elastic_drop', label: '3D Elastic Drop' },
  { id: 'rainbow_arc', label: 'Rainbow Arc Sweep' },
  { id: 'confetti_burst', label: '3D Confetti Burst' },
  { id: 'spotlight_zoom', label: 'Spotlight Zoom' },
  { id: 'wave_sway', label: 'Ocean Wave Sway' }
];

export interface NgoziLessonLine {
  id: string;
  sceneIndex: number;
  type: NgoziLineType;
  narrationText: string;
  ttsInputText: string;
  targetLetter?: string;
  phonicsSound?: string;
  exampleWord?: string;
  displayBadge?: string;
  highlightFirstLetter?: boolean;
  sfx: NgoziSfxType;
  pauseAfterSec: number;
  revealTextAfterPause?: string;
  cameraMove: NgoziCameraMove;
  animationTheme?: NgoziAnimationTheme;
  motionPreset?: NgoziMotionPreset;
  visualProp?: string;
  realDurationSec: number | null;
  audioBase64?: string;
  audioMimeType?: string;
  audioSource?: 'gemini-tts' | 'uploaded' | 'none';
  ttsVoiceUsed?: string;
  ttsError?: string;
}

export interface NgoziTimelineSegment {
  lineId: string;
  index: number;
  line: NgoziLessonLine;
  startSec: number;
  audioDurationSec: number;
  audioEndSec: number;
  pauseSec: number;
  pauseEndSec: number;
  revealSec: number;
  endSec: number;
  isRealAudio: boolean;
}

export interface NgoziComputedTimeline {
  segments: NgoziTimelineSegment[];
  totalDurationSec: number;
  measuredCount: number;
  totalLines: number;
  isAllAudioMeasured: boolean;
}

export interface NgoziAccuracyIssue {
  id: string;
  severity: 'error' | 'warning';
  lineId?: string;
  message: string;
  autoFixLabel?: string;
  autoFixPatch?: Partial<NgoziLessonLine>;
}

export interface NgoziTeacherVoiceOption {
  id: string;
  label: string;
  voiceName: string;
  description: string;
  speechStyle: string;
}

export const NGOZI_TEACHER_VOICES: NgoziTeacherVoiceOption[] = [
  {
    id: 'ngozi_kore',
    label: 'Teacher Ngozi (Kore · Warm Nigerian Female)',
    voiceName: 'Kore',
    description: 'Warm, expressive Nigerian female children’s teacher voice.',
    speechStyle:
      'Warm, joyful female preschool teacher speaking slowly, clearly, and playfully to children ages 4 to 7. Pronounce phonics sounds softly and crisply with zero extra "uh" vowel.'
  },
  {
    id: 'aoede_warm',
    label: 'Ms. Aoede (Warm Bright Female)',
    voiceName: 'Aoede',
    description: 'Bright, encouraging female storyteller & phonics teacher.',
    speechStyle:
      'Warm, lively female children’s phonics teacher speaking clearly to ages 4 to 7 with pure crisp consonant sounds.'
  },
  {
    id: 'zephyr_gentle',
    label: 'Ms. Zephyr (Gentle Studio Female)',
    voiceName: 'Zephyr',
    description: 'Calm, articulate female early-childhood narrator.',
    speechStyle:
      'Gentle, cheerful early-childhood female teacher articulating pure phonics sounds cleanly for ages 4 to 7.'
  }
];

export const PURE_PHONICS_GUIDE: Record<string, { sound: string; ttsTip: string; example: string }> = {
  A: { sound: '/a/', ttsTip: 'ah (short a as in apple)', example: 'Apple' },
  B: { sound: '/b/', ttsTip: 'b (crisp lip burst, never "buh")', example: 'Ball' },
  C: { sound: '/k/', ttsTip: 'k (crisp puff, never "cuh")', example: 'Cat' },
  D: { sound: '/d/', ttsTip: 'd (light tongue tap, never "duh")', example: 'Dog' },
  E: { sound: '/e/', ttsTip: 'eh (short e as in egg)', example: 'Egg' },
  F: { sound: '/f/', ttsTip: 'fff (soft air stream, never "fuh")', example: 'Fish' },
  G: { sound: '/g/', ttsTip: 'g (short throat tap, never "guh")', example: 'Goat' },
  H: { sound: '/h/', ttsTip: 'hhh (soft breathy puff, never "huh")', example: 'Hat' },
  I: { sound: '/i/', ttsTip: 'ih (short i as in igloo)', example: 'Igloo' },
  J: { sound: '/j/', ttsTip: 'j (crisp jump sound, never "juh")', example: 'Jug' },
  K: { sound: '/k/', ttsTip: 'k (crisp puff, never "kuh")', example: 'Kite' },
  L: { sound: '/l/', ttsTip: 'lll (smooth tongue hum, never "luh")', example: 'Lion' },
  M: { sound: '/m/', ttsTip: 'mmm (closed lips hum, never "muh")', example: 'Moon' },
  N: { sound: '/n/', ttsTip: 'nnn (nasal hum, never "nuh")', example: 'Nest' },
  O: { sound: '/o/', ttsTip: 'aw (short o as in orange)', example: 'Orange' },
  P: { sound: '/p/', ttsTip: 'p (soft lip puff, never "puh")', example: 'Pig' },
  Q: { sound: '/kw/', ttsTip: 'kw (quick blend, never "kwuh")', example: 'Queen' },
  R: { sound: '/r/', ttsTip: 'rrr (smooth sound, never "ruh")', example: 'Rain' },
  S: { sound: '/s/', ttsTip: 'sss (snake hiss, never "suh")', example: 'Sun' },
  T: { sound: '/t/', ttsTip: 't (crisp tap, never "tuh")', example: 'Tree' },
  U: { sound: '/u/', ttsTip: 'uh (short u as in umbrella)', example: 'Umbrella' },
  V: { sound: '/v/', ttsTip: 'vvv (lip buzz, never "vuh")', example: 'Van' },
  W: { sound: '/w/', ttsTip: 'w (rounded glide, never "wuh")', example: 'Whale' },
  X: { sound: '/ks/', ttsTip: 'ks (crisp ending as in box)', example: 'Box' },
  Y: { sound: '/y/', ttsTip: 'y (quick glide, never "yuh")', example: 'Yak' },
  Z: { sound: '/z/', ttsTip: 'zzz (bee buzz, never "zuh")', example: 'Zebra' }
};

export interface NgoziStarterLesson {
  id: string;
  title: string;
  subtitle: string;
  rawScript: string;
  lines: Omit<NgoziLessonLine, 'realDurationSec' | 'audioBase64' | 'audioSource'>[];
}

export const STARTER_LESSONS: NgoziStarterLesson[] = [
  {
    id: 'letter_h_hat',
    title: 'Letter H & /h/ Phonics Adventure',
    subtitle: 'Intro, Letter H, Hat & House words, plus a 3-second answer question',
    rawScript: `Hello little learners! Welcome to Teacher Ngozi's Little Learners! Read, speak, learn, grow!
Today we are learning the letter H. Look at big H and little h.
Letter H makes a soft breathy sound: hhh, hhh!
H is for Hat! Say hhh... Hat!
Your turn! What sound does Hat start with?
Well done! Hat starts with /h/!
Now let us say H is for House! Read, speak, learn, grow with Teacher Ngozi!`,
    lines: [
      {
        id: 'line_intro_1',
        sceneIndex: 1,
        type: 'intro',
        narrationText: "Hello little learners! Welcome to Teacher Ngozi's Little Learners!",
        ttsInputText: "Hello little learners! Welcome to Teacher Ngozi's Little Learners!",
        sfx: 'sparkle',
        pauseAfterSec: 0,
        cameraMove: 'zoom-in'
      },
      {
        id: 'line_letter_h',
        sceneIndex: 2,
        type: 'letter_sound',
        narrationText: 'Today we meet the letter H. Big H and little h make the soft breath sound /h/!',
        ttsInputText: 'Today we meet the letter H. Big H and little h make the soft breath sound: hhh! hhh!',
        targetLetter: 'H',
        phonicsSound: '/h/',
        exampleWord: 'Hat',
        highlightFirstLetter: true,
        sfx: 'pop',
        pauseAfterSec: 0,
        cameraMove: 'bounce'
      },
      {
        id: 'line_word_hat',
        sceneIndex: 3,
        type: 'word_blend',
        narrationText: 'H is for Hat! Listen closely: /h/... Hat!',
        ttsInputText: 'H is for Hat! Listen closely: hhh... Hat!',
        targetLetter: 'H',
        phonicsSound: '/h/',
        exampleWord: 'Hat',
        highlightFirstLetter: true,
        sfx: 'whoosh',
        pauseAfterSec: 0,
        cameraMove: 'pan-right'
      },
      {
        id: 'line_question_h',
        sceneIndex: 4,
        type: 'question',
        narrationText: 'Your turn! What pure sound does Hat start with?',
        ttsInputText: 'Your turn! What pure sound does Hat start with?',
        targetLetter: 'H',
        phonicsSound: '/h/',
        exampleWord: 'Hat',
        highlightFirstLetter: true,
        sfx: 'pop',
        pauseAfterSec: 3,
        revealTextAfterPause: '/h/ for Hat! Great job!',
        cameraMove: 'zoom-in'
      },
      {
        id: 'line_practice_house',
        sceneIndex: 5,
        type: 'practice',
        narrationText: 'Yes! /h/ for Hat and /h/ for House! You did amazing!',
        ttsInputText: 'Yes! hhh for Hat and hhh for House! You did amazing!',
        targetLetter: 'H',
        phonicsSound: '/h/',
        exampleWord: 'House',
        highlightFirstLetter: true,
        sfx: 'ding',
        pauseAfterSec: 0,
        cameraMove: 'pan-left'
      },
      {
        id: 'line_outro_h',
        sceneIndex: 6,
        type: 'outro',
        narrationText: "Bye little learners! Remember: Read, speak, learn, grow with Teacher Ngozi's Little Learners!",
        ttsInputText: "Bye little learners! Remember: Read, speak, learn, grow with Teacher Ngozi's Little Learners!",
        sfx: 'sparkle',
        pauseAfterSec: 0,
        cameraMove: 'zoom-in'
      }
    ]
  },
  {
    id: 'sounds_b_m_s',
    title: 'Pure Sounds: /b/, /m/ & /s/',
    subtitle: 'Clean consonant articulation with zero extra vowels',
    rawScript: `Welcome to Teacher Ngozi's Little Learners! Today we practice pure sounds!
Big B and little b make the crisp sound /b/, as in Ball!
Big M and little m hum gently: /m/, as in Moon!
Now tell Teacher Ngozi: what sound starts the word Sun?
Super star! Sun starts with /s/! Read, speak, learn, grow!`,
    lines: [
      {
        id: 'bms_intro',
        sceneIndex: 1,
        type: 'intro',
        narrationText: "Welcome to Teacher Ngozi's Little Learners! Today we practice pure sounds!",
        ttsInputText: "Welcome to Teacher Ngozi's Little Learners! Today we practice pure sounds!",
        sfx: 'sparkle',
        pauseAfterSec: 0,
        cameraMove: 'zoom-in'
      },
      {
        id: 'bms_b',
        sceneIndex: 2,
        type: 'letter_sound',
        narrationText: 'Big B and little b say /b/! /b/ is for Ball!',
        ttsInputText: 'Big B and little b say: b! b! b is for Ball!',
        targetLetter: 'B',
        phonicsSound: '/b/',
        exampleWord: 'Ball',
        highlightFirstLetter: true,
        sfx: 'pop',
        pauseAfterSec: 0,
        cameraMove: 'bounce'
      },
      {
        id: 'bms_m',
        sceneIndex: 3,
        type: 'letter_sound',
        narrationText: 'Big M and little m hum /m/! /m/ is for Moon!',
        ttsInputText: 'Big M and little m hum: mmm! mmm is for Moon!',
        targetLetter: 'M',
        phonicsSound: '/m/',
        exampleWord: 'Moon',
        highlightFirstLetter: true,
        sfx: 'whoosh',
        pauseAfterSec: 0,
        cameraMove: 'pan-right'
      },
      {
        id: 'bms_q',
        sceneIndex: 4,
        type: 'question',
        narrationText: 'Your turn! Look at the Sun. What sound does Sun start with?',
        ttsInputText: 'Your turn! Look at the Sun. What sound does Sun start with?',
        targetLetter: 'S',
        phonicsSound: '/s/',
        exampleWord: 'Sun',
        highlightFirstLetter: true,
        sfx: 'pop',
        pauseAfterSec: 3,
        revealTextAfterPause: '/s/ for Sun! You got it!',
        cameraMove: 'zoom-in'
      },
      {
        id: 'bms_outro',
        sceneIndex: 5,
        type: 'outro',
        narrationText: "Super star! Sun starts with /s/! Keep reading, speaking, learning, and growing with Teacher Ngozi!",
        ttsInputText: "Super star! Sun starts with sss! Keep reading, speaking, learning, and growing with Teacher Ngozi!",
        targetLetter: 'S',
        phonicsSound: '/s/',
        exampleWord: 'Sun',
        highlightFirstLetter: true,
        sfx: 'sparkle',
        pauseAfterSec: 0,
        cameraMove: 'zoom-in'
      }
    ]
  },
  {
    id: 'short_vowel_a',
    title: 'Short Vowel A (/a/) & Apple',
    subtitle: 'Friendly vowel lesson for early readers ages 4–7',
    rawScript: `Hello friends! Let's learn with Teacher Ngozi's Little Learners!
This is big A and little a. A says /a/, like in Apple!
Can you say /a/, /a/, Apple?
What letter makes the /a/ sound in Apple?
Letter A! Read, speak, learn, grow!`,
    lines: [
      {
        id: 'va_intro',
        sceneIndex: 1,
        type: 'intro',
        narrationText: "Hello friends! Let's learn together at Teacher Ngozi's Little Learners!",
        ttsInputText: "Hello friends! Let's learn together at Teacher Ngozi's Little Learners!",
        sfx: 'sparkle',
        pauseAfterSec: 0,
        cameraMove: 'zoom-in'
      },
      {
        id: 'va_a',
        sceneIndex: 2,
        type: 'letter_sound',
        narrationText: 'This is big A and little a. Short A says /a/, just like Apple!',
        ttsInputText: 'This is big A and little a. Short A says ah, just like Apple!',
        targetLetter: 'A',
        phonicsSound: '/a/',
        exampleWord: 'Apple',
        highlightFirstLetter: true,
        sfx: 'pop',
        pauseAfterSec: 0,
        cameraMove: 'bounce'
      },
      {
        id: 'va_q',
        sceneIndex: 3,
        type: 'question',
        narrationText: 'Now your turn! Which letter makes the /a/ sound in Apple?',
        ttsInputText: 'Now your turn! Which letter makes the ah sound in Apple?',
        targetLetter: 'A',
        phonicsSound: '/a/',
        exampleWord: 'Apple',
        highlightFirstLetter: true,
        sfx: 'pop',
        pauseAfterSec: 3,
        revealTextAfterPause: 'Letter A! /a/ for Apple!',
        cameraMove: 'zoom-in'
      },
      {
        id: 'va_outro',
        sceneIndex: 4,
        type: 'outro',
        narrationText: "Hooray! You know Letter A! Read, speak, learn, grow with Teacher Ngozi's Little Learners!",
        ttsInputText: "Hooray! You know Letter A! Read, speak, learn, grow with Teacher Ngozi's Little Learners!",
        sfx: 'sparkle',
        pauseAfterSec: 0,
        cameraMove: 'zoom-in'
      }
    ]
  }
];

const EXTRA_SCHWA_PATTERNS: Array<{ wrong: RegExp; word: string; suggestion: string }> = [
  { wrong: /\bbuh\b/gi, word: 'buh', suggestion: 'b' },
  { wrong: /\bcuh\b/gi, word: 'cuh', suggestion: 'k' },
  { wrong: /\bduh\b/gi, word: 'duh', suggestion: 'd' },
  { wrong: /\bfuh\b/gi, word: 'fuh', suggestion: 'fff' },
  { wrong: /\bguh\b/gi, word: 'guh', suggestion: 'g' },
  { wrong: /\bhuh\b/gi, word: 'huh', suggestion: 'hhh' },
  { wrong: /\bjuh\b/gi, word: 'juh', suggestion: 'j' },
  { wrong: /\bkuh\b/gi, word: 'kuh', suggestion: 'k' },
  { wrong: /\bluh\b/gi, word: 'luh', suggestion: 'lll' },
  { wrong: /\bmuh\b/gi, word: 'muh', suggestion: 'mmm' },
  { wrong: /\bnuh\b/gi, word: 'nuh', suggestion: 'nnn' },
  { wrong: /\bpuh\b/gi, word: 'puh', suggestion: 'p' },
  { wrong: /\bruh\b/gi, word: 'ruh', suggestion: 'rrr' },
  { wrong: /\bsuh\b/gi, word: 'suh', suggestion: 'sss' },
  { wrong: /\btuh\b/gi, word: 'tuh', suggestion: 't' },
  { wrong: /\bvuh\b/gi, word: 'vuh', suggestion: 'vvv' },
  { wrong: /\bwuh\b/gi, word: 'wuh', suggestion: 'w' },
  { wrong: /\byuh\b/gi, word: 'yuh', suggestion: 'y' },
  { wrong: /\bzuh\b/gi, word: 'zuh', suggestion: 'zzz' }
];

export function sanitizePurePhonicsTtsText(text: string): string {
  let clean = text;
  // Convert /h/ -> hhh or pure pronunciation cues for TTS
  clean = clean.replace(/\/([a-z]{1,2})\//gi, (_, sym: string) => {
    const upper = sym.toUpperCase();
    const guide = PURE_PHONICS_GUIDE[upper];
    if (guide) {
      return guide.ttsTip.split(' ')[0];
    }
    return sym.toLowerCase();
  });
  for (const item of EXTRA_SCHWA_PATTERNS) {
    clean = clean.replace(item.wrong, item.suggestion);
  }
  return clean;
}

export function validateLessonAccuracy(
  lines: NgoziLessonLine[],
  hasTeacherPhoto: boolean
): NgoziAccuracyIssue[] {
  const issues: NgoziAccuracyIssue[] = [];

  if (!hasTeacherPhoto) {
    issues.push({
      id: 'missing_teacher_photo',
      severity: 'warning',
      message:
        "No photo uploaded for Teacher Ngozi yet. Upload Teacher Ngozi's real photo to feature her in the Intro, Lesson & Outro (we never replace her with a generated person)."
    });
  }

  if (lines.length === 0) {
    issues.push({
      id: 'no_lines',
      severity: 'error',
      message: 'Lesson has no scenes or narration lines yet.'
    });
    return issues;
  }

  const hasIntro = lines.some(l => l.type === 'intro');
  const hasOutro = lines.some(l => l.type === 'outro');
  if (!hasIntro) {
    issues.push({
      id: 'missing_intro',
      severity: 'warning',
      message: `Add an Intro line so "${NGOZI_BRAND_NAME}" and tagline appear at the start.`
    });
  }
  if (!hasOutro) {
    issues.push({
      id: 'missing_outro',
      severity: 'warning',
      message: `Add an Outro line so "${NGOZI_BRAND_NAME}" and "${NGOZI_BRAND_TAGLINE}" close the lesson.`
    });
  }

  for (const line of lines) {
    // 1. Check empty narration
    if (!line.narrationText.trim()) {
      issues.push({
        id: `empty_${line.id}`,
        severity: 'error',
        lineId: line.id,
        message: `Scene ${line.sceneIndex} has empty narration text.`
      });
    }

    // 2. Check pure phonics schwa violations (e.g., "buh", "huh")
    for (const pat of EXTRA_SCHWA_PATTERNS) {
      if (pat.wrong.test(line.ttsInputText) || pat.wrong.test(line.narrationText)) {
        const fixedText = sanitizePurePhonicsTtsText(line.ttsInputText || line.narrationText);
        issues.push({
          id: `schwa_${line.id}_${pat.word}`,
          severity: 'warning',
          lineId: line.id,
          message: `Scene ${line.sceneIndex}: "${pat.word}" adds an extra vowel. Pure phonics sounds should be clipped (e.g. "${pat.suggestion}").`,
          autoFixLabel: 'Use Pure Sound Spelling',
          autoFixPatch: { ttsInputText: fixedText }
        });
        break;
      }
    }

    // 3. Check letter vs example word alignment
    if (line.targetLetter && line.exampleWord) {
      const letter = line.targetLetter.trim().toUpperCase().slice(0, 1);
      const firstChar = line.exampleWord.trim().toUpperCase().slice(0, 1);
      if (letter && firstChar && letter !== firstChar && letter !== 'X') {
        issues.push({
          id: `mismatch_${line.id}`,
          severity: 'error',
          lineId: line.id,
          message: `Scene ${line.sceneIndex}: Letter "${letter}" does not match example word "${line.exampleWord}" (starts with "${firstChar}").`
        });
      }
    }

    // 4. Check phonics slash notation (/h/)
    if (line.phonicsSound && !/^\/[^/]+\/$/.test(line.phonicsSound.trim())) {
      const normalized = `/${line.phonicsSound.replace(/\//g, '').trim()}/`;
      issues.push({
        id: `slash_${line.id}`,
        severity: 'warning',
        lineId: line.id,
        message: `Scene ${line.sceneIndex}: Show phonics sound in slash notation (${normalized}).`,
        autoFixLabel: `Format as ${normalized}`,
        autoFixPatch: { phonicsSound: normalized }
      });
    }

    // 5. Question lines must have >= 3s silent pause
    if (line.type === 'question' && line.pauseAfterSec < 3) {
      issues.push({
        id: `pause_${line.id}`,
        severity: 'warning',
        lineId: line.id,
        message: `Scene ${line.sceneIndex} is a question and should include a 3-second silent pause for children to answer.`,
        autoFixLabel: 'Add 3s Pause',
        autoFixPatch: { pauseAfterSec: 3 }
      });
    }

    // 6. Real voice measurement honesty check
    if (line.realDurationSec === null || line.realDurationSec <= 0) {
      issues.push({
        id: `no_audio_${line.id}`,
        severity: 'warning',
        lineId: line.id,
        message: `Scene ${line.sceneIndex} does not have a measured Gemini TTS or uploaded audio clip yet.`
      });
    }
  }

  return issues;
}

export function computeRealTimeline(lines: NgoziLessonLine[]): NgoziComputedTimeline {
  let cursor = 0;
  let measuredCount = 0;
  const segments: NgoziTimelineSegment[] = [];

  lines.forEach((line, index) => {
    const isRealAudio = typeof line.realDurationSec === 'number' && line.realDurationSec > 0;
    if (isRealAudio) measuredCount += 1;

    // For timeline preview scrubbing before TTS is generated, fall back strictly to a flagged preview estimate,
    // while keeping isRealAudio = false and isAllAudioMeasured = false until real clips exist.
    const wordEstimate = Math.max(2.2, Number(((line.narrationText.split(/\s+/).filter(Boolean).length / 130) * 60).toFixed(2)));
    const audioDurationSec = isRealAudio ? Number(line.realDurationSec) : wordEstimate;

    const startSec = Number(cursor.toFixed(3));
    const audioEndSec = Number((startSec + audioDurationSec).toFixed(3));
    const pauseSec = Math.max(0, Number(line.pauseAfterSec || 0));
    const pauseEndSec = Number((audioEndSec + pauseSec).toFixed(3));
    const revealSec = line.type === 'question' && line.revealTextAfterPause ? 1.15 : 0;
    const endSec = Number((pauseEndSec + revealSec).toFixed(3));

    segments.push({
      lineId: line.id,
      index,
      line,
      startSec,
      audioDurationSec,
      audioEndSec,
      pauseSec,
      pauseEndSec,
      revealSec,
      endSec,
      isRealAudio
    });

    cursor = endSec;
  });

  return {
    segments,
    totalDurationSec: Number(cursor.toFixed(3)),
    measuredCount,
    totalLines: lines.length,
    isAllAudioMeasured: lines.length > 0 && measuredCount === lines.length
  };
}

export function inferAnimationThemeFromText(text: string): NgoziAnimationTheme {
  const t = text.toLowerCase();
  if (/\b(space|planet|planets|moon|mars|earth|rocket|astronaut|galaxy|solar system|orbit)\b/.test(t)) {
    return 'space_galaxy';
  }
  if (/\b(ocean|sea|whale|fish|dolphin|water|swim|coral|shark|crab)\b/.test(t)) {
    return 'ocean_adventure';
  }
  if (/\b(color|colors|colour|colours|rainbow|red|blue|yellow|green|purple|orange|paint)\b/.test(t)) {
    return 'rainbow_colors';
  }
  if (/\b(shape|shapes|circle|square|triangle|rectangle|oval|diamond|pyramid|cube)\b/.test(t)) {
    return 'shapes_world';
  }
  if (/\b(count|counting|number|numbers|1 to 5|1 to 10|add|plus|math|one|two|three|four|five)\b/.test(t)) {
    return 'counting_garden';
  }
  if (/\b(animal|animals|farm|safari|lion|elephant|giraffe|zebra|cow|dog|cat|duck|frog|bird|jungle)\b/.test(t)) {
    return 'animal_safari';
  }
  return 'phonics_classroom';
}

function defaultMotionForTheme(theme: NgoziAnimationTheme, type: NgoziLineType, idx: number): NgoziMotionPreset {
  if (type === 'outro') return 'confetti_burst';
  if (type === 'intro') return '3d_flip_pop';
  if (theme === 'space_galaxy') return 'orbit_float';
  if (theme === 'ocean_adventure') return 'wave_sway';
  if (theme === 'rainbow_colors') return 'rainbow_arc';
  if (theme === 'counting_garden') return idx % 2 === 0 ? 'elastic_drop' : '3d_flip_pop';
  if (theme === 'shapes_world') return '3d_flip_pop';
  if (theme === 'animal_safari') return 'elastic_drop';
  return idx % 2 === 0 ? '3d_flip_pop' : 'spotlight_zoom';
}

export function inferVisualPropFromText(text: string, fallbackWord?: string): string {
  const combined = `${text} ${fallbackWord || ''}`.toLowerCase();
  const knownProps = [
    'rocket', 'planet', 'rainbow', 'circle', 'square', 'triangle', 'heart', 'star',
    'whale', 'fish', 'lion', 'frog', 'duck', 'cat', 'dog', 'butterfly', 'flower',
    'hat', 'house', 'ball', 'sun', 'moon', 'apple', 'tree', 'book', 'cloud',
    'red', 'blue', 'yellow', 'green', 'orange', 'purple'
  ];
  for (const prop of knownProps) {
    if (combined.includes(prop)) return prop;
  }
  const numMatch = combined.match(/\b([1-9]|10)\b/);
  if (numMatch) return numMatch[1];
  return (fallbackWord || 'star').toLowerCase();
}

export function parseScriptLocally(rawScript: string, topicHint?: string): NgoziLessonLine[] {
  const rawLines = rawScript
    .split(/\n+/)
    .map(s => s.trim())
    .filter(Boolean);

  if (rawLines.length === 0) return [];
  const theme = inferAnimationThemeFromText(`${topicHint || ''} ${rawScript}`);

  return rawLines.map((text, idx) => {
    const lower = text.toLowerCase();
    const isQuestion = text.includes('?') || lower.includes('your turn') || lower.includes('what sound') || lower.includes('can you');
    const isIntro = idx === 0 && (lower.includes('welcome') || lower.includes('hello') || lower.includes('ngozi'));
    const isOutro = idx === rawLines.length - 1 && (lower.includes('bye') || lower.includes('grow') || lower.includes('great job'));

    const letterMatch = text.match(/\bletter\s+([A-Z])\b/i) || text.match(/\b([A-Z])\s+is\s+for\s+([A-Za-z]+)\b/);
    const soundMatch = text.match(/\/([a-z]{1,2})\//i);
    const forWordMatch = text.match(/\bis\s+for\s+([A-Za-z]+)/i);
    const numMatch = text.match(/\b(1|2|3|4|5|6|7|8|9|10)\b/);

    const targetLetter = letterMatch?.[1]?.toUpperCase() || soundMatch?.[1]?.toUpperCase().slice(0, 1);
    const guide = targetLetter ? PURE_PHONICS_GUIDE[targetLetter] : undefined;
    const exampleWord = forWordMatch?.[1] || letterMatch?.[2] || guide?.example;
    const phonicsSound = soundMatch ? `/${soundMatch[1].toLowerCase()}/` : guide?.sound;

    const type: NgoziLineType = isIntro
      ? 'intro'
      : isOutro
      ? 'outro'
      : isQuestion
      ? 'question'
      : targetLetter
      ? 'letter_sound'
      : 'practice';

    const visualProp = inferVisualPropFromText(text, exampleWord);

    return {
      id: `line_${Date.now()}_${idx}`,
      sceneIndex: idx + 1,
      type,
      narrationText: text,
      ttsInputText: sanitizePurePhonicsTtsText(text),
      targetLetter,
      phonicsSound,
      exampleWord,
      displayBadge: numMatch ? numMatch[1] : undefined,
      highlightFirstLetter: Boolean(exampleWord && targetLetter),
      sfx: isQuestion ? 'pop' : isIntro || isOutro ? 'sparkle' : 'whoosh',
      pauseAfterSec: isQuestion ? 3 : 0,
      revealTextAfterPause:
        isQuestion && phonicsSound && exampleWord
          ? `${phonicsSound} for ${exampleWord}!`
          : isQuestion
          ? 'Awesome Answer!'
          : undefined,
      cameraMove: isIntro || isOutro ? 'zoom-in' : idx % 2 === 0 ? 'bounce' : 'pan-right',
      animationTheme: theme,
      motionPreset: defaultMotionForTheme(theme, type, idx),
      visualProp,
      realDurationSec: null,
      audioSource: 'none'
    };
  });
}

function normalizeParsedLines(
  parsed: any[],
  themeFallback: NgoziAnimationTheme
): NgoziLessonLine[] {
  const validThemes: NgoziAnimationTheme[] = [
    'phonics_classroom',
    'counting_garden',
    'space_galaxy',
    'animal_safari',
    'rainbow_colors',
    'shapes_world',
    'ocean_adventure'
  ];
  const validMotions: NgoziMotionPreset[] = [
    '3d_flip_pop',
    'orbit_float',
    'elastic_drop',
    'rainbow_arc',
    'confetti_burst',
    'spotlight_zoom',
    'wave_sway'
  ];

  return parsed.map((item: any, idx: number) => {
    const type: NgoziLineType = ['intro', 'letter_sound', 'word_blend', 'question', 'practice', 'outro'].includes(item.type)
      ? item.type
      : 'practice';
    const narrationText = String(item.narrationText || '').trim();
    const ttsInputText = sanitizePurePhonicsTtsText(String(item.ttsInputText || narrationText).trim());
    const animationTheme: NgoziAnimationTheme = validThemes.includes(item.animationTheme)
      ? item.animationTheme
      : themeFallback;
    const motionPreset: NgoziMotionPreset = validMotions.includes(item.motionPreset)
      ? item.motionPreset
      : defaultMotionForTheme(animationTheme, type, idx);

    return {
      id: `line_${Date.now()}_${idx}`,
      sceneIndex: idx + 1,
      type,
      narrationText,
      ttsInputText,
      targetLetter: item.targetLetter ? String(item.targetLetter).toUpperCase().slice(0, 1) : undefined,
      phonicsSound: item.phonicsSound ? `/${String(item.phonicsSound).replace(/\//g, '').trim()}/` : undefined,
      exampleWord: item.exampleWord ? String(item.exampleWord).trim() : undefined,
      displayBadge: item.displayBadge ? String(item.displayBadge).trim().slice(0, 12) : undefined,
      highlightFirstLetter: Boolean(item.highlightFirstLetter ?? Boolean(item.exampleWord && item.targetLetter)),
      sfx: ['none', 'pop', 'sparkle', 'whoosh', 'ding'].includes(item.sfx)
        ? item.sfx
        : type === 'question'
        ? 'pop'
        : type === 'intro' || type === 'outro'
        ? 'sparkle'
        : 'whoosh',
      pauseAfterSec:
        type === 'question'
          ? Math.max(3, Number(item.pauseAfterSec || 3))
          : Math.max(0, Number(item.pauseAfterSec || 0)),
      revealTextAfterPause: item.revealTextAfterPause ? String(item.revealTextAfterPause) : undefined,
      cameraMove: ['zoom-in', 'pan-left', 'pan-right', 'bounce', 'steady'].includes(item.cameraMove)
        ? item.cameraMove
        : 'zoom-in',
      animationTheme,
      motionPreset,
      visualProp: item.visualProp ? String(item.visualProp).toLowerCase() : inferVisualPropFromText(narrationText, item.exampleWord),
      realDurationSec: null,
      audioSource: 'none'
    };
  });
}

export async function splitScriptWithGemini(
  rawScript: string,
  topicHint?: string
): Promise<NgoziLessonLine[]> {
  const inferredTheme = inferAnimationThemeFromText(`${topicHint || ''} ${rawScript}`);
  const prompt = `You are an expert children's educational video director and phonics curriculum designer for "${NGOZI_BRAND_NAME}" (Tagline: "${NGOZI_BRAND_TAGLINE}", ages 4-7).
Split the following lesson script (or expand a short topic into a lively 5-7 scene lesson script) into structured animated scenes with topic-tailored 3D motion & visuals.

Rules:
1. Scene 1 MUST be "intro" welcoming children to "${NGOZI_BRAND_NAME}".
2. Last scene MUST be "outro" with "${NGOZI_BRAND_NAME}" and tagline "${NGOZI_BRAND_TAGLINE}".
3. Include interactive scenes ("letter_sound", "word_blend", "practice") and at least one "question" scene asking children to answer aloud.
4. Every "question" scene MUST set pauseAfterSec: 3 and provide revealTextAfterPause (e.g. "/h/ for Hat!" or "3 Apples! Great job!").
5. Pure phonics: format letter sounds on screen as "/x/" (e.g. "/h/", "/b/", "/m/"). In "ttsInputText", NEVER write "buh", "huh", "suh", "duh"—write crisp phonetic hints like "hhh", "b", "mmm", "sss" so TTS has zero extra vowel.
6. Choose the matching "animationTheme" for the lesson topic: "phonics_classroom" | "counting_garden" | "space_galaxy" | "animal_safari" | "rainbow_colors" | "shapes_world" | "ocean_adventure".
7. Give each scene a varied, exciting "motionPreset": "3d_flip_pop" | "orbit_float" | "elastic_drop" | "rainbow_arc" | "confetti_burst" | "spotlight_zoom" | "wave_sway", plus a matching "visualProp" keyword (e.g. "hat", "rocket", "planet", "rainbow", "triangle", "circle", "square", "lion", "fish", "whale", "apple", "ball", "sun", "moon", "1", "2", "3", "star", "red", "blue").
8. Keep words warm, joyful, and simple for children 4-7.

Return ONLY a valid JSON array of objects with keys:
type ("intro"|"letter_sound"|"word_blend"|"question"|"practice"|"outro"),
narrationText, ttsInputText, targetLetter (optional single letter), phonicsSound (optional "/x/"), exampleWord (optional single word), displayBadge (optional short visual badge like "3" or "RED" or "MARS" for non-letter topics), highlightFirstLetter (boolean), sfx ("none"|"pop"|"sparkle"|"whoosh"|"ding"), pauseAfterSec (3 for question else 0), revealTextAfterPause (optional), cameraMove ("zoom-in"|"pan-left"|"pan-right"|"bounce"|"steady"), animationTheme, motionPreset, visualProp.

Topic/Script:
${topicHint ? `Topic: ${topicHint}\n` : ''}${rawScript}`;

  try {
    const res = await fetch('/api/gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json'
        }
      })
    });
    const data = await res.json();
    if (!res.ok || !data.ok || !data.text) {
      return parseScriptLocally(rawScript, topicHint);
    }

    const cleaned = String(data.text)
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    const parsed = JSON.parse(cleaned);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return parseScriptLocally(rawScript, topicHint);
    }

    return normalizeParsedLines(parsed, inferredTheme);
  } catch {
    return parseScriptLocally(rawScript, topicHint);
  }
}

export async function generateLessonScriptWithGemini(topicInput?: string): Promise<{
  title: string;
  rawScript: string;
  animationTheme: NgoziAnimationTheme;
  lines: NgoziLessonLine[];
}> {
  const cleanTopic =
    (topicInput || '').trim() ||
    'Choose a fun, creative early-learning topic for ages 4–7 (such as Phonics, Counting 1 to 5, Rainbow Colors, Space Planets, Ocean Animals, or 2D Shapes)';

  const inferredTheme = inferAnimationThemeFromText(cleanTopic);

  const prompt = `You are Teacher Ngozi's creative children's curriculum writer & 3D motion director for "${NGOZI_BRAND_NAME}" (Tagline: "${NGOZI_BRAND_TAGLINE}", audience ages 4–7).
The user does NOT have a script yet! Write a complete, original, warm, lively 5-to-6 scene children's lesson script from scratch based on this request/topic, and choose a matching animation theme and varied per-scene 3D motion presets.

Topic Request: "${cleanTopic}"

Rules:
1. Scene 1 MUST be type "intro" welcoming kids to "${NGOZI_BRAND_NAME}".
2. Last scene MUST be type "outro" closing with "${NGOZI_BRAND_NAME}" and "${NGOZI_BRAND_TAGLINE}".
3. Include at least 1 interactive "question" scene with pauseAfterSec: 3 and revealTextAfterPause so children have 3 silent seconds to shout out the answer!
4. If the topic involves letters/phonics, use pure phonics display "/x/" and crisp phonetic "ttsInputText" (never "buh", "huh", "suh"), and ensure targetLetter matches the first letter of exampleWord.
5. Pick ONE matching "animationTheme": "phonics_classroom" | "counting_garden" | "space_galaxy" | "animal_safari" | "rainbow_colors" | "shapes_world" | "ocean_adventure".
6. Pick distinct "motionPreset" ("3d_flip_pop" | "orbit_float" | "elastic_drop" | "rainbow_arc" | "confetti_burst" | "spotlight_zoom" | "wave_sway") and matching "visualProp" per scene so the visuals change dynamically to match the topic!

Return ONLY valid JSON object with:
{
  "title": "Short lively lesson title",
  "animationTheme": "...",
  "rawScript": "Line 1\\nLine 2\\n...",
  "scenes": [
    {
      "type": "intro" | "letter_sound" | "word_blend" | "question" | "practice" | "outro",
      "narrationText": "...",
      "ttsInputText": "...",
      "targetLetter": "optional single uppercase letter",
      "phonicsSound": "optional /x/",
      "exampleWord": "optional single word",
      "displayBadge": "optional short badge e.g. '3' or 'RED' or 'MARS'",
      "highlightFirstLetter": true,
      "sfx": "sparkle" | "pop" | "whoosh" | "ding",
      "pauseAfterSec": 0,
      "revealTextAfterPause": "optional reveal",
      "cameraMove": "zoom-in" | "bounce" | "pan-right" | "pan-left",
      "motionPreset": "...",
      "visualProp": "..."
    }
  ]
}`;

  try {
    const res = await fetch('/api/gemini/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemini-4-hydrogen',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json'
        }
      })
    });
    const data = await res.json();
    if (res.ok && data.ok && data.text) {
      const cleaned = String(data.text)
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      const validTheme: NgoziAnimationTheme = NGOZI_ANIMATION_THEMES.some(t => t.id === parsed?.animationTheme)
        ? parsed.animationTheme
        : inferredTheme;
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        const lines = normalizeParsedLines(parsed.scenes, validTheme);
        const rawScript =
          typeof parsed.rawScript === 'string' && parsed.rawScript.trim()
            ? parsed.rawScript.trim()
            : lines.map(l => l.narrationText).join('\n');
        return {
          title: String(parsed.title || cleanTopic).slice(0, 70),
          rawScript,
          animationTheme: validTheme,
          lines
        };
      }
    }
  } catch {}

  // Deterministic fallback if offline
  const starter = STARTER_LESSONS[0];
  const fallbackScript = `Hello little learners! Welcome to ${NGOZI_BRAND_NAME}!
Today our adventure is all about ${cleanTopic}!
Let's look closely and say it together with Teacher Ngozi!
Your turn! Can you tell Teacher Ngozi what we just learned about ${cleanTopic}?
Amazing job! Remember: ${NGOZI_BRAND_TAGLINE}!`;
  const lines = parseScriptLocally(fallbackScript, cleanTopic);
  return {
    title: cleanTopic.slice(0, 60) || starter.title,
    rawScript: fallbackScript,
    animationTheme: inferredTheme,
    lines
  };
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const clean = base64.includes(',') ? base64.split(',')[1] : base64;
  const binary = atob(clean);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function decodeAudioBase64ToBuffer(
  base64: string,
  audioCtx?: AudioContext
): Promise<AudioBuffer> {
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  const ctx = audioCtx || new Ctx();
  const shouldClose = !audioCtx;
  try {
    const ab = base64ToArrayBuffer(base64);
    const decoded = await ctx.decodeAudioData(ab.slice(0));
    return decoded;
  } finally {
    if (shouldClose) {
      ctx.close().catch(() => {});
    }
  }
}

export async function synthesizeNgoziLineVoice(
  line: NgoziLessonLine,
  voiceName: string,
  speechStyle: string
): Promise<{
  ok: true;
  audioBase64: string;
  audioBuffer: AudioBuffer;
  realDurationSec: number;
  voiceUsed: string;
} | {
  ok: false;
  error: string;
}> {
  const spokenText = (line.ttsInputText || line.narrationText || '').trim();
  if (!spokenText) {
    return { ok: false, error: 'Narration text is empty.' };
  }

  try {
    const res = await fetch('/api/audio/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: spokenText,
        voice: voiceName,
        speed: 1.0,
        speechStyle
      })
    });
    const data = await res.json();
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error || 'Gemini TTS service returned an error.'
      };
    }

    // Honesty rule: if Gemini TTS is unavailable and server fell back to browser-speech with empty audio, fail transparently
    if (data.audio_format !== 'wav' || !data.audio_base64) {
      return {
        ok: false,
        error: data.tts_error
          ? `Gemini TTS error: ${data.tts_error} (You can also upload a WAV/MP3 clip for this line.)`
          : 'Gemini TTS did not return a WAV audio clip (ensure GEMINI_API_KEY is connected and supports gemini-3.8-flash-lite-tts). Upload a recorded WAV/MP3 clip for this line or connect Gemini TTS.'
      };
    }

    const audioBuffer = await decodeAudioBase64ToBuffer(data.audio_base64);
    const realDurationSec = Number(audioBuffer.duration.toFixed(3));
    if (!Number.isFinite(realDurationSec) || realDurationSec <= 0) {
      return { ok: false, error: 'Decoded audio clip had zero duration.' };
    }

    return {
      ok: true,
      audioBase64: data.audio_base64,
      audioBuffer,
      realDurationSec,
      voiceUsed: data.voice || voiceName
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'Failed to synthesize voice clip with Gemini TTS.'
    };
  }
}

// ============================================================================
// INDEXEDDB PERSISTENCE FOR PHOTO, AUDIO CLIPS & PROJECT STATE
// ============================================================================
const DB_NAME = 'vixora_teacher_ngozi_lab_db';
const DB_VERSION = 1;
const STORE_NAME = 'ngozi_state';

function openNgoziDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveNgoziWorkspaceState(key: string, value: any): Promise<void> {
  try {
    const db = await openNgoziDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB save warning:', err);
  }
}

export async function loadNgoziWorkspaceState<T = any>(key: string): Promise<T | null> {
  try {
    const db = await openNgoziDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}
