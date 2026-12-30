# Source leads for issues 48 and 50

Checked 30 December 2026. These are leads, not imported records or proof of continuous access.

## Circulars directory (issue 48)

Follow-up on 30 December 2026. The [directory](https://www.tn.gov.in/circular_notifications_dept_list.php) returned five department links. The [Industries 2026 list](https://www.tn.gov.in/circular_and_notifications.php?dep_id=MTY=&year=MjAyNg==) reported no data and linked to [2008](https://www.tn.gov.in/circular_and_notifications.php?dep_id=MTY=&year=MjAwOA==), where one document was listed. The [Public 2013 list](https://www.tn.gov.in/circular_and_notifications.php?dep_id=MjQ=&year=MjAxMw==) listed two. In-memory parser counts matched all three pages. The lists include forms and notifications. The sample links had titles but no separate date or reference. The navigation year is not an issue date. The header PDF is unrelated.

The portal returned 404 for robots.txt. See the [terms](https://www.tn.gov.in/termsofuse.php) and [privacy and copyright page](https://www.tn.gov.in/privacy.php). Collection remains off pending owner review of permissions, department and year selection, and presentation of undated documents. No files were imported.

### Earlier check

The official portal's department directory appears in the search index at https://www.tn.gov.in/circular_notifications_dept_list.php. Its indexed copy lists five departments: Industries, Investment Promotion and Commerce; Law; Public; Public Works; and Revenue and Disaster Management. The current web reader could not open the directory or robots.txt, so the department link URLs, current content, layout, reuse terms and crawler permission remain unverified. Do not enable the existing circular job or infer department URLs from this lead. First check permissions and inspect a real permitted response from the existing reachability mechanism; then compare any actual list with the existing order records.

## Medical Services Recruitment Board (issue 50)

The indexed/current page-reader result at https://www.mrb.tn.gov.in/sub_page_content.php?dept_id=ODAw&lang=MQ%3D%3D&menu_id=MTk2&submenu_id=Mzkz contains government-order lists grouped by year, including 2026 and 2025; document links are present. A subsequent page-reader request failed. Its robots.txt was not accessible to the reader. A linked document, https://www.mrb.tn.gov.in/departments_cms/uploads/tami_800/content_pdf/GOMsNo03dated09012026pdf.pdf, was returned as a two-page PDF but with no extracted text; its content, metadata and overlap with existing records have not been verified. The page result is not evidence of consistent reachability or permission for automated collection.

## Existing implementation

On the reviewed repository version, `src/server/sources.js` has `CIRCULARS=null`: the address and layout need confirmation before it can be enabled. `parseCirculars` and the deduplication test in `tests/sources.mjs` already exist. Use and extend the existing path after inspecting real authorised HTML; do not launch a second collector.

## Next check

Use the existing owner-side reachability mechanism to check robots/terms and retrieve the real source pages only if permitted. Record date and failure category; compare official PDF identity and contents against existing records before proposing ingestion. No collection, dataset update, schedule change or bypass was performed here.
