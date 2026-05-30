# Project Memory: Morning Meeting Lab Duty App

## Purpose

Build a beautiful, mobile-friendly web application that replaces the laboratory morning meeting Excel workflow for duty assignments, equipment checks, cleaning, compliance, scheduling, and inventory.

## Non-Negotiable Decisions

- Budget: zero-cost tools and local development first.
- Storage: local SQLite database and local backup files only; OneDrive is excluded.
- Uploaded Guidance library files are stored locally under `public/uploads/guidance`; this is suitable for the local-first version and must be revisited before online deployment.
- Development: build, polish, and test locally before considering online deployment.
- Docker: not used at the beginning.
- Source workbook: `Morning Meeting Explanation Sheets.xlsx` is preserved unchanged as a reference.
- Conflict rule: corrected written requirements override older workbook structure or labels.

## Current Stack

- Next.js App Router `16.2.6` with React `19.2.6` and TypeScript.
- Tailwind CSS `4.3.0` with shadcn/ui-prepared local components.
- Prisma ORM `7.8.0` with SQLite at `prisma/dev.db`.
- Local three-path login: Admin requires `LOCAL_ADMIN_PASSWORD`, Host manages operational morning work, and students may view/report their own assigned rotating-duty problem. Real authentication is required before online deployment.
- Current local login rules: Admin identity must be active staff or supervisor plus the local password; Host identity is active student, postdoc, or staff; Student access is active student roles only. Old inactive demo login cookies are rejected by `getCurrentProfile`.

## Confirmed Rules

- Demo semester: `Demo Semester - Replace Before Real Use`, `2026-04-01` to `2026-09-30`.
- English interface with bilingual task/equipment names where present in source data.
- Semester week formula: `floor((check_date - semester_start_date) / 7) + 1`.
- Odd semester weeks use First week templates; even weeks use Second week templates.
- Daily duties: Draining board, Organic solvents & garbage, and 315 checking; up to two assigned people; confirmed the following day.
- Equipment check occurrences allow up to three assigned people.
- Pipette display mapping: circle mark = Completed, `x` = In progress, square mark = Under Maintenance, triangle mark = Under Cleaning.
- Role assignments allow up to three people; person 1 is the lead.
- Room cleaning groups allow up to six people per semester.
- 813 cleaning uses two people; odd weeks = Autoclave, even weeks = Refrigerators.
- LC-QTOF-MS has one responsible person for the entire semester, with daily weekday status records and notes.
- MPLC PURE C-850 has weekly status, notes, and up to two assigned people.
- Compliance modules each have one person in charge for the whole module.
- Waste disposal requires supervisor confirmation.
- After-hours/weekend approval is not handled inside this app; the policy points users to the dedicated Slack channel.
- Professional workflow display rule: dated operational records are shown one selected date at a time; navigation moves through dates in first-to-last order. Assignment balancing information is shown only as optional planning support, not on the morning meeting display.
- Numeric display order uses natural ordering so labels such as `Student 9`, `Student 10` and `No.9`, `No.10` appear in human order.
- People eligibility rules: supervisors are not duty-assignment candidates; secretaries appear only for room-cleaning groups; daily rotating duty uses active students only; general duty assignment uses active students, postdocs and staff; room-cleaning groups additionally allow secretaries.

## Database Foundation

- Semesters, people, local access profiles, rooms, equipment, safety topics, NMR types, roles, and role assignments.
- Task templates, task occurrences, duty assignments, and duty counts.
- Equipment check templates, occurrences, and assignments.
- Pipettes, pipette schedules, and pipette occurrences.
- Cleaning groups and cleaning occurrences.
- Compliance modules/records, waste disposal records, and safety schedules.
- Inventory columns, guidance library items, policy pages, comments, attachments, app settings, and backup logs.

## Seed Decisions

