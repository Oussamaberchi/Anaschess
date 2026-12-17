import type { PieceSymbol } from 'chess.js';

export type AudioCategory =
  | 'instruction'
  | 'feedback'
  | 'demo'
  | 'minigame'
  | 'victory'
  | 'boss'
  | 'story';

export type AudioKey =
  // ==================== Drill Instructions (27 keys) ====================
  | 'rook_reach'
  | 'rook_path'
  | 'rook_blocked_path'
  | 'bishop_diag'
  | 'bishop_same_color'
  | 'queen_move'
  | 'king_safe'
  | 'pawn_advance'
  | 'pawn_double_step'
  | 'pawn_capture'
  | 'pawn_promote'
  | 'knight_jump'
  | 'knight_jump_over'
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
  | 'tactic_pin_skewer'
  // ==================== Encouragements & Feedback (17 keys) ====================
  | 'praise_1'
  | 'praise_2'
  | 'praise_3'
  | 'praise_4'
  | 'praise_5'
  | 'praise_6'
  | 'praise_7'
  | 'praise_8'
  | 'step_good'
  | 'retry_suboptimal'
  | 'retry_better'
  | 'retry_danger'
  | 'retry_stalemate'
  | 'boss_heart_lost'
  | 'hint_prompt'
  | 'lesson_complete'
  | 'rank_complete'
  // ==================== Lesson Intro Demos (30 keys: Ranks 1–5) ====================
  | 'demo_r1_l1'
  | 'demo_r1_l2'
  | 'demo_r1_l3'
  | 'demo_r1_l4'
  | 'demo_r1_l5'
  | 'demo_r1_l6'
  | 'demo_r2_l1'
  | 'demo_r2_l2'
  | 'demo_r2_l3'
  | 'demo_r2_l4'
  | 'demo_r2_l5'
  | 'demo_r2_l6'
  | 'demo_r3_l1'
  | 'demo_r3_l2'
  | 'demo_r3_l3'
  | 'demo_r3_l4'
  | 'demo_r3_l5'
  | 'demo_r3_l6'
  | 'demo_r4_l1'
  | 'demo_r4_l2'
  | 'demo_r4_l3'
  | 'demo_r4_l4'
  | 'demo_r4_l5'
  | 'demo_r4_l6'
  | 'demo_r5_l1'
  | 'demo_r5_l2'
  | 'demo_r5_l3'
  | 'demo_r5_l4'
  | 'demo_r5_l5'
  | 'demo_r5_l6'
  // ==================== Mini-Game Intros (6 keys) ====================
  | 'minigame_pawn_wars'
  | 'minigame_hungry_knight'
  | 'minigame_capture_all'
  | 'minigame_friendly_bot'
  | 'minigame_scale_intro'
  | 'minigame_safe_intro'
  // ==================== Logic & Math Mini-Game Feedback (5 keys) ====================
  | 'scale_heavier_win'
  | 'scale_equal_win'
  | 'scale_retry'
  | 'safe_square_good'
  | 'safe_square_danger'
  // ==================== Rank Victory Celebrations (6 keys) ====================
  | 'rank_victory_1'
  | 'rank_victory_2'
  | 'rank_victory_3'
  | 'rank_victory_4'
  | 'rank_victory_5'
  | 'rank_victory_6'
  // ==================== Boss Challenge Intros (6 keys) ====================
  | 'boss_intro_1'
  | 'boss_intro_2'
  | 'boss_intro_3'
  | 'boss_intro_4'
  | 'boss_intro_5'
  | 'boss_intro_6'
  // ==================== Interactive Piece Stories (19 keys) ====================
  | 'story_rook_1'
  | 'story_rook_2'
  | 'story_rook_3'
  | 'story_bishop_1'
  | 'story_bishop_2'
  | 'story_bishop_3'
  | 'story_queen_1'
  | 'story_queen_2'
  | 'story_queen_3'
  | 'story_king_1'
  | 'story_king_2'
  | 'story_king_3'
  | 'story_pawn_1'
  | 'story_pawn_2'
  | 'story_pawn_3'
  | 'story_knight_1'
  | 'story_knight_2'
  | 'story_knight_3'
  | 'story_sticker_earned'
  // ==================== SRS Daily Review & Focused Skill Practice (3 keys) ====================
  | 'srs_review_intro'
  | 'srs_review_complete'
  | 'focused_session_intro'
  // ==================== Master Deduction Pack: Mix Mode & Bodyguard (6 keys) ====================
  | 'mix_mode_intro'
  | 'mix_neutral_prompt'
  | 'mix_complete'
  | 'minigame_bodyguard_intro'
  | 'bodyguard_success'
  | 'bodyguard_retry';

export interface AudioManifestEntry {
  key: AudioKey;
  category: AudioCategory;
  /**
   * 100% fully vocalized Arabic (complete internal Tashkeel, Shaddah, proper Hamzas)
   * using natural pausal Sukun (الوقف على ساكن), explicit "أَنَسْ" pronunciation,
   * and smooth 1-to-2 breath phrasing (max one internal pause) for lively Edge Neural TTS.
   */
  textArVocalized: string;
  /** Suggested vocal tone direction for batch TTS generation */
  toneHint: string;
}

