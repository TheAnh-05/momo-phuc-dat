import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { NewTransactionInput, Transaction } from '../types';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim();
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

const LOCAL_STORAGE_KEY = 'chia-tien-phong:transactions:v1';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!)
  : null;

function readLocal(): Transaction[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Transaction[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(items: Transaction[]) {
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items));
}

export async function fetchTransactions(): Promise<Transaction[]> {
  if (!supabase) {
    return readLocal();
  }

  const { data, error } = await supabase
    .from('transactions')
    .select('id, kind, payer, participants, amount, note, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Không tải được dữ liệu Supabase: ${error.message}`);
  }

  return (data ?? []).map((row) => ({
    ...row,
    amount: Number(row.amount),
  })) as Transaction[];
}

export async function createTransaction(input: NewTransactionInput): Promise<Transaction> {
  if (!supabase) {
    const created: Transaction = {
      id: crypto.randomUUID(),
      ...input,
      created_at: new Date().toISOString(),
    };
    const next = [created, ...readLocal()];
    writeLocal(next);
    return created;
  }

  const { data, error } = await supabase
    .from('transactions')
    .insert({
      kind: input.kind,
      payer: input.payer,
      participants: input.participants,
      amount: Math.round(input.amount),
      note: input.note.trim(),
    })
    .select('id, kind, payer, participants, amount, note, created_at')
    .single();

  if (error) {
    throw new Error(`Không lưu được giao dịch: ${error.message}`);
  }

  return {
    ...data,
    amount: Number(data.amount),
  } as Transaction;
}

export async function removeTransaction(id: string): Promise<void> {
  if (!supabase) {
    const next = readLocal().filter((tx) => tx.id !== id);
    writeLocal(next);
    return;
  }

  const { error } = await supabase.from('transactions').delete().eq('id', id);

  if (error) {
    throw new Error(`Không xóa được giao dịch: ${error.message}`);
  }
}

export function subscribeTransactions(onChange: () => void): () => void {
  if (!supabase) {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_STORAGE_KEY) {
        onChange();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }

  const channel = supabase
    .channel('room-transactions-realtime')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'transactions' },
      () => {
        onChange();
      },
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
}
