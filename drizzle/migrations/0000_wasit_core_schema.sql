create type public.app_role as enum ('user','admin','super_admin');
create type public.listing_status as enum ('pending','approved','rejected','suspended','reserved','sold');
create type public.deal_status as enum ('awaiting_payment','payment_submitted','paid','delivered','completed','cancelled','disputed','refunded');

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'مستخدم' check (char_length(display_name) between 1 and 50),
  is_banned boolean not null default false,
  ban_reason text,
  created_at timestamptz not null default now()
);
grant select (id, display_name, is_banned, created_at) on public.profiles to anon, authenticated;
grant update (display_name) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles_read_anon" on public.profiles for select to anon using (true);
create policy "profiles_read_auth" on public.profiles for select to authenticated using (true);
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ---------- roles ----------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "user_roles_read_own" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));

create table public.admin_permissions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  permission text not null check (permission in ('listings','users','deals','disputes')),
  primary key (user_id, permission)
);
grant select on public.admin_permissions to authenticated;
grant all on public.admin_permissions to service_role;
alter table public.admin_permissions enable row level security;
create policy "admin_permissions_read_own" on public.admin_permissions for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'super_admin')
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role in ('admin','super_admin'))
$$;

create or replace function public.has_perm(_perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'super_admin')
    or (
      exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
      and exists (select 1 from public.admin_permissions where user_id = auth.uid() and permission = _perm)
    )
$$;

create or replace function public.is_banned_user()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_banned from public.profiles where id = auth.uid()), false)
$$;

-- ---------- activity log ----------
create table public.admin_activity_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_activity_log_created_idx on public.admin_activity_log (created_at desc);
grant select on public.admin_activity_log to authenticated;
grant all on public.admin_activity_log to service_role;
alter table public.admin_activity_log enable row level security;
create policy "activity_read_super" on public.admin_activity_log for select to authenticated
  using ((select public.is_super_admin()));

create or replace function public.log_admin(_action text, _type text, _id text, _details jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_activity_log (admin_id, action, target_type, target_id, details)
  values (auth.uid(), _action, _type, _id, coalesce(_details, '{}'::jsonb))
$$;

-- ---------- signup triggers ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'مستخدم'), 50))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  return new;
end $$;

create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and lower(new.email) = 'ppqq3666@gmail.com' then
    insert into public.user_roles (user_id, role) values (new.id, 'super_admin') on conflict do nothing;
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
create trigger on_auth_user_confirmed after insert or update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_confirmed();

-- ---------- categories ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.categories to anon;
grant select, insert, update, delete on public.categories to authenticated;
grant all on public.categories to service_role;
alter table public.categories enable row level security;
create policy "categories_read_anon" on public.categories for select to anon using (is_active);
create policy "categories_read_auth" on public.categories for select to authenticated
  using (is_active or (select public.is_super_admin()));
create policy "categories_insert_super" on public.categories for insert to authenticated
  with check ((select public.is_super_admin()));
create policy "categories_update_super" on public.categories for update to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));
create policy "categories_delete_super" on public.categories for delete to authenticated
  using ((select public.is_super_admin()));

insert into public.categories (name, sort_order) values
  ('ألعاب', 1), ('حسابات', 2), ('برامج وتطبيقات', 3), ('بطاقات واشتراكات رقمية', 4), ('منتجات رقمية أخرى', 5);

-- ---------- settings ----------
create table public.app_settings (
  id int primary key default 1 check (id = 1),
  commission_percent numeric(5,2) not null default 5 check (commission_percent >= 0 and commission_percent <= 50),
  payment_instructions text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1);
grant select, update on public.app_settings to authenticated;
grant all on public.app_settings to service_role;
alter table public.app_settings enable row level security;
create policy "settings_read" on public.app_settings for select to authenticated using (true);
create policy "settings_update_super" on public.app_settings for update to authenticated
  using ((select public.is_super_admin())) with check ((select public.is_super_admin()));

create or replace function public.settings_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is not null then
    perform public.log_admin('settings_updated', 'settings', '1',
      jsonb_build_object('commission_percent', new.commission_percent));
  end if;
  return new;
end $$;
create trigger app_settings_audit before update on public.app_settings
  for each row execute function public.settings_audit();

