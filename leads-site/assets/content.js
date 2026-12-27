/* GarageKhata Field Leads — call scripts, objection handling & WhatsApp templates (grounded in GarageKhata's documented features) */

function openerEn(l) {
  return 'Namaste! Am I speaking with ' + l.name + '? I’m [your name] from GarageKhata. Do you have one minute? We help garages keep vehicle service records and customer dues on a phone instead of a paper register.';
}
function openerNe(l) {
  return 'नमस्ते! ' + l.name + '? म [तपाईंको नाम], GarageKhata बाट बोल्दैछु। एक मिनेट बोल्न सक्छौं? हामी ग्यारेजलाई गाडीको सेवा र ग्राहकको बाँकी हिसाब कागजको सट्टा मोबाइलमै राख्न मद्दत गर्छौं।';
}

const SCRIPTS = {
  en: [
    { k: 'Open', t: 'Namaste! Am I speaking with [business name]? … I’m [your name] from GarageKhata. Do you have one minute? We help garages keep vehicle service records and customer dues on a phone instead of a paper register.' },
    { k: 'Ask (pick 2–3)', t: '• “How do you currently track which bike/car came in, what work was done, and when the next service is due?”\n• “When a customer leaves some payment pending, how do you remember who owes what?”\n• “How many vehicles do you service on a normal day — and who writes it down?”\n• “What happens when a customer’s next service is due — does anyone call or message them?”' },
    { k: 'Pitch (match their pain)', t: '“GarageKhata gives every vehicle its own profile — just type the number plate. It works with both old Devanagari plates and the new embossed plates, and dates are recorded in Bikram Sambat. You see active services at a glance, record dues and send WhatsApp reminders, add quick sales and expenses, and pull reports when you need them. It’s offline-first, so it keeps working even when the internet is down.”' },
    { k: 'Close (free trial + demo)', t: '“We’re giving a 15-day free trial. Can I show you a 10-minute demo — tomorrow or the day after — on WhatsApp or at your shop? If it fits your workshop, you can start the trial the same day.”', cls: 'warn' },
    { k: 'If they are busy', t: '“No problem. When is a better time to call — morning or evening?” (Fix a date and log it as Callback with a follow-up date.)' },
    { k: 'Voicemail / no answer', t: 'Don’t leave a long voicemail. Send the short WhatsApp intro (see templates below) if it’s a mobile number, then try again tomorrow at a different time.' }
  ],
  ne: [
    { k: 'सुरु', t: 'नमस्ते! [व्यवसायको नाम]? म [तपाईंको नाम], GarageKhata बाट बोल्दैछु। एक मिनेट बोल्न सक्छौं? हामी ग्यारेजलाई गाडीको सेवा र ग्राहकको बाँकी हिसाब कागजको सट्टा मोबाइलमै राख्न मद्दत गर्छौं।' },
    { k: 'सोध्नुहोस् (२–३ वटा)', t: '• “अहिले कुन गाडी आयो, के काम भयो र कति पैसा बाँकी छ — कसरी राख्नुहुन्छ?”\n• “ग्राहकले पूरा पैसा नदिएर जाँदा कसरी सम्झनुहुन्छ?”\n• “दिनमा कति गाडीको काम हुन्छ, अनि कसले लेख्छ?”\n• “गाडीको अर्को सर्भिसिङ बेला भयो भने ग्राहकलाई सम्झाउनुहुन्छ कि नि?”' },
    { k: 'पिच (उहाँको समस्यासँग जोड्नुहोस्)', t: '“GarageKhata मा गाडीको नम्बर प्लेट हालेपछि एउटै प्रोफाइलमा सबै रेकर्ड देखिन्छ। पुरानो देवनागरी नम्बर प्लेट र नयाँ इम्बोस्ड प्लेट दुवै चल्छ, मिति वि.सं. मा राखिन्छ। चालु सेवा एकै नजरमा देखिन्छ, बाँकी रकम र WhatsApp रिमाइन्डर, दैनिक बिक्री र खर्च, र आवश्यक पर्दा रिपोर्ट। इन्टरनेट नभए पनि चल्छ।”' },
    { k: 'ट्रायल र डेमो', t: '“१५ दिनको निःशुल्क ट्रायल छ। भोलि वा पर्सि १० मिनेटको डेमो देखाउन सक्छु — WhatsApp मा वा तपाईंको ग्यारेजमै आएर। मन पर्‍यो भने त्यही दिन ट्रायल सुरु गर्न सक्नुहुन्छ।”', cls: 'warn' },
    { k: 'भ्याइनभ्याइ छ भने', t: '“हुन्छ सर। कुन बेला फोन गर्दा ठीक हुन्छ — बिहान कि बेलुका?” (मिति तोकेर Callback का रूपमा फलोअप मिति राख्नुहोस्।)' },
    { k: 'फोन नउठेमा', t: 'लामो भ्वाइसमेल नराख्नुहोस्। मोबाइल नम्बर भए छोटो WhatsApp सन्देश पठाउनुहोस् (तलका टेम्प्लेट हेर्नुहोस्) र भोलि फरक समयमा फेरि प्रयास गर्नुहोस्।' }
  ],
  objections: [
    { q: '“हामी त कापी/रजिस्टरमै राख्छौं नि।” — We already use a paper register.',
      a: '“Paper works until a page is lost or a customer asks when their bike was last serviced. GarageKhata is the same register, but searchable by number plate — you still write the same details in seconds. Run it alongside your register for the 15-day free trial and compare.”' },
    { q: '“मलाई मोबाइल चलाउन आउँदैन।” — I’m not good with phones.',
      a: '“If you can use WhatsApp, you can use GarageKhata — it’s made for garage owners, not computer experts. During onboarding we help you enter your first vehicles and dues on WhatsApp (9742906882).”' },
    { q: '“इन्टरनेट छैन / इन्टरनेट जान्दिनँ।” — We don’t have internet.',
      a: '“GarageKhata is offline-first. You can keep recording services, sales and dues on the phone at your shop even when the internet is down — use it the way you work today.”' },
    { q: '“कति पैसा लाग्छ?” — How much does it cost?',
      a: '“There’s a 15-day free trial so you can judge it first. The GarageKhata team will confirm the plan and pricing for your shop — I don’t want to quote a number I’m not sure about. Shall I start your free trial and connect you with the team?”' },
    { q: '“पछि हेरौंला, WhatsApp मा पठाउनुस्।” — Send it on WhatsApp, I’ll see later.',
      a: '“Sure — I’ll send a short WhatsApp message right now. May I save this number on WhatsApp? I’ll follow up on [day] to see if a 10-minute demo works.” (Log as Callback with a follow-up date.)' },
    { q: '“हाम्रो ग्यारेज ठूलो छ / धेरै शाखा छ।” — We’re big / we have branches.',
      a: '“GarageKhata supports multiple garages — each branch keeps its own register while you stay in control. A demo is the quickest way to see if it fits your setup.”' },
    { q: '“अहिले व्यस्त छौं।” — We’re busy right now.',
      a: '“Understood. When are you less busy — morning or evening? I’ll call at that time.” Don’t push; fix a time and log it.' },
    { q: '“तपाईं को हो? नम्बर कहाँबाट पाउनुभयो?” — Who are you? Where did you get my number?',
      a: '“I’m [name] from GarageKhata. Your workshop is listed publicly (Google Maps / NADA directory / business directory), and I’m calling garages in Butwal and Sainamaina about the free trial. If you’d prefer not to receive calls, tell me and I’ll mark your number as do-not-call.”' }
  ],
  templates: [
    { title: 'First touch — after call / no answer (EN)', text: 'Namaste 🙏 I’m [your name] from GarageKhata — thanks for your time on the phone.\n\nGarageKhata is a simple mobile app for garages: vehicle profiles by number plate (old Devanagari + new embossed plates), service history in BS dates, dues tracking with WhatsApp reminders, quick sales, expenses and reports — offline-first.\n\nThere’s a 15-day free trial. Reply “DEMO” and I’ll send a short demo or book a 10-minute slot. — [your name]' },
    { title: 'First touch — नेपाली', text: 'नमस्ते 🙏 म [तपाईंको नाम], GarageKhata बाट। फोनको लागि धन्यवाद।\n\nGarageKhata एउटा सजिलो मोबाइल एप हो: नम्बर प्लेटबाट गाडीको प्रोफाइल (पुरानो देवनागरी र नयाँ इम्बोस्ड प्लेट दुवै), वि.सं. मा सेवा इतिहास, बाँकी हिसाब र WhatsApp रिमाइन्डर, दैनिक बिक्री, खर्च र रिपोर्ट — इन्टरनेट नभए पनि चल्छ।\n\n१५ दिनको निःशुल्क ट्रायल छ। डेमो हेर्न “हो” लेख्नुहोस् — १० मिनेटको डेमो मिलाऔंला। — [तपाईंको नाम]' },
    { title: 'Demo confirmation (EN)', text: 'Namaste [name] 🙏 Confirmed: GarageKhata demo on [date] at [time], about 10 minutes.\n\nI’ll show: adding a vehicle by number plate, recording a service, dues + WhatsApp reminder, and a report. Keep one customer’s dues or today’s job sheet handy if you like. — [your name]' },
    { title: 'डेमो पक्का भयो (NE)', text: 'नमस्ते [नाम] 🙏 [मिति] [समय] मा GarageKhata डेमो पक्का भयो — करिब १० मिनेट।\n\nनम्बर प्लेटबाट गाडी दर्ता, सेवा रेकर्ड, बाँकी हिसाब + WhatsApp रिमाइन्डर र रिपोर्ट देखाउनेछु। — [तपाईंको नाम]' },
    { title: 'Trial check-in (EN)', text: 'Namaste [name] 🙏 How is the 15-day GarageKhata trial going? If you’d like help entering your vehicles or pending dues, message the GarageKhata team at wa.me/9779742906882 — they’ll guide you. Happy to answer anything myself too. — [your name]' },
    { title: 'Not interested — polite close (EN)', text: 'Thank you for your time 🙏 Noted that it’s not a fit right now. If you ever want to try the 15-day free trial, just message me. — [your name]' }
  ],
  dos: [
    'Call between 10 AM and 6 PM; avoid lunch rush and closing time.',
    'Ask 2–3 discovery questions before pitching — let the owner tell you their pain.',
    'Use the real opener, then match the pitch to what they said.',
    'Offer the 15-day free trial and a 10-minute demo (WhatsApp or in person).',
    'Confirm the workshop name and owner name early in the call.',
    'Log the outcome immediately — even “no answer” — so the queue reorders itself.',
    'Set a follow-up date for every callback, demo and trial.',
    'For unverified / conflict-flagged numbers, confirm the business before pitching.',
    'Respect do-not-call immediately and tick the box in the lead panel.'
  ],
  donts: [
    'Don’t quote a price or plan that hasn’t been confirmed by the GarageKhata team.',
    'Don’t invent features (e.g. tax filing, online payments) that GarageKhata doesn’t advertise.',
    'Don’t claim “free forever” — the documented offer is a 15-day free trial.',
    'Don’t argue with a “no” — thank them and move on.',
    'Don’t call the same lead repeatedly in one day.',
    'Don’t read the Nepali script word-for-word like a robot — use it naturally.',
    'Don’t leave long voicemails; a short WhatsApp message works better.',
    'Don’t share one lead’s details with another workshop.'
  ],
  facts: [
    'Digital service register for small motorcycle & scooter repair shops in Nepal.',
    'Plate-based vehicle profiles with full service history — works for old Devanagari plates and new embossed plates.',
    'Dates recorded Bikram Sambat (BS) first.',
    'Track dues and send WhatsApp payment reminders.',
    'Active services board, quick sales, expenses and reports.',
    'Offline-first mobile app — keeps working without internet.',
    '15-day free trial; multi-garage support under one login.',
    'Owner support / onboarding WhatsApp: +977 9742906882 (wa.me/9779742906882).'
  ]
};
