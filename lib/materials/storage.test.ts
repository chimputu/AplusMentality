import { describe, expect, it } from 'vitest';
import { expectedUploadPartCount, expectedUploadPartSize, MATERIAL_UPLOAD_PART_SIZE } from './storage';

describe('private multipart sizing', () => {
  it('calculates complete parts and the smaller final part', () => {
    const size = MATERIAL_UPLOAD_PART_SIZE + 10;
    expect(expectedUploadPartCount(size)).toBe(2);
    expect(expectedUploadPartSize(size, 1)).toBe(MATERIAL_UPLOAD_PART_SIZE);
    expect(expectedUploadPartSize(size, 2)).toBe(10);
  });
});