import Link from "next/link";
import Image from "next/image";
import {
  Atom,
  CalendarClock,
  CalendarDays,
  BookOpenCheck,
  ClipboardCheck,
  Database,
  Droplets,
  FlaskConical,
  Gauge,
  Library,
  ListChecks,
  PackageCheck,
  Pipette,
  QrCode,
  Settings,
  ShieldCheck,
  Snowflake,
  Trophy,
  Users,
  Waypoints,
} from "lucide-react";
import { signOutAction } from "@/app/actions";
import { Badge } from "@/components/ui/badge";
import { getCurrentProfile } from "@/lib/local-session";
import { cn } from "@/lib/utils";

type NavItem = {
  label: string;
  href?: string;
  icon?: typeof Gauge;
  disabled?: boolean;
  badge?: string;
  children?: NavItem[];
};

const navItems: NavItem[] = [
  { href: "/", label: "Dashboard", icon: Gauge },
  {
    href: "/morning-meeting",
    label: "Morning meeting",
    icon: ClipboardCheck,
    children: [
      { href: "/daily-duties", label: "Daily Duties", icon: CalendarDays },
      { href: "/equipment-checks", label: "Equipment Checks", icon: FlaskConical },
      {
        label: "Special Instruments",
        icon: FlaskConical,
        children: [
          { href: "/lc-qtof-ms", label: "LC-QTOF-MS" },
          { href: "/mplc-pure-c850", label: "MPLC Pure C-850" },
        ],
      },
      { href: "/safety", label: "Safety & Patrol", icon: ShieldCheck },
    ],
  },
  {
    label: "Pipette Management System",
    icon: Pipette,
    children: [
      { href: "/pipettes", label: "Pipettes" },
      {
        href: "/pipette-checking",
        label: "Pipettes Checking System",
        children: [
          { href: "/pipette-checking/inventory-models", label: "Inventory model links" },
          { href: "/pipette-checking/models", label: "Manual model library" },
        ],
      },
    ],
  },
  { href: "/cleaning", label: "Cleaning", icon: ClipboardCheck },
  { href: "/cardboard", label: "Cardboard Duty", icon: PackageCheck },
  { href: "/wash-basin", label: "Washbasin Management", icon: Droplets },
  { href: "/freeze-dryer", label: "Freeze-Dryer Management", icon: Snowflake },
  {
    label: "Chemical Profiling Systems",
    icon: Atom,
    children: [
      { href: "/nmr-system", label: "NMR System" },
      { href: "/hplc-system", label: "HPLC System" },
    ],
  },
  { href: "/waste-disposal", label: "Waste Disposal Management System", icon: ShieldCheck },
  { href: "/deep-cleaning", label: "Deep Cleaning", icon: CalendarClock },
  {
    label: "Compliance Management",
    icon: ShieldCheck,
    children: [
      { href: "/compliance/insurance", label: "Insurance" },
      { href: "/compliance/security-software", label: "Security software" },
      { href: "/compliance/risk-assessment", label: "Risk assessment" },
    ],
  },
  { href: "/checkout-procedures", label: "Checkout procedures", icon: BookOpenCheck },
  {
    label: "Laboratory Database",
    icon: Database,
    children: [
      { href: "/library", label: "Guidance library", icon: Library },
      { label: "Lab Protocols", disabled: true, badge: "Later" },
      { href: "/inventory", label: "Column Inventory", icon: FlaskConical },
      { href: "/qr-directory", label: "QR-ready link directory", icon: QrCode },
      { href: "/contributions", label: "Duty Compass", icon: Trophy },
      { href: "/policy/after-hours-weekend", label: "After-hours and weekend experiment policy", icon: ShieldCheck },
    ],
  },
  {
    label: "Administrative Tools",
    icon: Settings,
    children: [
      { href: "/admin", label: "Admin dashboard" },
      { href: "/semesters", label: "Semester management" },
      { href: "/master-data", label: "Master Data" },
      { href: "/people", label: "People (Users)", icon: Users },
      { href: "/roles", label: "Roles and assignments" },
    ],
  },
  { href: "/workbook-modules", label: "Additional workbook modules", icon: ListChecks },
  { href: "/readiness", label: "Release readiness", icon: Waypoints },
];

