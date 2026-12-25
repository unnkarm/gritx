export interface SarvamLanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  samplePrompts: [string, string];
}

/**
 * 10 Indian languages supported across Sarvam STT (saaras:v4),
 * TTS (bulbul:v4-flash), LLM (sarvam-105b-conversations), and
 * Translate (sarvam-translate:v1), plus Indian English.
 */
export const SARVAM_LANGUAGES: readonly SarvamLanguageOption[] = [
  {
    code: "en-IN",
    label: "English (India)",
    nativeLabel: "English",
    samplePrompts: [
      "Log a 45 min gym workout",
      "How was my sleep and workout streak this week?",
    ],
  },
  {
    code: "hi-IN",
    label: "Hindi",
    nativeLabel: "हिन्दी",
    samplePrompts: [
      "आज 45 मिनट जिम वर्कआउट लॉग करो",
      "इस हफ्ते मेरी नींद और जिम की आदत कैसी रही?",
    ],
  },
  {
    code: "bn-IN",
    label: "Bengali",
    nativeLabel: "বাংলা",
    samplePrompts: [
      "আজ ৪৫ মিনিট জিম ওয়ার্কআউট লগ করো",
      "এই সপ্তাহে আমার ঘুম ও ব্যায়ামের অভ্যাস কেমন ছিল?",
    ],
  },
  {
    code: "ta-IN",
    label: "Tamil",
    nativeLabel: "தமிழ்",
    samplePrompts: [
      "இன்று 45 நிமிட ஜிம் பயிற்சி பதிவு செய்",
      "இந்த வாரம் என் தூக்கம் மற்றும் உடற்பயிற்சி எப்படி இருந்தது?",
    ],
  },
  {
    code: "te-IN",
    label: "Telugu",
    nativeLabel: "తెలుగు",
    samplePrompts: [
      "ఈ రోజు 45 నిమిషాల జిమ్ వర్కౌట్ లాగ్ చెయ్యి",
      "ఈ వారం నా నిద్ర మరియు వ్యాయామ అలవాటు ఎలా ఉంది?",
    ],
  },
  {
    code: "kn-IN",
    label: "Kannada",
    nativeLabel: "ಕನ್ನಡ",
    samplePrompts: [
      "ಇಂದು 45 ನಿಮಿಷ ಜಿಮ್ ವರ್ಕೌಟ್ ಲಾಗ್ ಮಾಡಿ",
      "ಈ ವಾರ ನನ್ನ ನಿದ್ರೆ ಮತ್ತು ವ್ಯಾಯಾಮ ಹೇಗಿತ್ತು?",
    ],
  },
  {
    code: "mr-IN",
    label: "Marathi",
    nativeLabel: "मराठी",
    samplePrompts: [
      "आज 45 मिनिटे जिम वर्कआउट लॉग कर",
      "या आठवड्यात माझी झोप आणि व्यायाम कसा राहिला?",
    ],
  },
  {
    code: "gu-IN",
    label: "Gujarati",
    nativeLabel: "ગુજરાતી",
    samplePrompts: [
      "આજે 45 મિનિટ જિમ વર્કઆઉટ લોગ કરો",
      "આ અઠવાડિયે મારી ઊંઘ અને કસરત કેવી રહી?",
    ],
  },
  {
    code: "pa-IN",
    label: "Punjabi",
    nativeLabel: "ਪੰਜਾਬੀ",
    samplePrompts: [
      "ਅੱਜ 45 ਮਿੰਟ ਜਿਮ ਵਰਕਆਊਟ ਲੌਗ ਕਰੋ",
      "ਇਸ ਹਫ਼ਤੇ ਮੇਰੀ ਨੀਂਦ ਅਤੇ ਕਸਰਤ ਕਿਵੇਂ ਰਹੀ?",
    ],
  },
  {
    code: "ml-IN",
    label: "Malayalam",
    nativeLabel: "മലയാളം",
    samplePrompts: [
      "ഇന്ന് 45 മിനിറ്റ് ജിം വർക്കൗട്ട് ലോഗ് ചെയ്യൂ",
      "ഈ ആഴ്ച എന്റെ ഉറക്കവും വ്യായാമവും എങ്ങനെയായിരുന്നു?",
    ],
  },
  {
    code: "od-IN",
    label: "Odia",
    nativeLabel: "ଓଡ଼ିଆ",
    samplePrompts: [
      "ଆଜି 45 ମିନିଟ୍ ଜିମ୍ ୱାର୍କଆଉଟ୍ ଲଗ୍ କର",
      "ଏହି ସପ୍ତାହରେ ମୋ ନିଦ ଏବଂ ବ୍ୟାୟାମ କେମିତି ଥିଲା?",
    ],
  },
] as const;

export const SUPPORTED_SARVAM_LANG_CODES = new Set(
  SARVAM_LANGUAGES.map((lang) => lang.code)
);

export function getSarvamLanguage(code?: string | null): SarvamLanguageOption {
  if (code) {
    const match = SARVAM_LANGUAGES.find((lang) => lang.code === code);
    if (match) return match;
  }
  return SARVAM_LANGUAGES[0];
}
