import Link from "next/link";
import { createInventoryColumnAction, updateInventoryColumnAction } from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";
import { dateKey, displayDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; saved?: string; columnId?: string }>;
}) {
  const query = await searchParams;
  const [analytical, preparative, profile] = await Promise.all([
    prisma.inventoryColumn.findMany({ where: { inventoryType: "ANALYTICAL" } }),
    prisma.inventoryColumn.findMany({ where: { inventoryType: "PREPARATIVE" } }),
    getCurrentProfile(),
  ]);
  const canAdmin = profile?.appRole === "ADMIN";
  const selectedColumnId = Number(query.columnId);
  const selectedColumn = canAdmin && Number.isInteger(selectedColumnId)
    ? [...analytical, ...preparative].find((column) => column.id === selectedColumnId)
    : undefined;
  return (
    <>
      <PageHeading
        title="Column inventory"
        description="Analytical and preparative column records imported as structured starter data and ready for local updates."
        action={<Badge variant="info">{analytical.length + preparative.length} records</Badge>}
      />
      {query.created ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Column record added.</p> : null}
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Column record updated.</p> : null}
      {canAdmin ? (
        <Card className="mb-5">
          <CardHeader>
            <CardTitle>Add column record</CardTitle>
            <CardDescription>Enter the information available on the label; blank fields are allowed.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createInventoryColumnAction} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Select name="inventoryType" defaultValue="ANALYTICAL">
                <option value="ANALYTICAL">Analytical</option>
                <option value="PREPARATIVE">Preparative</option>
              </Select>
              <Input name="columnName" placeholder="Column name (preparative)" />
              <Input name="maker" placeholder="Maker" />
              <Input name="particleSize" placeholder="Particle size" />
              <Input name="diameterLength" placeholder="Diameter / length" />
              <Input name="serialNumber" placeholder="Serial number" />
              <Input name="lotNumber" placeholder="Lot number" />
              <Input name="confirmationDate" type="date" aria-label="Confirmation date" />
              <Button type="submit">Add column</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      {selectedColumn ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle>Edit selected column</CardTitle>
            <CardDescription>Correct label information or record a preparative confirmation date.</CardDescription>
          </CardHeader>
          <CardContent>
            <form action={updateInventoryColumnAction} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <input type="hidden" name="columnId" value={selectedColumn.id} />
              <Select name="inventoryType" defaultValue={selectedColumn.inventoryType}>
                <option value="ANALYTICAL">Analytical</option>
                <option value="PREPARATIVE">Preparative</option>
              </Select>
              <Input name="columnName" defaultValue={selectedColumn.columnName ?? ""} placeholder="Column name (preparative)" />
              <Input name="maker" defaultValue={selectedColumn.maker ?? ""} placeholder="Maker" />
              <Input name="particleSize" defaultValue={selectedColumn.particleSize ?? ""} placeholder="Particle size" />
              <Input name="diameterLength" defaultValue={selectedColumn.diameterLength ?? ""} placeholder="Diameter / length" />
              <Input name="serialNumber" defaultValue={selectedColumn.serialNumber ?? ""} placeholder="Serial number" />
              <Input name="lotNumber" defaultValue={selectedColumn.lotNumber ?? ""} placeholder="Lot number" />
              <Input name="confirmationDate" defaultValue={selectedColumn.confirmationDate ? dateKey(selectedColumn.confirmationDate) : ""} type="date" aria-label="Confirmation date" />
              <Button type="submit">Save column changes</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <div className="space-y-5">
        <Card>
          <CardHeader><CardTitle>Analytical columns ({analytical.length})</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3 lg:hidden">
              {analytical.map((column) => (
                <div key={column.id} className="rounded-xl border bg-white p-3 text-sm">
                  <p className="font-medium">{column.maker ?? "Maker not recorded"}</p>
                  <p className="mt-1 text-muted-foreground">{column.particleSize ?? "-"} | {column.diameterLength ?? "-"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Serial: {column.serialNumber ?? "-"} | Lot: {column.lotNumber ?? "-"}</p>
                  {canAdmin ? <Link href={`/inventory?columnId=${column.id}`} className={buttonVariants({ variant: "outline", size: "sm" }) + " mt-3"}>Edit record</Link> : null}
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[620px] text-sm">
              <thead><tr><th className="pb-3 text-left">Maker</th><th className="pb-3 text-left">Particle</th><th className="pb-3 text-left">Diameter / length</th><th className="pb-3 text-left">Serial</th><th className="pb-3 text-left">Lot</th>{canAdmin ? <th className="pb-3 text-left">Manage</th> : null}</tr></thead>
              <tbody>{analytical.map((column) => (
                <tr key={column.id} className="border-t"><td className="py-3">{column.maker ?? "-"}</td><td>{column.particleSize ?? "-"}</td><td>{column.diameterLength ?? "-"}</td><td>{column.serialNumber ?? "-"}</td><td>{column.lotNumber ?? "-"}</td>{canAdmin ? <td><Link href={`/inventory?columnId=${column.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Edit</Link></td> : null}</tr>
              ))}</tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Preparative columns ({preparative.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {preparative.map((column) => (
              <div key={column.id} className="rounded-xl bg-muted p-3 text-sm">
                <p>{column.columnName}</p>
                <p className="mt-1 text-xs text-muted-foreground">Confirmed: {column.confirmationDate ? displayDate(column.confirmationDate) : "Not recorded"}</p>
                {canAdmin ? <Link href={`/inventory?columnId=${column.id}`} className={buttonVariants({ variant: "outline", size: "sm" }) + " mt-3"}>Edit record</Link> : null}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
