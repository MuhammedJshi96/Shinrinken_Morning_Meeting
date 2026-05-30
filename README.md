# Morning Meeting Lab Duty App

A local-first starter web app for Shinrinken Laboratory morning meeting duties and equipment checks. It runs only on your computer at first, uses a local SQLite database, and does not use OneDrive or Docker.

## What Is Included

- A polished dashboard and calm morning meeting screen with selectable previous-day completion review.
- Three local access choices: password-protected Admin, operational Host, and student viewing/reporting access.
- Real lab people can be synced with `npm.cmd run people:sync-real`; supervisors/staff may use Admin with the password, eligible lab members may use Host, and students have individual student access.
- Signed-in members see their own assigned daily duties, weekly/scheduled duties, and equipment checks directly on the dashboard.
- No-code admin management with a compact people table/editor and focused role assignment screen for up to three people per semester role.
- Semester management with fresh generated schedules and archived old semesters.
- Daily rotating duties: Draining board, Organic solvents & garbage, and 315 checking.
- A clean pipette workspace with day-specific assignee changes, daily checks, room-grouped inventory, and an expandable First/Second-week assignment schedule.
- Equipment checks generated from semester weeks: odd weeks are First week; even weeks are Second week, with one-save recurring semester assignments.
- Stable equipment pages suitable for future QR codes.
- Editable cleaning management: 813 weekly checks plus room cleaning groups.
- Waste disposal with designated supervisor confirmation; compliance records; editable safety guide and patrol scheduling.
- LC-QTOF-MS semester-holder assignment with daily status tracking, and MPLC PURE C-850 weekly assignments/status tracking.
- Duty Compass: focus on one task for fair next-assignment guidance, then open an individual member duty passport, counting duties due through today rather than future generated schedules.
- SFFPS lab logo branding and a wider desktop layout that uses more browser space while keeping the mobile layout compact.
- Editable column inventory records and a visual guidance library using the supplied training posters.
- Admins can add Guidance library materials with a name, notes, link, or local PNG/JPG/WebP/GIF/PDF upload.
- After-hours policy page, expanded CSV exports, and local database backup.
- Master data overview, QR-ready link directory, started extra workbook module list, and a live release-readiness checklist for launch review.
- Checkout procedures has its own tab with the Excel-derived leaving checklist, simple check marks, check status, and sensei confirmation.
- Cardboard duty has its own Thursday weekly tab and allows up to two student assignees per week.
- Deep cleaning has its own twice-yearly planning tab for setting cleaning dates and supervisors/coordinators from the full active member list.
- Wash basin management has its own weekly tab for 808/809 checks, with two student assignees per week and an auto-fill option.

The current local database has been converted to the real lab member list. If you reseed the database later, run the real-people sync and cleanup commands again.

## Before You Begin: Install Free Tools

Use only official websites:

