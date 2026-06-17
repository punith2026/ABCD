import { IsInt, Min } from 'class-validator';

export class SelectHeaderRowDto {
  @IsInt()
  @Min(1)
  headerRowNumber: number;
}