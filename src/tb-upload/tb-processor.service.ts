import { Injectable, Logger } from '@nestjs/common';
import * as XLSX from 'xlsx';

export interface PreviewRow {
  rowNumber: number; // 1-indexed
  values: string[];
}

export interface ColumnMapping {
  accountCode: string;
  accountName: string;
  debit: string;
  credit: string;
}

export interface ImportedEntry {
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  rowNumber: number;
}

const PREVIEW_ROW_COUNT = 15;

@Injectable()
export class TbProcessorService {
  private readonly logger = new Logger(TbProcessorService.name);

  // ─── Internal helpers ────────────────────────────────────────────────────────

  private parse(buffer: Buffer): XLSX.WorkBook {
    // type: 'buffer' handles xlsx/xls/csv automatically
    return XLSX.read(buffer, { type: 'buffer', raw: false, cellDates: true });
  }

  /**
   * Returns every row of the first sheet as { rowNumber (1-indexed), values }.
   */
  private getAllRows(wb: XLSX.WorkBook): PreviewRow[] {
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const raw: unknown[][] = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: '',
    });
    return raw.map((row, i) => ({
      rowNumber: i + 1,
      values: (row as unknown[]).map((c) => String(c ?? '').trim()),
    }));
  }

  // ─── Public API ──────────────────────────────────────────────────────────────

  /**
   * Extract the first N non-empty rows for the preview grid.
   * Called by the SQS consumer right after downloading the file.
   */
  extractPreviewRows(buffer: Buffer): PreviewRow[] {
    const allRows = this.getAllRows(this.parse(buffer));
    return allRows
      .filter((r) => r.values.some((v) => v !== ''))
      .slice(0, PREVIEW_ROW_COUNT);
  }

  /**
   * Return the non-empty cell values from a specific row number.
   * Called when the user confirms their header row selection.
   */
  extractHeadersFromRow(buffer: Buffer, rowNumber: number): string[] {
    const allRows = this.getAllRows(this.parse(buffer));
    const row = allRows.find((r) => r.rowNumber === rowNumber);

    if (!row) {
      throw new Error(`Row ${rowNumber} does not exist in the file`);
    }

    const headers = row.values.filter((v) => v !== '');
    if (!headers.length) {
      throw new Error(`Row ${rowNumber} has no non-empty cells`);
    }

    return headers;
  }

  /**
   * Validate that every mapped column name exists in the stored headers.
   * Returns an array of human-readable error messages (empty = valid).
   */
  validateMapping(storedHeaders: string[], mapping: ColumnMapping): string[] {
    const headerSet = new Set(storedHeaders);
    const errors: string[] = [];

    const fieldLabels: Record<keyof ColumnMapping, string> = {
      accountCode: 'Account Code',
      accountName: 'Account Name',
      debit: 'Debit',
      credit: 'Credit',
    };

    for (const [field, columnName] of Object.entries(mapping) as [keyof ColumnMapping, string][]) {
      if (!columnName) {
        errors.push(`Field '${fieldLabels[field]}' has no column selected`);
        continue;
      }
      if (!headerSet.has(columnName)) {
        errors.push(
          `Header '${columnName}' (mapped to '${fieldLabels[field]}') not found in row`,
        );
      }
    }

    return errors;
  }

  /**
   * Parse all data rows (after the header row) and return typed entries.
   * Called only when mapping is fully validated.
   */
  importEntries(
    buffer: Buffer,
    headerRowNumber: number,
    mapping: ColumnMapping,
  ): ImportedEntry[] {
    const allRows = this.getAllRows(this.parse(buffer));

    const headerRow = allRows.find((r) => r.rowNumber === headerRowNumber);
    if (!headerRow) throw new Error(`Header row ${headerRowNumber} not found`);

    const idx = (col: string) => headerRow.values.indexOf(col);
    const accountCodeIdx = idx(mapping.accountCode);
    const accountNameIdx = idx(mapping.accountName);
    const debitIdx       = idx(mapping.debit);
    const creditIdx      = idx(mapping.credit);

    const entries: ImportedEntry[] = [];

    for (const row of allRows.filter((r) => r.rowNumber > headerRowNumber)) {
      if (row.values.every((v) => v === '')) continue; // skip blank rows

      const accountCode = row.values[accountCodeIdx] ?? '';
      const accountName = row.values[accountNameIdx] ?? '';
      if (!accountCode && !accountName) continue;    // skip subtotals / blanks

      entries.push({
        accountCode,
        accountName,
        debit:  parseFloat(row.values[debitIdx]  ?? '0') || 0,
        credit: parseFloat(row.values[creditIdx] ?? '0') || 0,
        rowNumber: row.rowNumber,
      });
    }

    this.logger.log(`Parsed ${entries.length} entries from file`);
    return entries;
  }
}