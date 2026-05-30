import "dotenv/config";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";
import { DEFAULT_GUIDANCE_LIBRARY_ITEMS } from "../lib/guidance-defaults";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

function titleFromFileName(name: string) {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[a-f0-9]{8}-[a-f0-9-]{27,}$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase()) || "Uploaded guidance material";
}

async function upsertByLink(item: { title: string; category: string; link: string | null; notes: string }) {
  if (!item.link) {
    const existing = await prisma.guidanceLibraryItem.findFirst({ where: { title: item.title } });
    if (existing) return;
    await prisma.guidanceLibraryItem.create({ data: item });
    return;
  }
  const existing = await prisma.guidanceLibraryItem.findFirst({ where: { link: item.link } });
  if (existing) {
    await prisma.guidanceLibraryItem.update({
      where: { id: existing.id },
      data: {
        title: existing.title || item.title,
        category: existing.category || item.category,
        notes: existing.notes || item.notes,
      },
    });
    return;
  }
  await prisma.guidanceLibraryItem.create({ data: item });
}

async function main() {
  for (const item of DEFAULT_GUIDANCE_LIBRARY_ITEMS) {
    await upsertByLink(item);
  }

  const uploadsFolder = path.join(process.cwd(), "public", "uploads", "guidance");
  if (existsSync(uploadsFolder)) {
    for (const fileName of readdirSync(uploadsFolder)) {
      if (fileName.startsWith(".")) continue;
      const link = `/uploads/guidance/${fileName}`;
      await upsertByLink({
        title: titleFromFileName(fileName),
        category: fileName.toLowerCase().endsWith(".pdf") ? "Manual" : "Uploaded material",
        link,
        notes: "Recovered from the local guidance uploads folder.",
      });
    }
  }
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
