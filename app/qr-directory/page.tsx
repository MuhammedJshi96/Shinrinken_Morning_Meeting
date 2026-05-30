import Link from "next/link";
import { headers } from "next/headers";
import { ClipboardCheck, ExternalLink, QrCode } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { prisma } from "@/lib/db";
import { compareNatural } from "@/lib/utils";

export const dynamic = "force-dynamic";

const taskLinks = [
  { label: "Morning meeting board", href: "/morning-meeting" },
  { label: "Daily rotating duties", href: "/daily-duties" },
  { label: "Pipette checks", href: "/pipettes" },
  { label: "Pipette detailed checking system", href: "/pipette-checking" },
  { label: "Pipette inventory model links", href: "/pipette-checking/inventory-models" },
  { label: "Pipette manual model library", href: "/pipette-checking/models" },
  { label: "Equipment checks", href: "/equipment-checks" },
  { label: "LC-QTOF-MS", href: "/lc-qtof-ms" },
  { label: "MPLC PURE C-850", href: "/mplc-pure-c850" },
  { label: "Safety guide and patrol", href: "/safety" },
  { label: "Waste disposal", href: "/waste-disposal" },
  { label: "Insurance compliance", href: "/compliance/insurance" },
  { label: "Security software compliance", href: "/compliance/security-software" },
  { label: "Risk assessment compliance", href: "/compliance/risk-assessment" },
  { label: "Duty Compass", href: "/contributions" },
];

function originFromHost(host: string | null) {
  const safeHost = host ?? "localhost:3000";
  const protocol = safeHost.includes("localhost") || safeHost.startsWith("127.") ? "http" : "https";
  return `${protocol}://${safeHost}`;
}

export default async function QrDirectoryPage() {
  const headerList = await headers();
  const origin = originFromHost(headerList.get("host"));
  const equipment = await prisma.equipment.findMany({
    where: { active: true },
    include: { room: true },
  });

  const sortedEquipment = [...equipment].sort((left, right) => {
    const roomCompare = compareNatural(left.room?.code ?? "", right.room?.code ?? "");
    if (roomCompare !== 0) return roomCompare;
    return compareNatural(left.name, right.name);
  });

  return (
    <>
      <PageHeading
        eyebrow="Future QR preparation"
        title="QR-ready link directory"
        description="Stable local links for equipment and main workflows. Later, the same page structure can be used with online URLs when the app is deployed."
        action={<Badge variant="info">Stable URLs ready</Badge>}
      />

      <Card className="mb-5 border-primary/20 bg-gradient-to-br from-white via-emerald-50 to-sky-50">
        <CardHeader>
          <CardTitle>How to use this page now</CardTitle>
          <CardDescription>
            Local links are useful for testing bookmarks and future QR destinations. Real printed QR stickers should wait until the app has its final online address.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border bg-white/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Current base URL</p>
            <code className="mt-2 block break-all rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">{origin}</code>
          </div>
          <div className="rounded-2xl border bg-white/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Local testing</p>
            <p className="mt-2 text-sm text-muted-foreground">Use these URLs to test equipment pages and workflow pages on this computer.</p>
          </div>
          <div className="rounded-2xl border bg-white/90 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Printing later</p>
            <p className="mt-2 text-sm text-muted-foreground">After online deployment, replace the base URL and generate QR stickers from the final links.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-primary" />
              Main workflow links
            </CardTitle>
            <CardDescription>Useful links for posters, bookmarks or future printed QR codes.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {taskLinks.map((link) => (
              <div key={link.href} className="rounded-2xl border bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={link.href} className="font-medium text-primary hover:underline">
                    {link.label}
                  </Link>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </div>
                <code className="mt-2 block break-all rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                  {origin}
                  {link.href}
                </code>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-primary" />
              Equipment links
            </CardTitle>
            <CardDescription>
              Each equipment record already has a stable detail page. These links are ready to become QR destinations later.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {sortedEquipment.map((item) => {
              const href = `/equipment/${item.slug}`;
              return (
                <div key={item.id} className="rounded-2xl border bg-white p-4">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <Link href={href} className="font-medium text-primary hover:underline">
                        {item.name}
                      </Link>
                      <p className="text-sm text-muted-foreground">{item.room?.code ?? "Common or unassigned"}</p>
                    </div>
                    <Badge variant="neutral">Stable page</Badge>
                  </div>
                  <code className="mt-3 block break-all rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
                    {origin}
                    {href}
                  </code>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
