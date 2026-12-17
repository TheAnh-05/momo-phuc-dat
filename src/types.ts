export const MEMBERS = [
  { id: 'duy', name: 'Duy', color: '#2563eb', softBg: '#eff6ff', border: '#bfdbfe' },
  { id: 'tien', name: 'Tiến', color: '#059669', softBg: '#ecfdf5', border: '#a7f3d0' },
  { id: 'bao', name: 'Bảo', color: '#d97706', softBg: '#fffbeb', border: '#fde68a' },
  { id: 'anh', name: 'Anh', color: '#7c3aed', softBg: '#f5f3ff', border: '#ddd6fe' },
] as const;

export type MemberId = (typeof MEMBERS)[number]['id'];

export type TransactionKind = 'personal' | 'shared' | 'settlement';

export interface Transaction {
  id: string;
  kind: TransactionKind;
  /** Người bỏ tiền ra (với settlement: người chuyển tiền trả nợ) */
  payer: MemberId;
  /**
   * - personal: [người được mua hộ]
   * - shared: danh sách các thành viên chia chung (vd cả 4 người)
   * - settlement: [người nhận tiền trả nợ]
   */
  participants: MemberId[];
  /** Số tiền VND (số nguyên dương) */
  amount: number;
  note: string;
  created_at: string;
}

export interface NewTransactionInput {
  kind: TransactionKind;
  payer: MemberId;
  participants: MemberId[];
  amount: number;
  note: string;
}

export interface PairwiseDebt {
  from: MemberId; // Người nợ
  to: MemberId; // Người được nhận
  netAmount: number; // Số tiền thực tế cần trả sau khi đã cấn trừ & trừ phần đã trả
  fromOwesToRaw: number; // Tổng from nợ to trước khi trừ chéo
  toOwesFromRaw: number; // Tổng to nợ from trước khi trừ chéo
  wasOffset: boolean; // Có cấn trừ nợ 2 chiều hay không
}

export interface MemberSummary {
  id: MemberId;
  name: string;
  /** > 0: người khác đang nợ mình; < 0: mình đang nợ người khác */
  netBalance: number;
  totalOwedToMe: number;
  totalIOwe: number;
}
