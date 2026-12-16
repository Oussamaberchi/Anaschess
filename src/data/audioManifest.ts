import type { PieceSymbol } from 'chess.js';

export type AudioCategory = 'instruction' | 'feedback';

export type AudioKey =
  // ==================== Drill Instructions (22 keys) ====================
  | 'rook_reach'
  | 'rook_path'
  | 'bishop_diag'
  | 'queen_move'
  | 'king_safe'
  | 'pawn_advance'
  | 'pawn_capture'
  | 'pawn_promote'
  | 'knight_jump'
  | 'capture_free'
  | 'capture_best'
  | 'safe_attack'
  | 'escape_danger'
  | 'defend_piece'
  | 'give_check'
  | 'escape_check'
  | 'block_check'
  | 'capture_checker'
  | 'castling'
  | 'mate_in_1'
  | 'avoid_stalemate'
  | 'tactic_fork_pin'
  // ==================== Encouragements & Feedback (12 keys) ====================
  | 'praise_1'
  | 'praise_2'
  | 'praise_3'
  | 'praise_4'
  | 'step_good'
  | 'retry_suboptimal'
  | 'retry_better'
  | 'retry_danger'
  | 'retry_stalemate'
  | 'hint_prompt'
  | 'lesson_complete'
  | 'rank_complete';

export interface AudioManifestEntry {
  key: AudioKey;
  category: AudioCategory;
  /** Fully vocalized Arabic (with Tashkeel/diacritics) for crystal-clear TTS pronunciation */
  textArVocalized: string;
  /** Suggested vocal tone direction for batch TTS generation */
  toneHint: string;
}

