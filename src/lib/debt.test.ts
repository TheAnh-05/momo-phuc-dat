import { describe, expect, it } from 'vitest';
import { buildCopySummaryText, calculateDebts } from './debt';
import type { Transaction } from '../types';

function makeTx(partial: Omit<Transaction, 'id' | 'created_at'>): Transaction {
  return {
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
    ...partial,
  };
}

describe('calculateDebts', () => {
  it('tính nợ mua hộ 1-1 chính xác (Tiến mua cho Anh)', () => {
    const { pairwiseDebts, memberSummaries } = calculateDebts([
      makeTx({
        kind: 'personal',
        payer: 'tien',
        participants: ['anh'],
        amount: 55_000,
        note: 'Cơm sườn',
      }),
    ]);

    expect(pairwiseDebts).toHaveLength(1);
    expect(pairwiseDebts[0]).toMatchObject({
      from: 'anh',
      to: 'tien',
      netAmount: 55_000,
      wasOffset: false,
    });

    const tien = memberSummaries.find((m) => m.id === 'tien');
    const anh = memberSummaries.find((m) => m.id === 'anh');
    expect(tien?.netBalance).toBe(55_000);
    expect(anh?.netBalance).toBe(-55_000);
  });

  it('tính mua chung cho cả 4 thành viên (Anh mua 200k -> 3 người còn lại mỗi người nợ 50k)', () => {
    const { pairwiseDebts, memberSummaries } = calculateDebts([
      makeTx({
        kind: 'shared',
        payer: 'anh',
        participants: ['duy', 'tien', 'bao', 'anh'],
        amount: 200_000,
        note: 'Đồ ăn cả phòng',
      }),
    ]);

    expect(pairwiseDebts).toHaveLength(3);
    for (const debtor of ['duy', 'tien', 'bao'] as const) {
      const row = pairwiseDebts.find((d) => d.from === debtor && d.to === 'anh');
      expect(row?.netAmount).toBe(50_000);
    }

    const anh = memberSummaries.find((m) => m.id === 'anh');
    expect(anh?.netBalance).toBe(150_000);
  });

  it('tự động cấn trừ khi 2 thành viên nợ lẫn nhau', () => {
    const { pairwiseDebts } = calculateDebts([
      makeTx({
        kind: 'personal',
        payer: 'tien',
        participants: ['anh'],
        amount: 100_000,
        note: 'Tiến mua cho Anh',
      }),
      makeTx({
        kind: 'personal',
        payer: 'anh',
        participants: ['tien'],
        amount: 40_000,
        note: 'Anh mua cho Tiến',
      }),
    ]);

    expect(pairwiseDebts).toHaveLength(1);
    expect(pairwiseDebts[0]).toMatchObject({
      from: 'anh',
      to: 'tien',
      netAmount: 60_000,
      fromOwesToRaw: 100_000,
      toOwesFromRaw: 40_000,
      wasOffset: true,
    });
  });

  it('xóa sạch nợ khi 2 người nợ nhau bằng đúng số tiền', () => {
    const { pairwiseDebts } = calculateDebts([
      makeTx({
        kind: 'personal',
        payer: 'duy',
        participants: ['bao'],
        amount: 80_000,
        note: 'Duy mua cho Bảo',
      }),
      makeTx({
        kind: 'personal',
        payer: 'bao',
        participants: ['duy'],
        amount: 80_000,
        note: 'Bảo mua cho Duy',
      }),
    ]);

    expect(pairwiseDebts).toHaveLength(0);
  });

  it('hỗ trợ trả nợ một phần và trả nợ toàn phần', () => {
    const baseTx = makeTx({
      kind: 'personal',
      payer: 'tien',
      participants: ['anh'],
      amount: 100_000,
      note: 'Mua đồ',
    });

    const partial = calculateDebts([
      baseTx,
      makeTx({
        kind: 'settlement',
        payer: 'anh',
        participants: ['tien'],
        amount: 35_000,
        note: 'Trả trước một phần',
      }),
    ]);
    expect(partial.pairwiseDebts[0]?.netAmount).toBe(65_000);

    const full = calculateDebts([
      baseTx,
      makeTx({
        kind: 'settlement',
        payer: 'anh',
        participants: ['tien'],
        amount: 100_000,
        note: 'Trả hết',
      }),
    ]);
    expect(full.pairwiseDebts).toHaveLength(0);
  });

  it('chia chung 3 người (không đủ cả 4) chính xác và làm tròn gọn', () => {
    const { pairwiseDebts } = calculateDebts([
      makeTx({
        kind: 'shared',
        payer: 'duy',
        participants: ['duy', 'tien', 'bao'],
        amount: 100_000,
        note: 'Ăn trưa 3 người',
      }),
    ]);

    expect(pairwiseDebts).toHaveLength(2);
    expect(pairwiseDebts.every((d) => d.to === 'duy' && d.netAmount === 33_333)).toBe(true);
    expect(pairwiseDebts.find((d) => d.from === 'anh')).toBeUndefined();
  });

  it('tạo nội dung copy tổng kết rõ ràng', () => {
    const { pairwiseDebts } = calculateDebts([
      makeTx({
        kind: 'personal',
        payer: 'tien',
        participants: ['anh'],
        amount: 100_000,
        note: 'Món A',
      }),
      makeTx({
        kind: 'personal',
        payer: 'anh',
        participants: ['tien'],
        amount: 40_000,
        note: 'Món B',
      }),
    ]);

    const summary = buildCopySummaryText(pairwiseDebts);
    expect(summary).toContain('Anh → Tiến: 60.000đ');
    expect(summary).toContain('100k − 40k');
  });
});
