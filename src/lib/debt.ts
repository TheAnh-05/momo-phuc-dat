import {
  MEMBERS,
  type MemberId,
  type MemberSummary,
  type PairwiseDebt,
  type Transaction,
} from '../types';

const MEMBER_MAP = Object.fromEntries(
  MEMBERS.map((member) => [member.id, member]),
) as Record<MemberId, (typeof MEMBERS)[number]>;

export function getMember(id: MemberId) {
  return MEMBER_MAP[id];
}

export function getMemberName(id: MemberId): string {
  return MEMBER_MAP[id]?.name ?? id;
}

export function formatVnd(amount: number): string {
  const rounded = Math.round(amount);
  return `${new Intl.NumberFormat('vi-VN').format(rounded)}đ`;
}

export function formatCompactVnd(amount: number): string {
  const rounded = Math.round(amount);
  if (Math.abs(rounded) >= 1_000 && rounded % 1_000 === 0) {
    return `${new Intl.NumberFormat('vi-VN').format(rounded / 1_000)}k`;
  }
  return formatVnd(rounded);
}

/**
 * Tính bảng nợ theo từng cặp và tự động bù trừ nợ 2 chiều (pairwise netting).
 *
 * Quy ước:
 * - `personal`: `payer` mua cho `participants[0]` -> `participants[0]` nợ `payer` toàn bộ `amount`.
 * - `shared`: `payer` mua chung cho `participants` -> mỗi người `p != payer` trong `participants` nợ `payer` `amount / participants.length`.
 * - `settlement`: `payer` trả nợ cho `participants[0]` -> giảm số nợ `payer` nợ `participants[0]` đi `amount`.
 */
export function calculateDebts(transactions: Transaction[]): {
  pairwiseDebts: PairwiseDebt[];
  memberSummaries: MemberSummary[];
} {
  const ids = MEMBERS.map((m) => m.id);

  // grossOwes[a][b] = tổng tiền a phát sinh nợ b (từ mua hộ + mua chung)
  const grossOwes: Record<MemberId, Record<MemberId, number>> = {
    duy: { duy: 0, tien: 0, bao: 0, anh: 0 },
    tien: { duy: 0, tien: 0, bao: 0, anh: 0 },
    bao: { duy: 0, tien: 0, bao: 0, anh: 0 },
    anh: { duy: 0, tien: 0, bao: 0, anh: 0 },
  };

  // paid[a][b] = tổng tiền a đã trả nợ cho b (từ settlement)
  const paid: Record<MemberId, Record<MemberId, number>> = {
    duy: { duy: 0, tien: 0, bao: 0, anh: 0 },
    tien: { duy: 0, tien: 0, bao: 0, anh: 0 },
    bao: { duy: 0, tien: 0, bao: 0, anh: 0 },
    anh: { duy: 0, tien: 0, bao: 0, anh: 0 },
  };

  for (const tx of transactions) {
    if (!Number.isFinite(tx.amount) || tx.amount <= 0) continue;
    const uniqueParticipants = Array.from(new Set(tx.participants));
    if (uniqueParticipants.length === 0) continue;

    if (tx.kind === 'personal') {
      const debtor = uniqueParticipants[0];
      if (debtor && debtor !== tx.payer) {
        grossOwes[debtor][tx.payer] += tx.amount;
      }
    } else if (tx.kind === 'shared') {
      const share = tx.amount / uniqueParticipants.length;
      for (const participant of uniqueParticipants) {
        if (participant !== tx.payer) {
          grossOwes[participant][tx.payer] += share;
        }
      }
    } else if (tx.kind === 'settlement') {
      const receiver = uniqueParticipants[0];
      if (receiver && receiver !== tx.payer) {
        paid[tx.payer][receiver] += tx.amount;
      }
    }
  }

  const pairwiseDebts: PairwiseDebt[] = [];

  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      const a = ids[i];
      const b = ids[j];

      const aOwesBRemaining = grossOwes[a][b] - paid[a][b];
      const bOwesARemaining = grossOwes[b][a] - paid[b][a];
      const diff = aOwesBRemaining - bOwesARemaining;
      const roundedDiff = Math.round(diff);

      if (roundedDiff === 0) continue;

      const aRaw = Math.round(grossOwes[a][b]);
      const bRaw = Math.round(grossOwes[b][a]);
      const wasOffset = aRaw > 0 && bRaw > 0;

      if (roundedDiff > 0) {
        pairwiseDebts.push({
          from: a,
          to: b,
          netAmount: roundedDiff,
          fromOwesToRaw: aRaw,
          toOwesFromRaw: bRaw,
          wasOffset,
        });
      } else {
        pairwiseDebts.push({
          from: b,
          to: a,
          netAmount: Math.abs(roundedDiff),
          fromOwesToRaw: bRaw,
          toOwesFromRaw: aRaw,
          wasOffset,
        });
      }
    }
  }

  pairwiseDebts.sort((x, y) => y.netAmount - x.netAmount);

  const memberSummaries: MemberSummary[] = MEMBERS.map((member) => {
    let totalOwedToMe = 0;
    let totalIOwe = 0;

    for (const debt of pairwiseDebts) {
      if (debt.to === member.id) totalOwedToMe += debt.netAmount;
      if (debt.from === member.id) totalIOwe += debt.netAmount;
    }

    return {
      id: member.id,
      name: member.name,
      netBalance: totalOwedToMe - totalIOwe,
      totalOwedToMe,
      totalIOwe,
    };
  });

  return { pairwiseDebts, memberSummaries };
}

export function buildCopySummaryText(pairwiseDebts: PairwiseDebt[]): string {
  const dateLabel = new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  if (pairwiseDebts.length === 0) {
    return `Tổng kết tiền phòng (${dateLabel}):\nCả phòng đã sòng phẳng, không ai nợ ai!`;
  }

  const lines = pairwiseDebts.map((debt) => {
    const base = `• ${getMemberName(debt.from)} → ${getMemberName(debt.to)}: ${formatVnd(debt.netAmount)}`;
    if (debt.wasOffset) {
      return `${base} (đã trừ nhau: ${formatCompactVnd(debt.fromOwesToRaw)} − ${formatCompactVnd(debt.toOwesFromRaw)})`;
    }
    return base;
  });

  return `Tổng kết tiền phòng (${dateLabel}):\n${lines.join('\n')}`;
}
