# Tamil names and terms

Checked on 28 and 29 December 2026. The names are used in `src/ui/base.js` (`DEPT_TA`) and `src/ui/filters.js` (`ORG_NAMES`); `npm test` fails when this list and the interface differ.

- **confirmed**: the page named in the row was opened and has the Tamil name or term.
- **not confirmed**: no page with exactly these words could be opened. Where a page is named, it was opened and the last column says how it differs. The wording stays as it was. A search result may show an official page with the same or other words, but a search result is not proof, so nothing was changed because of it.

The Gazette and Stationery and Printing pages were read through a fetch service that may give a copy saved a day or two earlier. The extracted text of the PDFs repeats some vowel signs; that is a fault of the extraction.

Most of tn.gov.in could not be opened from the cloud on 28 December. On 29 December it answered from an ordinary connection. "The department list" below is the Tamil list at https://www.tn.gov.in/kyg_template_tn/godept_list.php; it often shortens மற்றும் to (ம), which is counted as the same word. To confirm a row, open the page in a normal browser, compare it letter by letter, and put its full address in the row.

| | Confirmed | Not confirmed |
|---|---|---|
| Tender organisations | 17 | 0 |
| Departments | 23 | 16 |
| Procurement terms | 4 | 9 |

## Tender organisations

For the remaining seven entries, official bilingual budget documents, Gazette notices, RTI material and public audit publications were checked as alternatives to the organisations’ own Tamil web pages on 29 December 2026. Confirmed means official published usage, not necessarily a statutory registered name. Parenthetical archive identifiers and category qualifiers remain unchanged.

