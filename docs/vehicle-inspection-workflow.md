# Vehicle Inspection workflow preview

This document describes the development-only Vehicle Inspection workflow preview. Vehicle search and detail continue to use the real Vehicle Inspection API. Inspection rounds, checklist entries, drafts, and final preview submissions use synthetic frontend state and are never sent to transaction APIs or persisted in the ERP database.

## Fixed checklist

- The preview renders exactly 32 checklist items with stable IDs 1–32 in the configured order.
- The five UI groups contain 10, 5, 8, 6, and 3 items. Groups are presentation only and do not alter checklist identity or the 32-item denominator.
- Bus and Van criteria remain fixed and visible across vehicle/form types. The preview does not introduce N/A answers or editable templates.
- Checklist wording and criteria were transcribed from the approved Phase 3.3–3.4 requirements based on F-MA-003 Rev.05. The source form was not found in this repository, so the configuration could not be independently compared against the original document.
- A failed item needs a meaningful problem type and description before moving to Summary. PASS results do not submit inactive failure details.
- Optional compressed images can be attached to failed items and Addition entries. The browser re-encodes accepted JPEG, PNG, or WebP images as JPEG, which removes original EXIF metadata. Defaults are a 10 MB input ceiling, 1280-pixel maximum edge, 300 KB target, and 1 MB output ceiling. The target is best effort; unreadably aggressive compression is not guaranteed or silently replaced by retaining the original.
- Camera capture uses the browser's native file picker with `capture="environment"` where supported. Gallery selection and browser/device support require manual verification on the target device.

## Addition and correction rules

- Addition entries are optional. Each created entry must have a non-empty name and description before continuing.
- Addition entries are separate from the 32 fixed checklist items and are not included in checklist totals.
- Preview assumption requiring business confirmation: any valid Addition defect requires correction, even when all fixed checklist items pass.
- A failed checklist item or valid Addition entry requires a reinspection date. The preview requires a valid Gregorian date on or after the inspection start date. The minimum-date rule is a UI safeguard for this preview and should be confirmed before backend workflow design.

## Inspector and summary

- The inspector is manually selected from the two configured names or entered as a custom name. No default is selected, and the name is not derived from the authenticated user. This is not an authenticated identity or authorization field.
- Summary shows the round, vehicle and inspection details, separate PASS/FAIL/Addition counts, failed-item descriptions and optional image previews, reinspection date when required, inspector, and optional general remarks.
- General remarks do not affect the calculated status.
- Status is derived: `PASSED` requires all 32 results to be valid PASS with no valid Addition; `PENDING_CORRECTION` requires complete valid data and a failed checklist item or valid Addition; a saved unfinished draft is `DRAFT`. Users cannot edit the status directly.

## In-memory draft and mock submission

- Drafts preserve the selected round and vehicle, mileage, vehicle/form type, inspection date and step, answers, defect details, compressed image Blobs, Addition entries, inspector, reinspection date, and remarks.
- Drafts can be resumed or updated during the active preview session. Updating a draft does not create another entry for the same round and vehicle. Refreshing or closing the page may clear drafts, images, and submitted preview records; no LocalStorage, SessionStorage, IndexedDB, upload, or database persistence is used.
- Final preview submission validates all required fields, computes the status, prevents repeated submission, and removes the matching draft only after the in-memory result is accepted.
- A success message explicitly identifies the result as simulated and not stored in the real database. The user can inspect the next vehicle in the same round or return to rounds.

## Production boundary and future work

- The four-step workflow and mock mutation service are exposed only from the development route `/app/vehicle-inspection/workflow-preview`. Do not add them to the production route or sidebar. The official `/app/vehicle-inspection` lookup remains protected by the existing authentication and `vehicle.read` permission and uses the real API.
- This preview does not implement backend transaction persistence, file upload/storage/validation, inspection records/history, approval, electronic signatures, or backend authorization contracts. These require separately approved backend and business contracts before production use.

## Existing inspection cycles

- Regular inspection rounds are numbered 1 through 4, representing four rounds per year at three-calendar-month intervals.
- A factory's cycle starts in that factory's configured starting month. The next cycle is calculated by adding three calendar months; do not approximate this as 90 days.
- Factory starting months can differ. Do not hardcode a month to a round number. A vehicle inspected later may still belong to the factory's current cycle.
- Multiple rounds may remain open at the same time. The unique mock combination is Buddhist Era business year plus round number; changing the selected month does not make a duplicate valid.
- The preview does not model factory identity or factory-specific cycle assignments. Database-backed cycle calculation and factory configuration are not implemented.

## Calendar convention

- The whole ERP displays day, month and Gregorian year (user decision 2026-12-29); Vehicle Inspection uses Arabic numerals, and Thai month names in the `Asia/Bangkok` business timezone.
- Business-year values are stored and filtered as Buddhist Era values. Selecting 2569 matches business year 2569 directly; it is not converted to 2026.
- Internal date values and future API dates/timestamps use Gregorian calendar values. Convert a selected Buddhist Era year to Gregorian only when constructing Gregorian date or timestamp boundaries.
- Date-only values retain their calendar day when formatted. Null, missing, and invalid dates display a safe placeholder.
- `Asia/Bangkok` is used for preview defaults and display. This does not change ERP-wide or database timezone configuration.
