-- Axiora SMART POS — global content only.
-- No demo tenants, products, sales, customers, employees or accounts are seeded.
-- Every shop starts empty and creates its own data after signup.

insert into public.news_posts (title,slug,summary,body,category,source_name,source_url,districts,categories,status,published_at) values
('Fuel prices revised from midnight','fuel-prices-revised-nov-2026','Petrol and diesel prices have been revised. Expect a small increase in delivery and transport costs.','The Ministry of Power and Energy announced a revision to fuel prices effective from midnight. Retailers should review delivery charges and supplier transport surcharges.','Fuel','Ministry release','https://www.energy.gov.lk',ARRAY['Kandy','Colombo','Galle'],ARRAY['grocery','restaurant','hardware'],'published',now()-interval '1 day'),
('VAT registration threshold reminder','vat-registration-threshold-2026','Businesses above LKR 60 million annual turnover must register for VAT. Check your invoices and records.','The Inland Revenue Department reminds businesses of the LKR 60 million annual and LKR 15 million quarterly VAT thresholds. Tax invoices must show the VAT number and breakdown.','Tax','Inland Revenue Department','https://www.ird.gov.lk',ARRAY[]::text[],ARRAY['all'],'published',now()-interval '2 days'),
('Rain expected across the hill country','rain-hill-country-nov-2026','Heavy afternoon showers are forecast for Kandy, Nuwara Eliya and Matale. Plan deliveries and staffing accordingly.','The Department of Meteorology forecasts afternoon showers across the Central Province. Retailers should expect lower footfall and higher delivery demand between 2pm and 7pm.','Weather','Department of Meteorology','https://www.meteo.gov.lk',ARRAY['Kandy','Matale','Nuwara Eliya'],ARRAY['grocery','restaurant','pharmacy'],'published',now()-interval '3 hours'),
('School term starts next week','school-term-start-2027','Bookshops, stationery shops and grocery outlets should prepare for the back-to-school rush.','The new school term begins next week. Expect higher demand for stationery, notebooks, school bags and lunch items. Review stock and staff rosters.','Seasonal','Ministry of Education','https://www.moe.gov.lk',ARRAY['Kandy','Colombo'],ARRAY['bookshop','grocery','boutique'],'published',now()-interval '5 days'),
('New QR payment rules for merchants','qr-payment-rules-2026','LankaQR merchant guidelines have been updated. Check your settlement and reconciliation process.','The Central Bank has updated merchant guidelines for LankaQR payments. Ensure you reconcile QR settlements separately from cash and card.','Payments','Central Bank of Sri Lanka','https://www.cbsl.gov.lk',ARRAY[]::text[],ARRAY['all'],'published',now()-interval '7 days'),
('Tourist arrivals up 18% year on year','tourist-arrivals-up-2026','Hotels, cafés and transport providers in Kandy and Galle are seeing stronger demand.','Sri Lanka Tourism reports an 18% increase in arrivals. Businesses in Kandy, Galle and Colombo should prepare for higher weekend demand and multilingual service.','Tourism','Sri Lanka Tourism','https://www.sltda.gov.lk',ARRAY['Kandy','Galle','Colombo'],ARRAY['hotel','restaurant','juice_bar'],'published',now()-interval '9 days')
on conflict (slug) do nothing;


