-- CreateTable
CREATE TABLE "Administrative_Areas" (
    "id" SERIAL NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT,
    "area_type" TEXT NOT NULL,
    "parent_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Administrative_Areas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Villages" (
    "id" SERIAL NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT,
    "name_origin" TEXT,
    "administrative_area_id" INTEGER NOT NULL,
    "description" TEXT,
    "local_administration" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "elevation" INTEGER,
    "land_area" DECIMAL(10,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Villages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Village_Names" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "name_type" TEXT NOT NULL,
    "source_id" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Village_Names_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Village_Relations" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "related_village_id" INTEGER NOT NULL,
    "relation_type" TEXT NOT NULL,
    "distance_km" DECIMAL(8,2),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Village_Relations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Population_Records" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "population_count" INTEGER NOT NULL,
    "reference_date" INTEGER NOT NULL,
    "source_id" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Population_Records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Historical_Events" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "event_date" DATE,
    "source_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Historical_Events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Heritage_Items" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "source_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Heritage_Items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Agriculture" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "activity_name" TEXT NOT NULL,
    "activity_type" TEXT NOT NULL,
    "description" TEXT,
    "source_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Agriculture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Landmarks" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "landmark_type" TEXT NOT NULL,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "source_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Landmarks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Facilities" (
    "id" SERIAL NOT NULL,
    "village_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "facility_type" TEXT NOT NULL,
    "description" TEXT,
    "latitude" DECIMAL(9,6),
    "longitude" DECIMAL(9,6),
    "source_id" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Facilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Sources" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "publisher" TEXT,
    "source_url" TEXT,
    "publication_date" DATE,
    "accessed_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Users" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role_id" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Roles" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "Roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Audit_Logs" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" INTEGER NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Audit_Logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Administrative_Areas_parent_id_idx" ON "Administrative_Areas"("parent_id");

-- CreateIndex
CREATE INDEX "Villages_administrative_area_id_idx" ON "Villages"("administrative_area_id");

-- CreateIndex
CREATE INDEX "Village_Names_village_id_idx" ON "Village_Names"("village_id");

-- CreateIndex
CREATE INDEX "Village_Names_source_id_idx" ON "Village_Names"("source_id");

-- CreateIndex
CREATE INDEX "Village_Relations_related_village_id_idx" ON "Village_Relations"("related_village_id");

-- CreateIndex
CREATE UNIQUE INDEX "Village_Relations_village_id_related_village_id_key" ON "Village_Relations"("village_id", "related_village_id");

-- CreateIndex
CREATE INDEX "Population_Records_village_id_reference_date_idx" ON "Population_Records"("village_id", "reference_date");

-- CreateIndex
CREATE INDEX "Population_Records_source_id_idx" ON "Population_Records"("source_id");

-- CreateIndex
CREATE INDEX "Historical_Events_village_id_idx" ON "Historical_Events"("village_id");

-- CreateIndex
CREATE INDEX "Historical_Events_source_id_idx" ON "Historical_Events"("source_id");

-- CreateIndex
CREATE INDEX "Heritage_Items_village_id_idx" ON "Heritage_Items"("village_id");

-- CreateIndex
CREATE INDEX "Heritage_Items_source_id_idx" ON "Heritage_Items"("source_id");

-- CreateIndex
CREATE INDEX "Agriculture_village_id_idx" ON "Agriculture"("village_id");

-- CreateIndex
CREATE INDEX "Agriculture_source_id_idx" ON "Agriculture"("source_id");

-- CreateIndex
CREATE INDEX "Landmarks_village_id_idx" ON "Landmarks"("village_id");

-- CreateIndex
CREATE INDEX "Landmarks_source_id_idx" ON "Landmarks"("source_id");

-- CreateIndex
CREATE INDEX "Facilities_village_id_idx" ON "Facilities"("village_id");

-- CreateIndex
CREATE INDEX "Facilities_source_id_idx" ON "Facilities"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "Users_email_key" ON "Users"("email");

-- CreateIndex
CREATE INDEX "Users_role_id_idx" ON "Users"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "Roles_name_key" ON "Roles"("name");

-- CreateIndex
CREATE INDEX "Audit_Logs_user_id_idx" ON "Audit_Logs"("user_id");

-- CreateIndex
CREATE INDEX "Audit_Logs_entity_type_entity_id_idx" ON "Audit_Logs"("entity_type", "entity_id");

-- AddForeignKey
ALTER TABLE "Administrative_Areas" ADD CONSTRAINT "Administrative_Areas_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "Administrative_Areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Villages" ADD CONSTRAINT "Villages_administrative_area_id_fkey" FOREIGN KEY ("administrative_area_id") REFERENCES "Administrative_Areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Village_Names" ADD CONSTRAINT "Village_Names_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Village_Names" ADD CONSTRAINT "Village_Names_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "Sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Village_Relations" ADD CONSTRAINT "Village_Relations_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Village_Relations" ADD CONSTRAINT "Village_Relations_related_village_id_fkey" FOREIGN KEY ("related_village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Population_Records" ADD CONSTRAINT "Population_Records_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Population_Records" ADD CONSTRAINT "Population_Records_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "Sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Historical_Events" ADD CONSTRAINT "Historical_Events_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Historical_Events" ADD CONSTRAINT "Historical_Events_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "Sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Heritage_Items" ADD CONSTRAINT "Heritage_Items_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Heritage_Items" ADD CONSTRAINT "Heritage_Items_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "Sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agriculture" ADD CONSTRAINT "Agriculture_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agriculture" ADD CONSTRAINT "Agriculture_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "Sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Landmarks" ADD CONSTRAINT "Landmarks_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Landmarks" ADD CONSTRAINT "Landmarks_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "Sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facilities" ADD CONSTRAINT "Facilities_village_id_fkey" FOREIGN KEY ("village_id") REFERENCES "Villages"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Facilities" ADD CONSTRAINT "Facilities_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "Sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Users" ADD CONSTRAINT "Users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "Roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audit_Logs" ADD CONSTRAINT "Audit_Logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "Users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Qaryati: Additional data integrity constraints

-- Administrative area cannot be its own parent
ALTER TABLE "Administrative_Areas"
ADD CONSTRAINT "area_no_self_parent"
CHECK ("parent_id" IS NULL OR "parent_id" <> "id");

-- Village coordinates and land area
ALTER TABLE "Villages"
ADD CONSTRAINT "village_latitude_range"
CHECK ("latitude" BETWEEN -90 AND 90);

ALTER TABLE "Villages"
ADD CONSTRAINT "village_longitude_range"
CHECK ("longitude" BETWEEN -180 AND 180);

ALTER TABLE "Villages"
ADD CONSTRAINT "village_land_area_nonnegative"
CHECK ("land_area" >= 0);

-- Village cannot reference itself
ALTER TABLE "Village_Relations"
ADD CONSTRAINT "village_no_self_relation"
CHECK ("village_id" <> "related_village_id");

-- Distance cannot be negative
ALTER TABLE "Village_Relations"
ADD CONSTRAINT "village_distance_nonnegative"
CHECK ("distance_km" >= 0);

-- Prevent reversed duplicate village relationships
CREATE UNIQUE INDEX "village_unordered_pair_unique"
ON "Village_Relations" (
  (LEAST("village_id", "related_village_id")),
  (GREATEST("village_id", "related_village_id"))
);

-- Population cannot be negative
ALTER TABLE "Population_Records"
ADD CONSTRAINT "population_count_nonnegative"
CHECK ("population_count" >= 0);

-- Population reference year must be positive
ALTER TABLE "Population_Records"
ADD CONSTRAINT "population_reference_year_positive"
CHECK ("reference_date" > 0);

-- Landmark coordinates
ALTER TABLE "Landmarks"
ADD CONSTRAINT "landmark_latitude_range"
CHECK ("latitude" BETWEEN -90 AND 90);

ALTER TABLE "Landmarks"
ADD CONSTRAINT "landmark_longitude_range"
CHECK ("longitude" BETWEEN -180 AND 180);

-- Facility coordinates
ALTER TABLE "Facilities"
ADD CONSTRAINT "facility_latitude_range"
CHECK ("latitude" BETWEEN -90 AND 90);

ALTER TABLE "Facilities"
ADD CONSTRAINT "facility_longitude_range"
CHECK ("longitude" BETWEEN -180 AND 180);