function NavLeaf({ item, depth = 0 }: { item: NavItem; depth?: number }) {
  const Icon = item.icon;
  const baseClass = cn(
    "flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 text-sm transition",
    depth === 0 ? "font-medium" : "text-slate-600",
    depth === 1 && "ml-5",
    depth >= 2 && "ml-9 text-xs",
  );
  const content = (
    <>
      {Icon ? <Icon className="h-4 w-4 shrink-0" /> : <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.badge ? <Badge variant="neutral" className="shrink-0 text-[10px]">{item.badge}</Badge> : null}
    </>
  );

  if (item.disabled || !item.href) {
    return <div className={cn(baseClass, "cursor-not-allowed bg-muted/40 text-muted-foreground")}>{content}</div>;
  }

  return (
    <Link href={item.href} className={cn(baseClass, "text-slate-700 hover:bg-secondary hover:text-primary")}>
      {content}
    </Link>
  );
}

function NavBranch({ item, depth = 0, compact = false }: { item: NavItem; depth?: number; compact?: boolean }) {
  const Icon = item.icon;
  if (!item.children?.length) return <NavLeaf item={item} depth={depth} />;

  return (
    <div className={cn("group rounded-2xl", depth > 0 && "ml-4")}>
      <div className="flex cursor-default items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-800 transition group-hover:bg-secondary group-hover:text-primary">
        {Icon ? <Icon className="h-4 w-4 shrink-0" /> : <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        <span className="text-xs text-muted-foreground transition group-hover:rotate-90">&gt;</span>
      </div>
      <div className={cn("space-y-1 border-l border-border/80 pl-2", compact ? "block" : "hidden group-hover:block")}>
        {item.href ? <NavLeaf item={{ href: item.href, label: `Open ${item.label}` }} depth={depth + 1} /> : null}
        {item.children.map((child) => (
          <NavBranch key={`${item.label}-${child.label}`} item={child} depth={depth + 1} compact={compact} />
        ))}
      </div>
    </div>
  );
}

function NavigationTree({ compact = false }: { compact?: boolean }) {
  return (
    <nav className={cn(compact ? "mt-3 space-y-1" : "mt-5 hidden flex-col gap-1 lg:flex")}>
      {navItems.map((item) => (
        <NavBranch key={item.label} item={item} compact={compact} />
      ))}
    </nav>
  );
}

export async function AppShell({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  return (
    <div className="min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none fixed right-8 top-8 hidden opacity-[0.045] 2xl:block">
        <Image src="/brand/sffps-logo.png" alt="" width={320} height={260} priority />
      </div>
      <div className="flex min-h-screen w-full flex-col lg:flex-row">
        <aside className="border-b border-border bg-white/95 p-4 backdrop-blur lg:sticky lg:top-0 lg:max-h-screen lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-6 xl:w-[21rem]">
          <Link href="/" className="block rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-4 ring-1 ring-border">
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-emerald-100">
                <Image
                  src="/brand/sffps-logo.png"
                  alt="SFFPS lab logo"
                  width={60}
                  height={52}
                  style={{ height: "auto", width: "56px" }}
                  priority
                />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">SFFPS</p>
                <h1 className="mt-1 text-xl font-semibold leading-tight">Morning Meeting<br />Duty App</h1>
              </div>
            </div>
          </Link>
          <div className="mt-5 rounded-2xl bg-secondary p-4">
            <p className="text-xs text-muted-foreground">Local access role</p>
            <p className="mt-1 text-sm font-semibold">{profile?.label ?? "Not signed in"}</p>
            <div className="mt-3 flex items-center justify-between">
              <Badge variant="info">{profile?.appRole ?? "NONE"}</Badge>
              <Link href="/login" className="text-xs font-medium text-primary hover:underline">
                {profile ? "Change" : "Sign in"}
              </Link>
            </div>
            {profile ? (
              <form action={signOutAction} className="mt-3 border-t border-border/70 pt-3">
                <button type="submit" className="text-xs font-medium text-muted-foreground hover:text-primary">Sign out</button>
              </form>
            ) : null}
          </div>
          <details className="mt-5 lg:hidden">
            <summary className="cursor-pointer list-none rounded-xl border border-border bg-white px-4 py-3 text-sm font-medium text-primary">
              Open app menu
            </summary>
            <NavigationTree compact />
          </details>
          <NavigationTree />
        </aside>
        <main className="relative z-10 min-w-0 flex-1 p-4 sm:p-6 lg:p-8 2xl:p-10">{children}</main>
      </div>
    </div>
  );
}
