-- CreateTable
CREATE TABLE "pipette_models" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "manufacturer" TEXT NOT NULL,
    "series" TEXT NOT NULL,
    "model_code" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "channel_type" TEXT NOT NULL,
    "channels" INTEGER NOT NULL DEFAULT 1,
    "volume_min_ul" REAL,
    "volume_max_ul" REAL,
    "increment_ul" REAL,
    "manual_file_name" TEXT,
    "manual_page" TEXT,
    "notes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "pipette_model_criteria" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "model_id" INTEGER NOT NULL,
    "target_volume_ul" REAL NOT NULL,
    "accuracy_percent_limit" REAL,
    "accuracy_ul_limit" REAL,
    "precision_cv_percent_limit" REAL,
    "precision_ul_limit" REAL,
    "sequence" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    CONSTRAINT "pipette_model_criteria_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "pipette_models" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pipette_detailed_check_sessions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "pipette_id" INTEGER,
    "model_id" INTEGER NOT NULL,
    "checker_id" INTEGER,
    "check_date" DATETIME NOT NULL,
    "mode" TEXT NOT NULL,
    "tries_per_target" INTEGER NOT NULL,
    "z_factor" REAL NOT NULL DEFAULT 1.0033,
    "temperature_c" REAL,
    "humidity_percent" REAL,
    "balance_id" TEXT,
    "status" TEXT NOT NULL,
    "summary_json" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "pipette_detailed_check_sessions_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pipette_detailed_check_sessions_pipette_id_fkey" FOREIGN KEY ("pipette_id") REFERENCES "pipettes" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "pipette_detailed_check_sessions_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "pipette_models" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pipette_detailed_check_sessions_checker_id_fkey" FOREIGN KEY ("checker_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pipette_detailed_measurements" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "session_id" INTEGER NOT NULL,
    "criterion_id" INTEGER,
    "target_volume_ul" REAL NOT NULL,
    "trial_number" INTEGER NOT NULL,
    "measured_mass_mg" REAL NOT NULL,
    "measured_volume_ul" REAL NOT NULL,
    "error_ul" REAL NOT NULL,
    "error_percent" REAL NOT NULL,
    "image_path" TEXT NOT NULL,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pipette_detailed_measurements_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "pipette_detailed_check_sessions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_pipettes" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "volume_range" TEXT,
    "model_id" INTEGER,
    CONSTRAINT "pipettes_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "pipette_models" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_pipettes" ("id", "number", "room", "slug", "volume_range") SELECT "id", "number", "room", "slug", "volume_range" FROM "pipettes";
DROP TABLE "pipettes";
ALTER TABLE "new_pipettes" RENAME TO "pipettes";
CREATE UNIQUE INDEX "pipettes_slug_key" ON "pipettes"("slug");
CREATE UNIQUE INDEX "pipettes_room_number_key" ON "pipettes"("room", "number");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "pipette_models_slug_key" ON "pipette_models"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "pipette_models_manufacturer_series_model_code_key" ON "pipette_models"("manufacturer", "series", "model_code");

-- CreateIndex
CREATE UNIQUE INDEX "pipette_model_criteria_model_id_target_volume_ul_key" ON "pipette_model_criteria"("model_id", "target_volume_ul");

-- CreateIndex
CREATE UNIQUE INDEX "pipette_detailed_measurements_session_id_target_volume_ul_trial_number_key" ON "pipette_detailed_measurements"("session_id", "target_volume_ul", "trial_number");
