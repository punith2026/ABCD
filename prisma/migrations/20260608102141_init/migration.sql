-- CreateEnum
CREATE TYPE "UploadStatus" AS ENUM ('UPLOADED', 'PROCESSING', 'AWAITING_HEADER_ROW', 'AWAITING_MAPPING', 'MAPPING_ERROR', 'IMPORTING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "trial_balance_uploads" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "s3_key" TEXT NOT NULL,
    "status" "UploadStatus" NOT NULL DEFAULT 'UPLOADED',
    "header_row_number" INTEGER,
    "extracted_headers" JSONB,
    "preview_rows" JSONB,
    "column_mapping" JSONB,
    "mapping_errors" JSONB,
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "trial_balance_uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trial_balance_entries" (
    "id" TEXT NOT NULL,
    "upload_id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "account_code" TEXT NOT NULL,
    "account_name" TEXT NOT NULL,
    "debit" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "credit" DECIMAL(18,4) NOT NULL DEFAULT 0,
    "row_number" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "trial_balance_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "trial_balance_uploads_s3_key_key" ON "trial_balance_uploads"("s3_key");

-- CreateIndex
CREATE INDEX "trial_balance_entries_upload_id_idx" ON "trial_balance_entries"("upload_id");

-- CreateIndex
CREATE INDEX "trial_balance_entries_company_id_idx" ON "trial_balance_entries"("company_id");

-- AddForeignKey
ALTER TABLE "trial_balance_entries" ADD CONSTRAINT "trial_balance_entries_upload_id_fkey" FOREIGN KEY ("upload_id") REFERENCES "trial_balance_uploads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