- The starter originally used `Student 1` to `Student 25`, `Staff 1` to `Staff 25`, plus demo admin and supervisor. The current local database has been synced to the real lab list with `npm.cmd run people:sync-real` and cleaned with `npm.cmd run people:cleanup-demo`.
- Active real people after sync: supervisors `Atsushi KUME (Professor)`, `Kuniyoshi SHIMIZU`; secretaries `Tajika`, `Watanabe`; staff `Tomimatsu`, `Dr. Xu`, `Dr. Isa`, `Dr. Wang`, `Inoue`, `Dr. Nagata`, `Dr. Matsumoto`; postdocs `Dr. Waleed`, `Dr. Moataz`, `Dr. Amira`, `Dr. Moustafa`, `Takehara`; PhD `Tanvir`, `Yankun`, `Meng`, `Kaya`; master `Shin`, `Matar`, `Mori`, `Jonathan`, `Kita`, `Ryu`, `Kotoge`, `Nagao`, `Ono`, `Lee`, `Kawasaki`, `Danke`, `Fei`, `Zheng`; research `Jeshi`; bachelor `Goto`, `Kuriyama`, `Tano`, `Nagano`.
- Equipment: 92 corrected First/Second-week templates.
- Pipettes: 24 inventory entries and 24 checking schedules.
- Inventory: 39 analytical columns and 6 preparative columns.
- Preserve `Agilnet technologies` pending confirmation that it should become `Agilent technologies`.
- Guidance workbook tabs start as library/material records; four user-supplied poster images are displayed locally in the Guidance library gallery. New uploaded images now join the poster gallery, while PDFs/manuals and other resources appear in searchable student tables.
- SFFPS lab logo is stored at `public/brand/sffps-logo.png` and used in the app shell.
- Local launch helper files were added at the project root: `START_MORNING_MEETING_APP.bat` for double-click startup and `LOCAL_SITE_README.md` with the local URL `http://localhost:3000`.
- Demo operational seed includes compliance checklists, four safety/patrol examples, room cleaning groups, waste monthly rows, and specialist instrument schedules.

## Implemented Features

