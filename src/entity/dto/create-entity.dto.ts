import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsNumber,
  Min,
  Max,
} from 'class-validator';
import { EntityType } from '@prisma/client';

export class CreateEntityDto {
  // ── Required ──────────────────────────────────
  @IsString()
  @IsNotEmpty()
  legalEntityName: string;

  @IsString()
  @IsNotEmpty()
  cinRegistrationNumber: string;

  @IsString()
  @IsNotEmpty()
  industryType: string;

  // ── Optional ──────────────────────────────────
  @IsOptional()
  @IsString()
  parentEntityId?: string;

  @IsOptional()
  @IsEnum(EntityType)
  entityType?: EntityType;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  ownershipPercentage?: number;   // e.g. 100 for 100 %

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsOptional()
  @IsString()
  registeredAddress?: string;

  @IsOptional()
  @IsString()
  companyLogoUrl?: string;        // S3 presigned URL stored after upload
}