export const AUDIO_MANIFEST: Record<AudioKey, AudioManifestEntry> = {
  // ==================== DRILL INSTRUCTIONS (27) ====================
  rook_reach: {
    key: 'rook_reach',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْقَلْعَةَ فِي خَطٍّ مُسْتَقِيمٍ إِلَى الْمُرَبَّعِ الْمُضِيءْ.',
    toneHint: 'Warm, encouraging Arabic children’s teacher, clear and upbeat',
  },
  rook_path: {
    key: 'rook_path',
    category: 'instruction',
    textArVocalized: 'ابْحَثْ عَنْ طَرِيقٍ مَفْتُوحٍ لِلْقَلْعَةِ لِتَصِلَ إِلَى الْهَدَفْ.',
    toneHint: 'Warm, encouraging Arabic children’s teacher, curious and friendly',
  },
  rook_blocked_path: {
    key: 'rook_blocked_path',
    category: 'instruction',
    textArVocalized: 'الْقَلْعَةُ لَا تَقْفِزُ فَوْقَ الْقِطَعْ، فَالْتَفَّ حَوْلَ الْحَاجِزِ بِخَطٍّ مُسْتَقِيمٍ إِلَى الْمُرَبَّعِ الْمُضِيءْ.',
    toneHint: 'Clear, guiding Arabic children’s teacher',
  },
  bishop_diag: {
    key: 'bishop_diag',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْفِيلَ بِشَكْلٍ مَائِلٍ عَلَى نَفْسِ لَوْنِ الْمُرَبَّعْ.',
    toneHint: 'Warm, encouraging Arabic children’s teacher, clear and gentle',
  },
  bishop_same_color: {
    key: 'bishop_same_color',
    category: 'instruction',
    textArVocalized: 'الْفِيلُ يَبْقَى دَائِماً عَلَى نَفْسِ لَوْنِ الْمُرَبَّعْ، فَانْطَلِقْ بِهِ مَائِلاً إِلَى الْمُرَبَّعِ الْمُضِيءْ.',
    toneHint: 'Warm, clear Arabic children’s teacher',
  },
  queen_move: {
    key: 'queen_move',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْوَزِيرَ فِي خَطٍّ مُسْتَقِيمٍ أَوْ مَائِلٍ إِلَى الْهَدَفْ.',
    toneHint: 'Warm, encouraging Arabic children’s teacher, cheerful',
  },
  king_safe: {
    key: 'king_safe',
    category: 'instruction',
    textArVocalized: 'حَرِّكِ الْمَلِكَ خُطْوَةً وَاحِدَةً إِلَى مُرَبَّعٍ آمِنٍ بَعِيداً عَنِ الْخَطَرْ.',
    toneHint: 'Calm, protective Arabic children’s teacher',
  },
  pawn_advance: {
    key: 'pawn_advance',
    category: 'instruction',
    textArVocalized: 'قَدِّمِ الْبَيْدَقَ إِلَى الْأَمَامِ نَحْوَ الْهَدَفْ.',
    toneHint: 'Cheerful, playful Arabic children’s teacher',
  },
  pawn_double_step: {
    key: 'pawn_double_step',
    category: 'instruction',
    textArVocalized: 'مِنْ صَفِّ الْبِدَايَةِ يَسْتَطِيعُ الْبَيْدَقُ الْقَفْزَ خُطْوَتَيْنِ لِلْأَمَامْ، فَأَوْصِلْهُ إِلَى الْمُرَبَّعِ الْمُضِيءْ.',
    toneHint: 'Playful, enthusiastic Arabic children’s teacher',
  },
  pawn_capture: {
    key: 'pawn_capture',
    category: 'instruction',
    textArVocalized: 'الْتَقِطِ الْقِطْعَةَ السَّوْدَاءَ بِالْبَيْدَقِ بِشَكْلٍ مَائِلْ.',
    toneHint: 'Clear, enthusiastic Arabic children’s teacher',
  },
  pawn_promote: {
    key: 'pawn_promote',
    category: 'instruction',
    textArVocalized: 'أَوْصِلِ الْبَيْدَقَ إِلَى الصَّفِّ الْأَخِيرِ لِتَحْصُلَ عَلَى تَرْقِيَةٍ رَائِعَة.',
    toneHint: 'Excited, joyful Arabic children’s teacher',
  },
  knight_jump: {
    key: 'knight_jump',
    category: 'instruction',
    textArVocalized: 'اقْفِزْ بِالْحِصَانِ عَلَى شَكْلِ حَرْفِ إِلْ إِلَى الْهَدَفْ.',
    toneHint: 'Playful, energetic Arabic children’s teacher',
  },
  knight_jump_over: {
    key: 'knight_jump_over',
    category: 'instruction',
    textArVocalized: 'الْحِصَانُ يَقْفِزُ فَوْقَ الْقِطَعِ بِسُهُولَة، فَاقْفِزْ فَوْقَ الْجِدَارِ عَلَى شَكْلِ حَرْفِ إِلْ.',
    toneHint: 'Excited, playful Arabic children’s teacher',
  },
  capture_free: {
    key: 'capture_free',
    category: 'instruction',
    textArVocalized: 'الْتَقِطِ الْقِطْعَةَ السَّوْدَاءَ غَيْرَ الْمَحْمِيَّةِ بِأَمَانْ.',
    toneHint: 'Clear, encouraging Arabic children’s teacher',
  },
  capture_best: {
    key: 'capture_best',
    category: 'instruction',
    textArVocalized: 'ابْحَثْ عَنِ الْقِطْعَةِ الْأَثْمَنِ وَالْتَقِطْهَا بِأَمَانْ.',
    toneHint: 'Warm, guiding Arabic children’s teacher',
  },
  safe_attack: {
    key: 'safe_attack',
    category: 'instruction',
    textArVocalized: 'تَجَنَّبِ الْقِطْعَةَ الْمَحْمِيَّةَ وَالْتَقِطِ الْقِطْعَةَ الْآمِنَة.',
    toneHint: 'Gentle, attentive Arabic children’s teacher',
  },
  escape_danger: {
    key: 'escape_danger',
    category: 'instruction',
    textArVocalized: 'قِطْعَتُكَ فِي خَطَرْ، اهْرُبْ بِهَا سَرِيعاً إِلَى مُرَبَّعٍ آمِنْ.',
    toneHint: 'Alert yet reassuring Arabic children’s teacher',
  },
  defend_piece: {
    key: 'defend_piece',
    category: 'instruction',
    textArVocalized: 'احْمِ قِطْعَتَكَ الْمُهَدَّدَةَ بِقِطْعَةٍ صَدِيقَةٍ أَوِ الْتَقِطِ الْمُهَاجِمْ.',
    toneHint: 'Supportive, clear Arabic children’s teacher',
  },
  give_check: {
    key: 'give_check',
    category: 'instruction',
    textArVocalized: 'أَعْطِ الْمَلِكَ الْأَسْوَدَ كِشّ مِنْ مُرَبَّعٍ آمِنْ.',
    toneHint: 'Enthusiastic, crisp Arabic children’s teacher',
  },
  escape_check: {
    key: 'escape_check',
    category: 'instruction',
    textArVocalized: 'مَلِكُكَ فِي كِشّ، اهْرُبْ بِهِ إِلَى مُرَبَّعٍ آمِنْ.',
    toneHint: 'Alert, friendly Arabic children’s teacher',
  },
  block_check: {
    key: 'block_check',
    category: 'instruction',
    textArVocalized: 'ضَعْ قِطْعَةً صَدِيقَةً كَدِرْعٍ بَيْنَ الْمُهَاجِمِ وَمَلِكِكَ لِحِمَايَتِهِ مِنَ الْكِشّ.',
    toneHint: 'Clear, heroic Arabic children’s teacher',
  },
  capture_checker: {
    key: 'capture_checker',
    category: 'instruction',
    textArVocalized: 'الْتَقِطِ الْقِطْعَةَ الَّتِي تُعْطِي كِشّ لِمَلِكِكَ فَوْراً.',
    toneHint: 'Confident, encouraging Arabic children’s teacher',
  },
  castling: {
    key: 'castling',
    category: 'instruction',
    textArVocalized: 'احْمِ مَلِكَكَ بِالتَّبْيِيتِ الْآمِنِ خَلْفَ الْقَلْعَةِ وَالْبَيَادِقْ.',
    toneHint: 'Warm, reassuring Arabic children’s teacher',
  },
  mate_in_1: {
    key: 'mate_in_1',
    category: 'instruction',
    textArVocalized: 'أَنْهِ الْمُبَارَاةَ بِكِشّ مَاتْ فِي نَقْلَةٍ وَاحِدَة.',
    toneHint: 'Exciting, celebratory Arabic children’s teacher',
  },
  avoid_stalemate: {
    key: 'avoid_stalemate',
    category: 'instruction',
    textArVocalized: 'نَفِّذْ كِشّ مَاتْ وَاحْذَرْ مِنْ فَخِّ التَّعَادُلْ.',
    toneHint: 'Playfully cautious, encouraging Arabic children’s teacher',
  },
  tactic_fork_pin: {
    key: 'tactic_fork_pin',
    category: 'instruction',
    textArVocalized: 'ابْحَثْ عَنِ النَّقْلَةِ التَّكْتِيكِيَّةِ الذَّكِيَّةِ لِتَرْبَحَ قِطْعَة.',
    toneHint: 'Smart, inspiring Arabic children’s teacher',
  },
  tactic_pin_skewer: {
    key: 'tactic_pin_skewer',
    category: 'instruction',
    textArVocalized: 'ثَبِّتْ قِطْعَةَ الْخَصْمِ أَمَامَ مَلِكِهِ، أَوْ هَاجِمِ الْمَلِكَ لِتَفُوزَ بِالْقِطْعَةِ الَّتِي خَلْفَهْ.',
    toneHint: 'Smart, confident Arabic children’s teacher',
  },

  // ==================== ENCOURAGEMENTS & FEEDBACK (17) ====================
  // 5 personalized praise clips for أَنَسْ
  praise_1: {
    key: 'praise_1',
    category: 'feedback',
    textArVocalized: 'أَحْسَنْتَ يَا أَنَسْ!',
    toneHint: 'Warm, proud praise for 5-year-old Anas',
  },
  praise_2: {
    key: 'praise_2',
    category: 'feedback',
    textArVocalized: 'مُمْتَازْ يَا أَنَسْ يَا بَطَلْ!',
    toneHint: 'Cheerful, proud praise for 5-year-old Anas',
  },
  praise_3: {
    key: 'praise_3',
    category: 'feedback',
    textArVocalized: 'رَائِعٌ جِدًّا يَا أَنَسْ!',
    toneHint: 'Bright, joyful praise for 5-year-old Anas',
  },
  praise_4: {
    key: 'praise_4',
    category: 'feedback',
    textArVocalized: 'ذَكِيٌّ جِدًّا يَا أَنَسْ!',
    toneHint: 'Warm, impressed praise for 5-year-old Anas',
  },
  praise_5: {
    key: 'praise_5',
    category: 'feedback',
    textArVocalized: 'عَبْقَرِيٌّ يَا أَنَسْ!',
    toneHint: 'Excited, delighted praise for 5-year-old Anas',
  },
  // 3 short generic praise clips for natural variety
  praise_6: {
    key: 'praise_6',
    category: 'feedback',
    textArVocalized: 'مُمْتَازْ!',
    toneHint: 'Crisp, cheerful praise',
  },
  praise_7: {
    key: 'praise_7',
    category: 'feedback',
    textArVocalized: 'خُطْوَةٌ رَائِعَة!',
    toneHint: 'Bright, enthusiastic praise',
  },
  praise_8: {
    key: 'praise_8',
    category: 'feedback',
    textArVocalized: 'أَحْسَنْتْ!',
    toneHint: 'Short, warm praise',
  },
  step_good: {
    key: 'step_good',
    category: 'feedback',
    textArVocalized: 'خُطْوَةٌ مُمْتَازَة، أَكْمِلِ الْآنْ.',
    toneHint: 'Encouraging mid-puzzle praise, calm and motivating',
  },
  retry_suboptimal: {
    key: 'retry_suboptimal',
    category: 'feedback',
    textArVocalized: 'حَرَكَةٌ صَحِيحَة، لَكِنْ هُنَاكَ قِطْعَةٌ أَثْمَنُ وَأَكْثَرُ أَمَاناً.',
    toneHint: 'Gentle, kind coaching feedback — never harsh',
  },
  retry_better: {
    key: 'retry_better',
    category: 'feedback',
    textArVocalized: 'حَرَكَةٌ صَحِيحَة، لَكِنْ هُنَاكَ نَقْلَةٌ أَفْضَلُ فَجَرِّبْ مَرَّةً أُخْرَى.',
    toneHint: 'Gentle, patient coaching feedback — encouraging retry',
  },
  retry_danger: {
    key: 'retry_danger',
    category: 'feedback',
    textArVocalized: 'انْتَبِهْ، هَذَا الْمُرَبَّعُ خَطِيرْ.',
    toneHint: 'Soft, caring warning for a young child',
  },
  retry_stalemate: {
    key: 'retry_stalemate',
    category: 'feedback',
    textArVocalized: 'تَوَقَّفْ، هَذَا تَعَادُلٌ فَابْحَثْ عَنْ كِشّ مَاتْ.',
    toneHint: 'Friendly, helpful coaching nudge',
  },
  boss_heart_lost: {
    key: 'boss_heart_lost',
    category: 'feedback',
    textArVocalized: 'لَا بَأْسَ يَا أَنَسْ، خَسِرْنَا قَلْباً وَاحِداً فَرَكِّزْ جَيِّداً فِي النَّقْلَةِ الْقَادِمَة.',
    toneHint: 'Gentle, reassuring encouragement during a Boss Challenge',
  },
  hint_prompt: {
    key: 'hint_prompt',
    category: 'feedback',
    textArVocalized: 'انْظُرْ إِلَى الْمُرَبَّعِ الْمُضِيءِ لِتَجِدَ النَّقْلَةَ الصَّحِيحَة.',
    toneHint: 'Gentle, helpful Arabic children’s teacher',
  },
  lesson_complete: {
    key: 'lesson_complete',
    category: 'feedback',
    textArVocalized: 'أَحْسَنْتَ يَا أَنَسْ، أَتْمَمْتَ الدَّرْسَ بِنَجَاحٍ يَا بَطَلْ!',
    toneHint: 'Joyful, celebratory Arabic children’s teacher',
  },
  rank_complete: {
    key: 'rank_complete',
    category: 'feedback',
    textArVocalized: 'مَبْرُوكْ يَا أَنَسْ، أَنْهَيْتَ الرُّتْبَةَ بِنَجَاحٍ كَبِيرْ!',
    toneHint: 'Grand, joyful celebration for completing an entire rank',
  },

  // ==================== LESSON INTRO DEMOS (30: Ranks 1–5) ====================
  // Rank 1: حركة القطع
  demo_r1_l1: {
    key: 'demo_r1_l1',
    category: 'demo',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، الْقَلْعَةُ تَمْشِي فِي خُطُوطٍ مُسْتَقِيمَةٍ فَوْقَ وَتَحْتَ وَيَمِيناً وَيَسَاراً.',
    toneHint: 'Warm, clear lesson intro for a 5-year-old',
  },
  demo_r1_l2: {
    key: 'demo_r1_l2',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، الْفِيلُ يَنْزَلِقُ بِخُطُوطٍ مَائِلَةٍ فَقَطْ وَيَبْقَى دَائِماً عَلَى نَفْسِ لَوْنِ الْمُرَبَّعْ.',
    toneHint: 'Warm, clear lesson intro for a 5-year-old',
  },
  demo_r1_l3: {
    key: 'demo_r1_l3',
    category: 'demo',
    textArVocalized: 'انْظُرْ يَا أَنَسْ، الْوَزِيرُ أَقْوَى قِطْعَةٍ لِأَنَّهُ يَجْمَعُ حَرَكَةَ الْقَلْعَةِ الْمُسْتَقِيمَةَ وَالْفِيلِ الْمَائِلَةَ مَعاً.',
    toneHint: 'Excited, clear lesson intro for a 5-year-old',
  },
  demo_r1_l4: {
    key: 'demo_r1_l4',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، الْمَلِكُ يَمْشِي خُطْوَةً وَاحِدَةً فِي أَيِّ اتِّجَاهٍ وَيَبْتَعِدُ دَائِماً عَنِ الْمُرَبَّعَاتِ الْخَطِيرَة.',
    toneHint: 'Calm, protective lesson intro for a 5-year-old',
  },
  demo_r1_l5: {
    key: 'demo_r1_l5',
    category: 'demo',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، الْبَيْدَقُ يَتَقَدَّمُ لِلْأَمَامِ وَيَأْكُلُ مَائِلاً وَإِذَا وَصَلَ لِآخِرِ صَفٍّ يَحْصُلُ عَلَى تَرْقِيَة.',
    toneHint: 'Cheerful, clear lesson intro for a 5-year-old',
  },
  demo_r1_l6: {
    key: 'demo_r1_l6',
    category: 'demo',
    textArVocalized: 'شَاهِدْ يَا أَنَسْ، الْحِصَانُ يَقْفِزُ عَلَى شَكْلِ حَرْفِ إِلْ وَهُوَ الْقِطْعَةُ الْوَحِيدَةُ الَّتِي تَقْفِزُ فَوْقَ الْقِطَعْ.',
    toneHint: 'Playful, enthusiastic lesson intro for a 5-year-old',
  },

  // Rank 2: الالتقاط وقيمة القطع
  demo_r2_l1: {
    key: 'demo_r2_l1',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، ابْحَثْ دَائِماً عَنِ الْقِطْعَةِ السَّوْدَاءِ الْمَجَّانِيَّةِ الَّتِي لَا يَحْمِيهَا أَحَدٌ وَالْتَقِطْهَا بِأَمَانْ.',
    toneHint: 'Clear, encouraging lesson intro',
  },
  demo_r2_l2: {
    key: 'demo_r2_l2',
    category: 'demo',
    textArVocalized: 'تَذَكَّرْ يَا أَنَسْ، الْوَزِيرُ أَثْمَنُ مِنَ الْقَلْعَةِ وَالْقَلْعَةُ أَثْمَنُ مِنَ الْفِيلِ وَالْحِصَانِ فَاخْتَرِ الْأَثْمَنَ دَائِماً.',
    toneHint: 'Guiding, warm lesson intro',
  },
  demo_r2_l3: {
    key: 'demo_r2_l3',
    category: 'demo',
    textArVocalized: 'انْتَبِهْ يَا أَنَسْ، قَبْلَ أَنْ تَأْكُلَ قِطْعَةً سَوْدَاءَ تَأَكَّدْ أَنَّهَا غَيْرُ مَحْمِيَّةٍ حَتَّى لَا تَخْسَرَ قِطْعَتَكْ.',
    toneHint: 'Careful, reassuring lesson intro',
  },
  demo_r2_l4: {
    key: 'demo_r2_l4',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، عِنْدَمَا تُهَاجِمُ قِطْعَةٌ سَوْدَاءُ قِطْعَتَكَ اهْرُبْ بِقِطْعَتِكَ سَرِيعاً إِلَى مُرَبَّعٍ آمِنْ.',
    toneHint: 'Alert, friendly lesson intro',
  },
  demo_r2_l5: {
    key: 'demo_r2_l5',
    category: 'demo',
    textArVocalized: 'مُمْتَازْ يَا أَنَسْ، إِذَا كَانَتْ قِطْعَتُكَ فِي خَطَرٍ فَحَرِّكْ قِطْعَةً صَدِيقَةً لِحِمَايَتِهَا أَوِ الْتَقِطِ الْمُهَاجِمْ.',
    toneHint: 'Supportive, clear lesson intro',
  },
  demo_r2_l6: {
    key: 'demo_r2_l6',
    category: 'demo',
    textArVocalized: 'هَلْ أَنْتَ مُسْتَعِدٌّ يَا أَنَسْ؟ فِي اخْتِبَارِ رُتْبَةِ الْحِصَانِ سَنُطَبِّقُ الصَّيْدَ الْآمِنَ وَقِيمَةَ الْقِطَعِ وَالدِّفَاعَ بِذَكَاءْ.',
    toneHint: 'Upbeat, motivating quiz intro',
  },

  // Rank 3: الكش والقواعد الخاصة
  demo_r3_l1: {
    key: 'demo_r3_l1',
    category: 'demo',
    textArVocalized: 'شَاهِدْ يَا أَنَسْ، كِشّ تَعْنِي أَنَّ قِطْعَتَكَ تُهَاجِمُ الْمَلِكَ الْأَسْوَدَ مُبَاشَرَةً مِنْ مُرَبَّعٍ آمِنْ.',
    toneHint: 'Enthusiastic, clear lesson intro',
  },
  demo_r3_l2: {
    key: 'demo_r3_l2',
    category: 'demo',
    textArVocalized: 'انْتَبِهْ يَا أَنَسْ، عِنْدَمَا يَكُونُ مَلِكُكَ فِي كِشّ فَأَوَّلُ حَلٍّ هُوَ الْهُرُوبُ بِالْمَلِكِ إِلَى مُرَبَّعٍ آمِنٍ فَوْراً.',
    toneHint: 'Alert, calm lesson intro',
  },
  demo_r3_l3: {
    key: 'demo_r3_l3',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، يُمْكِنُكَ إِيقَافُ الْكِشّ بِوَضْعِ قِطْعَةٍ صَدِيقَةٍ كَدِرْعٍ فِي الطَّرِيقِ بَيْنَ الْمُهَاجِمِ وَمَلِكِكْ.',
    toneHint: 'Heroic, clear lesson intro',
  },
  demo_r3_l4: {
    key: 'demo_r3_l4',
    category: 'demo',
    textArVocalized: 'فِكْرَةٌ ذَكِيَّةٌ يَا أَنَسْ، أَسْرَعُ طَرِيقَةٍ لِإِنْهَاءِ الْكِشّ هِيَ أَنْ تَأْكُلَ الْقِطْعَةَ الَّتِي تُهَاجِمُ مَلِكَكْ.',
    toneHint: 'Confident, bright lesson intro',
  },
  demo_r3_l5: {
    key: 'demo_r3_l5',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، عِنْدَمَا يَصِلُ الْبَيْدَقُ إِلَى الصَّفِّ الْأَخِيرِ يَحْصُلُ عَلَى تَرْقِيَةٍ وَتَخْتَارُ وَزِيراً أَوْ قَلْعَة.',
    toneHint: 'Joyful, clear lesson intro',
  },
  demo_r3_l6: {
    key: 'demo_r3_l6',
    category: 'demo',
    textArVocalized: 'شَاهِدْ يَا أَنَسْ، التَّبْيِيتُ نَقْلَةٌ خَاصَّةٌ تُحَرِّكُ الْمَلِكَ خُطْوَتَيْنِ نَحْوَ الْقَلْعَةِ لِيَخْتَبِئَ بِأَمَانٍ خَلْفَ الْبَيَادِقْ.',
    toneHint: 'Warm, clear lesson intro',
  },

  // Rank 4: الكش مات في نقلة
  demo_r4_l1: {
    key: 'demo_r4_l1',
    category: 'demo',
    textArVocalized: 'شَاهِدْ يَا أَنَسْ، فِي حِصَارِ الْوَزِيرِ يَقْتَرِبُ الْوَزِيرُ أَمَامَ الْمَلِكِ الْأَسْوَدِ بِدَعْمِ قِطْعَةٍ صَدِيقَةٍ فَيَصْنَعُ كِشّ مَاتْ.',
    toneHint: 'Exciting, clear lesson intro',
  },
  demo_r4_l2: {
    key: 'demo_r4_l2',
    category: 'demo',
    textArVocalized: 'انْظُرْ يَا أَنَسْ، عِنْدَمَا يَنْحَبِسُ الْمَلِكُ الْأَسْوَدُ خَلْفَ بَيَادِقِهِ تَنْزِلُ الْقَلْعَةُ أَوِ الْوَزِيرُ لِلصَّفِّ الْأَخِيرِ بِكِشّ مَاتْ.',
    toneHint: 'Exciting, clear lesson intro',
  },
  demo_r4_l3: {
    key: 'demo_r4_l3',
    category: 'demo',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، فِي كِشّ الدَّرَجِ تَتَعَاوَنُ الْقَلْعَةُ الْأُولَى مَعَ الثَّانِيَةِ لِحَبْسِ الْمَلِكِ عَلَى الْحَافَّةِ بِكِشّ مَاتْ.',
    toneHint: 'Clear, enthusiastic lesson intro',
  },
  demo_r4_l4: {
    key: 'demo_r4_l4',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، حَتَّى الْحِصَانُ وَالْفِيلُ يَصْنَعَانِ كِشّ مَاتْ جَمِيلَةً عِنْدَمَا يَكُونُ الْمَلِكُ الْأَسْوَدُ مُحَاصَراً فِي الزَّاوِيَة.',
    toneHint: 'Inspiring, clear lesson intro',
  },
  demo_r4_l5: {
    key: 'demo_r4_l5',
    category: 'demo',
    textArVocalized: 'احْذَرْ يَا أَنَسْ، إِذَا لَمْ يَجِدِ الْمَلِكُ الْأَسْوَدُ نَقْلَةً وَلَمْ يَكُنْ فِي كِشّ فَهَذَا تَعَادُلٌ فَابْحَثْ دَائِماً عَنْ كِشّ مَاتْ.',
    toneHint: 'Attentive, helpful lesson intro',
  },
  demo_r4_l6: {
    key: 'demo_r4_l6',
    category: 'demo',
    textArVocalized: 'حَانَ وَقْتُ الِاخْتِبَارِ يَا أَنَسْ، اصْنَعِ الْكِشّ مَاتْ فِي نَقْلَةٍ وَاحِدَةٍ بِدُونِ تَلْمِيحَاتٍ لِتَفُوزَ بِرُتْبَةِ الْقَلْعَة.',
    toneHint: 'Motivating, confident quiz intro',
  },

  // Rank 5: التكتيكات الذكية
  demo_r5_l1: {
    key: 'demo_r5_l1',
    category: 'demo',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، شَوْكَةُ الْحِصَانِ قَفْزَةٌ ذَكِيَّةٌ وَاحِدَةٌ تُهَاجِمُ الْمَلِكَ وَقِطْعَةً ثَمِينَةً أُخْرَى فِي نَفْسِ اللَّحْظَة.',
    toneHint: 'Smart, energetic lesson intro',
  },
  demo_r5_l2: {
    key: 'demo_r5_l2',
    category: 'demo',
    textArVocalized: 'شَاهِدْ يَا أَنَسْ، فِي شَوْكَةِ الْوَزِيرِ نُعْطِي كِشّ لِلْمَلِكِ وَنُهَاجِمُ قِطْعَةً غَيْرَ مَحْمِيَّةٍ فِي الْوَقْتِ نَفْسِهِ لِنَرْبَحَهَا.',
    toneHint: 'Smart, cheerful lesson intro',
  },
  demo_r5_l3: {
    key: 'demo_r5_l3',
    category: 'demo',
    textArVocalized: 'فِكْرَةٌ رَائِعَةٌ يَا أَنَسْ، حَتَّى الْبَيْدَقُ أَوِ الْمَلِكُ يَسْتَطِيعُ مُهَاجَمَةَ قِطْعَتَيْنِ مَعاً فِي شَوْكَةٍ ذَكِيَّة.',
    toneHint: 'Playful, clear lesson intro',
  },
  demo_r5_l4: {
    key: 'demo_r5_l4',
    category: 'demo',
    textArVocalized: 'تَعَلَّمِ التَّثْبِيتَ يَا أَنَسْ، نَضَعُ الْفِيلَ أَوِ الْقَلْعَةَ أَمَامَ قِطْعَةِ الْخَصْمِ وَالْمَلِكُ خَلْفَهَا فَتَتَجَمَّدُ وَلَا تَتَحَرَّكْ.',
    toneHint: 'Clear, smart lesson intro',
  },
  demo_r5_l5: {
    key: 'demo_r5_l5',
    category: 'demo',
    textArVocalized: 'شَاهِدِ السِّيخَ يَا أَنَسْ، نُعْطِي كِشّ لِلْمَلِكِ أَوَّلاً وَعِنْدَمَا يَهْرُبُ نَلْتَقِطُ الْقَلْعَةَ أَوِ الْوَزِيرَ خَلْفَهْ.',
    toneHint: 'Exciting, smart lesson intro',
  },
  demo_r5_l6: {
    key: 'demo_r5_l6',
    category: 'demo',
    textArVocalized: 'هَلْ أَنْتَ مُسْتَعِدٌّ يَا أَنَسْ؟ فِي اخْتِبَارِ التَّكْتِيكَاتِ الذَّكِيَّةِ سَنَسْتَخْدِمُ الشَّوْكَةَ وَالتَّثْبِيتَ وَالسِّيخَ لِلْفَوْزِ بِرُتْبَةِ الْوَزِيرْ.',
    toneHint: 'Proud, encouraging quiz intro',
  },

  // ==================== MINI-GAME INTROS (4) ====================
  minigame_pawn_wars: {
    key: 'minigame_pawn_wars',
    category: 'minigame',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، فِي حَرْبِ الْبَيَادِقِ قَدِّمْ بَيَادِقَكَ بِذَكَاءٍ وَأَوْصِلْ بَيْدَقاً إِلَى آخِرِ صَفٍّ لِتَحْصُلَ عَلَى تَرْقِيَة.',
    toneHint: 'Fun, inviting mini-game intro for a 5-year-old',
  },
  minigame_hungry_knight: {
    key: 'minigame_hungry_knight',
    category: 'minigame',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، الْحِصَانُ الْجَائِعُ يَقْفِزُ عَلَى شَكْلِ حَرْفِ إِلْ لِيَصْطَادَ الْأَهْدَافَ وَالنُّجُومَ فِي قَفَزَاتٍ مُتَتَالِيَة.',
    toneHint: 'Playful, upbeat mini-game intro for a 5-year-old',
  },
  minigame_capture_all: {
    key: 'minigame_capture_all',
    category: 'minigame',
    textArVocalized: 'هَيَّا يَا أَنَسْ، فِي التَّحَدِّي السَّرِيعِ الْتَقِطِ الْقِطَعَ غَيْرَ الْمَحْمِيَّةِ أَوْ نَفِّذِ الضَّرْبَةَ الْفَائِزَةَ بِأَسْرَعِ وَقْتٍ وَأَمَانْ.',
    toneHint: 'Energetic, encouraging mini-game intro',
  },
  minigame_friendly_bot: {
    key: 'minigame_friendly_bot',
    category: 'minigame',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، بَدَأَتِ الْمُبَارَاةُ الْحَقِيقِيَّةُ ضِدَّ صَدِيقِكَ الْآلِيِّ فَاحْمِ قِطَعَكَ وَالْتَقِطِ الْمَجَّانِيَّةَ وَاصْنَعْ كِشّ مَاتْ.',
    toneHint: 'Warm, exciting match intro for a 5-year-old',
  },
  minigame_scale_intro: {
    key: 'minigame_scale_intro',
    category: 'minigame',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، اِجْمَعْ قِيمَةَ الْقِطَعِ فِي كُلِّ كَفَّةٍ وَاخْتَرِ الْكَفَّةَ الْأَثْقَلَ أَوْ مُتَسَاوِيَانْ.',
    toneHint: 'Warm, curious math-game intro for Piece Value Scale',
  },
  scale_heavier_win: {
    key: 'scale_heavier_win',
    category: 'feedback',
    textArVocalized: 'أَحْسَنْتَ يَا أَنَسْ، حِسَابُكَ دَقِيقٌ جِدًّا وَهَذِهِ الْكَفَّةُ هِيَ الْأَثْقَلُ فِعْلاً!',
    toneHint: 'Bright, proud praise when child picks the heavier pan correctly',
  },
  scale_equal_win: {
    key: 'scale_equal_win',
    category: 'feedback',
    textArVocalized: 'عَبْقَرِيٌّ يَا أَنَسْ، الْكَفَّتَانِ مُتَسَاوِيَتَانِ تَمَاماً وَالْمِيزَانُ مُتَوَازِنٌ بِبَرَاعَة!',
    toneHint: 'Delighted celebration when child spots an exact equal balance',
  },
  scale_retry: {
    key: 'scale_retry',
    category: 'feedback',
    textArVocalized: 'قَرِيبٌ جِدًّا يَا أَنَسْ، اِجْمَعْ نِقَاطَ الْقِطَعِ مَرَّةً أُخْرَى بِهُدُوءٍ وَسَتَعْرِفُ الْجَوَابْ.',
    toneHint: 'Gentle, encouraging retry prompt for mental math',
  },
  minigame_safe_intro: {
    key: 'minigame_safe_intro',
    category: 'minigame',
    textArVocalized: 'رَاقِبْ قِطَعَ الْخَصْمِ جَيِّداً يَا أَنَسْ، وَاضْغَطْ عَلَى كُلِّ الْمُرَبَّعَاتِ الْآمِنَةِ الْبَعِيدَةِ عَنِ الْخَطَرْ.',
    toneHint: 'Focused, adventurous logic-game intro for Safe Squares Radar',
  },
  safe_square_good: {
    key: 'safe_square_good',
    category: 'feedback',
    textArVocalized: 'مُمْتَازٌ يَا أَنَسْ، هَذَا الْمُرَبَّعُ آمِنٌ تَمَاماً وَلَا تَصِلُ إِلَيْهِ أَيُّ قِطْعَةٍ مُهَاجِمَة!',
    toneHint: 'Crisp, upbeat confirmation for tapping a safe square',
  },
  safe_square_danger: {
    key: 'safe_square_danger',
    category: 'feedback',
    textArVocalized: 'اِنْتَبِهْ يَا أَنَسْ، اُنْظُرْ إِلَى السَّهْمِ الْأَحْمَرِ فَهَذَا الْمُرَبَّعُ تَحْتَ هُجُومِ قِطْعَةِ الْخَصْمْ.',
    toneHint: 'Clear, helpful cause-and-effect warning when tapping an attacked square',
  },
  srs_review_intro: {
    key: 'srs_review_intro',
    category: 'instruction',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، هَيَّا نَبْدَأُ مُرَاجَعَةَ الْيَوْمِ الذَّكِيَّةَ لِنُتْقِنَ التَّحَدِّيَاتِ السَّابِقَةَ بِثِقَةٍ وَذَكَاءْ.',
    toneHint: 'Warm, encouraging daily SRS review launch personalized for Anas',
  },
  srs_review_complete: {
    key: 'srs_review_complete',
    category: 'victory',
    textArVocalized: 'أَحْسَنْتَ يَا أَنَسْ، أَتْمَمْتَ مُرَاجَعَةَ الْيَوْمِ بِبَرَاعَةٍ وَصَارَتْ مَهَارَاتُكَ أَقْوَى بِكَثِيرْ!',
    toneHint: 'Joyful, proud celebration when completing daily spaced-repetition review',
  },
  focused_session_intro: {
    key: 'focused_session_intro',
    category: 'instruction',
    textArVocalized: 'بَطَلٌ يَا أَنَسْ، بَدَأَتِ الْجَلْسَةُ الْمُرَكَّزَةُ لِتَقْوِيَةِ مَهَارَتِكَ فَرَكِّزْ جَيِّداً وَسَتَتَفَوَّقْ!',
    toneHint: 'Motivating, confident intro for a 6-drill focused weakness training session',
  },

  // ==================== RANK VICTORY CELEBRATIONS (6) ====================
  rank_victory_1: {
    key: 'rank_victory_1',
    category: 'victory',
    textArVocalized: 'مَبْرُوكْ يَا أَنَسْ، أَتْقَنْتَ حَرَكَةَ الْقَلْعَةِ وَالْفِيلِ وَالْحِصَانِ وَالْبَيْدَقِ وَفُزْتَ بِرُتْبَةِ الْجُنْدِيِّ الْبَطَلْ!',
    toneHint: 'Warm, celebratory victory for completing Rank 1',
  },
  rank_victory_2: {
    key: 'rank_victory_2',
    category: 'victory',
    textArVocalized: 'رَائِعٌ يَا أَنَسْ، فُزْتَ بِرُتْبَةِ الْحِصَانِ وَصِرْتَ تَعْرِفُ الْأَكْلَ الْآمِنَ وَحِمَايَةَ قِطَعِكَ بِذَكَاءْ!',
    toneHint: 'Excited, proud victory for completing Rank 2',
  },
  rank_victory_3: {
    key: 'rank_victory_3',
    category: 'victory',
    textArVocalized: 'أَنْتَ بَطَلٌ حَقِيقِيٌّ يَا أَنَسْ، أَنْهَيْتَ رُتْبَةَ الْفِيلِ وَأَتْقَنْتَ الْكِشّ وَالتَّرْقِيَةَ وَالتَّبْيِيتْ!',
    toneHint: 'Heroic, joyful victory for completing Rank 3',
  },
  rank_victory_4: {
    key: 'rank_victory_4',
    category: 'victory',
    textArVocalized: 'مُدْهِشٌ يَا أَنَسْ، فُزْتَ بِرُتْبَةِ الْقَلْعَةِ وَصِرْتَ تَصْنَعُ كِشّ مَاتْ وَتَتَجَنَّبُ التَّعَادُلَ مِثْلَ الْأَبْطَالْ!',
    toneHint: 'Triumphant victory for completing Rank 4',
  },
  rank_victory_5: {
    key: 'rank_victory_5',
    category: 'victory',
    textArVocalized: 'عَبْقَرِيٌّ يَا أَنَسْ، أَنْهَيْتَ رُتْبَةَ الْوَزِيرِ وَأَتْقَنْتَ التَّكْتِيكَاتِ الذَّكِيَّةَ وَالشَّوْكَةَ وَالتَّثْبِيتْ!',
    toneHint: 'Proud, grand victory for completing Rank 5',
  },
  rank_victory_6: {
    key: 'rank_victory_6',
    category: 'victory',
    textArVocalized: 'مَبْرُوكْ يَا أَنَسْ، أَنْتَ الْآنَ مَلِكُ الشَّطْرَنْجِ الْخَارِقُ وَأَنَا فَخُورٌ بِكَ جِدًّا يَا بَطَلْ!',
    toneHint: 'Ultimate celebration for completing Rank 6',
  },

  // ==================== BOSS CHALLENGE INTROS (6) ====================
  boss_intro_1: {
    key: 'boss_intro_1',
    category: 'boss',
    textArVocalized: 'هَلْ أَنْتَ مُسْتَعِدٌّ يَا أَنَسْ؟ هَذَا تَحَدِّي الزَّعِيمِ الْأَوَّلِ فَأَرِنِي كَيْفَ تُحَرِّكُ الْقَلْعَةَ وَالْفِيلَ وَالْحِصَانَ بِذَكَاءْ.',
    toneHint: 'Playful, exciting Boss Challenge intro',
  },
  boss_intro_2: {
    key: 'boss_intro_2',
    category: 'boss',
    textArVocalized: 'هَيَّا يَا أَنَسْ، تَحَدِّي زَعِيمِ الْحِصَانِ بَدَأَ فَابْحَثْ عَنِ الْقِطَعِ غَيْرِ الْمَحْمِيَّةِ وَاحْمِ قِطَعَكْ.',
    toneHint: 'Energetic, fun Boss Challenge intro',
  },
  boss_intro_3: {
    key: 'boss_intro_3',
    category: 'boss',
    textArVocalized: 'حَانَ وَقْتُ الْبُطُولَةِ يَا أَنَسْ، فِي تَحَدِّي زَعِيمِ الْفِيلِ احْمِ مَلِكَكَ مِنَ الْكِشّ وَارْبَحِ التَّحَدِّي.',
    toneHint: 'Heroic, motivating Boss Challenge intro',
  },
  boss_intro_4: {
    key: 'boss_intro_4',
    category: 'boss',
    textArVocalized: 'رَكِّزْ جَيِّداً يَا أَنَسْ، هَذَا تَحَدِّي زَعِيمِ الْقَلْعَةِ فَأَنْهِ الْمَوَاقِفَ بِكِشّ مَاتْ وَاحْذَرِ التَّعَادُلْ.',
    toneHint: 'Exciting, confident Boss Challenge intro',
  },
  boss_intro_5: {
    key: 'boss_intro_5',
    category: 'boss',
    textArVocalized: 'أَنْتَ قَوِيٌّ جِدًّا يَا أَنَسْ، فِي تَحَدِّي زَعِيمِ الْوَزِيرِ اسْتَخْدِمْ أَذْكَى التَّكْتِيكَاتِ لِلْفَوْزِ بِالْبُطُولَة.',
    toneHint: 'Inspiring, enthusiastic Boss Challenge intro',
  },
  boss_intro_6: {
    key: 'boss_intro_6',
    category: 'boss',
    textArVocalized: 'هَذَا هُوَ التَّحَدِّي النِّهَائِيُّ يَا أَنَسْ، تَحَدِّي مَلِكِ الشَّطْرَنْجِ بَدَأَ فَانْطَلِقْ يَا بَطَلْ!',
    toneHint: 'Epic yet friendly final Boss Challenge intro',
  },

  // ==================== Interactive Piece Stories (19 keys) ====================
  story_rook_1: {
    key: 'story_rook_1',
    category: 'story',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، أَنَا الْقَلْعَةُ الْقَوِيَّةُ بُرْجُ الْمَمْلَكَةِ الْحَجَرِيُّ الْعَالِي وَأَحْرُسُ زَوَايَا الرُّقْعَة.',
    toneHint: 'Warm, bold storybook character introduction for the Rook',
  },
  story_rook_2: {
    key: 'story_rook_2',
    category: 'story',
    textArVocalized: 'أَسِيرُ كَالْقِطَارِ السَّرِيعِ فِي خُطُوطٍ مُسْتَقِيمَة، لِلْأَمَامِ وَالْخَلْفِ وَالْيَمِينِ وَالْيَسَارِ بِدُونِ انْعِطَافْ.',
    toneHint: 'Clear, rhythmic storybook explanation of Rook movement',
  },
  story_rook_3: {
    key: 'story_rook_3',
    category: 'story',
    textArVocalized: 'قِيمَةُ الْقَلْعَةِ خَمْسُ نِقَاطٍ كَامِلَة، جَرِّبْ تَحْرِيكَ الْقَلْعَةِ الآنَ يَا أَنَسْ لِتَكْسِبَ مُلْصَقَ الْبَطَلْ!',
    toneHint: 'Playful interactive call-to-action for Rook story Slide 3',
  },
  story_bishop_1: {
    key: 'story_bishop_1',
    category: 'story',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، أَنَا الْفِيلُ الذَّكِيُّ صَاحِبُ الْقُبَّعَةِ الْمُدَبَّبَةِ وَأُحِبُّ الطُّرُقَ الْمَائِلَةَ الْجَمِيلَة.',
    toneHint: 'Friendly, clever storybook character introduction for the Bishop',
  },
  story_bishop_2: {
    key: 'story_bishop_2',
    category: 'story',
    textArVocalized: 'أَتَزَحْلَقُ بِخُطُوطٍ مَائِلَةٍ طَوِيلَةٍ فَوْقَ نَفْسِ لَوْنِ مُرَبَّعِي دَائِماً، وَلَا أُغَيِّرُ لَوْنِي أَبَداً يَا أَنَسْ.',
    toneHint: 'Clear, engaging storybook explanation of Bishop diagonal color rule',
  },
  story_bishop_3: {
    key: 'story_bishop_3',
    category: 'story',
    textArVocalized: 'قِيمَةُ الْفِيلِ ثَلَاثُ نِقَاطٍ ذَهَبِيَّة، حَرِّكِ الْفِيلَ بِخَطٍّ مَائِلٍ الآنَ لِتَجْمَعَ مُلْصَقَ الْفِيلِ الْبَطَلْ!',
    toneHint: 'Playful interactive call-to-action for Bishop story Slide 3',
  },
  story_queen_1: {
    key: 'story_queen_1',
    category: 'story',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، أَنَا الْوَزِيرُ الْخَارِقُ أَقْوَى بَطَلٍ فِي الْمَمْلَكَةِ وَأَرْتَدِي تَاجَ النُّجُومِ اللَّامِعْ.',
    toneHint: 'Confident, heroic masculine storybook introduction for the Queen (الوزير)',
  },
  story_queen_2: {
    key: 'story_queen_2',
    category: 'story',
    textArVocalized: 'أَجْمَعُ قُوَّةَ الْقَلْعَةِ وَقُوَّةَ الْفِيلِ مَعاً، فَأَنْطَلِقُ بِخُطُوطٍ مُسْتَقِيمَةٍ وَمَائِلَةٍ فِي كُلِّ اتِّجَاهْ.',
    toneHint: 'Exciting, crisp storybook explanation of Queen (الوزير) combined power',
  },
  story_queen_3: {
    key: 'story_queen_3',
    category: 'story',
    textArVocalized: 'قِيمَةُ الْوَزِيرِ تِسْعُ نِقَاطٍ كَامِلَةٍ فَهُوَ كَنْزٌ كَبِيرْ، حَرِّكِ الْوَزِيرَ الآنَ يَا أَنَسْ لِتَكْسِبَ مُلْصَقَه!',
    toneHint: 'Playful interactive call-to-action for Queen (الوزير) story Slide 3',
  },
  story_king_1: {
    key: 'story_king_1',
    category: 'story',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، أَنَا الْمَلِكُ قَائِدُ الْمَمْلَكَةِ الْأَغْلَى وَتَاجِي الْعَالِي يَحْمِيهِ كُلُّ أَصْدِقَائِي الْأَبْطَالْ.',
    toneHint: 'Noble, gentle storybook introduction for the King',
  },
  story_king_2: {
    key: 'story_king_2',
    category: 'story',
    textArVocalized: 'أَمْشِي بِهُدُوءٍ خُطْوَةً وَاحِدَةً فَقَطْ فِي أَيِّ اتِّجَاهْ، وَلَا أَدْخُلُ أَبَداً مُرَبَّعاً فِيهِ خَطَرُ كِشّ.',
    toneHint: 'Calm, clear storybook explanation of King one-step safe rule',
  },
  story_king_3: {
    key: 'story_king_3',
    category: 'story',
    textArVocalized: 'قِيمَةُ الْمَلِكِ لَا تُقَدَّرُ بِثَمَنٍ لِأَنَّ حِمَايَتَهُ سِرُّ الْفَوْزْ، حَرِّكِ الْمَلِكَ خُطْوَةً آمِنَةً الآنَ يَا أَنَسْ!',
    toneHint: 'Warm interactive call-to-action for King story Slide 3',
  },
  story_pawn_1: {
    key: 'story_pawn_1',
    category: 'story',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، أَنَا الْبَيْدَقُ الشُّجَاعُ الصَّغِيرُ أَقِفُ فِي الصَّفِّ الْأَمَامِيِّ وَأَحْلُمُ أَنْ أُصْبِحَ وَزِيراً كَبِيراً.',
    toneHint: 'Cheerful, brave storybook introduction for the Pawn',
  },
  story_pawn_2: {
    key: 'story_pawn_2',
    category: 'story',
    textArVocalized: 'أَتَقَدَّمُ لِلْأَمَامِ خُطْوَةً وَأَصْطَادُ بِخُطْوَةٍ مَائِلَة، وَعِنْدَمَا أَصِلُ لِلصَّفِّ الْأَخِيرِ أَحْصُلُ عَلَى تَرْقِيَةٍ إِلَى وَزِيرْ.',
    toneHint: 'Inspiring storybook explanation of Pawn movement and promotion',
  },
  story_pawn_3: {
    key: 'story_pawn_3',
    category: 'story',
    textArVocalized: 'قِيمَةُ الْبَيْدَقِ نُقْطَةٌ وَاحِدَةٌ لَكِنَّهُ يَصْنَعُ الْمُعْجِزَاتْ، قَدِّمِ الْبَيْدَقَ لِلْأَمَامِ الآنَ لِتَكْسِبَ مُلْصَقَ الْبَطَلْ!',
    toneHint: 'Playful interactive call-to-action for Pawn story Slide 3',
  },
  story_knight_1: {
    key: 'story_knight_1',
    category: 'story',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، أَنَا الْحِصَانُ الْقَافِزُ الْمَرِحُ وَأَنَا الْبَطَلُ الْوَحِيدُ الَّذِي يَقْفِزُ عَالِياً فَوْقَ جَمِيعِ الْقِطَعْ.',
    toneHint: 'Energetic, bouncy storybook introduction for the Knight',
  },
  story_knight_2: {
    key: 'story_knight_2',
    category: 'story',
    textArVocalized: 'أَقْفِزُ بِشَكْلِ حَرْفِ إِلْ خُطْوَتَيْنِ ثُمَّ خُطْوَةً جَانِبِيَّة، وَفِي كُلِّ قَفْزَةٍ أَهْبِطُ عَلَى مُرَبَّعٍ بِلَوْنٍ مُخْتَلِفْ.',
    toneHint: 'Rhythmic, fun storybook explanation of Knight L-jump and alternating square color',
  },
  story_knight_3: {
    key: 'story_knight_3',
    category: 'story',
    textArVocalized: 'قِيمَةُ الْحِصَانِ ثَلَاثُ نِقَاطٍ رَائِعَة، اِقْفِزْ بِالْحِصَانِ قَفْزَةَ حَرْفِ إِلْ الآنَ يَا أَنَسْ لِتَكْسِبَ مُلْصَقَه!',
    toneHint: 'Playful interactive call-to-action for Knight story Slide 3',
  },
  story_sticker_earned: {
    key: 'story_sticker_earned',
    category: 'story',
    textArVocalized: 'أَحْسَنْتَ يَا أَنَسْ، رَبِحْتَ مُلْصَقَ الْبَطَلِ الْجَدِيدَ وَأَصْبَحْتَ جَاهِزاً لِلتَّدْرِيبِ الرَّائِعْ!',
    toneHint: 'Joyful, celebratory sticker unlock reward clip',
  },

  // ==================== MASTER DEDUCTION PACK: MIX MODE & BODYGUARD (6) ====================
  mix_mode_intro: {
    key: 'mix_mode_intro',
    category: 'minigame',
    textArVocalized: 'مَرْحَباً يَا أَنَسْ، فِي التَّحَدِّي الْمُخْتَلِطِ سَتَحُلُّ ثَمَانِيَ مَرَاحِلَ مُتَنَوِّعَةٍ بِذَكَائِكَ دُونَ تَلْمِيحَاتْ!',
    toneHint: 'Exciting, confident detective-style Arabic intro for Mix Mode',
  },
  mix_neutral_prompt: {
    key: 'mix_neutral_prompt',
    category: 'instruction',
    textArVocalized: 'ابْحَثْ عَنْ أَفْضَلِ نَقْلَةٍ يَا أَنَسْ!',
    toneHint: 'Calm, curious, zero-spoiler analytical prompt',
  },
  mix_complete: {
    key: 'mix_complete',
    category: 'victory',
    textArVocalized: 'بَطَلٌ عَبْقَرِيٌّ يَا أَنَسْ، أَكْمَلْتَ التَّحَدِّيَ الْمُخْتَلِطَ بِقُوَّةِ تَفْكِيرِكَ وَذَكَائِكْ!',
    toneHint: 'Triumphant, warm celebration for completing all 8 Mix Mode drills',
  },
  minigame_bodyguard_intro: {
    key: 'minigame_bodyguard_intro',
    category: 'minigame',
    textArVocalized: 'أَهْلاً يَا أَنَسْ، حَرِّكِ الْحَارِسَ إِلَى مُرَبَّعٍ آمِنٍ لِحِمَايَةِ صَدِيقِكَ مِنَ الْهُجُومْ!',
    toneHint: 'Heroic, clear Arabic intro for Bodyguard defense mini-game',
  },
  bodyguard_success: {
    key: 'bodyguard_success',
    category: 'feedback',
    textArVocalized: 'أَحْسَنْتَ يَا أَنَسْ، حَمَيْتَ صَدِيقَكَ بِشَجَاعَةٍ وَصَنَعْتَ دِرْعاً قَوِيّاً!',
    toneHint: 'Proud, joyful praise when the bodyguard safely protects the friendly piece',
  },
  bodyguard_retry: {
    key: 'bodyguard_retry',
    category: 'feedback',
    textArVocalized: 'جَرِّبْ مَرَّةً أُخْرَى يَا أَنَسْ، ابْحَثْ عَنْ مُرَبَّعٍ آمِنٍ يَحْمِي صَدِيقَكَ الْمُهَدَّدْ.',
    toneHint: 'Gentle, encouraging retry cue for Bodyguard defense mini-game',
  },
};

