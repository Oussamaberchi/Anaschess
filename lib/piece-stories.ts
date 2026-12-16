import type { PieceSymbol } from 'chess.js';

export interface PieceStoryInfo {
  piece: PieceSymbol;
  nameAr: string;
  nicknameAr: string;
  shortRuleAr: string;
  storyVoiceAr: string;
  patternHintAr: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export const PIECE_STORIES: Record<PieceSymbol, PieceStoryInfo> = {
  r: {
    piece: 'r',
    nameAr: 'القلعة',
    nicknameAr: 'القطار السريع',
    shortRuleAr: 'تمشي بخط مستقيم: فوق، تحت، يمين، يسار!',
    storyVoiceAr: 'مرحباً! أنا القلعة، أمشي مثل القطار السريع في خطوط مستقيمة: للأعلى، وللأسفل، ولليمين، ولليسار!',
    patternHintAr: 'خطوط مستقيمة (+)',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-800',
    accentBorder: 'border-emerald-300',
  },
  b: {
    piece: 'b',
    nameAr: 'الفيل',
    nicknameAr: 'المتزلج المائل',
    shortRuleAr: 'يمشي بالمائل دائماً ويبقى على نفس لون مربعه!',
    storyVoiceAr: 'مرحباً! أنا الفيل، أتزلج بالمائل عبر الأقطار، وأبقى دائماً على نفس لون المربعات!',
    patternHintAr: 'خطوط مائلة (×)',
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-800',
    accentBorder: 'border-sky-300',
  },
  q: {
    piece: 'q',
    nameAr: 'الوزير',
    nicknameAr: 'البطلة الخارقة',
    shortRuleAr: 'أقوى قطعة! تمشي مثل القلعة والفيل معاً في كل الجهات.',
    storyVoiceAr: 'مرحباً! أنا الوزير، أقوى قطعة في الرقعة! أمشي بخطوط مستقيمة مثل القلعة، ومائلة مثل الفيل!',
    patternHintAr: 'مستقيم ومائل في كل الجهات',
    accentBg: 'bg-violet-50',
    accentText: 'text-violet-800',
    accentBorder: 'border-violet-300',
  },
  k: {
    piece: 'k',
    nameAr: 'الملك',
    nicknameAr: 'القائد الغالي',
    shortRuleAr: 'يمشي خطوة واحدة صغيرة فقط، ونحميه دائماً من الخطر!',
    storyVoiceAr: 'مرحباً! أنا الملك، أهم قطعة في الشطرنج! أمشي خطوة واحدة فقط في أي جهة، ولا أقف أبداً في مربع خطر!',
    patternHintAr: 'خطوة واحدة حوله',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-800',
    accentBorder: 'border-amber-300',
  },
  p: {
    piece: 'p',
    nameAr: 'البيدق',
    nicknameAr: 'الجندي الشجاع',
    shortRuleAr: 'يتقدم للأمام فقط، يصطاد بالمائل، ويصبح وزيراً في النهاية!',
    storyVoiceAr: 'مرحباً! أنا البيدق، الجندي الشجاع! أتقدم للأمام فقط ولا أرجع للخلف، وأصطاد بالمائل، وإذا وصلت لآخر الصف أصبح وزيراً!',
    patternHintAr: 'للأمام فقط · يصطاد بالمائل',
    accentBg: 'bg-teal-50',
    accentText: 'text-teal-800',
    accentBorder: 'border-teal-300',
  },
  n: {
    piece: 'n',
    nameAr: 'الحصان',
    nicknameAr: 'الفارس القافز',
    shortRuleAr: 'يقفز فوق الجميع! خطوتان مستقيمتان ثم لفة جانبية واحدة.',
    storyVoiceAr: 'مرحباً! أنا الحصان، الفارس القافز! أنا القطعة الوحيدة التي تقفز فوق الصخور والقطع: خطوتان ثم خطوة جانبية!',
    patternHintAr: 'قفزة فوق العوائق (خطوتان + لفة)',
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-800',
    accentBorder: 'border-rose-300',
  },
};

export const PIECE_ORDER: PieceSymbol[] = ['r', 'b', 'q', 'k', 'p', 'n'];