-- ---------- listings ----------
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  title text not null check (char_length(title) between 2 and 120),
  description text not null default '' check (char_length(description) <= 5000),
  price_iqd bigint not null check (price_iqd > 0 and price_iqd <= 1000000000),
  images text[] not null default '{}' check (coalesce(array_length(images, 1), 0) <= 6),
  status public.listing_status not null default 'pending',
  rejection_reason text,
  ownership_confirmed boolean not null default false check (ownership_confirmed),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_seller_idx on public.listings (seller_id, created_at desc);
create index listings_category_idx on public.listings (category_id);
create index listings_status_idx on public.listings (status, created_at desc);
grant select on public.listings to anon;
grant select, insert, update, delete on public.listings to authenticated;
grant all on public.listings to service_role;
alter table public.listings enable row level security;
create policy "listings_read_anon" on public.listings for select to anon using (status = 'approved');
create policy "listings_read_auth" on public.listings for select to authenticated
  using (status = 'approved' or seller_id = (select auth.uid()) or (select public.has_perm('listings')));
create policy "listings_insert_own" on public.listings for insert to authenticated
  with check (seller_id = (select auth.uid()) and not (select public.is_banned_user()));
create policy "listings_update" on public.listings for update to authenticated
  using ((seller_id = (select auth.uid()) and not (select public.is_banned_user())) or (select public.has_perm('listings')))
  with check ((seller_id = (select auth.uid()) and not (select public.is_banned_user())) or (select public.has_perm('listings')));
create policy "listings_delete" on public.listings for delete to authenticated
  using ((seller_id = (select auth.uid()) and status not in ('reserved','sold')) or (select public.has_perm('listings')));

create or replace function public.listings_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid();
begin
  new.updated_at := now();
  if current_setting('app.bypass', true) = 'on' or _uid is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.seller_id := _uid;
    new.status := 'pending';
    new.rejection_reason := null;
    return new;
  end if;
  new.seller_id := old.seller_id;
  if public.has_perm('listings') and old.seller_id <> _uid then
    if old.status in ('reserved','sold') and new.status <> old.status then
      raise exception 'لا يمكن تغيير حالة إعلان مرتبط بصفقة';
    end if;
    if new.status in ('reserved','sold') and new.status <> old.status then
      raise exception 'حالة غير مسموحة';
    end if;
    perform public.log_admin(
      case when new.status <> old.status then 'listing_' || new.status::text else 'listing_edited' end,
      'listing', new.id::text, jsonb_build_object('title', new.title, 'reason', new.rejection_reason));
    return new;
  end if;
  if old.status in ('reserved','sold') then
    raise exception 'لا يمكن تعديل إعلان مرتبط بصفقة';
  end if;
  new.status := 'pending';
  new.rejection_reason := null;
  return new;
end $$;
create trigger listings_guard_trg before insert or update on public.listings
  for each row execute function public.listings_guard();

create or replace function public.listings_delete_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and old.seller_id <> auth.uid() then
    perform public.log_admin('listing_deleted', 'listing', old.id::text, jsonb_build_object('title', old.title));
  end if;
  return old;
end $$;
create trigger listings_delete_audit_trg after delete on public.listings
  for each row execute function public.listings_delete_audit();

-- ---------- deals ----------
create sequence public.deal_number_seq start 1001;
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  deal_number text not null unique default ('WST-' || lpad(nextval('public.deal_number_seq')::text, 6, '0')),
  listing_id uuid references public.listings(id) on delete set null,
  listing_title text not null,
  buyer_id uuid not null references public.profiles(id),
  seller_id uuid not null references public.profiles(id),
  price_iqd bigint not null,
  commission_percent numeric(5,2) not null,
  commission_iqd bigint not null,
  status public.deal_status not null default 'awaiting_payment',
  payment_reference text,
  payment_proof_path text,
  paid_at timestamptz,
  delivered_at timestamptz,
  completed_at timestamptz,
  closed_at timestamptz,
  seller_paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index deals_buyer_idx on public.deals (buyer_id, created_at desc);