export const ALL_AUDIO_ENTRIES: AudioManifestEntry[] = Object.values(AUDIO_MANIFEST);

export interface AudioManifestExportItem {
  key: AudioKey;
  category: AudioCategory;
  text: string;
}

/**
 * Pure serializer for Parent Gate "تصدير النصوص المشكّلة (JSON)".
 * Exports every manifest clip with 100% vocalized Arabic text so batch TTS
 * voice packs (or missing-only regeneration) drop into public/audio/*.mp3 cleanly.
 */
export function exportAudioManifestJsonPayload(
  entries: readonly AudioManifestEntry[] = ALL_AUDIO_ENTRIES
): AudioManifestExportItem[] {
  return entries.map((entry) => ({
    key: entry.key,
    category: entry.category,
    text: entry.textArVocalized,
  }));
}

export const PRAISE_AUDIO_KEYS: AudioKey[] = [
  'praise_1',
  'praise_2',
  'praise_3',
  'praise_4',
  'praise_5',
  'praise_6',
  'praise_7',
  'praise_8',
];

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

export function getRankVictoryAudioKey(rankId: number): AudioKey {
  const clamped = Math.min(6, Math.max(1, Math.round(rankId)));
  return `rank_victory_${clamped}` as AudioKey;
}

export function getBossIntroAudioKey(rankId: number): AudioKey {
  const clamped = Math.min(6, Math.max(1, Math.round(rankId)));
  return `boss_intro_${clamped}` as AudioKey;
}

/**
 * Resolves the Intro Demo voice clip key for any Academy lesson:
 * - Ranks 1–5 (`r1-l1`..`r5-l6`) map 1-to-1 to `demo_r1_l1`..`demo_r5_l6`.
 * - Rank 6 endless lessons map cleanly to dedicated mini-game / skill intros.
 */
export function getLessonDemoAudioKey(lessonId: string): AudioKey | null {
  const match = /^r([1-5])-l([1-6])$/.exec(lessonId);
  if (match) {
    return `demo_r${match[1]}_l${match[2]}` as AudioKey;
  }
  switch (lessonId) {
    case 'r6-l1':
      return 'rook_reach';
    case 'r6-l2':
      return 'capture_best';
    case 'r6-l3':
      return 'escape_check';
    case 'r6-l4':
      return 'minigame_hungry_knight';
    case 'r6-l5':
      return 'tactic_fork_pin';
    case 'r6-l6':
      return 'minigame_capture_all';
    default:
      return null;
  }
}
