# Tamil names and terms

Checked on 28 December 2026. The names are used in `src/ui/base.js` (`DEPT_TA`) and `src/ui/filters.js` (`ORG_NAMES`); `npm test` fails when this list and the interface differ.

- **confirmed**: the page named in the row was opened and has the Tamil name or term.
- **not confirmed**: no page with exactly these words could be opened. Where a page is named, it was opened and the last column says how it differs. The wording stays as it was. A search result may show an official page with the same or other words, but a search result is not proof, so nothing was changed because of it.

The Gazette and Stationery and Printing pages were read through a fetch service that may give a copy saved a day or two earlier. The extracted text of the PDFs repeats some vowel signs; that is a fault of the extraction.

Most of tn.gov.in could not be opened from the cloud on that day. The Worker near Mumbai opened the portal’s Tamil list of departments, https://www.tn.gov.in/kyg_template_tn/godept_list.php, at 00:15 IST on 29 December 2026; the departments were compared with it letter by letter. The portal is not consistent about துறை as a separate word, the linking consonant before it and (ம) for மற்றும், so those differences are noted and only different words were corrected. The list also has சமூக சீர்திருத்த துறை (number 39), which the English list did not show. To confirm a row, open the page in a normal browser, compare it letter by letter, and put its full address in the row. Start with the rows marked DIFFERENT: the official wording there is probably not ours.

| | Confirmed | Not confirmed |
|---|---|---|
| Tender organisations | 5 | 12 |
| Departments | 37 | 2 |
| Procurement terms | 4 | 9 |

## Tender organisations

| English or archive name | Tamil on this site | Official page used | Result | What was seen |
|---|---|---|---|---|
| MAWS | நகராட்சி நிர்வாகம் மற்றும் குடிநீர் வழங்கல் துறை (MAWS) | https://www.stationeryprinting.tn.gov.in/extraordinary/2024/429_Ex_II_2_2024.pdf | not confirmed | Opened on 28 December 2026. DIFFERENT SPELLING: https://www.stationeryprinting.tn.gov.in/extraordinary/2024/429_Ex_II_2_2024.pdf (December 2024) has நகராட்சி நிருவாகம் in every Tamil order heading. A search result for tn.gov.in has நிர்வாகம். Not changed: the present list could not be opened |
| PWD | பொதுப்பணித் துறை (PWD) | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: பொதுப்பணி துறை |
| PWD - WB / MDB Tenders | பொதுப்பணித் துறை (PWD): உலக வங்கி, வளர்ச்சி வங்கி ஒப்பந்தப்புள்ளிகள் | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: பொதுப்பணி துறை |
| TWAD | தமிழ்நாடு குடிநீர் வடிகால் வாரியம் (TWAD) | not opened | not confirmed | Search result for spc.tn.gov.in (land use division page): same words; the Highways site also writes குடிநீர் வழங்கல் மற்றும் வடிகால் வாரியம் |
| CMWSS Board | சென்னைப் பெருநகர் குடிநீர் வழங்கல் மற்றும் கழிவு நீரகற்று வாரியம் (CMWSS Board) | https://cmwssb.tn.gov.in/ta | confirmed | Corrected on 28 December 2026: சென்னைப், and கழிவு நீரகற்று as two words |
| CMWSSB-World Bank/ADB tenders | சென்னைப் பெருநகர் குடிநீர் வழங்கல் மற்றும் கழிவு நீரகற்று வாரியம் (CMWSSB): உலக வங்கி, ADB ஒப்பந்தப்புள்ளிகள் | https://cmwssb.tn.gov.in/ta | confirmed | Corrected on 28 December 2026: சென்னைப், and கழிவு நீரகற்று as two words. The words after the name are ours |
| TNEB Limited | தமிழ்நாடு மின்சார வாரியம் (TNEB Limited) | https://www.tnebltd.org/ta/tneb/privacy-policy/ | confirmed | The board’s own site |
| TNEB Limited - WB / MDB Tenders | தமிழ்நாடு மின்சார வாரியம் (TNEB Limited): உலக வங்கி, வளர்ச்சி வங்கி ஒப்பந்தப்புள்ளிகள் | https://www.tnebltd.org/ta/tneb/privacy-policy/ | confirmed | The board’s name only; the words after it are ours |
| ELCOT | தமிழ்நாடு மின்னணு நிறுவனம் (ELCOT) | not opened | not confirmed | Search result for elcot.in/ta/about-us: same words |
| ELCOT - World Bank / MDB Tenders | தமிழ்நாடு மின்னணு நிறுவனம் (ELCOT): உலக வங்கி, வளர்ச்சி வங்கி ஒப்பந்தப்புள்ளிகள் | not opened | not confirmed | Search result for elcot.in/ta/about-us: same words |
| TNCSC | தமிழ்நாடு நுகர்பொருள் வாணிபக் கழகம் (TNCSC) | none found | not confirmed | |
| TN Cements Corporation | தமிழ்நாடு சிமெண்ட்ஸ் நிறுவனம் (TN Cements Corporation) | https://tancem.in/about.php | confirmed | Opened on 28 December 2026. Corrected: the address block of the corporation’s own Tamil page has நிறுவனம், where this site had கழகம். The running text of the same page has the spelled-out English name, தமிழ்நாடு சிமெண்ட்ஸ் கார்ப்பரேஷன் லிமிடெட் |
| TAMPCOL | தமிழ்நாடு மருத்துவத் தாவரப் பண்ணைகள் மற்றும் மூலிகை மருந்துக் கழகம் (TAMPCOL) | https://imhd.tn.gov.in/tampcol-2/ | not confirmed | Opened on 28 December 2026. The page gives the corporation’s name in English only |
| Project Director - TNRSP | தமிழ்நாடு சாலை மேம்பாட்டுத் திட்டம்: திட்ட இயக்குநர் (TNRSP) | not opened | not confirmed | Search result for www.tnhighways.tn.gov.in/ta/organisation-ta/heads-ta: same words |
| DGP OFFICE | காவல்துறைத் தலைமை இயக்குநர் அலுவலகம் (DGP OFFICE) | not opened | not confirmed | Search result for eservices.tnpolice.gov.in: the post is written காவல்துறை தலைமை இயக்குநர்; the word for office was not seen |
| NIC TNSU | தேசிய தகவலியல் மையம், தமிழ்நாடு மாநிலப் பிரிவு (NIC TNSU) | not opened | not confirmed | Search result for eservices.tn.gov.in: தேசிய தகவலியல் மையம் is the same; the words for the state unit were not seen |
| NCC Directorate | தேசிய மாணவர் படை இயக்ககம் (NCC Directorate) | not opened | not confirmed | Search result for www.tnusrb.tn.gov.in/ta/sitaluk-tnusrb-ta.php: தேசிய மாணவர் படை is the same; the word for directorate was not seen |