- Responsive dashboard, dashboard shortcuts, expandable no-sideways-scroll mobile navigation, consistent full-width form fields, selected-day navigation controls, cards, badges, and three-path local login with Admin password entry.
- People management with visible mobile edit cards, editing/activation controls, student numbering, and safe remove controls for ordinary members of every type. Built-in demo login identities are protected.
- Real people sync command and eligibility-aware login/dropdowns for Admin, Host, Student access, daily duties, general duties, room cleaning, and Duty Compass.
- Obsolete demo/placeholder people have been removed from the visible system. Generated assignments that pointed to ineligible placeholders were moved to real eligible members, obsolete local demo profiles were deleted, and old demo checked-by audit links were cleared.
- Signed-in members now see a personal dashboard section: daily/check duties, weekly/scheduled duties, and equipment checks, sorted from earliest to latest with links to the relevant work pages.
- Role management with visible saved assignments and up to three assigned holders per role.
- Semester creation/activation with optional copied role assignments and preserved historical terms.
- Morning meeting confirmation uses fast `Mark completed` actions with expandable exceptional outcomes/notes, plus compact Admin/Host assignment editing for up to two people directly on each of today's rotating-duty cards. Completion review opens the newest pending previous date first and lets the host switch dates or correct records.
- Semester-generated equipment checks, single-day QR-ready equipment pages, fast completion/status updates, and assignment editing for up to three people. Admin or Host can apply an assignment to one date or every matching semester occurrence. Morning meeting now displays all synchronized checks for today rather than truncating the list.
- Pipette management with a one-selected-day check workspace, per-day responsible-person reassignment, fast completion/status entry, concise naturally sorted room inventory, and a separate expandable recurring-assignment schedule.
- Room cleaning group assignment and editable 813 weekly cleaning status shown for the week covering the selected date.
- Waste disposal monthly workflow with assignments, dates, can totals, notes, a selected confirming supervisor, and supervisor confirmation.
- Compliance workflow with module owners and student checklist status records.
- Safety guide and patrol scheduling with assignments, status entry, a daily operations view, an explicit full-semester planning view, and admin editing of existing planned dates/topics/people.
- LC-QTOF-MS daily status records controlled by one semester responsible-person assignment, and MPLC PURE C-850 weekly records with per-week assignments and notes, displayed for a selected day.
- Duty Compass replaces the broad leaderboard/matrix: users choose one responsibility for fair next-assignment guidance and recorded follow-up, then choose a member for a compact task passport. Future generated schedules are excluded from its due-to-date counts. The next-assignment guide now shows up to eight eligible candidates.
- Column inventory additions and selected-record editing, plus a Guidance library poster gallery and searchable materials tables.
- Guidance library admin creation supports named materials with descriptions, links, and local image/PDF uploads. Uploaded image records display like the original poster resources; PDF/manual/procedure resources are separated into searchable tables.
- Admins can delete Guidance library database records from the materials tables. Uploaded image records can also be removed from the gallery record view. Deleting a record removes it from the app UI; uploaded files are not physically erased from disk yet, to avoid accidental file loss.
- Text-only after-hours/weekend policy page.
- Master data overview for stable rooms, equipment, safety topics, NMR types, roles and task templates.
- QR-ready link directory for main workflow and equipment detail URLs. It prepares future QR use without generating QR image files yet.
- Additional workbook modules page for NMR System, Freeze Dryer, wash basin management, Deep Cleaning, Cardboard, HPLC System, Ordering Person and checkout procedures. These now link to simple starter tabs where the workbook logic is clear, without adding unnecessary points or complicated approvals.
- NMR System has its own tab at `/nmr-system`. It shows the workbook request fields, weekday request contacts, and a simple student sample-count tracker.
- Freeze Dryer has its own tab at `/freeze-dryer`. It creates one weekly 5-809 record per semester week, allows up to two duty-eligible assignees, and includes Excel-derived oil/filter/dust check guidance.
- HPLC System has its own tab at `/hplc-system`. It records responsible people and notes for HPLC 1220 and HPLC 1260.
- Ordering Person has its own tab at `/ordering-person`. It records staff/supervisor contacts for 809 Solvents, HPLC related, LC-MS related, 813/315, 809, and Daily ordering areas.
- Checkout procedures has its own tab at `/checkout-procedures` and a compatibility link at `/workbook-modules/checkout-procedures`. It now follows the Excel checklist: assigned task transfer, glassware, space, desk, samples, final check status, and sensei confirmation. Completed 100% records collapse to a compact summary with an expand control.
- Admins can delete mistaken checkout procedure records from `/checkout-procedures`.
- Cardboard duty has its own tab at `/cardboard`. It creates one Thursday row per active semester week and allows up to two student assignees per row. The procedure text follows the Excel sheet: collect cardboard/shredded paper from rooms and take it to recycling storage; record when collection is not needed.
- Deep cleaning has its own tab at `/deep-cleaning`. It is a simple twice-yearly planning module where Admin/Host can create cleaning events, set the cleaning date, and choose supervisors/coordinators from the full active member list.
- Wash basin management has its own tab at `/wash-basin`. It creates one weekly 808/809 row per semester week, supports two student assignees per week, includes the five Excel-derived check duties, and has an auto-fill action that rotates through the student list.
- Cleaning duties now include dated Tuesday/Friday room-cleaning occurrences in addition to room groups and 813 cleaning. The Cleaning page can create missing Tue/Fri room rows, show the rooms due on a selected day, and let Admin/Host mark each room completed or record notes/problems. Student dashboards include upcoming room-cleaning rows when the student belongs to that room's semester group.
- Release readiness page showing remaining original-scope decisions before real use.
- Release readiness is now a live launch checklist. It counts real active data for people, roles, daily duties, equipment, pipettes, room cleaning, compliance, waste, safety, specialist instruments, library records and backup logs, then links directly to the page needing attention.
- Expanded CSV exports and safe SQLite backup snapshots into `backups/`.
- Expanded CSV exports and safe SQLite backup snapshots into `backups/`. Admin exports include people, semesters, roles, daily duties, equipment checks, pipettes, instruments, cleaning, waste disposal, compliance, safety, inventory and guidance-library records.
- Operational CSV exports are sorted chronologically from first date to last date, matching the on-screen workflow.
- Narrow-screen card layouts for People, Roles, Pipettes, and Column Inventory keep editing controls visible.
- User confirmed daily and weekly assignments should remain manual, except tools may keep semester-wide apply buttons where useful. Do not add automatic daily/weekly rotation generation unless explicitly requested later.
- NMR System now uses the corrected operational workflow: the old read-only "Request fields from Excel" card was removed, NMR responsible people are assigned per semester for two systems, requests include a system dropdown for "NMR at Faculty of Agriculture" and "NMR at Faculty of Engineering", any active lab member can be selected as the sample user, and each request has a Complete button. The NMR tracker counts completed requests only, so it updates when a request is marked complete.
- Signed-in member dashboards now include the member's NMR requests alongside other daily/check duties, so users can see pending or upcoming NMR sample submissions from the main page.
- Compliance records now have a fast Complete button that preserves existing detail fields, while detailed status/evidence/date editing stays tucked inside an expandable panel.
- Release readiness now checks active-semester naming, NMR system responsible contacts, and workbook weekly module rows for Cardboard, Wash basin, and Freeze Dryer. It also includes a recommended local trial sequence.
- Admin settings are summarized in readable cards instead of exposing raw JSON settings.
- Admin dashboard now includes a protected expandable reset section with a "Clear active-semester assignments" button. It creates a local SQLite backup first, then clears active-semester assignment memory and task statuses while preserving people, rooms, equipment, inventory, library records, and generated schedule rows.
- Sidebar navigation was reorganized into a nested, less crowded structure: Dashboard; Morning meeting with Daily Duties, Equipment Checks, Special Instruments, LC-QTOF-MS, MPLC, and Safety; Pipette Management System; cleaning-related modules; Chemical Profiling Systems; Compliance Management; Laboratory Database; Administrative Tools; Additional workbook modules; and Release readiness. "Pipettes Checking System" and "Lab Protocols" are visible as disabled future placeholders.
- Added page anchors so nested sidebar links can jump directly to LC-QTOF-MS, MPLC Pure C-850, Insurance, Security software, and Risk assessment sections.
- Sidebar nested groups now open by hover on desktop instead of staying expanded after click. The small-screen "Open app menu" keeps the tree visible inside the mobile menu so phone users can still reach nested pages.
- Special Instruments is split into separate workspaces: `/lc-qtof-ms` for LC-QTOF-MS semester responsibility/daily checks and `/mplc-pure-c850` for MPLC PURE C-850 weekly checks. `/instruments` is now an overview hub.
- MPLC weekly records stay visible for the current week and older unfinished weeks until they are completed, so they no longer disappear just because the selected day is not Monday.
- The same MPLC visibility rule is applied to the Morning meeting board and signed-in member dashboard, so weekly MPLC work remains visible outside Monday until completion.
- Compliance Management is split into separate pages: `/compliance/insurance`, `/compliance/security-software`, and `/compliance/risk-assessment`. `/compliance` is now an overview hub.
- Before the pipette checking system work, a working-site snapshot was created at `backups/site-snapshots/morning-meeting-working-site-2026-05-29_18-13-40.zip`, with a SQLite snapshot at `backups/site-snapshots/dev-db-2026-05-29_18-13-40.db`.
- Added the Pipette Checking System at `/pipette-checking`. It is separate from the existing `/pipettes` daily schedule so routine responsibility tracking stays fast while detailed weighing/calibration checks have their own workflow.
- Added database tables for pipette models, model criteria, detailed check sessions, and per-weighing photo evidence. Existing `pipettes` can now optionally link to a pipette model.
- Synced 61 pipette model records and 142 model criteria from the visible uploaded manuals: DLAB/AS ONE MicroPette Plus, Nichipet EX II, Nichipet EX III, Nichipet Premium, and Nichipet EX Plus II.
- Thermo Scientific Finnpipette is now seeded from the uploaded manual. The model library includes single-channel variable, multichannel variable, and fixed-volume Finnpipette records.
- Pipette detailed checking supports routine mode with 3, 5, or 10 weighing tries at only the highest target volume, and post-cleaning calibration mode fixed to 10 tries across all manual target volumes. Weighing photos are recommended but optional.
- Detailed pipette checks calculate measured volume from measured mass and Z factor, then calculate mean volume, systematic error percent/uL, CV percent, and pass/fail against the selected model's criteria.
- Admins can add new pipette models manually, add criteria to a model, hide models from active selection, link physical inventory pipettes to models, and delete detailed check records. Signed-in users can submit detailed check records.
- Freeze Dryer now follows the confirmed odd/even rule: odd semester weeks use Freeze Dryer No.1 and even semester weeks use Freeze Dryer No.2. The page displays oil-index color visualization and stores oil index plus notes together.
- LC-QTOF-MS now shows the Excel checklist as a clean read-only reference panel. It remains one responsible person for the semester, with daily completion/status records below.
- Compliance tracking now has cleaner record cards. Insurance stays simple, Security software has a screenshot/evidence note, and Risk assessment has submission and return date fields.
- Guidance Library original poster resources are now normal database records instead of hard-coded-only gallery items. The local sync command `npm.cmd run library:sync` restores built-in poster records and existing files from `public/uploads/guidance`.
- Cardboard, Wash basin, and Freeze Dryer pages now prioritize fast completion buttons, with problem/manual status and notes inside expandable sections.

