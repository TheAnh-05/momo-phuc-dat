import { useState } from 'react';
import { ArrowRight, CheckCircle2, HandCoins } from 'lucide-react';
import type { MemberId, PairwiseDebt } from '../types';
import { formatCompactVnd, formatVnd, getMember, getMemberName } from '../lib/debt';

interface DebtListProps {
  debts: PairwiseDebt[];
  selectedMember: MemberId | null;
  onSettle: (from: MemberId, to: MemberId, amount: number) => Promise<void>;
  submitting: boolean;
}

function formatInputVnd(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return new Intl.NumberFormat('vi-VN').format(Number(digits));
}

function parseDigits(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

export function DebtList({ debts, selectedMember, onSettle, submitting }: DebtListProps) {
  const [settlingKey, setSettlingKey] = useState<string | null>(null);
  const [settleAmountInput, setSettleAmountInput] = useState('');

  const visibleDebts = selectedMember
    ? debts.filter((d) => d.from === selectedMember || d.to === selectedMember)
    : debts;

  const openSettle = (debt: PairwiseDebt) => {
    const key = `${debt.from}->${debt.to}`;
    setSettlingKey(key);
    setSettleAmountInput(new Intl.NumberFormat('vi-VN').format(debt.netAmount));
  };

  const handleConfirmSettle = async (debt: PairwiseDebt) => {
    const amount = parseDigits(settleAmountInput);
    if (amount <= 0) return;
    await onSettle(debt.from, debt.to, amount);
    setSettlingKey(null);
    setSettleAmountInput('');
  };

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-stone-900">Ai nợ ai</h2>
          <p className="text-xs text-stone-500">
            Tự động bù trừ nếu 2 thành viên nợ lẫn nhau
          </p>
        </div>
        {visibleDebts.length > 0 && (
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600 tabular-nums">
            {visibleDebts.length} khoản
          </span>
        )}
      </div>

      {visibleDebts.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/70 px-4 py-7 text-center">
          <CheckCircle2 className="mb-2 h-7 w-7 text-emerald-600" />
          <p className="text-sm font-semibold text-stone-800">
            {selectedMember
              ? `${getMemberName(selectedMember)} hiện không nợ ai và không ai nợ!`
              : 'Cả phòng đã sòng phẳng, không ai nợ ai!'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleDebts.map((debt) => {
            const key = `${debt.from}->${debt.to}`;
            const fromMember = getMember(debt.from);
            const toMember = getMember(debt.to);
            const isSettling = settlingKey === key;

            return (
              <div
                key={key}
                className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-lg border px-2 py-0.5 text-xs font-bold"
                      style={{
                        color: fromMember.color,
                        backgroundColor: fromMember.softBg,
                        borderColor: fromMember.border,
                      }}
                    >
                      {fromMember.name}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-stone-400" />
                    <span
                      className="rounded-lg border px-2 py-0.5 text-xs font-bold"
                      style={{
                        color: toMember.color,
                        backgroundColor: toMember.softBg,
                        borderColor: toMember.border,
                      }}
                    >
                      {toMember.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span className="text-base font-bold text-rose-600 tabular-nums">
                      {formatVnd(debt.netAmount)}
                    </span>
                    {!isSettling && (
                      <button
                        type="button"
                        onClick={() => openSettle(debt)}
                        className="flex cursor-pointer items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                      >
                        <HandCoins className="h-3.5 w-3.5" />
                        Trả nợ
                      </button>
                    )}
                  </div>
                </div>

                {debt.wasOffset && (
                  <p className="mt-1.5 text-xs text-stone-500">
                    Đã tự trừ nhau: {fromMember.name} nợ {formatCompactVnd(debt.fromOwesToRaw)} −{' '}
                    {toMember.name} nợ {formatCompactVnd(debt.toOwesFromRaw)}
                  </p>
                )}

                {isSettling && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-stone-200 pt-2.5">
                    <span className="text-xs text-stone-600">
                      {fromMember.name} trả {toMember.name}:
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={settleAmountInput}
                      onChange={(e) => setSettleAmountInput(formatInputVnd(e.target.value))}
                      className="w-32 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-900 tabular-nums outline-none focus:border-emerald-600"
                    />
                    <button
                      type="button"
                      disabled={submitting || parseDigits(settleAmountInput) <= 0}
                      onClick={() => void handleConfirmSettle(debt)}
                      className="cursor-pointer rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Xác nhận
                    </button>
                    <button
                      type="button"
                      onClick={() => setSettlingKey(null)}
                      className="cursor-pointer rounded-lg px-2 py-1 text-xs font-medium text-stone-500 hover:bg-stone-200/70"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
