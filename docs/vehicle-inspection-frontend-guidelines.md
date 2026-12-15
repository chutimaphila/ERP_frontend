# Vehicle Inspection Frontend Guidelines

Moved verbatim from the `AGENTS.md` of `feature/vehicle-inspection` when `main` replaced `AGENTS.md` with `CLAUDE.md`. Lines below are the additions that branch made; where they conflict with `CLAUDE.md`, `CLAUDE.md` wins.

# ERP Frontend — AGENTS.md

## ERP application modules

- ERP is one application with three business modules: SAFE-OP, Vehicle Inspection, and K-PATT + KPI.
- Shared frontend/backend infrastructure, authentication, authorization, layout, and configuration belong to the ERP application. Keep each module's business logic isolated.
- SAFE-OP remains an existing module. Preserve its routes, Driver Information behavior, and `driver.read` permission contract.
- Vehicle Inspection is an active ERP module under `src/views/vehicleInspection/`. Preserve the official `vehicle.read` route and keep its real lookup API separate from the development-only mock workflow preview. Inspection round management, the 32-item checklist, drafts, and completed workflow results in the preview are synthetic and in-memory only; never present them as persisted ERP transactions or activate mock behavior in production. Backend persistence and production workflow activation remain out of scope.
- K-PATT + KPI is planned and has no implementation scope yet.
- Do not use SAFE-OP endpoints, business rules, or `driver.read` permission to implement Vehicle Inspection.
This repository contains the ERP frontend, including SAFE-OP, Vehicle Inspection, and planned K-PATT + KPI modules. Backend authentication, ERP access and database operations belong to the backend repository.

## Vehicle Inspection Responsive Design Requirements

- All Vehicle Inspection views must support desktop, tablet, and mobile devices.
- Preserve existing ERP responsive behavior and use the existing Material UI v4 theme breakpoints, spacing, layouts, and shared components.
- Follow a mobile-first approach for field inspection workflows.
- Forms, filters, tables, and cards must adapt to available screen width; use responsive tables or mobile card layouts for record lists.
- Inputs and action buttons must be touch-friendly, with full-width actions on narrow screens when appropriate.
- Prevent unintended page-level horizontal overflow and ensure long Thai text wraps without clipping or breaking the layout.
- Loading, empty, success, and error states must remain readable and responsive.
- Verify responsive behavior at representative mobile, tablet, and desktop widths before committing UI changes.
- Do not modify shared ERP layout or introduce regressions to SAFE-OP or existing ERP layouts without approval.
