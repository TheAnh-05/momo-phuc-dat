import { useState, type FormEvent } from 'react';
import { Plus, Users, User } from 'lucide-react';
import { MEMBERS, type MemberId, type NewTransactionInput } from '../types';
import { formatVnd, getMemberName } from '../lib/debt';

interface TransactionFormProps {
  onAdd: (input: NewTransactionInput) => Promise<void>;
  submitting: boolean;
}

const ALL_MEMBER_IDS: MemberId[] = MEMBERS.map((m) => m.id);

function parseDigits(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function formatInputVnd(raw: string): string {
  const value = parseDigits(raw);
  if (!value) return '';
  return new Intl.NumberFormat('vi-VN').format(value);
}

export function TransactionForm({ onAdd, submitting }: TransactionFormProps) {
  const [kind, setKind] = useState<'personal' | 'shared'>('personal');
  const [payer, setPayer] = useState<MemberId>('tien');
  const [recipient, setRecipient] = useState<MemberId>('anh');
  const [sharedMembers, setSharedMembers] = useState<MemberId[]>(ALL_MEMBER_IDS);
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const numericAmount = parseDigits(amountInput);

  const handleSelectPayer = (nextPayer: MemberId) => {
    setPayer(nextPayer);
    if (nextPayer === recipient) {
      const fallback = ALL_MEMBER_IDS.find((id) => id !== nextPayer) ?? 'duy';
      setRecipient(fallback);
    }
  };

  const toggleSharedMember = (id: MemberId) => {
    setSharedMembers((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== id);
      }
      return [...prev, id];
    });
  };

  const appendThreeZeros = () => {
    if (!numericAmount) return;
    setAmountInput(formatInputVnd(String(numericAmount * 1000)));
  };

  const otherSharedDebtors = sharedMembers.filter((id) => id !== payer);
  const perPersonShare =
    kind === 'shared' && sharedMembers.length > 0 && numericAmount > 0
      ? numericAmount / sharedMembers.length
      : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (numericAmount <= 0) {
      setError('Vui lòng nhập số tiền lớn hơn 0.');
      return;
    }

    if (kind === 'personal') {
      if (payer === recipient) {
        setError('Người trả và người được mua hộ phải khác nhau.');
        return;
      }
    } else if (otherSharedDebtors.length === 0) {
      setError('Cần chọn ít nhất 1 thành viên khác để chia tiền.');
      return;
    }

    const participants = kind === 'personal' ? [recipient] : sharedMembers;
    const defaultNote =
      kind === 'personal'
        ? `${getMemberName(payer)} mua cho ${getMemberName(recipient)}`
        : `Mua chung (${sharedMembers.length} người)`;

    await onAdd({
      kind,
      payer,
      participants,
      amount: numericAmount,
      note: note.trim() || defaultNote,
    });

    setAmountInput('');
    setNote('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
    >
      {/* Tabs: Mua hộ vs Mua chung */}
      <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
        <button
          type="button"
          onClick={() => {
            setKind('personal');
            setError(null);
          }}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            kind === 'personal'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <User className="h-4 w-4" />
          Mua hộ (1-1)
        </button>
        <button
          type="button"
          onClick={() => {
            setKind('shared');
            setError(null);
          }}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            kind === 'shared'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          <Users className="h-4 w-4" />
          Mua chung
        </button>
      </div>

      {/* Người bỏ tiền */}
      <div className="mb-3.5">
        <label className="mb-1.5 block text-xs font-semibold tracking-wide text-stone-500 uppercase">
          Ai trả tiền?
        </label>
        <div className="grid grid-cols-4 gap-2">
          {MEMBERS.map((member) => {
            const active = payer === member.id;
            return (
              <button
                key={member.id}
                type="button"
                onClick={() => handleSelectPayer(member.id)}
                className={`cursor-pointer rounded-xl border px-2 py-2 text-sm font-semibold transition ${
                  active
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50'
                }`}
              >
                {member.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Người được mua hộ HOẶC nhóm chia chung */}
      {kind === 'personal' ? (
        <div className="mb-3.5">
          <label className="mb-1.5 block text-xs font-semibold tracking-wide text-stone-500 uppercase">
            Mua cho ai?
          </label>
          <div className="grid grid-cols-3 gap-2">
            {MEMBERS.filter((m) => m.id !== payer).map((member) => {
              const active = recipient === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setRecipient(member.id)}
                  className={`cursor-pointer rounded-xl border px-2 py-2 text-sm font-semibold transition ${
                    active
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50'
                  }`}
                >
                  {member.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mb-3.5">
          <div className="mb-1.5 flex items-center justify-between">
            <label className="text-xs font-semibold tracking-wide text-stone-500 uppercase">
              Chia đều cho ({sharedMembers.length} người)
            </label>
            {sharedMembers.length < MEMBERS.length && (
              <button
                type="button"
                onClick={() => setSharedMembers(ALL_MEMBER_IDS)}
                className="cursor-pointer text-xs font-medium text-emerald-700 hover:underline"
              >
                Chọn cả 4
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {MEMBERS.map((member) => {
              const checked = sharedMembers.includes(member.id);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => toggleSharedMember(member.id)}
                  className={`cursor-pointer rounded-xl border px-2 py-2 text-sm font-semibold transition ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-stone-200 bg-white text-stone-400 hover:border-stone-300'
                  }`}
                >
                  {checked ? '✓ ' : ''}
                  {member.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Số tiền + Ghi chú */}
      <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="tx-amount"
            className="mb-1 block text-xs font-semibold tracking-wide text-stone-500 uppercase"
          >
            Số tiền (VNĐ)
          </label>
          <div className="flex gap-1.5">
            <input
              id="tx-amount"
              type="text"
              inputMode="numeric"
              placeholder="VD: 50.000"
              value={amountInput}
              onChange={(e) => setAmountInput(formatInputVnd(e.target.value))}
              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-semibold text-stone-900 tabular-nums outline-none transition focus:border-stone-900 focus:bg-white"
            />
            <button
              type="button"
              onClick={appendThreeZeros}
              disabled={!numericAmount}
              title="Thêm 3 số 0 (nghìn đồng)"
              className="shrink-0 cursor-pointer rounded-xl border border-stone-200 bg-stone-100 px-2.5 text-xs font-bold text-stone-700 transition hover:bg-stone-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              +000
            </button>
          </div>
        </div>

        <div>
          <label
            htmlFor="tx-note"
            className="mb-1 block text-xs font-semibold tracking-wide text-stone-500 uppercase"
          >
            Món gì / Ghi chú
          </label>
          <input
            id="tx-note"
            type="text"
            placeholder={kind === 'personal' ? 'VD: Cơm sườn, trà sữa...' : 'VD: Đồ ăn tối, tiền nước...'}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-stone-900 outline-none transition focus:border-stone-900 focus:bg-white"
          />
        </div>
      </div>

      {/* Preview câu tính nợ rõ ràng trước khi lưu */}
      {numericAmount > 0 && (
        <div className="mb-3 rounded-xl bg-stone-50 px-3 py-2 text-xs text-stone-600">
          {kind === 'personal' ? (
            <span>
              <strong className="text-stone-900">{getMemberName(recipient)}</strong> sẽ nợ{' '}
              <strong className="text-stone-900">{getMemberName(payer)}</strong>{' '}
              <strong className="text-emerald-700 tabular-nums">{formatVnd(numericAmount)}</strong>
            </span>
          ) : otherSharedDebtors.length > 0 ? (
            <span>
              Mỗi người{' '}
              <strong className="text-emerald-700 tabular-nums">{formatVnd(perPersonShare)}</strong>{' '}
              —{' '}
              <strong className="text-stone-900">
                {otherSharedDebtors.map(getMemberName).join(', ')}
              </strong>{' '}
              mỗi người nợ <strong className="text-stone-900">{getMemberName(payer)}</strong>{' '}
              <strong className="text-stone-900 tabular-nums">{formatVnd(perPersonShare)}</strong>
            </span>
          ) : (
            <span className="text-amber-700">Hãy chọn thêm người cùng chia tiền.</span>
          )}
        </div>
      )}

      {error && (
        <p className="mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Plus className="h-4 w-4" />
        {submitting ? 'Đang lưu...' : 'Lưu giao dịch'}
      </button>
    </form>
  );
}
