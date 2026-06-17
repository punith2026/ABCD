import { IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class ColumnMappingDto {
  @IsString()
  accountCode: string;

  @IsString()
  accountName: string;

  @IsString()
  debit: string;

  @IsString()
  credit: string;
}

export class SubmitMappingDto {
  @ValidateNested()
  @Type(() => ColumnMappingDto)
  mapping: ColumnMappingDto;
}