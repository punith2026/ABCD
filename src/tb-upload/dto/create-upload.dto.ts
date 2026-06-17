import { IsIn, IsString, IsUUID, Matches } from 'class-validator';

const SUPPORTED_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-excel',                                          // .xls
  'text/csv',
];

export class CreateUploadDto {
  @IsUUID()
  companyId: string;

  @IsString()
  @Matches(/\.(xlsx|xls|csv)$/i, { message: 'fileName must end with .xlsx, .xls, or .csv' })
  fileName: string;

  @IsIn(SUPPORTED_MIME_TYPES, { message: 'Unsupported file type' })
  mimeType: string;
}