## Current Local Data State: 2026-05-28

- Active demo semester is running with the real lab member list synced into the local database and obsolete demo people removed from visible records.
- Current database has 69 compliance checklist entries for the 23 active students across three compliance modules, reset to not started with no module owner assigned.
- Current database has 157 specialist instrument occurrences.
- Current active-semester LC-QTOF-MS records have no responsible person after the clean assignment reset. Assign the semester responsible person in **Special instruments** before operational use.
- Current database shows 5 safety/patrol schedule entries.
- Current database has 10 cleaning groups and 6 waste disposal monthly records.
- The previously manually added `Muhammed Al-Jeshi` record was merged into the official `Jeshi` research-student record so duplicate Jeshi entries are avoided.
- Assignment memory was intentionally reset on 2026-05-28 with `npm.cmd run assignments:reset-clean`. The command created `backups/pre-assignment-reset-2026-05-28T03-59-15-977Z.db`, kept all 39 active real members, and cleared active-semester role assignments, duty assignments, duty counts, equipment assignees, pipette assignees, cleaning members, compliance owners, waste assignees, safety assignees, and extra-module records to zero.
- Do not reseed without warning because seeding clears local edits. If reseeding is unavoidable, run `npm.cmd run people:sync-real` and `npm.cmd run people:cleanup-demo` afterward. Use `npm.cmd run assignments:reset-clean` only when the lab intentionally wants to clear assignment memory again.