Every other organisation is shown in English, exactly as the tender archive gives it.

## Departments

| English or archive name | Tamil on this site | Official page used | Result | What was seen |
|---|---|---|---|---|
| Social Justice | சமூக நீதித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |
| Agriculture - Farmers Welfare | வேளாண்மை - உழவர் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |
| Animal Husbandry, Dairying, Fisheries and Fishermen Welfare | கால்நடை பராமரிப்பு, பால்வளம், மீன்வளம் மற்றும் மீனவர் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes கால்நடை பராமரிப்பு, பால்வளம், மீன்வளம் மற்றும் மீனவர் நலத்துறை |
| BC, MBC & Minorities Welfare | பிற்படுத்தப்பட்டோர், மிகப் பிற்படுத்தப்பட்டோர் மற்றும் சிறுபான்மையினர் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes பிற்படுத்தப்பட்டோர், மிகப்பிற்படுத்தப்பட்டோர் மற்றும் சிறுபான்மையினர் நலத்துறை |
| Co-operation, Food and Consumer Protection | கூட்டுறவு, உணவு மற்றும் நுகர்வோர் பாதுகாப்புத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes கூட்டுறவு,உணவு (ம) நுகர்வோர் பாதுகாப்பு துறை |
| Commercial Taxes and Registration | வணிகவரி மற்றும் பதிவுத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes வணிகவரி மற்றும் பதிவுத்துறை |
| Energy | எரிசக்தித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes எரிசக்தி |
| Environment, Climate Change and Forests | சுற்றுச்சூழல், காலநிலை மாற்றம் மற்றும் வனத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes சுற்றுச்சூழல், காலநிலை மாற்றம் மற்றும் வனத்துறை |
| Finance | நிதித் துறை | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/538_Ex_II_1_2026.pdf | confirmed | Opened on 28 December 2026. In the text of the Tamil order No. 891, with a case ending: நிதித் துறையின். The portal’s Tamil list too: same |
| Handlooms, Handicrafts, Textiles and Khadi | கைத்தறி, கைத்திறன், துணிநூல் மற்றும் கதர்த் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes கைத்தறி, கைத்திறன், துணிநூல் (ம) கதர்த்துறை |
| Health and Family Welfare | மருத்துவம் – மக்கள் நல்வாழ்வுத் துறை | https://karur.nic.in/ta/department/%E0%AE%AE%E0%AE%B0%E0%AF%81%E0%AE%A4%E0%AF%8D%E0%AE%A4%E0%AF%81%E0%AE%B5%E0%AE%AE%E0%AF%8D-%E0%AE%AE%E0%AE%95%E0%AF%8D%E0%AE%95%E0%AE%B3%E0%AF%8D-%E0%AE%A8%E0%AE%B2%E0%AF%8D%E0%AE%B5/page/3/ | confirmed | Opened on 28 December 2026. Corrected: this site had மக்கள் நல்வாழ்வு மற்றும் குடும்ப நலத் துறை. Page heading on the Karur district administration’s site; the department’s own site did not open. Search results for tn.gov.in show the same words, and மற்றும் in place of the dash in the 2023 telephone directory. The portal’s Tamil list too: மருத்துவம் - மக்கள் நல்வாழ்வுத் துறை |
| Higher Education | உயர்கல்வித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes உயர்கல்வி துறை |
| Highways and Minor Ports | நெடுஞ்சாலைகள் மற்றும் சிறு துறைமுகங்கள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |
| Home, Prohibition and Excise | உள், மதுவிலக்கு மற்றும் ஆயத்தீர்வைத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes உள், மதுவிலக்கு (ம) ஆயத்தீர்வை துறை |
| Housing and Urban Development | வீட்டுவசதி மற்றும் நகர்ப்புற வளர்ச்சித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes வீட்டு வசதி மற்றும் நகர்ப்புற வளர்ச்சித் துறை |
| Industries, Investment Promotion & Commerce | தொழில், முதலீட்டு ஊக்குவிப்பு மற்றும் வர்த்தகத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |
| Artificial Intelligence, Information Technology and Digital Services | செயற்கை நுண்ணறிவு, தகவல் தொழில்நுட்பவியல் மற்றும் டிஜிட்டல் சேவைகள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Corrected on 29 December 2026: this site had செயற்கை நுண்ணறிவு, தகவல் தொழில்நுட்பம் மற்றும் டிஜிட்டல் சேவைகள் துறை. Same words; the portal writes செயற்கை நுண்ணறிவு, தகவல் தொழில்நுட்பவியல் மற்றும் டிஜிட்டல் சேவைகள் |
| Labour Welfare and Skill Development | தொழிலாளர் நலன் மற்றும் திறன் மேம்பாட்டுத் துறை | https://stationeryprinting.tn.gov.in/extraordinary/2026/356_Ex_II_2_2026.pdf | confirmed | Opened on 28 December 2026. Page 2, in the Tamil notification, with a case ending: துறையின். The portal’s Tamil list too: same |
| Law | சட்டத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes சட்டத்துறை |
| Municipal Administration and Water Supply | நகராட்சி நிர்வாகம் மற்றும் குடிநீர் வழங்கல் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes நகராட்சி நிர்வாகம் (ம) குடிநீர் வழங்கல் துறை |
| Human Resources Management | மனிதவள மேலாண்மைத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes மனித வள மேலாண்மைத் துறை |
| Planning and Development | திட்டம் மற்றும் வளர்ச்சித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Corrected on 29 December 2026: this site had திட்டமிடல் மற்றும் வளர்ச்சித் துறை. Same, letter by letter |
| Public | பொதுத் துறை | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/437_Ex_II_1_2026.pdf | confirmed | The heading and the order number of this Gazette issue. The portal’s Tamil list too: same |
| Revenue and Disaster Management | வருவாய் மற்றும் பேரிடர் மேலாண்மைத் துறை | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/538_Ex_II_1_2026.pdf | confirmed | Opened on 28 December 2026. Heading of the Tamil order No. 891 in this Gazette issue. The portal’s Tamil list too: same |
| Rural Development and Panchayat Raj | ஊரக வளர்ச்சி மற்றும் ஊராட்சித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |
| School Education | பள்ளிக் கல்வித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes பள்ளிக் கல்வி துறை |
| Micro, Small and Medium Enterprises | குறு, சிறு மற்றும் நடுத்தரத் தொழில் நிறுவனங்கள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |
| Social Welfare and Women Empowerment | சமூக நலன் மற்றும் மகளிர் உரிமைத் துறை | https://karur.nic.in/ta/department/%E0%AE%B5%E0%AF%87%E0%AE%B3%E0%AE%BE%E0%AE%A3%E0%AF%8D%E0%AE%AE%E0%AF%88-%E0%AE%AE%E0%AE%B1%E0%AF%8D%E0%AE%B1%E0%AF%81%E0%AE%AE%E0%AF%8D-%E0%AE%89%E0%AE%B4%E0%AE%B5%E0%AE%B0%E0%AF%8D-%E0%AE%A8/page/2/ | confirmed | Opened on 28 December 2026. Department menu of the Karur district administration’s site. Search results for tn.gov.in show சமூகநலம் in place of சமூக நலன். The portal’s Tamil list (https://www.tn.gov.in/kyg_template_tn/godept_list.php) has சமூகநலம் மற்றும் மகளிர் உரிமைத்துறை |
| Tamil Development and Information | தமிழ் வளர்ச்சி மற்றும் செய்தித் துறை | https://www.stationeryprinting.tn.gov.in/Stat_Print_Ann_2026_27.pdf | confirmed | Opened on 28 December 2026. Cover of the 2026-27 announcements under Demand 30. The portal’s Tamil list too: தமிழ் வளர்ச்சி மற்றும் செய்தித்துறை |
| Tourism, Culture and Special Initiatives | சுற்றுலா, பண்பாடு மற்றும் சிறப்பு முயற்சிகள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes சுற்றுலா,பண்பாடு மற்றும் சிறப்பு முயற்சிகள் துறை |
| Transport | போக்குவரத்துத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes போக்குவரத்து துறை |
| Youth Welfare and Sports Development | இளைஞர் நலன் மற்றும் விளையாட்டு மேம்பாட்டுத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes இளைஞர் நலன் (ம) விளையாட்டு மேம்பாட்டுத்துறை |
| Welfare of Differently Abled Persons | மாற்றுத்திறனாளிகள் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes மாற்றுத் திறனாளிகள் நலத் துறை |
| Public (Elections) | பொது (தேர்தல்கள்) துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |
| Special Programme Implementation | சிறப்புத் திட்டச் செயலாக்கத் துறை | none found | not confirmed | Not in the portal’s Tamil list of 29 December 2026 (https://www.tn.gov.in/kyg_template_tn/godept_list.php) |
| Public Works | பொதுப்பணித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes பொதுப்பணி துறை |
| Water Resources | நீர்வளத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same words; the portal writes நீர்வளத்துறை |
| Natural Resources | இயற்கை வளங்கள் துறை | none found | not confirmed | Not in the portal’s Tamil list of 29 December 2026 (https://www.tn.gov.in/kyg_template_tn/godept_list.php) |
| Hindu Religious and Charitable Endowments | இந்து சமய அறநிலையத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Same, letter by letter |

## Procurement terms

| English or archive name | Tamil on this site | Official page used | Result | What was seen |
|---|---|---|---|---|
| Tender | ஒப்பந்தப்புள்ளி | https://tnpsc.gov.in/TAMIL/tender.html | confirmed | Heading of the tender page of the Public Service Commission |
| Contract | ஒப்பந்தம் | https://cmwssb.tn.gov.in/ta | confirmed | In the footer and the name of a division |
| Government order (Ms series) | அரசாணை (நிலை) | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/437_Ex_II_1_2026.pdf | confirmed | The site shows the number as the official list gives it |
| Tender estimate | ஒப்பந்த மதிப்பீடு | none found | not confirmed |  |
| Award | ஒப்பந்த முடிவு | none found | not confirmed |  |
| Awarded value | ஒப்பந்தத் தொகை | none found | not confirmed |  |
| Corrigendum, amendment notice | திருத்த அறிவிப்பு | not opened | not confirmed | Search result for www.tnbudget.tn.gov.in uses திருத்தம் for an amendment |
| Technical evaluation | தொழில்நுட்ப மதிப்பீடு | none found | not confirmed |  |
| Financial evaluation | நிதி மதிப்பீடு | none found | not confirmed |  |
| Bid, bidder | ஏலம், ஏலதாரர் | none found | not confirmed |  |
| Government order (D series) | அரசாணை (D) | none found | not confirmed | The series letter is left as the official list gives it; no Tamil form is shown |
| Policy note | கொள்கை விளக்கக் குறிப்பு | not opened | not confirmed | Search results for it.tn.gov.in and textbookcorp.tn.gov.in use the same words; cmwssb.tn.gov.in has the shorter கொள்கை குறிப்பு |
| Gazette | அரசிதழ் | https://www.stationeryprinting.tn.gov.in/tamil_about.html | confirmed | Opened on 28 December 2026. தமிழ்நாடு அரசிதழ் in the menu and text of the Stationery and Printing Department’s Tamil page |
