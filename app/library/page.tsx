import Image from "next/image";
import Link from "next/link";
import { BookOpen, Expand, ExternalLink, FilePlus2, FileText, ImageIcon, Search } from "lucide-react";
import {
  createGuidanceLibraryItemAction,
  deleteGuidanceLibraryItemAction,
  updateGuidanceLibraryItemAction,
} from "@/app/actions";
import { PageHeading } from "@/components/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { prisma } from "@/lib/db";
import { getCurrentProfile } from "@/lib/local-session";

export const dynamic = "force-dynamic";

type ResourceItem = {
  id: number;
  title: string;
  category: string;
  link: string | null;
  notes: string | null;
};

type VisualResource = {
  key: string;
  title: string;
  category: string;
  description: string;
  src: string;
  width: number;
  height: number;
  source: "built-in" | "uploaded";
  itemId?: number;
};

function isImageResource(link: string | null) {
  return Boolean(link?.match(/\.(png|jpg|jpeg|webp|gif)$/i));
}

function isPdfResource(link: string | null) {
  return Boolean(link?.match(/\.pdf$/i));
}

function resourceMatches(item: ResourceItem, search: string) {
  if (!search) return true;
  const target = `${item.title} ${item.category} ${item.notes ?? ""} ${item.link ?? ""}`.toLowerCase();
  return target.includes(search.toLowerCase());
}

function looksLikeManual(item: ResourceItem) {
  const target = `${item.title} ${item.category} ${item.link ?? ""}`.toLowerCase();
  return isPdfResource(item.link) || /manual|procedure|guidance|training|protocol|pdf/.test(target);
}

function openTarget(link: string) {
  return link.startsWith("/") ? undefined : "_blank";
}

