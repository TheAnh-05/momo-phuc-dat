-- Chạy đoạn SQL này trong Supabase Dashboard -> SQL Editor -> New query
-- Dành cho nhóm 4 thành viên trong phòng: Duy, Tiến, Bảo, Anh

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('personal', 'shared', 'settlement')),
  payer text not null check (payer in ('duy', 'tien', 'bao', 'anh')),
  participants text[] not null check (
    cardinality(participants) >= 1
    and participants <@ array['duy', 'tien', 'bao', 'anh']::text[]
  ),
  amount bigint not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists transactions_created_at_idx
  on public.transactions (created_at desc);

-- Bật Row Level Security với policy rõ ràng cho ứng dụng nội bộ 4 thành viên (không cần đăng nhập)
alter table public.transactions enable row level security;

drop policy if exists "room_read_transactions" on public.transactions;
create policy "room_read_transactions"
  on public.transactions
  for select
  to anon, authenticated
  using (true);

drop policy if exists "room_insert_transactions" on public.transactions;
create policy "room_insert_transactions"
  on public.transactions
  for insert
  to anon, authenticated
  with check (
    amount > 0
    and payer in ('duy', 'tien', 'bao', 'anh')
    and kind in ('personal', 'shared', 'settlement')
    and cardinality(participants) >= 1
  );

drop policy if exists "room_delete_transactions" on public.transactions;
create policy "room_delete_transactions"
  on public.transactions
  for delete
  to anon, authenticated
  using (true);

-- Bật đồng bộ Realtime để 4 máy tự cập nhật khi có giao dịch mới
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'transactions'
  ) then
    alter publication supabase_realtime add table public.transactions;
  end if;
end $$;
