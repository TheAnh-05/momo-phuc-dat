import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { MemberId, Transaction } from '../types';
import { formatVnd, getMemberName } from '../lib/debt';

interface HistoryListProps {
  transactions: Transaction[];
  selectedMember: MemberId | null;
  onDelete: (id: string) => Promise<void>;
}

function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function describeTransaction(tx: Transaction): {
  badge: string;
  badgeClass: string;
  headline: string;
  subline?: string;
} {
  const payerName = getMemberName(tx.payer);

  if (tx.kind === 'settlement') {
    const receiverName = getMemberName(tx.participants[0]);
    return {
      badge: 'Trả nợ',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      headline: `${payerName} trả nợ ${receiverName}`,
    };
  }

  if (tx.kind === 'shared') {
    const count = tx.participants.length;
    const share = count > 0 ? tx.amount / count : tx.amount;
    const names =
      count === 4 ? 'cả 4 người' : tx.participants.map(getMemberName).join(', ');
    return {
      badge: 'Mua chung',
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
      headline: `${payerName} trả chung (${names})`,
      subline: `Mỗi người ${formatVnd(share)}`,
    };
  }

  const targetName = getMemberName(tx.participants[0]);
  return {
    badge: 'Mua hộ',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    headline: `${payerName} mua cho ${targetName}`,
  };
}

export function HistoryList({ transactions, selectedMember, onDelete }: HistoryListProps) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const visible = selectedMember
    ? transactions.filter(
        (tx) => tx.payer === selectedMember || tx.participants.includes(selectedMember),
      )
    : transactions;

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-bold text-stone-900">Lịch sử giao dịch</h2>
        <span className="text-xs font-medium text-stone-500 tabular-nums">
          {visible.length} mục
        </span>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-200 bg-stone-50/70 py-6 text-center text-sm text-stone-500">
          Chưa có giao dịch nào. Thêm khoản đầu tiên ở trên nhé!
        </p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {visible.map((tx) => {
            const meta = describeTransaction(tx);
            const isConfirming = confirmId === tx.id;
            const isDeleting = deletingId === tx.id;

            return (
              <li
                key={tx.id}
                className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                    >
                      {meta.badge}
                    </span>
                    <span className="text-sm font-semibold text-stone-900">
                      {meta.headline}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-stone-600">
                    {tx.note}
                    {meta.subline ? ` · ${meta.subline}` : ''}
                  </p>
                  <p className="mt-0.5 text-[11px] text-stone-400">
                    {formatShortTime(tx.created_at)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      tx.kind === 'settlement' ? 'text-emerald-700' : 'text-stone-900'
                    }`}
                  >
                    {formatVnd(tx.amount)}
                  </span>

                  {isConfirming ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => void handleConfirmDelete(tx.id)}
                        className="cursor-pointer rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                      >
                        {isDeleting ? '...' : 'Xóa'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId(null)}
                        className="cursor-pointer rounded-md px-1.5 py-0.5 text-[11px] text-stone-500 hover:bg-stone-100"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(tx.id)}
                      aria-label="Xóa giao dịch"
                      className="cursor-pointer rounded-md p-1 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
