# Tamil names and terms

Checked on 28 December 2026. The names are used in `src/ui/base.js` (`DEPT_TA`) and `src/ui/filters.js` (`ORG_NAMES`); `npm test` fails when this list and the interface differ.

- **confirmed**: the page named in the row was opened and has the Tamil name or term.
- **not confirmed**: no such page could be opened. The wording stays as it was. A search result may show an official page with the same or other words, but a search result is not proof, so nothing was changed because of it.

Most of tn.gov.in could not be opened from the cloud on that day. To confirm a row, open the page in a normal browser, compare it letter by letter, and put its full address in the row. Start with the rows marked DIFFERENT: the official wording there is probably not ours.

| | Confirmed | Not confirmed |
|---|---|---|
| Tender organisations | 4 | 13 |
| Departments | 1 | 38 |
| Procurement terms | 3 | 10 |

## Tender organisations

| English or archive name | Tamil on this site | Official page used | Result | What was seen |
|---|---|---|---|---|
| MAWS | நகராட்சி நிர்வாகம் மற்றும் குடிநீர் வழங்கல் துறை (MAWS) | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: (ம) in place of மற்றும் |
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
| TN Cements Corporation | தமிழ்நாடு சிமெண்ட்ஸ் கழகம் (TN Cements Corporation) | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept/16: DIFFERENT: தமிழ்நாடு சிமெண்ட்ஸ் நிறுவனம் in the order lists; another list there has சிமெண்ட் கழகம் |
| TAMPCOL | தமிழ்நாடு மருத்துவத் தாவரப் பண்ணைகள் மற்றும் மூலிகை மருந்துக் கழகம் (TAMPCOL) | none found | not confirmed | |
| Project Director - TNRSP | தமிழ்நாடு சாலை மேம்பாட்டுத் திட்டம்: திட்ட இயக்குநர் (TNRSP) | not opened | not confirmed | Search result for www.tnhighways.tn.gov.in/ta/organisation-ta/heads-ta: same words |
| DGP OFFICE | காவல்துறைத் தலைமை இயக்குநர் அலுவலகம் (DGP OFFICE) | not opened | not confirmed | Search result for eservices.tnpolice.gov.in: the post is written காவல்துறை தலைமை இயக்குநர்; the word for office was not seen |
| NIC TNSU | தேசிய தகவலியல் மையம், தமிழ்நாடு மாநிலப் பிரிவு (NIC TNSU) | not opened | not confirmed | Search result for eservices.tn.gov.in: தேசிய தகவலியல் மையம் is the same; the words for the state unit were not seen |
| NCC Directorate | தேசிய மாணவர் படை இயக்ககம் (NCC Directorate) | not opened | not confirmed | Search result for www.tnusrb.tn.gov.in/ta/sitaluk-tnusrb-ta.php: தேசிய மாணவர் படை is the same; the word for directorate was not seen |

Every other organisation is shown in English, exactly as the tender archive gives it.

## Departments

