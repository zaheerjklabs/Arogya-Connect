import React, { createContext, useContext, useState } from 'react';

const TRANSLATIONS = {
  en: {
    brand: 'ArogyaConnect',
    tagline: 'Kalaburagi Rural Health Camp Network',
    navHome: 'Home',
    navCalendar: 'Camp Calendar',
    navUpcoming: 'Upcoming Camps',
    navCompleted: 'Completed Camps',
    navHospitals: 'Hospitals',
    navLocations: 'Locations',
    navStatus: 'Check Status',
    navAbout: 'About Us',
    navContact: 'Contact',
    hospitalLogin: 'Hospital Login',
    adminLogin: 'Admin Login',
    heroBadge: 'Official Partner: Oxylife Hospital • Serving Kalaburagi Rural',
    heroTitle: 'Connecting Kalaburagi Villages With Trusted Hospitals',
    heroSub:
      'Free and affordable specialist health camps across Nandoor, Kamalapur, Nandikur RTC, and surrounding rural areas of Kalaburagi in collaboration with Oxylife Hospital, QP Hospital, Basaveshwar Hospital, and United Hospital.',
    openCalendarBtn: 'Open Camp Calendar',
    browseUpcomingBtn: 'Register for Upcoming Camps',
    upcomingLabel: 'Upcoming',
    completedLabel: 'Completed',
    cancelledLabel: 'Postponed / Cancelled',
    openRegLabel: 'Registration Open',
    registerBtn: 'Register Free',
    detailsBtn: 'Camp Details',
    checkStatusTitle: 'Check Registration & QR Pass',
  },
  kn: {
    brand: 'ಆರೋಗ್ಯಕನೆಕ್ಟ್',
    tagline: 'ಕಲಬುರಗಿ ಗ್ರಾಮೀಣ ಆರೋಗ್ಯ ಶಿಬಿರ ಜಾಲ',
    navHome: 'ಮುಖಪುಟ',
    navCalendar: 'ಶಿಬಿರ ಕ್ಯಾಲೆಂಡರ್',
    navUpcoming: 'ಮುಂಬರುವ ಶಿಬಿರಗಳು',
    navCompleted: 'ಪೂರ್ಣಗೊಂಡ ಶಿಬಿರಗಳು',
    navHospitals: 'ಆಸ್ಪತ್ರೆಗಳು',
    navLocations: 'ಸ್ಥಳಗಳು',
    navStatus: 'ನೋಂದಣಿ ಸ್ಥಿತಿ',
    navAbout: 'ನಮ್ಮ ಬಗ್ಗೆ',
    navContact: 'ಸಂಪರ್ಕಿಸಿ',
    hospitalLogin: 'ಆಸ್ಪತ್ರೆ ಲಾಗಿನ್',
    adminLogin: 'ಆಡಳಿತ ಲಾಗಿನ್',
    heroBadge: 'ಅಧಿಕೃತ ಪಾಲುದಾರ: ಆಕ್ಸಿಲೈಫ್ ಆಸ್ಪತ್ರೆ • ಕಲಬುರಗಿ ಗ್ರಾಮೀಣ ಸೇವೆ',
    heroTitle: 'ಕಲಬುರಗಿ ಗ್ರಾಮಗಳನ್ನು ನಂಬಿಕಸ್ಥ ಆಸ್ಪತ್ರೆಗಳೊಂದಿಗೆ ಜೋಡಿಸುತ್ತಿದ್ದೇವೆ',
    heroSub:
      'ನಂದೂರು, ಕಮಲಾಪುರ, ನಂದಿಕೂರ್ RTC ಮತ್ತು ಕಲಬುರಗಿ ಸುತ್ತಮುತ್ತಲಿನ ಗ್ರಾಮೀಣ ಪ್ರದೇಶಗಳಲ್ಲಿ ಆಕ್ಸಿಲೈಫ್, QP, ಬಸವೇಶ್ವರ ಮತ್ತು ಯುನೈಟೆಡ್ ಆಸ್ಪತ್ರೆಗಳ ಸಹಯೋಗದಲ್ಲಿ ಉಚಿತ ಆರೋಗ್ಯ ಶಿಬಿರಗಳು.',
    openCalendarBtn: 'ಶಿಬಿರ ಕ್ಯಾಲೆಂಡರ್ ತೆರೆಯಿರಿ',
    browseUpcomingBtn: 'ಮುಂಬರುವ ಶಿಬಿರಗಳಿಗೆ ನೋಂದಾಯಿಸಿ',
    upcomingLabel: 'ಮುಂಬರುವ',
    completedLabel: 'ಪೂರ್ಣಗೊಂಡಿದೆ',
    cancelledLabel: 'ಮುಂದೂಡಲಾಗಿದೆ',
    openRegLabel: 'ನೋಂದಣಿ ತೆರೆದಿದೆ',
    registerBtn: 'ಉಚಿತ ನೋಂದಣಿ',
    detailsBtn: 'ವಿವರಗಳು',
    checkStatusTitle: 'ನೋಂದಣಿ ಮತ್ತು QR ಪಾಸ್ ಪರಿಶೀಲಿಸಿ',
  },
  ur: {
    brand: 'آروگیہ کنیکٹ',
    tagline: 'کلبرگی دیہی ہیلتھ کیمپ نیٹ ورک',
    navHome: 'ہوم',
    navCalendar: 'کیمپ کیلنڈر',
    navUpcoming: 'آنے والے کیمپس',
    navCompleted: 'مکمل کیمپس',
    navHospitals: 'ہسپتال',
    navLocations: 'مقامات',
    navStatus: 'رجسٹریشن اسٹیٹس',
    navAbout: 'ہمارے بارے میں',
    navContact: 'رابطہ',
    hospitalLogin: 'ہسپتال لاگ ان',
    adminLogin: 'ایڈمن لاگ ان',
    heroBadge: 'آفیشل پارٹنر: آکسی لائف ہسپتال • کلبرگی دیہی خدمت',
    heroTitle: 'کلبرگی کے دیہات کو معتبر ہسپتالوں سے جوڑنا',
    heroSub:
      'نندور، کمالاپور، نندیکور آر ٹی سی اور کلبرگی کے دیہی علاقوں میں آکسی لائف، کیو پی، بسویشور اور یونائیٹڈ ہسپتال کے تعاون سے مفت ماہر صحت کیمپس۔',
    openCalendarBtn: 'کیمپ کیلنڈر کھولیں',
    browseUpcomingBtn: 'آنے والے کیمپ میں رجسٹر کریں',
    upcomingLabel: 'آنے والا',
    completedLabel: 'مکمل',
    cancelledLabel: 'ملتوی',
    openRegLabel: 'رجسٹریشن کھلی ہے',
    registerBtn: 'مفت رجسٹریشن',
    detailsBtn: 'تفصیلات',
    checkStatusTitle: 'رجسٹریشن اور QR پاس چیک کریں',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState('en');
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;
  const isRtl = lang === 'ur';

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, isRtl }}>
      <div dir={isRtl ? 'rtl' : 'ltr'}>{children}</div>
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