## Verification Completed

- Verified all new or expanded routes in the in-app browser: compliance, waste disposal, safety, cleaning, pipettes, contributions, special instruments, roles, inventory, and guidance.
- Verified the corrected assignment workflow UI: LC-QTOF-MS semester responsibility, pipette recurring assignee editing, 813 weekly assignment editing, equipment semester-wide assignment controls, editable safety planning, and waste supervisor selection.
- Verified the redesigned Daily duties and Morning meeting views in the live in-app browser on a narrow screen: aligned date navigation, concise duty cards, no repeated workload labels, and no horizontal overflow.
- Verified the revised Morning meeting completion-review control in the live app: opening the board selects the newest pending previous date, while an older date can be opened and offers a jump back to the newest pending record.
- Verified the Guidance library visual gallery loads the four supplied poster images correctly without browser errors.
- Verified the previous Pipettes and activity views before the current operational-access and Duty Compass revision; the current revision requires the validation pass below.
- Verified the three local sign-in paths visually: Admin password entry, Host access and student access; signed into the local Admin session for operational screen testing.
- Verified that Morning meeting and Equipment checks show the same complete set of 13 equipment records for May 27, 2026; the prior board limit of eight checks has been removed.
- Verified on a narrow screen that Pipettes shows per-day assignee editing, fast completion, separate recurring planning, and natural pipette order (`No.9` before `No.10`).
- Verified the redesigned Safety card layout on a narrow screen with aligned creation fields, responsible-member/notes panels and quick completion.
- Verified Duty Compass focuses on one responsibility, exposes member passports, excludes future schedules from current totals, and recommends active students rather than Admin/Staff accounts.
- Verified after the user's clarification that Release readiness, Master data, QR links and Additional workbook modules open in the live app with no browser warnings, and the readiness page no longer treats Pursue Goal as an app section.
- Verified in the live browser that Admin login lists supervisor/staff identities, Student access includes bachelor students, daily-duty assignment excludes postdocs/secretaries/supervisors, room-cleaning assignment includes Tajika and Watanabe, and Duty Compass shows the eight-candidate guide.
- Verified the login page again after invalidating old demo profiles: Admin identity choices are supervisors/staff, Host choices are students/postdocs/staff, and Student choices are active students.
- Verified in the live browser that People no longer displays demo/archived placeholder text, student sign-in as Jeshi shows a personal dashboard with assigned duties, and Additional workbook modules opens as a reference-only page.
- Verified safe member removal and narrow-screen People editing earlier in this session.
- `npm.cmd run lint`, `npx.cmd tsc --noEmit`, `npm.cmd test`, and `npm.cmd run build` pass after the real-people and eligibility-rule update.
- Verified after the clean assignment reset that the database keeps 39 active real members, has no active demo-like people, and has zero active role/duty/equipment/pipette/cleaning/safety/extra-module assignments. The dashboard still opens at `http://localhost:3000/` and shows empty personal duty groups until new real assignments are entered.
- Verified Additional workbook modules in the live browser as a reference-only page: no starter-record creation button, no owners, and clear text stating no duties, points, tracking, or reminders are created from those topics.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after the clean assignment reset and extra-module reference-only change.
- Verified in the live browser that the SFFPS logo appears in the shell, the narrow viewport has no horizontal overflow, Additional workbook modules links to the started Checkout procedures workspace, and the Checkout procedures page opens as a materials-only workflow.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after adding the logo layout, Guidance uploads, and Checkout procedures workspace.
- Reconnected the local app at `http://localhost:3000/` after the development server was off. The dashboard is visible again in the in-app browser.
- Ran `npm.cmd run assignments:reset-clean` again on 2026-05-28 after a few assignment rows were present; the command created `backups/pre-assignment-reset-2026-05-28T13-54-43-989Z.db` and returned active assignment counts to zero while preserving 39 active real members.
- Dashboard and Morning meeting pending-confirmation logic now count only previous daily-duty records that actually have assigned people. This prevents a clean reset from showing a false backlog of unassigned generated dates.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, and `npm.cmd test` pass after the reconnect cleanup patch.
- Generated active-semester rows for the new modules: 26 Cardboard Thursday rows, 27 Wash basin weekly rows, and 54 Wash basin student assignment rows. Cardboard remains unassigned until Admin/Host chooses students.
- Verified in the live browser that `/checkout-procedures`, `/cardboard`, `/deep-cleaning`, `/wash-basin`, and `/workbook-modules` render without page errors and show the expected started module content.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after adding Checkout procedures, Cardboard, Deep cleaning, and Wash basin tabs.
- Generated 27 active-semester Freeze Dryer weekly records for the current active semester.
- Verified in the live browser that `/library`, `/checkout-procedures`, `/freeze-dryer`, `/nmr-system`, `/hplc-system`, `/ordering-person`, and `/workbook-modules` render without page errors and show the expected updated content.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after adding the remaining workbook starter tabs, Guidance Library resource-table redesign, and completed-checkout collapse.
- Generated 520 active-semester Tuesday/Friday room-cleaning records for the current active semester.
- Verified in the live browser that `/library`, `/checkout-procedures`, `/cleaning?date=2026-04-03`, and `/` render without page errors after adding admin delete controls and room-cleaning dated tracking.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after adding checkout deletion, Guidance Library deletion, dated room-cleaning rows, and room-cleaning dashboard visibility.
- Added the one-click local start file and local site README, restarted the local dev server, confirmed `http://localhost:3000` responds with HTTP 200, and fixed the SFFPS logo aspect-ratio warning.
- Updated `/readiness` into a live operational launch checklist, expanded Admin CSV exports for semesters/roles/guidance library, and added clearer current/future use guidance to `/qr-directory`.
- Verified in the live browser that `/readiness`, `/admin`, and `/qr-directory` render without page errors after the finalization pass.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after the readiness/export/QR directory update.
- Synced the Guidance Library defaults into the local database on 2026-05-29; current database had 10 guidance records afterward, including the four original poster images and existing uploaded local files.
- Updated 27 current Freeze Dryer rows to the confirmed odd/even No.1/No.2 rule.
- Verified `/nmr-system`, `/freeze-dryer`, `/instruments`, `/compliance`, and `/library` return HTTP 200 from the running local app after the latest workflow upgrades.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after adding NMR request records, Freeze Dryer oil color visualization, LC-QTOF-MS read-only checklist, compliance detail fields, database-managed guidance records, and fast weekly-duty completion controls.
- Verified `/nmr-system` and `/readiness` return HTTP 200 after correcting the NMR workflow to semester-level system responsibility, all-member request users, and completion-based tracking.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after the corrected NMR workflow update.
- Verified `/`, `/readiness`, `/compliance`, and `/admin` return HTTP 200 after the dashboard/readiness/compliance/admin polish pass.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after adding dashboard NMR visibility, fast compliance completion, smarter release readiness checks, and readable admin setting summaries.
- Ran `npm.cmd run assignments:reset-clean` on 2026-05-29. It created `backups/pre-assignment-reset-2026-05-29T06-34-59-879Z.db`, kept 39 active people, and cleared role assignments, duty assignments, duty counts, equipment assignments, pipette assignments, cleaning group/occurrence assignments, compliance owners, waste assignments, safety assignments, and NMR/HPLC/ordering assignment-style app settings to zero.
- Verified assignment-reset counts after the reset: 39 active people, 0 role assignments, 0 duty assignments, 0 equipment assignments, 0 pipette assigned checks, 0 cleaning assignments, 0 compliance owners, 0 waste assignments, 0 safety assignments, and 0 assignment-style app settings remaining.
- Verified `/admin`, `/readiness`, and `/` return HTTP 200 after adding the manual assignment-reset button.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after adding the Admin assignment-reset button and running the reset.
- Verified `/readiness`, `/instruments`, and `/compliance` return HTTP 200 after reorganizing the sidebar and adding section anchors.
- `npx.cmd tsc --noEmit`, `npm.cmd run lint`, `npm.cmd test`, and `npm.cmd run build` pass after the nested sidebar navigation update.
- Verified in the in-app browser that `/lc-qtof-ms`, `/mplc-pure-c850`, `/compliance/insurance`, `/compliance/security-software`, and `/compliance/risk-assessment` render after splitting Special Instruments and Compliance.
- `npm.cmd run build` passes after the hover sidebar behavior, split instrument pages, MPLC persistent weekly display, split compliance pages, and QR/dashboard link updates.
- Applied migration `20260529092437_pipette_checking_system` and ran `npm.cmd run pipettes:sync-models`; the local database now has 61 active pipette models and 142 criteria.
- Verified in the live in-app browser that `/pipette-checking` renders on `http://localhost:3000` after refreshing the development Prisma client cache.
- `npm.cmd run build` passes after adding the pipette checking database layer, model sync script, sidebar/QR/readiness links, detailed checking page, model management cards, photo-required weighing forms, and pass/fail calculation actions.
- Created safety snapshots before the pipette polish: `backups/site-snapshots/morning-meeting-before-pipette-polish-2026-05-29_20-18-44.zip` and `backups/site-snapshots/dev-db-before-pipette-polish-2026-05-29_20-18-44.db`.
- Applied migration `20260529113252_pipette_checking_polish`, regenerated Prisma, and ran `npm.cmd run pipettes:sync-models`; the local database now has 102 active pipette models and 233 criteria.
- Pipette checking was split into cleaner subpages: `/pipette-checking` for checks and records, `/pipette-checking/inventory-models` for linking physical inventory pipettes to manual models, and `/pipette-checking/models` for Admin model/criteria management.
- Z factor default is now `1.0034`. The page suggests a Thermo-table Z factor from temperature plus air pressure; humidity is recorded separately because the manual table does not use humidity directly for Z selection.
- Verified in the in-app browser that `/pipette-checking`, `/pipette-checking/inventory-models`, and `/pipette-checking/models` render without page errors and include Thermo/Finnpipette content. Verified routine mode shows only the 200 uL high-volume target for a 20-200 uL Thermo model, while post-cleaning mode shows 200, 100, and 20 uL.
- Verified optional-photo submission by creating one temporary Thermo 20-200 uL routine record without photos; the popup opened, showed Pass, and displayed the "No photo uploaded" placeholders. The temporary test record was removed afterward, leaving zero detailed pipette check records in the database.
- `npm.cmd run build` passes after the Thermo Finnpipette seed, optional photos, high-volume routine mode, Z factor polish, popup-ready record view, and new subpage navigation.