| English or archive name | Tamil on this site | Official page used | Result | What was seen |
|---|---|---|---|---|
| Social Justice | சமூக நீதித் துறை | none found | not confirmed | |
| Agriculture - Farmers Welfare | வேளாண்மை - உழவர் நலத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: same words |
| Animal Husbandry, Dairying, Fisheries and Fishermen Welfare | கால்நடை பராமரிப்பு, பால்வளம், மீன்வளம் மற்றும் மீனவர் நலத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: நலத்துறை as one word |
| BC, MBC & Minorities Welfare | பிற்படுத்தப்பட்டோர், மிகப் பிற்படுத்தப்பட்டோர் மற்றும் சிறுபான்மையினர் நலத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: மிகப்பிற்படுத்தப்பட்டோர் and நலத்துறை as one word |
| Co-operation, Food and Consumer Protection | கூட்டுறவு, உணவு மற்றும் நுகர்வோர் பாதுகாப்புத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: கூட்டுறவு,உணவு (ம) நுகர்வோர் பாதுகாப்பு துறை |
| Commercial Taxes and Registration | வணிகவரி மற்றும் பதிவுத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: பதிவுத்துறை as one word |
| Energy | எரிசக்தித் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: எரிசக்தி |
| Environment, Climate Change and Forests | சுற்றுச்சூழல், காலநிலை மாற்றம் மற்றும் வனத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: வனத்துறை as one word |
| Finance | நிதித் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: same words |
| Handlooms, Handicrafts, Textiles and Khadi | கைத்தறி, கைத்திறன், துணிநூல் மற்றும் கதர்த் துறை | not opened | not confirmed | Search result for www.tn.gov.in/rti/rti_tamil/govt_orders.htm: கதர்த்துறை as one word |
| Health and Family Welfare | மக்கள் நல்வாழ்வு மற்றும் குடும்ப நலத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: DIFFERENT: மருத்துவம் - மக்கள் நல்வாழ்வுத் துறை |
| Higher Education | உயர்கல்வித் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: உயர்கல்வி துறை |
| Highways and Minor Ports | நெடுஞ்சாலைகள் மற்றும் சிறு துறைமுகங்கள் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: same words |
| Home, Prohibition and Excise | உள், மதுவிலக்கு மற்றும் ஆயத்தீர்வைத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: உள், மதுவிலக்கு (ம) ஆயத்தீர்வை துறை |
| Housing and Urban Development | வீட்டுவசதி மற்றும் நகர்ப்புற வளர்ச்சித் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: வீட்டு வசதி as two words |
| Industries, Investment Promotion & Commerce | தொழில், முதலீட்டு ஊக்குவிப்பு மற்றும் வர்த்தகத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: same words |
| Artificial Intelligence, Information Technology and Digital Services | செயற்கை நுண்ணறிவு, தகவல் தொழில்நுட்பம் மற்றும் டிஜிட்டல் சேவைகள் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: older name without artificial intelligence: தகவல் தொழில்நுட்பவியல் மற்றும் டிஜிட்டல் சேவைகள் துறை |
| Labour Welfare and Skill Development | தொழிலாளர் நலன் மற்றும் திறன் மேம்பாட்டுத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: same words |
| Law | சட்டத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/go_view/dept: சட்டத்துறை as one word |
| Municipal Administration and Water Supply | நகராட்சி நிர்வாகம் மற்றும் குடிநீர் வழங்கல் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: (ம) in place of மற்றும்; the full word is used in the orders listed there |
| Human Resources Management | மனிதவள மேலாண்மைத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: மனித வள as two words |
| Planning and Development | திட்டமிடல் மற்றும் வளர்ச்சித் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: DIFFERENT: திட்டம்,வளர்ச்சி மற்றும் சிறப்பு முயற்சிகள் துறை |
| Public | பொதுத் துறை | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/437_Ex_II_1_2026.pdf | confirmed | The heading and the order number of this Gazette issue |
| Revenue and Disaster Management | வருவாய் மற்றும் பேரிடர் மேலாண்மைத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: same words |
| Rural Development and Panchayat Raj | ஊரக வளர்ச்சி மற்றும் ஊராட்சித் துறை | not opened | not confirmed | Search result for ungaludanstalin.tn.gov.in: same words |
| School Education | பள்ளிக் கல்வித் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: பள்ளிக் கல்வி துறை |
| Micro, Small and Medium Enterprises | குறு, சிறு மற்றும் நடுத்தரத் தொழில் நிறுவனங்கள் துறை | not opened | not confirmed | Search result for www.tn.gov.in/ta/department/29: same words |
| Social Welfare and Women Empowerment | சமூக நலன் மற்றும் மகளிர் உரிமைத் துறை | none found | not confirmed | |
| Tamil Development and Information | தமிழ் வளர்ச்சி மற்றும் செய்தித் துறை | none found | not confirmed | |
| Tourism, Culture and Special Initiatives | சுற்றுலா, பண்பாடு மற்றும் சிறப்பு முயற்சிகள் துறை | none found | not confirmed | |
| Transport | போக்குவரத்துத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: போக்குவரத்த துறை, which looks like a typing mistake there |
| Youth Welfare and Sports Development | இளைஞர் நலன் மற்றும் விளையாட்டு மேம்பாட்டுத் துறை | none found | not confirmed | |
| Welfare of Differently Abled Persons | மாற்றுத்திறனாளிகள் நலத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: மாற்றுத் திறனாளிகள் as two words |
| Public (Elections) | பொது (தேர்தல்கள்) துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: same words |
| Special Programme Implementation | சிறப்புத் திட்டச் செயலாக்கத் துறை | none found | not confirmed | |
| Public Works | பொதுப்பணித் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: பொதுப்பணி துறை |
| Water Resources | நீர்வளத் துறை | not opened | not confirmed | Search result for www.tn.gov.in/kyg_template_tn/godept_list.php: நீர்வளத்துறை as one word |
| Natural Resources | இயற்கை வளங்கள் துறை | none found | not confirmed | |
| Hindu Religious and Charitable Endowments | இந்து சமய அறநிலையத் துறை | none found | not confirmed | |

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
| Gazette | அரசிதழ் | none found | not confirmed | The Tamil name is not printed in the Gazette issue that was opened |
