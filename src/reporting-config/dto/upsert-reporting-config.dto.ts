import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

// Lookup values for the frontend dropdowns
export enum ReportingStandard {
  IND_AS = 'Ind AS',
  GAAP   = 'GAAP',
  IFRS   = 'IFRS',
}

export enum BaseCurrency {
  INR = 'INR',
  USD = 'USD',
  EUR = 'EUR',
  GBP = 'GBP',
}

export enum FinancialYearStart {
  APRIL   = 'APR',   // Apr–Mar (Indian standard)
  JANUARY = 'JAN',   // Jan–Dec
  OCTOBER = 'OCT',   // Oct–Sep
}

export enum ReportDenomination {
  UNITS     = 'Units',
  THOUSANDS = 'Thousands',
  LAKHS     = 'Lakhs',
  CRORES    = 'Crores',
  MILLIONS  = 'Millions',
  BILLIONS  = 'Billions',
}

export class UpsertReportingConfigDto {
  @IsString()
  @IsNotEmpty()
  reportingStandards: string;     // ReportingStandard

  @IsString()
  @IsNotEmpty()
  baseCurrency: string;           // BaseCurrency

  @IsString()
  @IsNotEmpty()
  financialYearStart: string;     // FinancialYearStart

  @IsString()
  @IsNotEmpty()
  reportDenomination: string;     // ReportDenomination

  @IsOptional()
  @IsString()
  statutoryAuditorFirm?: string;
}