export const AUDIO_MANIFEST: Record<AudioKey, AudioManifestEntry> = {
  // ==================== DRILL INSTRUCTIONS (22) ====================
  rook_reach: {
    key: 'rook_reach',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْقَلْعَةَ فِي خَطٍّ مُسْتَقِيمٍ إِلَى الْمُرَبَّعِ الْمُضِيء!',
    toneHint: 'Warm, encouraging Arabic children’s teacher, clear and upbeat',
  },
  rook_path: {
    key: 'rook_path',
    category: 'instruction',
    textArVocalized: 'ابْحَثْ عَنْ طَرِيقٍ مَفْتُوحٍ لِلْقَلْعَةِ وَصِلْ إِلَى الْهَدَف!',
    toneHint: 'Warm, encouraging Arabic children’s teacher, curious and friendly',
  },
  bishop_diag: {
    key: 'bishop_diag',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْفِيلَ مَائِلًا عَلَى نَفْسِ لَوْنِ الْمُرَبَّع!',
    toneHint: 'Warm, encouraging Arabic children’s teacher, clear and gentle',
  },
  queen_move: {
    key: 'queen_move',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْوَزِيرَ مُسْتَقِيمًا أَوْ مَائِلًا إِلَى الْهَدَف!',
    toneHint: 'Warm, encouraging Arabic children’s teacher, cheerful',
  },
  king_safe: {
    key: 'king_safe',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْمَلِكَ خُطْوَةً وَاحِدَةً إِلَى مُرَبَّعٍ آمِنٍ بَعِيدًا عَنِ الْخَطَر!',
    toneHint: 'Calm, protective Arabic children’s teacher',
  },
  pawn_advance: {
    key: 'pawn_advance',
    category: 'instruction',
    textArVocalized: 'قَدِّمِ الْبَيْدَقَ إِلَى الْأَمَامِ نَحْوَ الْهَدَف!',
    toneHint: 'Cheerful, playful Arabic children’s teacher',
  },
  pawn_capture: {
    key: 'pawn_capture',
    category: 'instruction',
    textArVocalized: 'الْتَقِطِ الْقِطْعَةَ السَّوْدَاءَ بِالْبَيْدَقِ مَائِلًا!',
    toneHint: 'Clear, enthusiastic Arabic children’s teacher',
  },
  pawn_promote: {
    key: 'pawn_promote',
    category: 'instruction',
    textArVocalized: 'أَوْصِلِ الْبَيْدَقَ إِلَى الصَّفِّ الْأَخِيرِ لِتَرْقِيَتِهِ!',
    toneHint: 'Excited, joyful Arabic children’s teacher',
  },
  knight_jump: {
    key: 'knight_jump',
    category: 'instruction',
    textArVocalized: 'اقْفِزْ بِالْحِصَانِ عَلَى شَكْلِ حَرْفِ إِلْ إِلَى الْهَدَف!',
    toneHint: 'Playful, energetic Arabic children’s teacher',
  },
  capture_free: {
    key: 'capture_free',
    category: 'instruction',
    textArVocalized: 'الْتَقِطِ الْقِطْعَةَ السَّوْدَاءَ غَيْرَ الْمَحْمِيَّةِ بِأَمَان!',
    toneHint: 'Clear, encouraging Arabic children’s teacher',
  },
  capture_best: {
    key: 'capture_best',
    category: 'instruction',
    textArVocalized: 'ابْحَثْ عَنِ الْقِطْعَةِ الْأَثْمَنِ وَالْتَقِطْهَا بِأَمَان!',
    toneHint: 'Warm, guiding Arabic children’s teacher',
  },
  safe_attack: {
    key: 'safe_attack',
    category: 'instruction',
    textArVocalized: 'تَجَنَّبِ الْقِطْعَةَ الْمَحْمِيَّةَ وَالْتَقِطِ الْقِطْعَةَ الْآمِنَة!',
    toneHint: 'Gentle, attentive Arabic children’s teacher',
  },
  escape_danger: {
    key: 'escape_danger',
    category: 'instruction',
    textArVocalized: 'قِطْعَتُكَ فِي خَطَر! اهْرُبْ بِهَا إِلَى مُرَبَّعٍ آمِن!',
    toneHint: 'Alert yet reassuring Arabic children’s teacher',
  },
  defend_piece: {
    key: 'defend_piece',
    category: 'instruction',
    textArVocalized: 'احْمِ قِطْعَتَكَ الْمُهَدَّدَةَ بِقِطْعَةٍ صَدِيقَةٍ أَوِ الْتَقِطِ الْمُهَاجِم!',
    toneHint: 'Supportive, clear Arabic children’s teacher',
  },
  give_check: {
    key: 'give_check',
    category: 'instruction',
    textArVocalized: 'أَعْطِ كِشًّا آمِنًا لِلْمَلِكِ الْأَسْوَد!',
    toneHint: 'Enthusiastic, crisp Arabic children’s teacher',
  },
  escape_check: {
    key: 'escape_check',
    category: 'instruction',
    textArVocalized: 'مَلِكُكَ فِي كِشّ! اهْرُبْ بِهِ إِلَى مُرَبَّعٍ آمِن!',
    toneHint: 'Alert, friendly Arabic children’s teacher',
  },
  block_check: {
    key: 'block_check',
    category: 'instruction',
    textArVocalized: 'ضَعْ قِطْعَةً صَدِيقَةً كَدِرْعٍ بَيْنَ الْمُهَاجِمِ وَمَلِكِك!',
    toneHint: 'Clear, heroic Arabic children’s teacher',
  },
  capture_checker: {
    key: 'capture_checker',
    category: 'instruction',
    textArVocalized: 'الْتَقِطِ الْقِطْعَةَ الَّتِي تُهَدِّدُ مَلِكَكَ فَوْرًا!',
    toneHint: 'Confident, encouraging Arabic children’s teacher',
  },
  castling: {
    key: 'castling',
    category: 'instruction',
    textArVocalized: 'احْمِ مَلِكَكَ بِالتَّبْيِيتِ الْآمِنِ خَلْفَ الْبَيَادِق!',
    toneHint: 'Warm, reassuring Arabic children’s teacher',
  },
  mate_in_1: {
    key: 'mate_in_1',
    category: 'instruction',
    textArVocalized: 'أَنْهِ الْمُبَارَاةَ بِكِشّ مَات فِي نَقْلَةٍ وَاحِدَة!',
    toneHint: 'Exciting, celebratory Arabic children’s teacher',
  },
  avoid_stalemate: {
    key: 'avoid_stalemate',
    category: 'instruction',
    textArVocalized: 'نَفِّذْ كِشّ مَات وَاحْذَرْ مِنْ فَخِّ التَّعَادُل!',
    toneHint: 'Playfully cautious, encouraging Arabic children’s teacher',
  },
  tactic_fork_pin: {
    key: 'tactic_fork_pin',
    category: 'instruction',
    textArVocalized: 'ابْحَثْ عَنِ النَّقْلَةِ التَّكْتِيكِيَّةِ الذَّكِيَّةِ لِتَرْبَحَ قِطْعَة!',
    toneHint: 'Smart, inspiring Arabic children’s teacher',
  },

  // ==================== ENCOURAGEMENTS & FEEDBACK (12) ====================
  praise_1: {
    key: 'praise_1',
    category: 'feedback',
    textArVocalized: 'أَحْسَنْتَ يَا بَطَل!',
    toneHint: 'Warm, proud praise for a 5-year-old child',
  },
  praise_2: {
    key: 'praise_2',
    category: 'feedback',
    textArVocalized: 'مُمْتَاز!',
    toneHint: 'Crisp, cheerful praise for a 5-year-old child',
  },
  praise_3: {
    key: 'praise_3',
    category: 'feedback',
    textArVocalized: 'رَائِعٌ جِدًّا!',
    toneHint: 'Bright, joyful praise for a 5-year-old child',
  },
  praise_4: {
    key: 'praise_4',
    category: 'feedback',
    textArVocalized: 'ذَكِيٌّ جِدًّا!',
    toneHint: 'Warm, impressed praise for a 5-year-old child',
  },
  step_good: {
    key: 'step_good',
    category: 'feedback',
    textArVocalized: 'خُطْوَةٌ مُمْتَازَة! أَكْمِلِ الْآن.',
    toneHint: 'Encouraging mid-puzzle praise, calm and motivating',
  },
  retry_suboptimal: {
    key: 'retry_suboptimal',
    category: 'feedback',
    textArVocalized: 'حَرَكَةٌ صَحِيحَة، لَكِنْ هُنَاكَ قِطْعَةٌ أَثْمَنُ وَآمَن!',
    toneHint: 'Gentle, kind coaching feedback — never harsh',
  },
  retry_better: {
    key: 'retry_better',
    category: 'feedback',
    textArVocalized: 'حَرَكَةٌ صَحِيحَة، لَكِنْ هُنَاكَ نَقْلَةٌ أَفْضَل! جَرِّبْ مَرَّةً أُخْرَى.',
    toneHint: 'Gentle, patient coaching feedback — encouraging retry',
  },
  retry_danger: {
    key: 'retry_danger',
    category: 'feedback',
    textArVocalized: 'انْتَبِه! هَذَا الْمُرَبَّعُ خَطِر.',
    toneHint: 'Soft, caring warning for a young child',
  },
  retry_stalemate: {
    key: 'retry_stalemate',
    category: 'feedback',
    textArVocalized: 'تَوَقَّف! هَذَا تَعَادُل، ابْحَثْ عَنْ كِشّ مَات!',
    toneHint: 'Friendly, helpful coaching nudge',
  },
  hint_prompt: {
    key: 'hint_prompt',
    category: 'feedback',
    textArVocalized: 'انْظُرْ إِلَى الْمُرَبَّعِ الْمُضِيءِ لِتَجِدَ النَّقْلَةَ الصَّحِيحَة!',
    toneHint: 'Gentle, helpful Arabic children’s teacher',
  },
  lesson_complete: {
    key: 'lesson_complete',
    category: 'feedback',
    textArVocalized: 'أَحْسَنْتَ يَا بَطَل! أَتْمَمْتَ الدَّرْسَ بِنَجَاح!',
    toneHint: 'Joyful, celebratory Arabic children’s teacher',
  },
  rank_complete: {
    key: 'rank_complete',
    category: 'feedback',
    textArVocalized: 'مَبْرُوك! أَنْهَيْتَ الرُّتْبَةَ بِنَجَاح!',
    toneHint: 'Grand, joyful celebration for completing an entire rank',
  },
};

export const ALL_AUDIO_ENTRIES: AudioManifestEntry[] = Object.values(AUDIO_MANIFEST);

export const PRAISE_AUDIO_KEYS: AudioKey[] = ['praise_1', 'praise_2', 'praise_3', 'praise_4'];

export function getPieceInstructionAudioKey(piece: PieceSymbol): AudioKey {
  switch (piece) {
    case 'r':
      return 'rook_reach';
    case 'b':
      return 'bishop_diag';
    case 'q':
      return 'queen_move';
    case 'k':
      return 'king_safe';
    case 'p':
      return 'pawn_advance';
    case 'n':
      return 'knight_jump';
  }
}

export function getPraiseAudioKey(index: number): AudioKey {
  return PRAISE_AUDIO_KEYS[Math.abs(index) % PRAISE_AUDIO_KEYS.length];
}