| English or archive name | Tamil on this site | Official page used | Result | What was seen |
|---|---|---|---|---|
| MAWS | நகராட்சி நிர்வாகம் மற்றும் குடிநீர் வழங்கல் துறை (MAWS) | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. The department list has நகராட்சி நிர்வாகம் (ம) குடிநீர் வழங்கல் துறை. The spelling நிருவாகம் is used on https://www.tn.gov.in/rti/rti_tamil/govt_orders.htm and in the Gazette of December 2024 (https://www.stationeryprinting.tn.gov.in/extraordinary/2024/429_Ex_II_2_2024.pdf) |
| PWD | பொதுப்பணித் துறை (PWD) | https://stationeryprinting.tn.gov.in/extraordinary/2020/186_II-2.pdf#page=46 | confirmed | Checked on 29 December 2026. Gazette Extraordinary No. 186 uses this exact joined spelling in its Public Works Department notice heading. The 2025–26 Demand 39 uses பொதுப் பணித் துறை (same letters, different spacing). The department list omits the joining letter. |
| PWD - WB / MDB Tenders | பொதுப்பணித் துறை (PWD): உலக வங்கி, வளர்ச்சி வங்கி ஒப்பந்தப்புள்ளிகள் | https://stationeryprinting.tn.gov.in/extraordinary/2020/186_II-2.pdf#page=46 | confirmed | Checked on 29 December 2026. Same department name as above; the World Bank/development bank qualifier describes the archive category, not a separate official organisation. |
| TWAD | தமிழ்நாடு குடிநீர் வடிகால் வாரியம் (TWAD) | https://www.twadboard.tn.gov.in/ta | confirmed | Opened on 29 December 2026. Same words in the text of the board’s own Tamil page; its footer has the longer நீர் வழங்கல் மற்றும் வடிகால் வாரியம் |
| CMWSS Board | சென்னைப் பெருநகர் குடிநீர் வழங்கல் மற்றும் கழிவு நீரகற்று வாரியம் (CMWSS Board) | https://cmwssb.tn.gov.in/ta | confirmed | Corrected on 28 December 2026: சென்னைப், and கழிவு நீரகற்று as two words |
| CMWSSB-World Bank/ADB tenders | சென்னைப் பெருநகர் குடிநீர் வழங்கல் மற்றும் கழிவு நீரகற்று வாரியம் (CMWSSB): உலக வங்கி, ADB ஒப்பந்தப்புள்ளிகள் | https://cmwssb.tn.gov.in/ta | confirmed | Corrected on 28 December 2026: சென்னைப், and கழிவு நீரகற்று as two words. The words after the name are ours |
| TNEB Limited | தமிழ்நாடு மின்சார வாரியம் (TNEB Limited) | https://www.tnebltd.org/ta/tneb/privacy-policy/ | confirmed | The board’s own site |
| TNEB Limited - WB / MDB Tenders | தமிழ்நாடு மின்சார வாரியம் (TNEB Limited): உலக வங்கி, வளர்ச்சி வங்கி ஒப்பந்தப்புள்ளிகள் | https://www.tnebltd.org/ta/tneb/privacy-policy/ | confirmed | The board’s name only; the words after it are ours |
| ELCOT | தமிழ்நாடு மின்னணு நிறுவனம் (ELCOT) | https://elcot.in/ | confirmed | Opened on 29 December 2026. Same words on its own site, beside the English name. The Information Technology department’s site has மின்னணுவியல் கழகம் instead |
| ELCOT - World Bank / MDB Tenders | தமிழ்நாடு மின்னணு நிறுவனம் (ELCOT): உலக வங்கி, வளர்ச்சி வங்கி ஒப்பந்தப்புள்ளிகள் | https://elcot.in/ | confirmed | Opened on 29 December 2026. The corporation’s name only; the words after it are ours |
| TNCSC | தமிழ்நாடு நுகர்பொருள் வாணிபக் கழகம் (TNCSC) | https://tncsc.tn.gov.in/ | confirmed | Opened on 29 December 2026. Same words on its own site, in the title and heading |
| TN Cements Corporation | தமிழ்நாடு சிமெண்ட்ஸ் நிறுவனம் (TN Cements Corporation) | https://tancem.in/about.php | confirmed | Opened on 28 December 2026. Corrected: the address block of the corporation’s own Tamil page has நிறுவனம், where this site had கழகம். The running text of the same page has the spelled-out English name, தமிழ்நாடு சிமெண்ட்ஸ் கார்ப்பரேஷன் லிமிடெட் |
| TAMPCOL | தமிழ்நாடு மூலிகை பண்ணைகள் மற்றும் மூலிகை மருந்துக் கழகம் (TAMPCOL) | https://saiindia.gov.in/uploads/download_audit_report/2022/5-Executive-Summary-Tamil-0675959bc320747.25503177.pdf#page=4 | confirmed | Checked on 29 December 2026. Tamil wording used in the official CAG audit text (not a claim about the registered Tamil corporate name). The parent department gives the full English name including Limited: https://imhd.tn.gov.in/tampcol-2/. PDF extracted text checked; page image unavailable. |
| Project Director - TNRSP | திட்ட இயக்குநர் – தமிழ்நாடு சாலை மேம்பாட்டுத் திட்டம் (TNRSP) | https://www.karuvoolam.tn.gov.in/documents/45087/122920181/DemandBook_21.pdf/bf5fb507-6160-5696-b148-a22c1582c628?t=1744098023433#page=94 | confirmed | Checked on 29 December 2026. 2025–26 Demand 21, head 021 05, gives both the English and Tamil names; corrected display order. |
| DGP OFFICE | காவல்துறை தலைமை இயக்குநர் அலுவலகம் (DGP OFFICE) | https://www.tnsic.gov.in/pdf/judgements/SA%2014024.pdf#page=4 | confirmed | Checked on 29 December 2026. Tamil office name in the Information Commission order. Police RTI disclosure confirms English name: https://eservices.tnpolice.gov.in/CCTNSNICSDC/pdfs/rti/RTI_DGP.pdf#page=1. |
| NIC TNSU | மாநில தேசிய தகவலியல் மையம், சென்னை (NIC TNSU) | https://tndistricts.nic.in/kavach/kavach_usage_guide_tamil.pdf#page=16 | confirmed | Checked on 29 December 2026. NIC Tamil user guide publisher line; its own English profile uses Tamil Nadu State Centre: https://tn.nic.in/profile/. Archive alias NIC TNSU remains unchanged. |
| NCC Directorate | தேசிய மாணவர் படை இயக்ககம் (NCC Directorate) | https://www.karuvoolam.tn.gov.in/documents/45087/122920181/DemandBook_49.pdf/5ba7d218-7e72-8828-f3e7-e23230a61db0?t=1744098753565#page=3 | confirmed | Checked on 29 December 2026. 2025–26 Demand 49, head 049 03, confirms Tamil and English (Directorate of National Cadet Corps). |

