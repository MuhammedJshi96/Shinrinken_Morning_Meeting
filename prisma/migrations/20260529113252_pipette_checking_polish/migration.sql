-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_pipette_detailed_check_sessions" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "pipette_id" INTEGER,
    "model_id" INTEGER NOT NULL,
    "checker_id" INTEGER,
    "check_date" DATETIME NOT NULL,
    "mode" TEXT NOT NULL,
    "tries_per_target" INTEGER NOT NULL,
    "z_factor" REAL NOT NULL DEFAULT 1.0034,
    "temperature_c" REAL,
    "air_pressure_kpa" REAL,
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
INSERT INTO "new_pipette_detailed_check_sessions" ("balance_id", "check_date", "checker_id", "created_at", "humidity_percent", "id", "mode", "model_id", "notes", "pipette_id", "semester_id", "status", "summary_json", "temperature_c", "tries_per_target", "updated_at", "z_factor") SELECT "balance_id", "check_date", "checker_id", "created_at", "humidity_percent", "id", "mode", "model_id", "notes", "pipette_id", "semester_id", "status", "summary_json", "temperature_c", "tries_per_target", "updated_at", "z_factor" FROM "pipette_detailed_check_sessions";
DROP TABLE "pipette_detailed_check_sessions";
ALTER TABLE "new_pipette_detailed_check_sessions" RENAME TO "pipette_detailed_check_sessions";
CREATE TABLE "new_pipette_detailed_measurements" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "session_id" INTEGER NOT NULL,
    "criterion_id" INTEGER,
    "target_volume_ul" REAL NOT NULL,
    "trial_number" INTEGER NOT NULL,
    "measured_mass_mg" REAL NOT NULL,
    "measured_volume_ul" REAL NOT NULL,
    "error_ul" REAL NOT NULL,
    "error_percent" REAL NOT NULL,
    "image_path" TEXT,
    "notes" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "pipette_detailed_measurements_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "pipette_detailed_check_sessions" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_pipette_detailed_measurements" ("created_at", "criterion_id", "error_percent", "error_ul", "id", "image_path", "measured_mass_mg", "measured_volume_ul", "notes", "session_id", "target_volume_ul", "trial_number") SELECT "created_at", "criterion_id", "error_percent", "error_ul", "id", "image_path", "measured_mass_mg", "measured_volume_ul", "notes", "session_id", "target_volume_ul", "trial_number" FROM "pipette_detailed_measurements";
DROP TABLE "pipette_detailed_measurements";
ALTER TABLE "new_pipette_detailed_measurements" RENAME TO "pipette_detailed_measurements";
CREATE UNIQUE INDEX "pipette_detailed_measurements_session_id_target_volume_ul_trial_number_key" ON "pipette_detailed_measurements"("session_id", "target_volume_ul", "trial_number");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