## Remaining Boundaries

- Local role login and Admin password are convenient development access, not secure online authentication.
- Assignment memory is currently blank by design. Real role, daily duty, equipment, pipette, cleaning, compliance, safety, waste, LC-QTOF-MS, and MPLC assignments must be entered by Admin or Host before operational use.
- Assignment memory was cleared again on 2026-05-29 during the final audit. Real assignments must now be re-entered before any realistic trial.
- Policy wording and safety/waste schedules require laboratory review before real operational use.
- Guidance uploading supports local image and PDF files. Other file types still require links or a later upload-expansion pass.
- QR image generation is intentionally postponed until the workflow modules are finalized.
- Full multilingual support for Japanese and Chinese is not implemented yet. Best timing: add the translation structure soon, but finish detailed translations after major screens stabilize.
- Sidebar placeholder still not implemented: Lab Protocols. Pipettes Checking System is now implemented.
- Room cleaning now has date-by-date Tuesday/Friday rows, but the exact lab confirmation routine still needs review after real users try it.
- Workbook-only modules are now starter workflows where the Excel logic was clear. NMR, Freeze Dryer, HPLC System, Ordering Person, Wash basin, Deep Cleaning, Cardboard, and checkout procedures still need real lab review before being treated as official policy.
- User correction: "Pursue goal" referred to the Codex working mode, not a web-app section. Do not add a Pursue Goals feature unless the user explicitly asks for one later.

## Local Running Instructions

From the project folder in PowerShell:

```powershell
npm.cmd install
npx.cmd prisma migrate dev
npx.cmd prisma db seed
npm.cmd run dev
```

Open `http://localhost:3000`.

After installation, the app can also be started by double-clicking `START_MORNING_MEETING_APP.bat` in the project folder.

## Next Major Steps

1. Enter real assignments for roles, daily duties, equipment checks, pipettes, cleaning, compliance, safety, waste, LC-QTOF-MS and MPLC.
2. Link each physical inventory pipette to its real model in `/pipette-checking/inventory-models`, then run one test detailed check from `/pipette-checking` before official use.
3. Decide whether to implement visible QR image generation, Lab Protocols, or deeper HPLC/Ordering workflows after lab review.
4. Run a local morning-meeting trial, then migrate authentication/database only after local approval.
