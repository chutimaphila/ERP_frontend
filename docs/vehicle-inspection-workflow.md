# Vehicle Inspection workflow preview

This document describes the frontend development preview. Inspection rounds and workflow input are held in memory only, reset on refresh, and are not saved to the ERP database. The official Vehicle Lookup route continues to use the real Vehicle Inspection API. Mock transaction features remain development-only.

## Inspection cycles

- Regular inspection rounds are numbered 1 through 4, representing four rounds per year at three-calendar-month intervals.
- A factory's cycle starts in that factory's configured starting month. The next cycle is calculated by adding three calendar months; do not approximate this as 90 days.
- Factory starting months can differ. Do not hardcode a month to a round number. A vehicle inspected later may still belong to the factory's current cycle.
- Multiple rounds may remain open at the same time. The unique mock combination is Buddhist Era business year plus round number; changing the selected month does not make a duplicate valid.
- Round status filters are `open`, `closed`, and `pending_correction`. The preview status values are synthetic examples, not saved ERP workflow state.
- The preview does not model factory identity or factory-specific cycle assignments. Database-backed cycle calculation and factory configuration are not implemented.

Round records keep structured `roundNumber`, `month`, Buddhist Era `year`, `remarks`, and `status` values. The displayed Thai title is generated from those fields and is not used to filter or identify a round.

## Calendar convention

- Vehicle Inspection screens display Buddhist Era years, Arabic numerals, and Thai month names in the `Asia/Bangkok` business timezone.
- Business-year values are stored and filtered as Buddhist Era values. Selecting 2569 matches business year 2569 directly; it is not converted to 2026.
- Internal date values and future API dates/timestamps use Gregorian calendar values. Convert a selected Buddhist Era year to Gregorian only when constructing Gregorian date or timestamp boundaries.
- Convert between calendar years only when the source calendar is known. Do not infer it from the year magnitude or convert an existing Buddhist Era business year twice.
- Date-only values must retain their calendar day when formatted. Null, missing, and invalid dates display a safe placeholder.
- `Asia/Bangkok` is used for preview defaults and display. This does not change ERP-wide or database timezone configuration.

## Preview boundaries

The workflow preview is for UI and navigation review. Vehicle search and vehicle detail use the existing real API integration; round creation and inspection input are synthetic in-memory data. Do not add LocalStorage persistence, database writes, mock fallback for API failures, inspection checklist questions, draft submission, or final submission in this phase.
