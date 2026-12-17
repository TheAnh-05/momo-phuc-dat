import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Cloud, Copy, HardDrive, RefreshCw, X } from 'lucide-react';
import { MEMBERS, type MemberId, type NewTransactionInput, type Transaction } from './types';
import {
  buildCopySummaryText,
  calculateDebts,
  formatVnd,
  getMember,
  getMemberName,
} from './lib/debt';
import {
  createTransaction,
  fetchTransactions,
  isSupabaseConfigured,
  removeTransaction,
  subscribeTransactions,
} from './lib/storage';
import { TransactionForm } from './components/TransactionForm';
import { DebtList } from './components/DebtList';
import { HistoryList } from './components/HistoryList';

export default function App() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<MemberId | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await fetchTransactions();
      setTransactions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi tải dữ liệu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const unsubscribe = subscribeTransactions(() => {
      void load();
    });
    return unsubscribe;
  }, [load]);

  const { pairwiseDebts, memberSummaries } = useMemo(
    () => calculateDebts(transactions),
    [transactions],
  );

  const handleAdd = async (input: NewTransactionInput) => {
    setSubmitting(true);
    setError(null);
    try {
      const created = await createTransaction(input);
      setTransactions((prev) => [created, ...prev.filter((tx) => tx.id !== created.id)]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu giao dịch.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSettle = async (from: MemberId, to: MemberId, amount: number) => {
    await handleAdd({
      kind: 'settlement',
      payer: from,
      participants: [to],
      amount,
      note: `${getMemberName(from)} trả nợ ${getMemberName(to)}`,
    });
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await removeTransaction(id);
      setTransactions((prev) => prev.filter((tx) => tx.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa giao dịch.');
    }
  };

  const handleCopySummary = async () => {
    const text = buildCopySummaryText(pairwiseDebts);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy bảng tổng kết:', text);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 pb-12">
      <div className="mx-auto max-w-2xl px-4 pt-5 sm:px-6 sm:pt-8">
        {/* Header */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              Momo Phúc Đạt
            </h1>
            <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
              <span>Duy · Tiến · Bảo · Anh</span>
              <span>•</span>
              {isSupabaseConfigured ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <Cloud className="h-3.5 w-3.5" />
                  Đồng bộ chung
                </span>
              ) : (
                <span
                  title="Chưa cấu hình VITE_SUPABASE_URL — đang lưu tạm trong trình duyệt máy này"
                  className="inline-flex items-center gap-1 font-medium text-amber-700"
                >
                  <HardDrive className="h-3.5 w-3.5" />
                  Lưu tạm máy này
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSupabaseConfigured && (
              <button
                type="button"
                onClick={() => void load()}
                title="Làm mới"
                className="cursor-pointer rounded-xl border border-stone-200 bg-white p-2 text-stone-600 transition hover:bg-stone-100"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 shadow-2xs transition hover:bg-stone-100"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Đã copy!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy tổng kết
                </>
              )}
            </button>
          </div>
        </header>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        {/* 4 thẻ tổng kết thành viên (bấm để lọc) */}
        <section className="mb-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {memberSummaries.map((summary) => {
              const member = getMember(summary.id);
              const isSelected = selectedMember === summary.id;
              const isPositive = summary.netBalance > 0;
              const isNegative = summary.netBalance < 0;

              return (
                <button
                  key={summary.id}
                  type="button"
                  onClick={() =>
                    setSelectedMember((prev) => (prev === summary.id ? null : summary.id))
                  }
                  className={`cursor-pointer rounded-2xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-stone-900 bg-white ring-2 ring-stone-900/15'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        color: member.color,
                        backgroundColor: member.softBg,
                      }}
                    >
                      {member.name[0]}
                    </span>
                    <span className="text-[11px] font-medium text-stone-400">
                      {isPositive ? 'Được nhận' : isNegative ? 'Đang nợ' : 'Hết nợ'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-stone-900">{member.name}</p>
                  <p
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      isPositive
                        ? 'text-emerald-600'
                        : isNegative
                          ? 'text-rose-600'
                          : 'text-stone-400'
                    }`}
                  >
                    {isPositive ? '+' : ''}
                    {formatVnd(summary.netBalance)}
                  </p>
                </button>
              );
            })}
          </div>

          {selectedMember && (
            <div className="mt-2.5 flex items-center justify-between rounded-xl bg-stone-900 px-3 py-1.5 text-xs text-white">
              <span>
                Đang lọc các khoản liên quan tới{' '}
                <strong>{MEMBERS.find((m) => m.id === selectedMember)?.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="inline-flex cursor-pointer items-center gap-1 font-semibold text-stone-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                Xem tất cả
              </button>
            </div>
          )}
        </section>

        {/* Main stack: Form -> Bảng nợ -> Lịch sử */}
        <div className="space-y-4">
          <TransactionForm onAdd={handleAdd} submitting={submitting} />

          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-500">
              Đang tải dữ liệu...
            </div>
          ) : (
            <>
              <DebtList
                debts={pairwiseDebts}
                selectedMember={selectedMember}
                onSettle={handleSettle}
                submitting={submitting}
              />
              <HistoryList
                transactions={transactions}
                selectedMember={selectedMember}
                onDelete={handleDelete}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
