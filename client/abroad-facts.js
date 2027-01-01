// What's true, who says so, and when it was checked. Laws and fees change, so nothing goes in here without an official page behind it.
// A source: [who and what, address, day it was checked]. A fact: [text, source, what it differs by].
export const SOURCES = {
  // Emergencies and health
  ambulance: ['the Fire and Disaster Management Agency', 'https://www.fdma.go.jp/publication/portal/post1.html', '2027-01-01'],
  call119: ['the Fire and Disaster Management Agency', 'https://www.fdma.go.jp/mission/enrichment/kyukyumusen_kinkyutuhou/119.html', '2027-01-01'],
  saitama119: ['Saitama City', 'https://www.city.saitama.lg.jp/jp/sc/living-119.html', '2027-01-01'],
  interpret119: ['the Fire and Disaster Management Agency', 'https://www.fdma.go.jp/mission/enrichment/gaikokujin_syougaisya_torikumi/', '2027-01-01'],
  call110: ['the Tokyo Metropolitan Police Department', 'https://www.keishicho.metro.tokyo.lg.jp/jiken_jiko/110/110_9110.html', '2027-01-01'],
  osaka110: ['Osaka Prefectural Police', 'https://www.police.pref.osaka.lg.jp/foreign_languag_selection/english/3898.html', '2027-01-01'],
  call118: ['Government Public Relations Online', 'https://www.gov-online.go.jp/media/cd/202509/202509_05.html', '2027-01-01'],
  s7119: ['the Fire and Disaster Management Agency', 'https://www.fdma.go.jp/mission/enrichment/appropriate/appropriate007.html', '2027-01-01'],
  s8000: ['the Ministry of Health, Labour and Welfare', 'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/newpage_55223.html', '2027-01-01'],
  s9110: ['Government Public Relations Online', 'https://www.gov-online.go.jp/article/201309/entry-7508.html', '2027-01-01'],
  net119: ['the Fire and Disaster Management Agency', 'https://www.fdma.go.jp/mission/enrichment/kyukyumusen_kinkyutuhou/net119.html', '2027-01-01'],
  hotline: ['the Japan National Tourism Organization', 'https://www.japan.travel/en/plan/hotline/', '2027-01-01'],
};
export const FACTS = {
  emergency: [
    ['Call 119 for a fire or an ambulance. They usually ask five things: fire or medical, where you are, what happened, the person\'s age, and your name and number. Don\'t hang up first. They may tell you how to help.', 'ambulance'],
    ['If you don\'t know the address, name a big building, a shop or a crossing nearby.', 'call119'],
    ['Call 110 for the police, for a crime or an accident that\'s happening now.', 'call110'],
    ['The ambulance itself is free. You pay for treatment at the hospital, and a few areas add a charge at large hospitals if it turns out not to have been urgent. In an emergency, call without worrying about that.', 'saitama119', 'area and hospital'],
    ['Most fire departments can bring an interpreter onto a 119 call. Say your language, then stay on the line while they connect.', 'interpret119', 'city, and not everywhere has it'],
    ['A foreign phone that\'s roaming may not get through to 110. If yours doesn\'t, ask someone to call, use a payphone, or go to a police box.', 'osaka110', 'phone and phone company'],
    ['Call 118 for an accident at sea.', 'call118'],
    ['Call #7119 if you can\'t decide whether you need an ambulance. It runs in many areas but not all, and some only answer at night. If a life may be in danger, call 119 and don\'t wait.', 's7119', 'area'],
    ['Call #8000 for advice about a sick or injured child, mostly in the evening and at night.', 's8000', 'prefecture'],
    ['Call #9110 for police advice that isn\'t urgent, such as stalking or a scam. It\'s mainly open on weekdays in office hours.', 's9110', 'prefecture'],
    ['If calling by voice is hard because you\'re deaf, hard of hearing or can\'t speak, NET119 lets you reach the fire service by text. You need to register with your local fire department first.', 'net119', 'city'],
    ['The Japan Visitor Hotline answers day and night in English, Chinese and Korean: 050-3816-2787. It can help after an accident or illness, but for urgent help call 119 or 110.', 'hotline'],
  ],
};
// Numbers shown at the top of every page. Kept as plain text, so nobody rings them by accident.
export const NUMBERS = [['119', 'Fire or ambulance', '火事・救急'], ['110', 'Police', '警察'], ['118', 'Coast guard', '海上保安庁']];
