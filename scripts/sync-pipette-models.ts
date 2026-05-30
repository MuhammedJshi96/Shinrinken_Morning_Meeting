import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../generated/prisma/client";
import { pipetteModelSeeds } from "../prisma/seed-data/pipette-models";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
});
const prisma = new PrismaClient({ adapter });

function modelSlug(manufacturer: string, series: string, modelCode: string) {
  return `${manufacturer}-${series}-${modelCode}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 120);
}

async function main() {
  for (const modelSeed of pipetteModelSeeds) {
    const slug = modelSlug(modelSeed.manufacturer, modelSeed.series, modelSeed.modelCode);
    const model = await prisma.pipetteModel.upsert({
      where: { slug },
      create: {
        slug,
        manufacturer: modelSeed.manufacturer,
        series: modelSeed.series,
        modelCode: modelSeed.modelCode,
        displayName: modelSeed.displayName,
        channelType: modelSeed.channelType,
        channels: modelSeed.channels,
        volumeMinUl: modelSeed.volumeMinUl,
        volumeMaxUl: modelSeed.volumeMaxUl,
        incrementUl: modelSeed.incrementUl,
        manualFileName: modelSeed.manualFileName,
        manualPage: modelSeed.manualPage,
        notes: modelSeed.notes,
      },
      update: {
        manufacturer: modelSeed.manufacturer,
        series: modelSeed.series,
        modelCode: modelSeed.modelCode,
        displayName: modelSeed.displayName,
        channelType: modelSeed.channelType,
        channels: modelSeed.channels,
        volumeMinUl: modelSeed.volumeMinUl,
        volumeMaxUl: modelSeed.volumeMaxUl,
        incrementUl: modelSeed.incrementUl,
        manualFileName: modelSeed.manualFileName,
        manualPage: modelSeed.manualPage,
        notes: modelSeed.notes,
        active: true,
      },
    });
    await prisma.pipetteModelCriterion.deleteMany({ where: { modelId: model.id } });
    await prisma.pipetteModelCriterion.createMany({
      data: modelSeed.criteria.map((criterion, index) => ({
        modelId: model.id,
        targetVolumeUl: criterion.targetVolumeUl,
        accuracyPercentLimit: criterion.accuracyPercentLimit,
        accuracyUlLimit: criterion.accuracyUlLimit,
        precisionCvPercentLimit: criterion.precisionCvPercentLimit,
        precisionUlLimit: criterion.precisionUlLimit,
        sequence: index + 1,
        notes: criterion.notes,
      })),
    });
  }

  const modelCount = await prisma.pipetteModel.count();
  const criterionCount = await prisma.pipetteModelCriterion.count();
  console.log(`Synced ${modelCount} pipette models and ${criterionCount} model criteria.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
