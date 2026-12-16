"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Lang = "en" | "hi" | "mr" | "gu";

export const LANG_LABELS: Record<Lang, string> = {
  en: "EN",
  hi: "हिन्दी",
  mr: "मराठी",
  gu: "ગુજરાતી",
};

interface Translations {
  nav: {
    waBridge: string;
    guide: string;
    newRequest: string;
    supplier: string;
    inventory: string;
    queue: string;
    orders: string;
    sellers: string;
    login: string;
    logout: string;
  };
  hero: {
    badge: string;
    title1: string;
    title2: string;
    title3: string;
    subtitle: string;
    ctaWa: string;
    ctaWeb: string;
    stat1Label: string;
    stat2Label: string;
    stat3Label: string;
  };
  bridgeSection: {
    tag: string;
    title: string;
    desc: string;
    b1: string;
    b2: string;
    b3: string;
  };
  workflow: {
    tag: string;
    title: string;
    s1Title: string;
    s1Desc: string;
    s2Title: string;
    s2Desc: string;
    s3Title: string;
    s3Desc: string;
  };
  portals: {
    title: string;
    subtitle: string;
  };
  guide: {
    title: string;
    subtitle: string;
    buyerTitle: string;
    buyerSteps: string[];
    dealerTitle: string;
    dealerSteps: string[];
    demoTitle: string;
    close: string;
  };
  waPage: {
    title: string;
    subtitle: string;
    radiusLabel: string;
    latestReqLabel: string;
    alertsSentLabel: string;
  };
}