function ResourceTable({
  title,
  description,
  items,
  canAdmin,
  emptyText,
}: {
  title: string;
  description: string;
  items: ResourceItem[];
  canAdmin: boolean;
  emptyText: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="rounded-2xl border bg-muted/60 p-4 text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <div className="overflow-hidden rounded-2xl border">
            <div className="hidden grid-cols-[1fr_0.8fr_1.3fr_140px] bg-muted px-4 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground lg:grid">
              <span>Name</span>
              <span>Category</span>
              <span>Description</span>
              <span>Open</span>
            </div>
            <div className="divide-y">
              {items.map((item) => (
                <div key={item.id} className="grid gap-3 bg-white p-4 lg:grid-cols-[1fr_0.8fr_1.3fr_140px] lg:items-start">
                  <div>
                    <p className="font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground lg:hidden">{item.category}</p>
                  </div>
                  <Badge variant="neutral" className="w-fit">{item.category}</Badge>
                  <p className="text-sm text-muted-foreground">{item.notes || "No description entered yet."}</p>
                  <div className="space-y-2">
                    {item.link ? (
                      <Link href={item.link} target={openTarget(item.link)} className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
                        <ExternalLink className="h-4 w-4" />
                        Open
                      </Link>
                    ) : (
                      <span className="text-sm text-muted-foreground">No file</span>
                    )}
                    {canAdmin ? (
                      <div className="space-y-2">
                        <details className="rounded-xl border bg-muted/40 p-2">
                          <summary className="cursor-pointer list-none text-xs font-medium text-primary">Edit</summary>
                          <form action={updateGuidanceLibraryItemAction} encType="multipart/form-data" className="mt-3 space-y-2">
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="returnTo" value="/library" />
                            <Input name="title" defaultValue={item.title} placeholder="Title" />
                            <Input name="category" defaultValue={item.category} placeholder="Category" />
                            <Input name="link" defaultValue={item.link ?? ""} placeholder="Resource link or local path" />
                            <Input name="notes" defaultValue={item.notes ?? ""} placeholder="Short description" />
                            <input
                              name="file"
                              type="file"
                              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf"
                              className="block h-10 w-full rounded-xl border border-input bg-white px-3 py-2 text-sm"
                            />
                            <Button type="submit" variant="outline" size="sm">Save</Button>
                          </form>
                        </details>
                        <details className="rounded-xl border border-rose-200 bg-rose-50 p-2">
                          <summary className="cursor-pointer list-none text-xs font-medium text-rose-900">Delete</summary>
                          <p className="mt-2 text-xs text-rose-900/80">Removes this record from the library table.</p>
                          <form action={deleteGuidanceLibraryItemAction} className="mt-2">
                            <input type="hidden" name="itemId" value={item.id} />
                            <input type="hidden" name="returnTo" value="/library" />
                            <Button type="submit" variant="outline" size="sm" className="border-rose-300 text-rose-900 hover:bg-rose-100">
                              Delete record
                            </Button>
                          </form>
                        </details>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; saved?: string; deleted?: string; resource?: string; q?: string }>;
}) {
  const query = await searchParams;
  const search = (query.q ?? "").trim();
  const [items, profile] = await Promise.all([
    prisma.guidanceLibraryItem.findMany({ orderBy: [{ category: "asc" }, { title: "asc" }] }),
    getCurrentProfile(),
  ]);
  const canAdmin = profile?.appRole === "ADMIN";
  const visualResources: VisualResource[] = items
    .filter((item) => item.link?.startsWith("/") && isImageResource(item.link))
    .map((item) => ({
      key: `item-${item.id}`,
      title: item.title,
      category: item.category,
      description: item.notes || "Uploaded image resource.",
      src: item.link!,
      width: 1200,
      height: 800,
      source: item.link?.startsWith("/guidance/") ? "built-in" : "uploaded",
      itemId: item.id,
    }));
  const selectedResource =
    visualResources.find((resource) => resource.key === query.resource) ?? visualResources[0] ?? null;
  const galleryImageIds = new Set(visualResources.map((resource) => Number(resource.key.replace("item-", ""))));
  const nonGalleryItems = items.filter((item) => !galleryImageIds.has(item.id));
  const manualItems = nonGalleryItems.filter((item) => looksLikeManual(item) && resourceMatches(item, search));
  const otherItems = nonGalleryItems.filter((item) => !looksLikeManual(item) && resourceMatches(item, search));

  return (
    <>
      <PageHeading
        eyebrow="Learning resources"
        title="Guidance and leadership library"
        description="Poster-style image resources, plus searchable tables for manuals, PDFs, links, and other student materials."
        action={<Badge variant="info">{visualResources.length} image resources</Badge>}
      />
      {query.created ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">New library material added.</p> : null}
      {query.saved ? <p className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">Library resource updated.</p> : null}
      {query.deleted ? <p className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">Library record deleted.</p> : null}
      {canAdmin ? (
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <div className="flex items-center gap-2">
              <FilePlus2 className="h-5 w-5 text-primary" />
              <CardTitle>Add a library material</CardTitle>
            </div>
            <CardDescription>
              Upload an image to add it to the poster gallery. Upload a PDF/manual or add a link to place it in the searchable student tables.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={createGuidanceLibraryItemAction} encType="multipart/form-data" className="grid gap-3 lg:grid-cols-[1fr_0.75fr_1fr]">
              <input type="hidden" name="returnTo" value="/library" />
              <label className="space-y-1 text-sm font-medium">
                Material name
                <Input name="title" required placeholder="Example: NMR checkout procedure" />
              </label>
              <label className="space-y-1 text-sm font-medium">
                Category
                <Input name="category" placeholder="Poster, Manual, Training..." />
              </label>
              <label className="space-y-1 text-sm font-medium">
                Upload image or PDF
                <input
                  name="file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,application/pdf,.pdf"
                  className="block h-10 w-full rounded-xl border border-input bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 text-sm font-medium lg:col-span-2">
                Optional link
                <Input name="link" placeholder="https://... or leave blank if uploading a file" />
              </label>
              <label className="space-y-1 text-sm font-medium">
                Short description
                <Input name="notes" placeholder="What students should use this material for" />
              </label>
              <div className="lg:col-span-3">
                <Button type="submit">Add material</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.35fr_0.65fr]">
        <Card className="overflow-hidden">
          <CardHeader className="flex flex-row items-start justify-between gap-3">
            <div>
              {selectedResource ? <Badge variant={selectedResource.source === "uploaded" ? "success" : "info"}>{selectedResource.category}</Badge> : null}
              <CardTitle className="mt-3 text-lg">{selectedResource?.title ?? "No poster selected"}</CardTitle>
              <CardDescription className="mt-1">
                {selectedResource?.description ?? "Add or sync image records to build the poster gallery."}
              </CardDescription>
            </div>
            <BookOpen className="h-6 w-6 shrink-0 text-primary" />
          </CardHeader>
          <CardContent>
            {selectedResource ? (
              <>
                <div className="overflow-hidden rounded-xl border bg-stone-50">
                  <Image
                    src={selectedResource.src}
                    alt={selectedResource.title}
                    width={selectedResource.width}
                    height={selectedResource.height}
                    className="h-auto w-full object-contain"
                    priority
                  />
                </div>
                <Link
                  href={selectedResource.src}
                  target="_blank"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  <Expand className="h-4 w-4" />
                  Open full-size image
                </Link>
                {canAdmin && selectedResource.itemId ? (
                  <details className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4">
                    <summary className="cursor-pointer list-none text-sm font-semibold text-rose-900">Admin delete image record</summary>
                    <p className="mt-2 text-sm text-rose-900/80">This removes this image record from the library gallery. The physical image file is kept for safety.</p>
                    <form action={deleteGuidanceLibraryItemAction} className="mt-3">
                      <input type="hidden" name="itemId" value={selectedResource.itemId} />
                      <input type="hidden" name="returnTo" value="/library" />
                      <Button type="submit" variant="outline" size="sm" className="border-rose-300 text-rose-900 hover:bg-rose-100">
                        Delete image record
                      </Button>
                    </form>
                  </details>
                ) : null}
              </>
            ) : (
              <p className="rounded-2xl border bg-muted/60 p-4 text-sm text-muted-foreground">
                No image records are currently in the database.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Image collection</CardTitle>
            <CardDescription>Pictures and posters appear here, including database-managed original resources and uploads.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {visualResources.length === 0 ? (
              <p className="rounded-2xl border bg-muted/60 p-4 text-sm text-muted-foreground">No image resources yet.</p>
            ) : visualResources.map((resource) => (
              <Link
                href={`/library?resource=${resource.key}`}
                key={resource.key}
                className={selectedResource?.key === resource.key
                  ? "block rounded-xl border border-primary/30 bg-secondary p-3"
                  : "block rounded-xl border bg-white p-3 transition hover:border-primary/25 hover:bg-muted"}
              >
                <div className="flex items-start gap-3">
                  <Image
                    src={resource.src}
                    alt=""
                    width={84}
                    height={64}
                    className="h-16 w-20 shrink-0 rounded-lg border object-cover object-top"
                  />
                  <div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="neutral">{resource.category}</Badge>
                      <Badge variant={resource.source === "uploaded" ? "success" : "info"}>
                        {resource.source === "uploaded" ? "Uploaded" : "Original"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-sm font-medium leading-snug">{resource.title}</p>
                  </div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card className="my-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Search className="h-5 w-5 text-primary" />
            Search student materials
          </CardTitle>
          <CardDescription>Search manuals, PDFs, links, and other non-image resources by name, category, or description.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action="/library" className="flex flex-col gap-3 sm:flex-row">
            <Input name="q" defaultValue={search} placeholder="Search manuals, PDFs, links..." />
            <Button type="submit">Search</Button>
            {search ? (
              <Link href="/library" className="inline-flex h-10 items-center justify-center rounded-xl border bg-white px-4 text-sm font-medium hover:bg-muted">
                Clear
              </Link>
            ) : null}
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-5">
        <ResourceTable
          title="Manuals, PDFs, and procedures"
          description="PDF files and records labelled as manuals, procedures, guidance, training, or protocols."
          items={manualItems}
          canAdmin={canAdmin}
          emptyText={search ? "No manuals or PDFs match this search." : "No manuals or PDFs have been added yet."}
        />
        <ResourceTable
          title="Other guidance links and records"
          description="Non-image resources that are not manuals/PDFs. These stay searchable for students."
          items={otherItems}
          canAdmin={canAdmin}
          emptyText={search ? "No other materials match this search." : "No other guidance records have been added yet."}
        />
      </div>

      <div className="mt-5 rounded-2xl border bg-white p-4 text-sm text-muted-foreground">
        <ImageIcon className="mr-2 inline h-4 w-4 text-primary" />
        Image uploads now behave like the original poster records. 
        <FileText className="ml-2 mr-2 inline h-4 w-4 text-primary" />
        PDF/manual materials are separated into searchable student tables.
      </div>
    </>
  );
}
