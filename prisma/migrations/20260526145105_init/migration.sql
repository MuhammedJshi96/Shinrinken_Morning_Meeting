-- CreateTable
CREATE TABLE "semesters" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "start_date" DATETIME NOT NULL,
    "end_date" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    "copied_from_semester_id" INTEGER,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "semesters_copied_from_semester_id_fkey" FOREIGN KEY ("copied_from_semester_id") REFERENCES "semesters" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "people" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "role_type" TEXT NOT NULL,
    "email" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "local_access_profiles" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "label" TEXT NOT NULL,
    "app_role" TEXT NOT NULL,
    "person_id" INTEGER,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "local_access_profiles_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "rooms" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "equipment" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "room_id" INTEGER,
    "category" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "equipment_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "safety_topics" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "nmr_types" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "roles" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "role_assignments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "role_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "role_assignments_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "role_assignments_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "role_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "task_templates" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "max_assignees" INTEGER NOT NULL DEFAULT 1
);

-- CreateTable
CREATE TABLE "task_occurrences" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "template_id" INTEGER NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "duty_date" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    "checked_by_id" INTEGER,
    "checked_date" DATETIME,
    "notes" TEXT,
    CONSTRAINT "task_occurrences_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "task_templates" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "task_occurrences_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "task_occurrences_checked_by_id_fkey" FOREIGN KEY ("checked_by_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "duty_assignments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "occurrence_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "duty_assignments_occurrence_id_fkey" FOREIGN KEY ("occurrence_id") REFERENCES "task_occurrences" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "duty_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "duty_counts" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "task_key" TEXT NOT NULL,
    "assigned_count" INTEGER NOT NULL DEFAULT 0,
    "completed_count" INTEGER NOT NULL DEFAULT 0,
    "missed_count" INTEGER NOT NULL DEFAULT 0,
    "last_assigned_date" DATETIME,
    "last_completed_date" DATETIME,
    CONSTRAINT "duty_counts_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "duty_counts_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "equipment_check_templates" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "equipment_id" INTEGER NOT NULL,
    "room_id" INTEGER,
    "day_of_week" INTEGER NOT NULL,
    "week_pattern" TEXT NOT NULL,
    "criteria" TEXT,
    CONSTRAINT "equipment_check_templates_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "equipment_check_templates_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "equipment_check_occurrences" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "template_id" INTEGER NOT NULL,
    "equipment_id" INTEGER NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "check_date" DATETIME NOT NULL,
    "semester_week_number" INTEGER NOT NULL,
    "week_pattern" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "room_or_area" TEXT NOT NULL,
    "equipment_name" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    "checked_by_id" INTEGER,
    "checked_at" DATETIME,
    CONSTRAINT "equipment_check_occurrences_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "equipment_check_templates" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "equipment_check_occurrences_equipment_id_fkey" FOREIGN KEY ("equipment_id") REFERENCES "equipment" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "equipment_check_occurrences_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "equipment_check_occurrences_checked_by_id_fkey" FOREIGN KEY ("checked_by_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "equipment_check_assignments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "occurrence_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "equipment_check_assignments_occurrence_id_fkey" FOREIGN KEY ("occurrence_id") REFERENCES "equipment_check_occurrences" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "equipment_check_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pipettes" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "room" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "volume_range" TEXT
);

-- CreateTable
CREATE TABLE "pipette_check_schedules" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pipette_id" INTEGER NOT NULL,
    "week_pattern" TEXT NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "assigned_person_placeholder" TEXT NOT NULL,
    "assigned_person_id" INTEGER,
    CONSTRAINT "pipette_check_schedules_pipette_id_fkey" FOREIGN KEY ("pipette_id") REFERENCES "pipettes" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pipette_check_schedules_assigned_person_id_fkey" FOREIGN KEY ("assigned_person_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "pipette_check_occurrences" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "schedule_id" INTEGER NOT NULL,
    "semester_id" INTEGER NOT NULL,
    "check_date" DATETIME NOT NULL,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    "assigned_person_id" INTEGER,
    "checked_by_id" INTEGER,
    "checked_at" DATETIME,
    CONSTRAINT "pipette_check_occurrences_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "pipette_check_schedules" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pipette_check_occurrences_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pipette_check_occurrences_assigned_person_id_fkey" FOREIGN KEY ("assigned_person_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "pipette_check_occurrences_checked_by_id_fkey" FOREIGN KEY ("checked_by_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cleaning_groups" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "room_id" INTEGER NOT NULL,
    CONSTRAINT "cleaning_groups_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "cleaning_groups_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cleaning_group_members" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "group_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    CONSTRAINT "cleaning_group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "cleaning_groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cleaning_group_members_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cleaning_occurrences" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "task_type" TEXT NOT NULL,
    "room_or_area" TEXT NOT NULL,
    "start_date" DATETIME NOT NULL,
    "end_date" DATETIME,
    "week_number" INTEGER,
    "item" TEXT,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    CONSTRAINT "cleaning_occurrences_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "cleaning_occurrence_assignments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "occurrence_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "cleaning_occurrence_assignments_occurrence_id_fkey" FOREIGN KEY ("occurrence_id") REFERENCES "cleaning_occurrences" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "cleaning_occurrence_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "compliance_modules" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "person_in_charge_id" INTEGER,
    CONSTRAINT "compliance_modules_person_in_charge_id_fkey" FOREIGN KEY ("person_in_charge_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "compliance_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "module_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "checked_by_id" INTEGER,
    "checked_at" DATETIME,
    "notes" TEXT,
    CONSTRAINT "compliance_records_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "compliance_records_module_id_fkey" FOREIGN KEY ("module_id") REFERENCES "compliance_modules" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "compliance_records_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "compliance_records_checked_by_id_fkey" FOREIGN KEY ("checked_by_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "waste_disposal_records" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "disposal_date" DATETIME,
    "disposal_time" TEXT,
    "document_submission_deadline" DATETIME,
    "normal_waste_cans" INTEGER,
    "halogen_waste_cans" INTEGER,
    "total_cans" INTEGER,
    "status" TEXT NOT NULL,
    "supervisor_confirmation_status" TEXT NOT NULL,
    "supervisor_id" INTEGER,
    "notes" TEXT,
    CONSTRAINT "waste_disposal_records_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "waste_disposal_records_supervisor_id_fkey" FOREIGN KEY ("supervisor_id") REFERENCES "people" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "waste_disposal_assignments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "record_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "waste_disposal_assignments_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "waste_disposal_records" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "waste_disposal_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "safety_schedule" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "semester_id" INTEGER NOT NULL,
    "date" DATETIME NOT NULL,
    "day" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "topic" TEXT,
    "status" TEXT NOT NULL,
    "notes" TEXT,
    CONSTRAINT "safety_schedule_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "safety_assignments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "schedule_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    CONSTRAINT "safety_assignments_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "safety_schedule" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "safety_assignments_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "inventory_columns" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "inventory_type" TEXT NOT NULL,
    "maker" TEXT,
    "particle_size" TEXT,
    "diameter_length" TEXT,
    "serial_number" TEXT,
    "lot_number" TEXT,
    "column_name" TEXT,
    "confirmation_date" DATETIME
);

-- CreateTable
CREATE TABLE "guidance_library_items" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "link" TEXT,
    "notes" TEXT
);

-- CreateTable
CREATE TABLE "policy_pages" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "comments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entity_type" TEXT NOT NULL,
    "entity_id" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "author_name" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "attachments" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "entity_type" TEXT NOT NULL,
    "entity_id" INTEGER NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_path" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "app_settings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "backups_log" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "file_name" TEXT NOT NULL,
    "backup_type" TEXT NOT NULL,
    "notes" TEXT
);

-- CreateIndex
CREATE UNIQUE INDEX "rooms_code_key" ON "rooms"("code");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_slug_key" ON "equipment"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "safety_topics_title_key" ON "safety_topics"("title");

-- CreateIndex
CREATE UNIQUE INDEX "nmr_types_name_key" ON "nmr_types"("name");

-- CreateIndex
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateIndex
CREATE UNIQUE INDEX "role_assignments_semester_id_role_id_position_key" ON "role_assignments"("semester_id", "role_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "task_templates_key_key" ON "task_templates"("key");

-- CreateIndex
CREATE UNIQUE INDEX "task_occurrences_template_id_semester_id_duty_date_key" ON "task_occurrences"("template_id", "semester_id", "duty_date");

-- CreateIndex
CREATE UNIQUE INDEX "duty_assignments_occurrence_id_position_key" ON "duty_assignments"("occurrence_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "duty_assignments_occurrence_id_person_id_key" ON "duty_assignments"("occurrence_id", "person_id");

-- CreateIndex
CREATE UNIQUE INDEX "duty_counts_semester_id_person_id_task_key_key" ON "duty_counts"("semester_id", "person_id", "task_key");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_check_occurrences_template_id_semester_id_check_date_key" ON "equipment_check_occurrences"("template_id", "semester_id", "check_date");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_check_assignments_occurrence_id_position_key" ON "equipment_check_assignments"("occurrence_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "equipment_check_assignments_occurrence_id_person_id_key" ON "equipment_check_assignments"("occurrence_id", "person_id");

-- CreateIndex
CREATE UNIQUE INDEX "pipettes_slug_key" ON "pipettes"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "pipettes_room_number_key" ON "pipettes"("room", "number");

-- CreateIndex
CREATE UNIQUE INDEX "pipette_check_schedules_pipette_id_week_pattern_day_of_week_key" ON "pipette_check_schedules"("pipette_id", "week_pattern", "day_of_week");

-- CreateIndex
CREATE UNIQUE INDEX "pipette_check_occurrences_schedule_id_semester_id_check_date_key" ON "pipette_check_occurrences"("schedule_id", "semester_id", "check_date");

-- CreateIndex
CREATE UNIQUE INDEX "cleaning_groups_semester_id_room_id_key" ON "cleaning_groups"("semester_id", "room_id");

-- CreateIndex
CREATE UNIQUE INDEX "cleaning_group_members_group_id_person_id_key" ON "cleaning_group_members"("group_id", "person_id");

-- CreateIndex
CREATE UNIQUE INDEX "cleaning_occurrence_assignments_occurrence_id_position_key" ON "cleaning_occurrence_assignments"("occurrence_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_modules_name_key" ON "compliance_modules"("name");

-- CreateIndex
CREATE UNIQUE INDEX "compliance_records_semester_id_module_id_person_id_key" ON "compliance_records"("semester_id", "module_id", "person_id");

-- CreateIndex
CREATE UNIQUE INDEX "waste_disposal_assignments_record_id_position_key" ON "waste_disposal_assignments"("record_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "safety_assignments_schedule_id_position_key" ON "safety_assignments"("schedule_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "policy_pages_slug_key" ON "policy_pages"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "app_settings_key_key" ON "app_settings"("key");