update public.news_posts set
 title_si = $$ඉන්ධන මිල ගණන් අද රාත්‍රියේ සිට වෙනස් වේ$$,
 title_ta = $$எரிபொருள் விலைகள் இன்று நள்ளிரவு முதல் திருத்தம்$$,
 summary_si = $$පෙට්‍රල් සහ ඩීසල් මිල වෙනස් වී ඇත. බෙදාහැරීම් සහ ප්‍රවාහන වියදම් ඉහළ යා හැක.$$,
 summary_ta = $$பெட்ரோல் மற்றும் டீசல் விலைகள் திருத்தப்பட்டுள்ளன. விநியோக மற்றும் போக்குவரத்து செலவுகள் அதிகரிக்கலாம்.$$,
 body_si = $$බලශක්ති අමාත්‍යාංශය අද රාත්‍රියේ සිට ඉන්ධන මිල වෙනස් කළේය. බෙදාහැරීමේ ගාස්තු සහ සැපයුම්කරුවන්ගේ ප්‍රවාහන ගාස්තු නැවත පරීක්ෂා කරන්න.$$,
 body_ta = $$இன்று நள்ளிரவு முதல் எரிபொருள் விலைகள் திருத்தப்பட்டுள்ளன. விநியோக கட்டணங்களையும் சப்ளையர் போக்குவரத்து கட்டணங்களையும் மீண்டும் பரிசீலிக்கவும்.$$
where slug='fuel-prices-revised-nov-2026';

update public.news_posts set
 title_si = $$VAT ලියාපදිංචි සීමාව පිළිබඳ මතක් කිරීම$$,
 title_ta = $$VAT பதிவு வரம்பு நினைவூட்டல்$$,
 summary_si = $$වාර්ෂික පිරිවැටුම රු. මිලියන 60 ඉක්මවන ව්‍යාපාර VAT සඳහා ලියාපදිංචි විය යුතුය.$$,
 summary_ta = $$ஆண்டு விற்றுமுதல் 60 மில்லியன் ரூபாயை தாண்டும் வணிகங்கள் VAT-க்கு பதிவு செய்ய வேண்டும்.$$,
 body_si = $$දේශීය ආදායම් දෙපාර්තමේන්තුව වාර්ෂික රු. මිලියන 60 සහ කාර්තු රු. මිලියන 15 සීමාවන් මතක් කරයි. බදු ඉන්වොයිස්වල VAT අංකය සහ බදු විස්තර ඇතුළත් විය යුතුය.$$,
 body_ta = $$ஆண்டு 60 மில்லியன் ரூபாய் மற்றும் காலாண்டு 15 மில்லியன் ரூபாய் வரம்புகளை உள்நாட்டு வருவாய் திணைக்களம் நினைவூட்டுகிறது. வரி விலைப்பட்டியல்களில் VAT எண் மற்றும் வரி விவரங்கள் இருக்க வேண்டும்.$$
where slug='vat-registration-threshold-2026';

update public.news_posts set
 title_si = $$කඳුකරයේ වැසි අපේක්ෂාව$$,
 title_ta = $$மலைநாட்டில் மழை எதிர்பார்ப்பு$$,
 summary_si = $$මහනුවර, නුවරඑළිය සහ මාතලේ පස්වරුවේ තද වැසි අපේක්ෂිතය. බෙදාහැරීම් සහ කාර්ය මණ්ඩලය සැලසුම් කරන්න.$$,
 summary_ta = $$கண்டி, நுவரெலியா, மாத்தளை ஆகிய பகுதிகளில் பிற்பகல் கனமழை எதிர்பார்க்கப்படுகிறது. விநியோகம் மற்றும் பணியாளர்களை திட்டமிடுங்கள்.$$,
 body_si = $$මධ්‍යම පළාතේ පස්වරු 2 සිට 7 දක්වා වැසි අපේක්ෂා කෙරේ. පාදිලි ගැනීම අඩු විය හැකි අතර බෙදාහැරීමේ ඉල්ලුම වැඩි විය හැක.$$,
 body_ta = $$மத்திய மாகாணத்தில் பிற்பகல் 2 முதல் 7 வரை மழை எதிர்பார்க்கப்படுகிறது. கடைக்கு வரும் வாடிக்கையாளர்கள் குறையலாம், விநியோக தேவை அதிகரிக்கலாம்.$$
where slug='rain-hill-country-nov-2026';