1. **Browser**: Google Chrome from [google.com/chrome](https://www.google.com/chrome/) or Microsoft Edge from [microsoft.com/edge](https://www.microsoft.com/edge).
2. **VS Code**: download the Windows installer from [code.visualstudio.com](https://code.visualstudio.com/). Keep the normal installation options.
3. **Git for Windows**: download from [git-scm.com/download/win](https://git-scm.com/download/win). The default options are suitable; this also installs Git Bash.
4. **Node.js LTS**: download the LTS Windows installer from [nodejs.org](https://nodejs.org/). Node.js is the program that runs this app locally.

Docker is not needed. A GitHub account is optional and can be used later for private code backup.

### Confirm The Tools Installed

Open **PowerShell** from the Windows Start menu and run:

```powershell
node --version
npm.cmd --version
git --version
code --version
```

Success means each command shows a version number. Use `npm.cmd` in PowerShell if Windows blocks `npm.ps1` scripts.

## Step 1: Unzip And Open The Project

1. Right-click the ZIP file and choose **Extract All**.
2. Choose a normal local folder such as `Documents`; do not place the project in OneDrive.
3. Open VS Code.
4. Select **File > Open Folder** and choose the extracted `morning-meeting-lab-duty-app` folder.
5. In VS Code, select **Terminal > New Terminal**.

Success looks like this file being visible in the left panel: `README.md`.

## Step 2: Install The App Packages

In the VS Code terminal, make sure the current folder is `morning-meeting-lab-duty-app`, then run:

```powershell
npm.cmd install
```

This downloads the free software libraries listed in `package.json`.

Success looks like a new `node_modules` folder and no red error message at the end.

Common error: if PowerShell says scripts are disabled, use `npm.cmd install`, not `npm install`.

## Step 3: Create The Local Database

Run:

```powershell
npx.cmd prisma migrate dev
```

A **database** is where the app stores people, duties, and check records. SQLite keeps it in one local file at `prisma/dev.db`.

Success looks like a message that migrations were applied and the Prisma client was generated.

On the very first run, if Prisma asks for a migration name, type:

```text
init
```

## Step 4: Add Starter Data

Run:

```powershell
npx.cmd prisma db seed
```

This loads the starter semester, equipment schedule, pipettes, columns, compliance checklists, safety examples, cleaning groups, waste records, and instrument schedules.

Success looks like:

```text
Seed complete: 92 equipment templates, 24 pipettes, 24 pipette schedules, 39 analytical columns, 6 preparative columns.
```

For the current real Shinrinken member list, then run:

```powershell
npm.cmd run people:sync-real
npm.cmd run people:cleanup-demo
```

## Step 5: Run The Local App

Run:

```powershell
npm.cmd run dev
```

Open this browser address:

[http://localhost:3000](http://localhost:3000)

Success looks like a soft green scientific dashboard titled **Good morning, lab team**, with cards for pending confirmations, equipment checks, and rotating duties. It will show the clearly labelled demo semester.

### Easiest Start Later

After the app has already been installed once, you can double-click this file in the project folder:

```text
START_MORNING_MEETING_APP.bat
```

The local website address is also written in `LOCAL_SITE_README.md`.

### Admin Password For This Local Version

The Admin login requires the password configured on your computer in `.env` after `LOCAL_ADMIN_PASSWORD=`. Use a stronger password before entering real laboratory information or sharing access with anyone.

## First Things To Try

1. Open **Local access role > Sign in**. Choose **Admin access** and enter your local admin password, or choose **Host access** for daily meeting work.
2. View **Equipment checks** to see First/Second-week generated checks. Use **Previous**, **Next**, or the date field to view one scheduled day at a time.
3. View **Pipettes** to see checks due on a selected day and the cleaner inventory-by-room display. Admin or Host can expand **Assign a different person for this date** without changing the repeating plan. Open **Recurring responsibility schedule** only when changing the repeating plan.
4. Use **Pipette Checking System** for detailed weighing checks. Routine checks use only the highest model volume; post-cleaning checks use the full official target list. Admin model linking is under **Pipette Checking System > Inventory model links**, and manual/model maintenance is under **Pipette Checking System > Manual model library**.
4. Open **People** to add a member, then choose that member in the list to edit their details or active status. On small screens, each member has a visible **Edit member** button. Student numbers are displayed automatically; removing any ordinary member who already has linked records makes them inactive so historical duties are preserved. Built-in demo login identities stay protected for local testing.
5. Open **Roles & assignments**, choose a role from the list, and select a lead person plus up to two backups; saved people remain visible in the summary panel.
6. Open **Daily duties** to work on one date at a time. Admins can open **Assignment planning support** only while arranging future assignments; the normal duty view stays uncluttered.
7. Open **Morning meeting** to review today's assignments in a clean meeting view. Under **Completion review**, choose any previous date; the newest unfinished date opens automatically so an old backlog does not block today's work. Use **Mark completed** for fast normal checks; expand the other-outcome option only for notes or problems. Admin and Host can assign today&apos;s duties directly from the board.
8. Open **Equipment checks** as Admin or Host to assign a check for one selected date or apply the same assigned people to every matching semester date. The Morning meeting equipment list now shows the complete synchronized list for today.
9. Open **Compliance**, **Waste disposal**, **Safety & patrol**, **Cleaning**, and **Special instruments** to edit the prepared demo workflows. Cleaning now includes Tuesday/Friday room-cleaning rows for the selected day, plus room groups and 813 cleaning. Dated operational modules use the same selected-day navigation; Safety also has a separate full semester planning view.
10. Open **Duty Compass** to select one duty lens for fair next-assignment support, then choose a member for a compact passport across all tasks. Future scheduled dates are excluded from current participation totals.
11. Open **Guidance library** to view the supplied Leadership, Backcasting, and research ethics posters in a focused reading gallery. Admins can add new materials and upload local image/PDF files. Uploaded images join the image gallery; PDFs/manuals and other records appear in searchable student tables. Admins can delete library records from the table or uploaded-image record view.
12. Open **Checkout procedures**, **NMR System**, **Freeze Dryer**, **HPLC System**, **Ordering Person**, **Cardboard duty**, **Deep cleaning**, and **Wash basin** to manage the started workbook-only modules. Admins can delete mistaken checkout records.
13. Open **Master data**, **QR links**, and **Extra modules** to review stable reference records, future QR destinations, and workbook topics that now have safe starter workspaces.
14. Open **Release readiness** to review the live launch checklist. It shows which modules already have data and which still need real assignments or lab review.
15. Open **Admin** and use **Create SQLite backup snapshot**. The backup stays in the local `backups` folder. Admin exports now include people, semesters, roles, duties, checks, cleaning, compliance, safety, inventory, and the guidance library.

Room cleaning currently manages semester groups, 813 cleaning, and Tuesday/Friday date-by-date room-cleaning records. The exact confirmation routine should still be reviewed by the laboratory before real use.

### Real People Sync

This local database has a helper command for the current Shinrinken member list:

```powershell
npm.cmd run people:sync-real
```

It converts the starter people into the current supervisors, secretaries, staff, postdocs, PhD, master, research, and bachelor members. `people:cleanup-demo` then removes obsolete starter people from usable records.

### Clean Assignment Memory

When you want to keep the real members and master data but start assignments from zero, run:

```powershell
npm.cmd run assignments:reset-clean
```

This creates a local backup first, then clears active-semester role assignments, daily duty assignments, equipment assignees, pipette assignees, cleaning members, safety assignees, compliance owners, and duty counts. It does not delete people, rooms, equipment, pipettes, inventory, policies, or schedule templates.

## Important Safety Notes

- The local Admin password and role login are for testing on one computer only. They are not secure authentication for an online site.
- The after-hours/weekend page gives policy information only. Real approval remains in the dedicated Slack channel.
- All backup files are local. OneDrive is intentionally excluded.
- The original Excel workbook is not changed by this project.

## Useful Commands Later

```powershell
npm.cmd run dev       # Start the app again
npm.cmd test          # Run automatic rule and seed-count checks
npm.cmd run build     # Check that the app can build for release
npm.cmd run people:sync-real # Re-apply the current real member list after a reseed
npm.cmd run people:cleanup-demo # Remove obsolete demo people from usable records after syncing
npm.cmd run assignments:reset-clean # Keep real members but clear assignment memory
npx.cmd prisma studio # Open a local database viewer
```

## Future Online Migration

Only after the local version is useful and tested:

- Keep Next.js and Prisma.
- Replace SQLite with PostgreSQL through Supabase.
- Replace the local role switcher with real authentication.
- Use a private GitHub repository and deploy through Vercel.
- Point QR codes to final online equipment pages.