create index deals_seller_idx on public.deals (seller_id, created_at desc);
create index deals_listing_idx on public.deals (listing_id);
create index deals_status_idx on public.deals (status, created_at desc);
grant select on public.deals to authenticated;
grant all on public.deals to service_role;
alter table public.deals enable row level security;
create policy "deals_read" on public.deals for select to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid())
    or (select public.has_perm('deals')) or (select public.has_perm('disputes')));

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  opened_by uuid not null references public.profiles(id),
  reason text not null check (char_length(reason) between 5 and 2000),
  status text not null default 'open' check (status in ('open','resolved')),
  outcome text check (outcome in ('release','refund','cancel')),
  resolution text,
  resolved_by uuid,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index disputes_deal_idx on public.disputes (deal_id);
create index disputes_opened_by_idx on public.disputes (opened_by);
create index disputes_status_idx on public.disputes (status, created_at desc);
grant select on public.disputes to authenticated;
grant all on public.disputes to service_role;
alter table public.disputes enable row level security;
create policy "disputes_read" on public.disputes for select to authenticated
  using (
    deal_id in (select id from public.deals where buyer_id = (select auth.uid()) or seller_id = (select auth.uid()))
    or (select public.has_perm('disputes')) or (select public.has_perm('deals'))
  );

create or replace function public.create_deal(_listing_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _l public.listings; _rate numeric; _id uuid;
begin
  if _uid is null then raise exception 'يجب تسجيل الدخول'; end if;
  if public.is_banned_user() then raise exception 'حسابك محظور'; end if;
  select * into _l from public.listings where id = _listing_id for update;
  if not found or _l.status <> 'approved' then raise exception 'الإعلان غير متاح للشراء'; end if;
  if _l.seller_id = _uid then raise exception 'لا يمكنك شراء إعلانك'; end if;
  if exists (select 1 from public.profiles where id = _l.seller_id and is_banned) then
    raise exception 'البائع غير متاح حالياً';
  end if;
  select commission_percent into _rate from public.app_settings where id = 1;
  perform set_config('app.bypass', 'on', true);
  update public.listings set status = 'reserved' where id = _l.id;
  insert into public.deals (listing_id, listing_title, buyer_id, seller_id, price_iqd, commission_percent, commission_iqd)
  values (_l.id, _l.title, _uid, _l.seller_id, _l.price_iqd, _rate, round(_l.price_iqd * _rate / 100))
  returning id into _id;
  return _id;
end $$;

create or replace function public.submit_payment(_deal_id uuid, _reference text, _proof_path text)
returns void language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _d public.deals;
begin
  select * into _d from public.deals where id = _deal_id for update;
  if not found or _d.buyer_id <> _uid then raise exception 'غير مصرح'; end if;
  if _d.status not in ('awaiting_payment','payment_submitted') then raise exception 'لا يمكن تسجيل الدفع في هذه الحالة'; end if;
  if coalesce(trim(_reference), '') = '' and coalesce(_proof_path, '') = '' then
    raise exception 'أدخل رقم العملية أو ارفع إثبات الدفع';
  end if;
  if coalesce(_proof_path, '') <> '' and _proof_path not like (_uid::text || '/%') then
    raise exception 'ملف غير صالح';
  end if;
  update public.deals set status = 'payment_submitted',
    payment_reference = nullif(left(trim(coalesce(_reference, '')), 200), ''),
    payment_proof_path = coalesce(nullif(_proof_path, ''), payment_proof_path),
    updated_at = now()
  where id = _deal_id;
end $$;

create or replace function public.review_payment(_deal_id uuid, _approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _d public.deals;
begin
  if not public.has_perm('deals') then raise exception 'غير مصرح'; end if;
  select * into _d from public.deals where id = _deal_id for update;
  if not found or _d.status <> 'payment_submitted' then raise exception 'لا يوجد دفع بانتظار التأكيد'; end if;
  if _approve then
    update public.deals set status = 'paid', paid_at = now(), updated_at = now() where id = _deal_id;
    perform public.log_admin('payment_confirmed', 'deal', _deal_id::text, jsonb_build_object('deal_number', _d.deal_number));
  else
    update public.deals set status = 'awaiting_payment', updated_at = now() where id = _deal_id;
    perform public.log_admin('payment_rejected', 'deal', _deal_id::text, jsonb_build_object('deal_number', _d.deal_number));
  end if;
end $$;

create or replace function public.mark_delivered(_deal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _d public.deals;
begin
  select * into _d from public.deals where id = _deal_id for update;
  if not found or _d.seller_id <> auth.uid() then raise exception 'غير مصرح'; end if;
  if _d.status <> 'paid' then raise exception 'لا يمكن التسليم قبل تأكيد الدفع'; end if;
  update public.deals set status = 'delivered', delivered_at = now(), updated_at = now() where id = _deal_id;
end $$;

create or replace function public.confirm_receipt(_deal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _d public.deals;
begin
  select * into _d from public.deals where id = _deal_id for update;
  if not found or _d.buyer_id <> auth.uid() then raise exception 'غير مصرح'; end if;
  if _d.status <> 'delivered' then raise exception 'لم يسجّل البائع التسليم بعد'; end if;
  perform set_config('app.bypass', 'on', true);
  update public.deals set status = 'completed', completed_at = now(), closed_at = now(), updated_at = now() where id = _deal_id;
  update public.listings set status = 'sold' where id = _d.listing_id;
end $$;

create or replace function public.cancel_deal(_deal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _d public.deals;
begin
  select * into _d from public.deals where id = _deal_id for update;
  if not found or auth.uid() not in (_d.buyer_id, _d.seller_id) then raise exception 'غير مصرح'; end if;
  if _d.status <> 'awaiting_payment' then raise exception 'لا يمكن الإلغاء بعد تسجيل الدفع، افتح شكوى'; end if;
  perform set_config('app.bypass', 'on', true);
  update public.deals set status = 'cancelled', closed_at = now(), updated_at = now() where id = _deal_id;
  update public.listings set status = 'approved' where id = _d.listing_id and status = 'reserved';
end $$;

create or replace function public.open_dispute(_deal_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $$
declare _d public.deals; _uid uuid := auth.uid();
begin
  select * into _d from public.deals where id = _deal_id for update;
  if not found or _uid not in (_d.buyer_id, _d.seller_id) then raise exception 'غير مصرح'; end if;
  if _d.status not in ('payment_submitted','paid','delivered') then raise exception 'لا يمكن فتح شكوى في هذه الحالة'; end if;
  insert into public.disputes (deal_id, opened_by, reason) values (_deal_id, _uid, trim(_reason));
  update public.deals set status = 'disputed', updated_at = now() where id = _deal_id;
end $$;

create or replace function public.admin_close_deal(_deal_id uuid, _outcome text, _note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare _d public.deals;
begin
  if not (public.has_perm('deals') or public.has_perm('disputes')) then raise exception 'غير مصرح'; end if;
  if _outcome not in ('release','refund','cancel') then raise exception 'إجراء غير صالح'; end if;
  select * into _d from public.deals where id = _deal_id for update;
  if not found or _d.status in ('completed','cancelled','refunded') then raise exception 'الصفقة مغلقة'; end if;
  if _d.status = 'disputed' and not public.has_perm('disputes') then raise exception 'لا تملك صلاحية النزاعات'; end if;
  if _outcome = 'release' and _d.status in ('awaiting_payment','payment_submitted') then
    raise exception 'لا يمكن الإتمام قبل تأكيد الدفع';
  end if;
  if _outcome = 'cancel' and _d.status not in ('awaiting_payment','payment_submitted') then
    raise exception 'الصفقة مدفوعة، استخدم الاسترجاع';
  end if;
  perform set_config('app.bypass', 'on', true);
  if _outcome = 'release' then
    update public.deals set status = 'completed', completed_at = now(), closed_at = now(), updated_at = now() where id = _deal_id;
    update public.listings set status = 'sold' where id = _d.listing_id;
  else
    update public.deals set status = (case when _outcome = 'refund' then 'refunded' else 'cancelled' end)::public.deal_status,
      closed_at = now(), updated_at = now() where id = _deal_id;
    update public.listings set status = 'approved' where id = _d.listing_id and status = 'reserved';
  end if;
  update public.disputes set status = 'resolved', outcome = _outcome, resolution = nullif(trim(coalesce(_note, '')), ''),
    resolved_by = auth.uid(), resolved_at = now()
  where deal_id = _deal_id and status = 'open';
  perform public.log_admin('deal_' || _outcome, 'deal', _deal_id::text,
    jsonb_build_object('deal_number', _d.deal_number, 'note', _note));
end $$;

create or replace function public.mark_seller_paid(_deal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare _d public.deals;
begin
  if not public.has_perm('deals') then raise exception 'غير مصرح'; end if;
  select * into _d from public.deals where id = _deal_id for update;
  if not found or _d.status <> 'completed' or _d.seller_paid_at is not null then raise exception 'غير متاح'; end if;
  update public.deals set seller_paid_at = now(), updated_at = now() where id = _deal_id;
  perform public.log_admin('seller_paid', 'deal', _deal_id::text, jsonb_build_object('deal_number', _d.deal_number));
end $$;

-- ---------- users administration ----------
create or replace function public.set_user_ban(_user_id uuid, _banned boolean, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_perm('users') then raise exception 'غير مصرح'; end if;
  if _user_id = auth.uid() then raise exception 'لا يمكنك حظر نفسك'; end if;
  if public.has_role(_user_id, 'super_admin') then raise exception 'لا يمكن حظر المدير العام'; end if;
  if public.has_role(_user_id, 'admin') and not public.is_super_admin() then
    raise exception 'المدير العام فقط يحظر الأدمن';
  end if;
  update public.profiles set is_banned = _banned,
    ban_reason = case when _banned then nullif(trim(coalesce(_reason, '')), '') else null end
  where id = _user_id;
  perform public.log_admin(case when _banned then 'user_banned' else 'user_unbanned' end, 'user', _user_id::text,
    jsonb_build_object('reason', _reason));
end $$;

create or replace function public.set_admin(_user_id uuid, _is_admin boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'غير مصرح'; end if;
  if not exists (select 1 from public.profiles where id = _user_id) then raise exception 'المستخدم غير موجود'; end if;
  if _is_admin then
    insert into public.user_roles (user_id, role) values (_user_id, 'admin') on conflict do nothing;
  else
    delete from public.user_roles where user_id = _user_id and role = 'admin';
    delete from public.admin_permissions where user_id = _user_id;
  end if;
  perform public.log_admin(case when _is_admin then 'admin_added' else 'admin_removed' end, 'user', _user_id::text);
end $$;

create or replace function public.set_admin_permissions(_user_id uuid, _perms text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_super_admin() then raise exception 'غير مصرح'; end if;
  if not public.has_role(_user_id, 'admin') then raise exception 'المستخدم ليس أدمن'; end if;
  delete from public.admin_permissions where user_id = _user_id;
  insert into public.admin_permissions (user_id, permission)
  select _user_id, p from unnest(coalesce(_perms, '{}'::text[])) as p
  where p in ('listings','users','deals','disputes')
  on conflict do nothing;
  perform public.log_admin('admin_permissions_set', 'user', _user_id::text, jsonb_build_object('permissions', _perms));
end $$;

create or replace function public.admin_list_users()
returns table (id uuid, display_name text, email text, is_banned boolean, ban_reason text, created_at timestamptz, roles text[], permissions text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_perm('users') then raise exception 'غير مصرح'; end if;
  return query
  select p.id, p.display_name, u.email::text, p.is_banned, p.ban_reason, p.created_at,
    coalesce((select array_agg(r.role::text) from public.user_roles r where r.user_id = p.id), '{}'::text[]),
    coalesce((select array_agg(ap.permission) from public.admin_permissions ap where ap.user_id = p.id), '{}'::text[])
  from public.profiles p join auth.users u on u.id = p.id
  order by p.created_at desc
  limit 1000;
end $$;

create or replace function public.get_admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare _super boolean := public.is_super_admin();
begin
  if not public.is_staff() then raise exception 'غير مصرح'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'banned_users', (select count(*) from public.profiles where is_banned),
    'listings_pending', (select count(*) from public.listings where status = 'pending'),
    'listings_approved', (select count(*) from public.listings where status = 'approved'),
    'listings_total', (select count(*) from public.listings),
    'deals_total', (select count(*) from public.deals),
    'deals_active', (select count(*) from public.deals where status in ('awaiting_payment','payment_submitted','paid','delivered','disputed')),
    'deals_completed', (select count(*) from public.deals where status = 'completed'),
    'payments_waiting', (select count(*) from public.deals where status = 'payment_submitted'),
    'disputes_open', (select count(*) from public.disputes where status = 'open'),
    'volume_iqd', case when _super then (select coalesce(sum(price_iqd), 0) from public.deals where status = 'completed') end,
    'earnings_iqd', case when _super then (select coalesce(sum(commission_iqd), 0) from public.deals where status = 'completed') end
  );
end $$;

-- ---------- chat ----------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete set null,
  listing_title text not null,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (listing_id, buyer_id)
);
create index conversations_buyer_idx on public.conversations (buyer_id, last_message_at desc);
create index conversations_seller_idx on public.conversations (seller_id, last_message_at desc);
grant select on public.conversations to authenticated;
grant all on public.conversations to service_role;
alter table public.conversations enable row level security;
create policy "conversations_read" on public.conversations for select to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or (select public.has_perm('disputes')));

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_sender_idx on public.messages (sender_id);
grant select, insert on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "messages_read" on public.messages for select to authenticated
  using (
    conversation_id in (select id from public.conversations where buyer_id = (select auth.uid()) or seller_id = (select auth.uid()))
    or (select public.has_perm('disputes'))
  );
create policy "messages_insert" on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and not (select public.is_banned_user())
    and conversation_id in (select id from public.conversations where buyer_id = (select auth.uid()) or seller_id = (select auth.uid()))
  );

create or replace function public.messages_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;
create trigger messages_touch_trg after insert on public.messages
  for each row execute function public.messages_touch();

create or replace function public.start_conversation(_listing_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _l public.listings; _id uuid;
begin
  if _uid is null then raise exception 'يجب تسجيل الدخول'; end if;
  if public.is_banned_user() then raise exception 'حسابك محظور'; end if;
  select id into _id from public.conversations where listing_id = _listing_id and buyer_id = _uid;
  if _id is not null then return _id; end if;
  select * into _l from public.listings where id = _listing_id;
  if not found or _l.status <> 'approved' then raise exception 'الإعلان غير متاح'; end if;
  if _l.seller_id = _uid then raise exception 'هذا إعلانك'; end if;
  insert into public.conversations (listing_id, listing_title, buyer_id, seller_id)
  values (_l.id, _l.title, _uid, _l.seller_id) returning id into _id;
  return _id;
end $$;

-- ---------- reviews ----------
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.deals(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  unique (deal_id, reviewer_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc);
create index reviews_reviewer_idx on public.reviews (reviewer_id);
grant select on public.reviews to anon;
grant select, insert on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "reviews_read_anon" on public.reviews for select to anon using (true);
create policy "reviews_read_auth" on public.reviews for select to authenticated using (true);
create policy "reviews_insert" on public.reviews for insert to authenticated
  with check (
    reviewer_id = (select auth.uid())
    and exists (
      select 1 from public.deals d
      where d.id = deal_id and d.status = 'completed'
        and ((d.buyer_id = (select auth.uid()) and d.seller_id = reviewee_id)
          or (d.seller_id = (select auth.uid()) and d.buyer_id = reviewee_id))
    )
  );

-- ---------- function privileges ----------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig, p.proname from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'has_role','is_super_admin','is_staff','has_perm','is_banned_user','create_deal','submit_payment','review_payment',
      'mark_delivered','confirm_receipt','cancel_deal','open_dispute','admin_close_deal','mark_seller_paid','set_user_ban',
      'set_admin','set_admin_permissions','admin_list_users','get_admin_stats','start_conversation')
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    execute format('grant execute on function %s to authenticated, service_role', r.sig);
  end loop;
  for r in
    select p.oid::regprocedure as sig from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'log_admin','handle_new_user','handle_user_confirmed','settings_audit','listings_guard','listings_delete_audit','messages_touch')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;
end $$;

-- ---------- storage ----------
create policy "listing_images_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "listing_images_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "payment_proofs_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "payment_proofs_read" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.has_perm('deals')) or (select public.has_perm('disputes'))));

-- ---------- realtime ----------
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.deals;