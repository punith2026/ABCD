import { BadRequestException } from '@nestjs/common';
import { UploadStatus } from '@prisma/client';

/**
 * Adjacency list of legal state transitions.
 *
 *  UPLOADED ──► PROCESSING ──► AWAITING_HEADER_ROW ──► AWAITING_MAPPING ──► IMPORTING ──► COMPLETED
 *                    │                                        │
 *                    ▼                                        ▼
 *                  FAILED                             MAPPING_ERROR ──► IMPORTING
 *
 * FAILED and COMPLETED are terminal: nothing can transition out of them.
 */
const TRANSITIONS: Partial<Record<UploadStatus, UploadStatus[]>> = {
  [UploadStatus.UPLOADED]: [
    UploadStatus.PROCESSING,
    UploadStatus.FAILED,
  ],
  [UploadStatus.PROCESSING]: [
    UploadStatus.AWAITING_HEADER_ROW,
    UploadStatus.FAILED,
  ],
  [UploadStatus.AWAITING_HEADER_ROW]: [
    UploadStatus.AWAITING_MAPPING,
    UploadStatus.FAILED,
  ],
  [UploadStatus.AWAITING_MAPPING]: [
    UploadStatus.IMPORTING,
    UploadStatus.MAPPING_ERROR,
    UploadStatus.FAILED,
    UploadStatus.AWAITING_MAPPING, // user re-selects a different header row
  ],
  [UploadStatus.MAPPING_ERROR]: [
    UploadStatus.IMPORTING,
    UploadStatus.MAPPING_ERROR, // user fixes and retries, still fails
    UploadStatus.AWAITING_MAPPING, // user goes back to change header row
    UploadStatus.FAILED,
  ],
  [UploadStatus.IMPORTING]: [
    UploadStatus.COMPLETED,
    UploadStatus.FAILED,
  ],
};

export function assertValidTransition(from: UploadStatus, to: UploadStatus): void {
  const allowed = TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Invalid status transition: ${from} → ${to}`,
    );
  }
}

export const TERMINAL_STATES: UploadStatus[] = [
  UploadStatus.COMPLETED,
  UploadStatus.FAILED,
];

export function isTerminal(status: UploadStatus): boolean {
  return TERMINAL_STATES.includes(status);
}