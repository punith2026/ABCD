-- CreateEnum
CREATE TYPE "EntityType" AS ENUM ('PARENT', 'SUBSIDIARY', 'ASSOCIATE', 'JOINT_VENTURE');

-- CreateEnum
CREATE TYPE "PermissionKey" AS ENUM ('UPLOAD_DATA', 'GL_MAPPING', 'EDIT_REPORTS', 'EDIT_DISCLOSURES', 'VIEW_ALL_REPORTS', 'EXPORT_REPORTS', 'REVIEW_REPORTS');

-- CreateTable
CREATE TABLE "entities" (
    "id" TEXT NOT NULL,
    "legalEntityName" TEXT NOT NULL,
    "cinRegistrationNumber" TEXT NOT NULL,
    "industryType" TEXT NOT NULL,
    "entityType" "EntityType" NOT NULL DEFAULT 'PARENT',
    "ownershipPercentage" DOUBLE PRECISION,
    "city" TEXT,
    "state" TEXT,
    "registeredAddress" TEXT,
    "companyLogoUrl" TEXT,
    "parentEntityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "entities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reporting_configs" (
    "id" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "reportingStandards" TEXT NOT NULL,
    "baseCurrency" TEXT NOT NULL,
    "financialYearStart" TEXT NOT NULL,
    "reportDenomination" TEXT NOT NULL,
    "statutoryAuditorFirm" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reporting_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "permissionKey" "PermissionKey" NOT NULL,
    "isAllowed" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "entities_cinRegistrationNumber_key" ON "entities"("cinRegistrationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "reporting_configs_entityId_key" ON "reporting_configs"("entityId");

-- CreateIndex
CREATE UNIQUE INDEX "roles_entityId_name_key" ON "roles"("entityId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_roleId_permissionKey_key" ON "role_permissions"("roleId", "permissionKey");

-- CreateIndex
CREATE UNIQUE INDEX "user_roles_userId_roleId_key" ON "user_roles"("userId", "roleId");

-- AddForeignKey
ALTER TABLE "entities" ADD CONSTRAINT "entities_parentEntityId_fkey" FOREIGN KEY ("parentEntityId") REFERENCES "entities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reporting_configs" ADD CONSTRAINT "reporting_configs_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_entityId_fkey" FOREIGN KEY ("entityId") REFERENCES "entities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;