const TRANSLATIONS: Record<Lang, Translations> = {
  en: {
    nav: {
      waBridge: "WA Bridge",
      guide: "Guide",
      newRequest: "New Request",
      supplier: "Supplier",
      inventory: "Inventory",
      queue: "Queue",
      orders: "Orders",
      sellers: "Sellers",
      login: "Login",
      logout: "Logout",
    },
    hero: {
      badge: "HYPERLOCAL EMERGENCY SPARES NETWORK · v1.0",
      title1: "Find the part.",
      title2: "Confirm the stock.",
      title3: "Restart the line.",
      subtitle:
        "A single bearing, sensor, or valve shouldn't halt production for days. SpareFind bridges breakdown-hit factories with verified dealers within 5 km — directly on WhatsApp.",
      ctaWa: "Become an Emergency Supplier Now",
      ctaWeb: "Raise Web Request",
      stat1Label: "WhatsApp intake",
      stat2Label: "Hyperlocal alert",
      stat3Label: "Target delivery",
    },
    bridgeSection: {
      tag: "ZERO-FRICTION WHATSAPP BRIDGE",
      title: "Lock the match before the next shift.",
      desc: "When a maintenance head sends a part number or photo on WhatsApp, SpareFind instantly broadcasts the requirement to every verified dealer & repair shop within a 5 km radius.",
      b1: "Dealer replies HAA (with optional price) right on WhatsApp.",
      b2: "Buyer immediately receives the dealer's Contact, Address & Google Maps Pin.",
      b3: "Weighted matching ranks fresh stock & closest distance automatically.",
    },
    workflow: {
      tag: "PRECISION WORKFLOW",
      title: "Built for shop floors, not spreadsheets.",
      s1Title: "Send Part or Photo on WhatsApp",
      s1Desc: "Type Hi → share part number (e.g. SKF 6205-2RS), qty, machine, and location.",
      s2Title: "5 km Hyperlocal Broadcast",
      s2Desc: "Verified nearby dealers receive an instant alert and reply HAA or confirm in the Supplier Dashboard.",
      s3Title: "Instant Contact, Quote & Dispatch",
      s3Desc: "Buyer gets exact dealer contact & Google Maps link, confirms order, and tracks delivery.",
    },
    portals: {
      title: "Explore Live SpareFind Portals",
      subtitle: "Every module below is connected to live PostgreSQL & WhatsApp Baileys services.",
    },
    guide: {
      title: "How to Use SpareFind (Quick Guide)",
      subtitle: "New here? Follow these 2 simple flows to test or use the platform.",
      buyerTitle: "1. For Needy Buyer (Factory / Maintenance)",
      buyerSteps: [
        "Open WA Bridge (/wa-bridge) or message the connected Bot on WhatsApp.",
        "Send: Hi → 1 → Part No (6205-2RS) → Qty (4) → Machine → Location → 1 (Breakdown).",
        "Within seconds, all verified dealers within 5 km get a WhatsApp alert.",
        "As soon as a dealer replies HAA, you receive their Contact, Address & Google Maps link.",
      ],
      dealerTitle: "2. For Nearby Dealer / Supplier",
      dealerSteps: [
        "Receive automatic WhatsApp alerts for any breakdown within 5 km.",
        "Reply HAA SF-2026-XXXX (or HAA SF-2026-XXXX 320 with price) on WhatsApp.",
        "Or log in to Supplier Dashboard (/seller/dashboard) and click 'HAA! Mere Paas Hai'.",
        "Manage stock & upload Excel/CSV anytime at /seller/inventory.",
      ],
      demoTitle: "Quick Login Numbers (OTP appears on screen in Dev mode)",
      close: "Got it, Close",
    },
    waPage: {
      title: "WhatsApp 5 km Bridge Console",
      subtitle: "Real Baileys WhatsApp Bot + Dual-Phone Live Simulator",
      radiusLabel: "Broadcast Radius",
      latestReqLabel: "Latest Request",
      alertsSentLabel: "5 km Alerts Sent",
    },
  },
  hi: {
    nav: {
      waBridge: "व्हाट्सएप ब्रिज",
      guide: "गाइड",
      newRequest: "नई रिक्वेस्ट",
      supplier: "सप्लायर",
      inventory: "स्टॉक",
      queue: "कतार",
      orders: "ऑर्डर",
      sellers: "विक्रेता",
      login: "लॉगिन",
      logout: "लॉगआउट",
    },
    hero: {
      badge: "हाइपरलोकल इमरजेंसी स्पेयर नेटवर्क · v1.0",
      title1: "पार्ट खोजें।",
      title2: "स्टॉक कन्फर्म करें।",
      title3: "लाइन फिर से शुरू करें।",
      subtitle:
        "एक बेयरिंग, सेंसर या वाल्व की वजह से फैक्ट्री कई दिनों तक बंद नहीं होनी चाहिए। SpareFind 5 किमी के अंदर वेरिफाइड डीलरों को सीधे WhatsApp पर जोड़ता है।",
      ctaWa: "अभी इमरजेंसी सप्लायर बनें",
      ctaWeb: "वेब रिक्वेस्ट डालें",
      stat1Label: "WhatsApp रिक्वेस्ट",
      stat2Label: "लोकल अलर्ट",
      stat3Label: "डिलीवरी लक्ष्य",
    },
    bridgeSection: {
      tag: "जीरो-फ्रिक्शन व्हाट्सएप ब्रिज",
      title: "अगली शिफ्ट से पहले पार्ट लॉक करें।",
      desc: "जैसे ही कोई मेंटेनेंस हेड WhatsApp पर पार्ट नंबर या फोटो भेजता है, SpareFind 5 किमी के दायरे में सभी वेरिफाइड डीलरों को तुरंत अलर्ट भेज देता है।",
      b1: "डीलर WhatsApp पर ही HAA (या कीमत के साथ) रिप्लाई करता है।",
      b2: "खरीदार को तुरंत डीलर का नंबर, पता और Google Maps लोकेशन मिल जाती है।",
      b3: "स्मार्ट मैचिंग ताज़ा स्टॉक और सबसे नज़दीकी दूरी को ऊपर रखती है।",
    },
    workflow: {
      tag: "आसान वर्कफ़्लो",
      title: "शॉप फ्लोर के लिए बना, स्प्रेडशीट के लिए नहीं।",
      s1Title: "WhatsApp पर पार्ट या फोटो भेजें",
      s1Desc: "Hi लिखें → पार्ट नंबर (जैसे SKF 6205-2RS), मात्रा, मशीन और लोकेशन भेजें।",
      s2Title: "5 किमी लोकल ब्रॉडकास्ट",
      s2Desc: "पास के वेरिफाइड डीलरों को तुरंत अलर्ट मिलता है और वे HAA रिप्लाई करते हैं।",
      s3Title: "तुरंत कॉन्टैक्ट, कोट और डिलीवरी",
      s3Desc: "खरीदार को डीलर का नंबर और मैप लिंक मिलता है, और ऑर्डर ट्रैक होता है।",
    },
    portals: {
      title: "लाइव SpareFind पोर्टल देखें",
      subtitle: "नीचे दिए सभी मॉड्यूल लाइव PostgreSQL और WhatsApp बॉट से जुड़े हैं।",
    },
    guide: {
      title: "SpareFind कैसे इस्तेमाल करें (गाइड)",
      subtitle: "नए हैं? इन 2 आसान स्टेप्स से पूरा सिस्टम समझें और टेस्ट करें।",
      buyerTitle: "1. ज़रूरतमंद खरीदार (फैक्ट्री / मेंटेनेंस) के लिए",
      buyerSteps: [
        "WA Bridge (/wa-bridge) खोलें या कनेक्टेड WhatsApp नंबर पर मैसेज करें।",
        "भेजें: Hi → 1 → पार्ट नंबर (6205-2RS) → मात्रा (4) → मशीन → लोकेशन → 1 (ब्रेकडाउन)।",
        "कुछ ही सेकंड में 5 किमी के सभी वेरिफाइड डीलरों को WhatsApp अलर्ट चला जाएगा।",
        "जैसे ही कोई डीलर HAA बोलेगा, आपको उसका नंबर, पता और Google Maps लिंक मिल जाएगा।",
      ],
      dealerTitle: "2. नज़दीकी डीलर / सप्लायर के लिए",
      dealerSteps: [
        "5 किमी के अंदर की हर ज़रूरत का WhatsApp अलर्ट अपने आप पाएं।",
        "WhatsApp पर HAA SF-2026-XXXX (या कीमत के साथ HAA SF-2026-XXXX 320) रिप्लाई करें।",
        "या Supplier Dashboard (/seller/dashboard) पर जाकर 'HAA! Mere Paas Hai' दबाएं।",
        "/seller/inventory पर Excel/CSV से अपना स्टॉक अपलोड करें।",
      ],
      demoTitle: "डेमो लॉगिन नंबर (OTP स्क्रीन पर ही दिखेगा)",
      close: "समझ आ गया, बंद करें",
    },
    waPage: {
      title: "WhatsApp 5 किमी ब्रिज कंसोल",
      subtitle: "असली Baileys WhatsApp बॉट + ड्यूल-फोन लाइव सिम्युलेटर",
      radiusLabel: "ब्रॉडकास्ट दायरा",
      latestReqLabel: "ताज़ा रिक्वेस्ट",
      alertsSentLabel: "5 किमी अलर्ट भेजे गए",
    },
  },
  mr: {
    nav: {
      waBridge: "व्हॉट्सअॅप ब्रिज",
      guide: "मार्गदर्शक",
      newRequest: "नवीन विनंती",
      supplier: "पुरवठादार",
      inventory: "स्टॉक",
      queue: "रांग",
      orders: "ऑर्डर्स",
      sellers: "विक्रेते",
      login: "लॉगिन",
      logout: "लॉगआउट",
    },
    hero: {
      badge: "हायपरलोकल इमर्जन्सी स्पेअर नेटवर्क · v1.0",
      title1: "पार्ट शोधा.",
      title2: "स्टॉक खात्री करा.",
      title3: "मशीन पुन्हा सुरू करा.",
      subtitle:
        "एका बेअरिंग, सेन्सर किंवा व्हॉल्व्हमुळे कारखाना दिवसभर बंद राहू नये. SpareFind ५ किमी परिसरातील सत्यापित डीलर्सना थेट WhatsApp वर जोडते.",
      ctaWa: "आता इमर्जन्सी सप्लायर बना",
      ctaWeb: "वेब विनंती पाठवा",
      stat1Label: "WhatsApp नोंदणी",
      stat2Label: "परिसर अलर्ट",
      stat3Label: "डिलिव्हरी लक्ष्य",
    },
    bridgeSection: {
      tag: "झिरो-फ्रिक्शन व्हॉट्सअॅप ब्रिज",
      title: "पुढच्या शिफ्टपूर्वी पार्ट निश्चित करा.",
      desc: "मेंटेनन्स हेडने WhatsApp वर पार्ट नंबर किंवा फोटो पाठवताच, SpareFind ५ किमी परिसरातील सर्व सत्यापित डीलर्सना त्वरित अलर्ट पाठवते.",
      b1: "डीलर WhatsApp वरच HAA (किंवा किमतीसह) उत्तर देतो.",
      b2: "ग्राहकाला लगेच डीलरचा संपर्क, पत्ता आणि Google Maps लोकेशन मिळते.",
      b3: "स्मार्ट मॅचिंग ताजा स्टॉक आणि जवळचे अंतर आपोआप वर दाखवते.",
    },
    workflow: {
      tag: "सोपी कार्यपद्धती",
      title: "शॉप फ्लोअरसाठी बनवलेले, स्प्रेडशीटसाठी नाही.",
      s1Title: "WhatsApp वर पार्ट किंवा फोटो पाठवा",
      s1Desc: "Hi लिहा → पार्ट नंबर (उदा. SKF 6205-2RS), संख्या, मशीन आणि लोकेशन पाठवा.",
      s2Title: "५ किमी लोकल ब्रॉडकास्ट",
      s2Desc: "जवळच्या डीलर्सना त्वरित अलर्ट मिळतो आणि ते HAA उत्तर देतात.",
      s3Title: "त्वरित संपर्क, कोट आणि डिलिव्हरी",
      s3Desc: "ग्राहकाला डीलरचा नंबर व मॅप लिंक मिळते आणि ऑर्डर ट्रॅक होते.",
    },
    portals: {
      title: "लाइव्ह SpareFind पोर्टल्स पहा",
      subtitle: "खालील सर्व विभाग लाइव्ह PostgreSQL आणि WhatsApp बॉटशी जोडलेले आहेत.",
    },
    guide: {
      title: "SpareFind कसे वापरावे (मार्गदर्शक)",
      subtitle: "नवीन आहात? या २ सोप्या पायऱ्यांनी संपूर्ण प्रणाली वापरा आणि तपासा.",
      buyerTitle: "१. गरजू ग्राहकासाठी (कारखाना / मेंटेनन्स)",
      buyerSteps: [
        "WA Bridge (/wa-bridge) उघडा किंवा कनेक्टेड WhatsApp नंबरवर मेसेज करा.",
        "पाठवा: Hi → 1 → पार्ट नंबर (6205-2RS) → संख्या (4) → मशीन → लोकेशन → 1 (ब्रेकडाउन).",
        "काही सेकंदांत ५ किमीमधील सर्व डीलर्सना WhatsApp अलर्ट जाईल.",
        "डीलरने HAA उत्तर देताच तुम्हाला त्याचा नंबर, पत्ता आणि Google Maps लिंक मिळेल.",
      ],
      dealerTitle: "२. जवळच्या डीलर / पुरवठादारासाठी",
      dealerSteps: [
        "५ किमीमधील प्रत्येक गरजेचा WhatsApp अलर्ट आपोआप मिळवा.",
        "WhatsApp वर HAA SF-2026-XXXX (किंवा HAA SF-2026-XXXX 320) उत्तर द्या.",
        "किंवा Supplier Dashboard (/seller/dashboard) वर 'HAA! Mere Paas Hai' वर क्लिक करा.",
        "/seller/inventory वर Excel/CSV द्वारे स्टॉक अपलोड करा.",
      ],
      demoTitle: "डेमो लॉगिन नंबर (OTP स्क्रीनवर दिसेल)",
      close: "समजले, बंद करा",
    },
    waPage: {
      title: "WhatsApp ५ किमी ब्रिज कन्सोल",
      subtitle: "खरा Baileys WhatsApp बॉट + ड्युअल-फोन लाइव्ह सिम्युलेटर",
      radiusLabel: "ब्रॉडकास्ट परिसर",
      latestReqLabel: "ताजी विनंती",
      alertsSentLabel: "५ किमी अलर्ट पाठवले",
    },
  },
  gu: {
    nav: {
      waBridge: "વોટ્સએપ બ્રિજ",
      guide: "માર્ગદર્શિકા",
      newRequest: "નવી વિનંતી",
      supplier: "સપ્લાયર",
      inventory: "સ્ટોક",
      queue: "કતાર",
      orders: "ઓર્ડર્સ",
      sellers: "વિક્રેતાઓ",
      login: "લોગિન",
      logout: "લોગઆઉટ",
    },
    hero: {
      badge: "હાઇપરલોકલ ઇમરજન્સી સ્પેર નેટવર્ક · v1.0",
      title1: "પાર્ટ શોધો.",
      title2: "સ્ટોક કન્ફર્મ કરો.",
      title3: "લાઇન ફરી શરૂ કરો.",
      subtitle:
        "એક બેરિંગ, સેન્સર કે વાલ્વને કારણે ફેક્ટરી દિવસો સુધી બંધ ન રહેવી જોઈએ. SpareFind ૫ કિમીની અંદર વેરિફાઇડ ડીલરોને સીધા WhatsApp પર જોડે છે.",
      ctaWa: "હમણાં જ ઇમરજન્સી સપ્લાયર બનો",
      ctaWeb: "વેબ વિનંતી મૂકો",
      stat1Label: "WhatsApp એન્ટ્રી",
      stat2Label: "લોકલ એલર્ટ",
      stat3Label: "ડિલિવરી લક્ષ્ય",
    },
    bridgeSection: {
      tag: "ઝીરો-ફ્રિક્શન વોટ્સએપ બ્રિજ",
      title: "આગામી શિફ્ટ પહેલાં પાર્ટ નક્કી કરો.",
      desc: "જ્યારે કોઈ મેન્ટેનન્સ હેડ WhatsApp પર પાર્ટ નંબર કે ફોટો મોકલે છે, ત્યારે SpareFind ૫ કિમીના દાયરામાં તમામ વેરિફાઇડ ડીલરોને તરત એલર્ટ મોકલે છે.",
      b1: "ડીલર WhatsApp પર જ HAA (અથવા કિંમત સાથે) જવાબ આપે છે.",
      b2: "ખરીદનારને તરત જ ડીલરનો નંબર, સરનામું અને Google Maps લિંક મળે છે.",
      b3: "સ્માર્ટ મેચિંગ તાજો સ્ટોક અને સૌથી નજીકનું અંતર આપમેળે બતાવે છે.",
    },
    workflow: {
      tag: "સરળ વર્કફ્લો",
      title: "શોપ ફ્લોર માટે બનાવેલ, સ્પ્રેડશીટ માટે નહીં.",
      s1Title: "WhatsApp પર પાર્ટ કે ફોટો મોકલો",
      s1Desc: "Hi લખો → પાર્ટ નંબર (દા.ત. SKF 6205-2RS), જથ્થો, મશીન અને લોકેશન મોકલો.",
      s2Title: "૫ કિમી લોકલ બ્રોડકાસ્ટ",
      s2Desc: "નજીકના વેરિફાઇડ ડીલરોને તરત એલર્ટ મળે છે અને તેઓ HAA જવાબ આપે છે.",
      s3Title: "તરત સંપર્ક, કોટ અને ડિલિવરી",
      s3Desc: "ખરીદનારને ડીલરનો નંબર અને મેપ લિંક મળે છે અને ઓર્ડર ટ્રેક થાય છે.",
    },
    portals: {
      title: "લાઇવ SpareFind પોર્ટલ્સ જુઓ",
      subtitle: "નીચેના તમામ મોડ્યુલ લાઇવ PostgreSQL અને WhatsApp બોટ સાથે જોડાયેલા છે.",
    },
    guide: {
      title: "SpareFind કેવી રીતે વાપરવું (માર્ગદર્શિકા)",
      subtitle: "નવા છો? આ ૨ સરળ સ્ટેપ્સથી આખી સિસ્ટમ સમજો અને ટેસ્ટ કરો.",
      buyerTitle: "૧. જરૂરિયાતમંદ ખરીદનાર (ફેક્ટરી / મેન્ટેનન્સ) માટે",
      buyerSteps: [
        "WA Bridge (/wa-bridge) ખોલો અથવા કનેક્ટેડ WhatsApp નંબર પર મેસેજ કરો.",
        "મોકલો: Hi → 1 → પાર્ટ નંબર (6205-2RS) → જથ્થો (4) → મશીન → લોકેશન → 1 (બ્રેકડાઉન).",
        "થોડી જ સેકન્ડોમાં ૫ કિમીના તમામ વેરિફાઇડ ડીલરોને WhatsApp એલર્ટ જશે.",
        "ડીલર HAA જવાબ આપે કે તરત તમને તેમનો નંબર, સરનામું અને Google Maps લિંક મળશે.",
      ],
      dealerTitle: "૨. નજીકના ડીલર / સપ્લાયર માટે",
      dealerSteps: [
        "૫ કિમીની અંદરની દરેક જરૂરિયાતનો WhatsApp એલર્ટ આપમેળે મેળવો.",
        "WhatsApp પર HAA SF-2026-XXXX (અથવા HAA SF-2026-XXXX 320) જવાબ આપો.",
        "અથવા Supplier Dashboard (/seller/dashboard) પર 'HAA! Mere Paas Hai' દબાવો.",
        "/seller/inventory પર Excel/CSV થી તમારો સ્ટોક અપલોડ કરો.",
      ],
      demoTitle: "ડેમો લોગિન નંબર્સ (OTP સ્ક્રીન પર જ દેખાશે)",
      close: "સમજાઈ ગયું, બંધ કરો",
    },
    waPage: {
      title: "WhatsApp ૫ કિમી બ્રિજ કન્સોલ",
      subtitle: "અસલી Baileys WhatsApp બોટ + ડ્યુઅલ-ફોન લાઇવ સિમ્યુલેટર",
      radiusLabel: "બ્રોડકાસ્ટ વિસ્તાર",
      latestReqLabel: "તાજી વિનંતી",
      alertsSentLabel: "૫ કિમી એલર્ટ મોકલાયા",
    },
  },
};

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "en",
  setLang: () => {},
  t: TRANSLATIONS.en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  useEffect(() => {
    const saved = window.localStorage.getItem("sf_lang") as Lang | null;
    if (saved && TRANSLATIONS[saved]) {
      setLangState(saved);
    }
  }, []);

  function setLang(next: Lang) {
    setLangState(next);
    window.localStorage.setItem("sf_lang", next);
  }

  return (
    <LanguageContext.Provider
      value={{ lang, setLang, t: TRANSLATIONS[lang] }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