update public.news_posts set
 title_si = $$පාසල් වාරය ලබන සතියේ ආරම්භ වේ$$,
 title_ta = $$பள்ளி பருவம் அடுத்த வாரம் தொடங்குகிறது$$,
 summary_si = $$පොත් සාප්පු, ලිපිද්‍රව්‍ය සහ සිල්ලර වෙළඳසැල් සඳහා පාසල් ආපසු යාමේ ඉල්ලුම වැඩි වේ.$$,
 summary_ta = $$புத்தக கடைகள், எழுதுபொருள் மற்றும் மளிகை கடைகளுக்கு பள்ளி திரும்பும் தேவை அதிகரிக்கும்.$$,
 body_si = $$නව පාසල් වාරය ලබන සතියේ ආරම්භ වේ. පොත්, පෑන්, පාසල් බෑග් සහ දිවා ආහාර සඳහා ඉල්ලුම වැඩි වනු ඇත. තොග සහ කාර්ය මණ්ඩලය සූදානම් කරන්න.$$,
 body_ta = $$புதிய பள்ளி பருவம் அடுத்த வாரம் தொடங்குகிறது. புத்தகங்கள், பேனாக்கள், பள்ளி பைகள் மற்றும் மதிய உணவுக்கு தேவை அதிகரிக்கும். இருப்பு மற்றும் பணியாளர்களை தயார் செய்யுங்கள்.$$
where slug='school-term-start-2027';

update public.news_posts set
 title_si = $$වෙළඳුන් සඳහා නව QR ගෙවීම් නීති$$,
 title_ta = $$வணிகர்களுக்கான புதிய QR கட்டண விதிகள்$$,
 summary_si = $$LankaQR වෙළඳ මාර්ගෝපදේශ යාවත්කාලීන වී ඇත. ගෙවීම් සහ බේරුම්කරණය පරීක්ෂා කරන්න.$$,
 summary_ta = $$LankaQR வணிகர் வழிகாட்டுதல்கள் புதுப்பிக்கப்பட்டுள்ளன. கட்டணம் மற்றும் தீர்வுகளை சரிபார்க்கவும்.$$,
 body_si = $$මහ බැංකුව LankaQR වෙළඳ මාර්ගෝපදේශ යාවත්කාලීන කර ඇත. QR ගෙවීම් මුදල් සහ කාඩ්පත් ගෙවීම්වලින් වෙන් කර බේරුම්කරණය කරන්න.$$,
 body_ta = $$மத்திய வங்கி LankaQR வணிகர் வழிகாட்டுதல்களை புதுப்பித்துள்ளது. QR கட்டணங்களை பணம் மற்றும் அட்டை கட்டணங்களிலிருந்து தனியாக சரிசெய்யவும்.$$
where slug='qr-payment-rules-2026';

update public.news_posts set
 title_si = $$සංචාරක පැමිණීම් 18% කින් ඉහළ යයි$$,
 title_ta = $$சுற்றுலா வருகை 18% அதிகரிப்பு$$,
 summary_si = $$හෝටල්, කැෆේ සහ ප්‍රවාහන සේවා සඳහා කන්දී සහ ගාල්ලේ ඉල්ලුම වැඩි වෙමින් පවතී.$$,
 summary_ta = $$ஹோட்டல்கள், கஃபேக்கள் மற்றும் போக்குவரத்து சேவைகளுக்கு கண்டி மற்றும் காலியில் தேவை அதிகரிக்கிறது.$$,
 body_si = $$ශ්‍රී ලංකා සංචාරක අධිකාරිය පැමිණීම් 18% කින් ඉහළ ගොස් ඇති බව පවසයි. සති අන්තයේ ඉල්ලුම සහ භාෂා තුනෙන් සේවා සැලසුම් කරන්න.$$,
 body_ta = $$இலங்கை சுற்றுலா அதிகாரசபை வருகை 18% அதிகரித்துள்ளதாக தெரிவிக்கிறது. வார இறுதி தேவை மற்றும் மொழி சேவையை திட்டமிடுங்கள்.$$
where slug='tourist-arrivals-up-2026';

