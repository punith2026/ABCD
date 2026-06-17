import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ValidateNested,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PermissionKey } from '@prisma/client';

export class PermissionDto {
  @IsEnum(PermissionKey)
  permissionKey: PermissionKey;

  @IsBoolean()
  isAllowed: boolean;
}

export class CreateRoleDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  /**
   * Send ALL permissions from the UI toggles.
   * Every PermissionKey must appear — isAllowed reflects the toggle state.
   *
   * Example:
   * [
   *   { permissionKey: "UPLOAD_DATA",      isAllowed: true  },
   *   { permissionKey: "GL_MAPPING",       isAllowed: true  },
   *   { permissionKey: "EDIT_REPORTS",     isAllowed: false },
   *   { permissionKey: "EDIT_DISCLOSURES", isAllowed: false },
   *   { permissionKey: "VIEW_ALL_REPORTS", isAllowed: true  },
   *   { permissionKey: "EXPORT_REPORTS",   isAllowed: false },
   *   { permissionKey: "REVIEW_REPORTS",   isAllowed: false },
   * ]
   */
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PermissionDto)
  permissions: PermissionDto[];
}