Every other organisation is shown in English, exactly as the tender archive gives it.

## Departments

| English or archive name | Tamil on this site | Official page used | Result | What was seen |
|---|---|---|---|---|
| Social Justice | சமூக நீதித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list |
| Agriculture - Farmers Welfare | வேளாண்மை - உழவர் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list. Also compared on 28 December 2026: https://karur.nic.in/ta/department/%E0%AE%B5%E0%AF%87%E0%AE%B3%E0%AE%BE%E0%AE%A3%E0%AF%8D%E0%AE%AE%E0%AF%88-%E0%AE%AE%E0%AE%B1%E0%AF%8D%E0%AE%B1%E0%AF%81%E0%AE%AE%E0%AF%8D-%E0%AE%89%E0%AE%B4%E0%AE%B5%E0%AE%B0%E0%AF%8D-%E0%AE%A8/page/2/ |
| Animal Husbandry, Dairying, Fisheries and Fishermen Welfare | கால்நடை பராமரிப்பு, பால்வளம், மீன்வளம் மற்றும் மீனவர் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: நலத்துறை as one word in the department list |
| BC, MBC & Minorities Welfare | பிற்படுத்தப்பட்டோர், மிகப் பிற்படுத்தப்பட்டோர் மற்றும் சிறுபான்மையினர் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: மிகப்பிற்படுத்தப்பட்டோர் and நலத்துறை as one word in the department list |
| Co-operation, Food and Consumer Protection | கூட்டுறவு, உணவு மற்றும் நுகர்வோர் பாதுகாப்புத் துறை | https://www.tn.gov.in/rti/rti_tamil/govt_orders.htm | confirmed | Opened on 29 December 2026. Same words. The department list has பாதுகாப்பு துறை, one letter fewer. Also compared on 28 December 2026: https://karur.nic.in/ta/department/%E0%AE%B5%E0%AF%87%E0%AE%B3%E0%AE%BE%E0%AE%A3%E0%AF%8D%E0%AE%AE%E0%AF%88-%E0%AE%AE%E0%AE%B1%E0%AF%8D%E0%AE%B1%E0%AF%81%E0%AE%AE%E0%AF%8D-%E0%AE%89%E0%AE%B4%E0%AE%B5%E0%AE%B0%E0%AF%8D-%E0%AE%A8/page/2/ |
| Commercial Taxes and Registration | வணிகவரி மற்றும் பதிவுத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: பதிவுத்துறை as one word in the department list |
| Energy | எரிசக்தித் துறை | https://www.tn.gov.in/rti/rti_tamil/govt_orders.htm | confirmed | Opened on 29 December 2026. Same words. The department list has எரிசக்தி only |
| Environment, Climate Change and Forests | சுற்றுச்சூழல், காலநிலை மாற்றம் மற்றும் வனத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: வனத்துறை as one word in the department list |
| Finance | நிதித் துறை | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/538_Ex_II_1_2026.pdf | confirmed | Opened on 28 December 2026. In the text of the Tamil order No. 891, with a case ending: நிதித் துறையின் |
| Handlooms, Handicrafts, Textiles and Khadi | கைத்தறி, கைத்திறன், துணிநூல் மற்றும் கதர்த் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: கதர்த்துறை as one word in the department list |
| Health and Family Welfare | மருத்துவம் – மக்கள் நல்வாழ்வுத் துறை | https://karur.nic.in/ta/department/%E0%AE%AE%E0%AE%B0%E0%AF%81%E0%AE%A4%E0%AF%8D%E0%AE%A4%E0%AF%81%E0%AE%B5%E0%AE%AE%E0%AF%8D-%E0%AE%AE%E0%AE%95%E0%AF%8D%E0%AE%95%E0%AE%B3%E0%AF%8D-%E0%AE%A8%E0%AE%B2%E0%AF%8D%E0%AE%B5/page/3/ | confirmed | Opened on 28 December 2026. Corrected: this site had மக்கள் நல்வாழ்வு மற்றும் குடும்ப நலத் துறை. Page heading on the Karur district administration’s site; the department’s own site did not open. Search results for tn.gov.in show the same words, and மற்றும் in place of the dash in the 2023 telephone directory |
| Higher Education | உயர்கல்வித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. The department list has உயர்கல்வி துறை: one letter (த்) fewer at the joint |
| Highways and Minor Ports | நெடுஞ்சாலைகள் மற்றும் சிறு துறைமுகங்கள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list |
| Home, Prohibition and Excise | உள், மதுவிலக்கு மற்றும் ஆயத்தீர்வைத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. The department list has உள், மதுவிலக்கு (ம) ஆயத்தீர்வை துறை: one letter (த்) fewer at the joint |
| Housing and Urban Development | வீட்டுவசதி மற்றும் நகர்ப்புற வளர்ச்சித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: வீட்டு வசதி as two words in the department list |
| Industries, Investment Promotion & Commerce | தொழில், முதலீட்டு ஊக்குவிப்பு மற்றும் வர்த்தகத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list |
| Artificial Intelligence, Information Technology and Digital Services | செயற்கை நுண்ணறிவு, தகவல் தொழில்நுட்பவியல் மற்றும் டிஜிட்டல் சேவைகள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Corrected: this site had தொழில்நுட்பம் where the department list has தொழில்நுட்பவியல். The list leaves out the last word, துறை |
| Labour Welfare and Skill Development | தொழிலாளர் நலன் மற்றும் திறன் மேம்பாட்டுத் துறை | https://stationeryprinting.tn.gov.in/extraordinary/2026/356_Ex_II_2_2026.pdf | confirmed | Opened on 28 December 2026. Page 2, in the Tamil notification, with a case ending: துறையின் |
| Law | சட்டத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: சட்டத்துறை as one word in the department list |
| Municipal Administration and Water Supply | நகராட்சி நிர்வாகம் மற்றும் குடிநீர் வழங்கல் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. The department list has நகராட்சி நிர்வாகம் (ம) குடிநீர் வழங்கல் துறை. The spelling நிருவாகம் is used on https://www.tn.gov.in/rti/rti_tamil/govt_orders.htm and in the Gazette of December 2024 (https://www.stationeryprinting.tn.gov.in/extraordinary/2024/429_Ex_II_2_2024.pdf) |
| Human Resources Management | மனிதவள மேலாண்மைத் துறை | https://www.tn.gov.in/rti/rti_tamil/govt_orders.htm | confirmed | Opened on 29 December 2026. Same words. The department list has மனித வள as two words |
| Planning and Development | திட்டம் மற்றும் வளர்ச்சித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Corrected: this site had திட்டமிடல் where the department list has திட்டம் |
| Public | பொதுத் துறை | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/437_Ex_II_1_2026.pdf | confirmed | The heading and the order number of this Gazette issue |
| Revenue and Disaster Management | வருவாய் மற்றும் பேரிடர் மேலாண்மைத் துறை | https://www.stationeryprinting.tn.gov.in/extraordinary/2026/538_Ex_II_1_2026.pdf | confirmed | Opened on 28 December 2026. Heading of the Tamil order No. 891 in this Gazette issue |
| Rural Development and Panchayat Raj | ஊரக வளர்ச்சி மற்றும் ஊராட்சித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list |
| School Education | பள்ளிக் கல்வித் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. The department list has பள்ளிக் கல்வி துறை: one letter (த்) fewer at the joint |
| Micro, Small and Medium Enterprises | குறு, சிறு மற்றும் நடுத்தரத் தொழில் நிறுவனங்கள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list |
| Social Welfare and Women Empowerment | சமூக நலன் மற்றும் மகளிர் உரிமைத் துறை | https://karur.nic.in/ta/department/%E0%AE%B5%E0%AF%87%E0%AE%B3%E0%AE%BE%E0%AE%A3%E0%AF%8D%E0%AE%AE%E0%AF%88-%E0%AE%AE%E0%AE%B1%E0%AF%8D%E0%AE%B1%E0%AF%81%E0%AE%AE%E0%AF%8D-%E0%AE%89%E0%AE%B4%E0%AE%B5%E0%AE%B0%E0%AF%8D-%E0%AE%A8/page/2/ | confirmed | Opened on 28 December 2026. Department menu of the Karur district administration’s site. Search results for tn.gov.in show சமூகநலம் in place of சமூக நலன் |
| Tamil Development and Information | தமிழ் வளர்ச்சி மற்றும் செய்தித் துறை | https://www.stationeryprinting.tn.gov.in/Stat_Print_Ann_2026_27.pdf | confirmed | Opened on 28 December 2026. Cover of the 2026-27 announcements under Demand 30 |
| Tourism, Culture and Special Initiatives | சுற்றுலா, பண்பாடு மற்றும் சிறப்பு முயற்சிகள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list |
| Transport | போக்குவரத்துத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. The department list has போக்குவரத்து துறை: one letter (த்) fewer at the joint. Also compared on 28 December 2026: https://karur.nic.in/ta/department/%E0%AE%B5%E0%AF%87%E0%AE%B3%E0%AE%BE%E0%AE%A3%E0%AF%8D%E0%AE%AE%E0%AF%88-%E0%AE%AE%E0%AE%B1%E0%AF%8D%E0%AE%B1%E0%AF%81%E0%AE%AE%E0%AF%8D-%E0%AE%89%E0%AE%B4%E0%AE%B5%E0%AE%B0%E0%AF%8D-%E0%AE%A8/page/2/ |
| Youth Welfare and Sports Development | இளைஞர் நலன் மற்றும் விளையாட்டு மேம்பாட்டுத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: மேம்பாட்டுத்துறை as one word in the department list |
| Welfare of Differently Abled Persons | மாற்றுத்திறனாளிகள் நலத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: மாற்றுத் திறனாளிகள் as two words in the department list |
| Public (Elections) | பொது (தேர்தல்கள்) துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list |
| Special Programme Implementation | சிறப்புத் திட்டச் செயலாக்கத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Not in the department list |
| Public Works | பொதுப்பணித் துறை | https://stationeryprinting.tn.gov.in/extraordinary/2020/186_II-2.pdf#page=46 | confirmed | Checked on 29 December 2026: the Gazette uses this exact joined spelling in its Public Works Department notice heading; the department list omits the joining letter. |
| Water Resources | நீர்வளத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Same letters; only the spacing differs: நீர்வளத்துறை as one word in the department list |
| Natural Resources | இயற்கை வளங்கள் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | not confirmed | Opened on 29 December 2026. Not in the department list |
| Hindu Religious and Charitable Endowments | இந்து சமய அறநிலையத் துறை | https://www.tn.gov.in/kyg_template_tn/godept_list.php | confirmed | Opened on 29 December 2026. Same words in the department list. Also compared on 28 December 2026: https://karur.nic.in/ta/department/%E0%AE%B5%E0%AF%87%E0%AE%B3%E0%AE%BE%E0%AE%A3%E0%AF%8D%E0%AE%AE%E0%AF%88-%E0%AE%AE%E0%AE%B1%E0%AF%8D%E0%AE%B1%E0%AF%81%E0%AE%AE%E0%AF%8D-%E0%AE%89%E0%AE%B4%E0%AE%B5%E0%AE%B0%E0%AF%8D-%E0%AE%A8/page/2/ |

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
