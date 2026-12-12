create policy "listing_images_read" on storage.objects for select to anon
  using (bucket_id = 'listing-images');
drop policy "payment_proofs_read" on storage.objects;
create policy "wasit_objects_read_auth" on storage.objects for select to authenticated
  using (
    bucket_id = 'listing-images'
    or (bucket_id = 'payment-proofs' and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.has_perm('deals')) or (select public.has_perm('disputes'))))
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
  insert into public.conversations (listing_id, listing_title, buyer_id, seller_id)
  values (_l.id, _l.title, _uid, _l.seller_id)
  on conflict (listing_id, buyer_id) do nothing;
  return _id;
end $$;
revoke execute on function public.create_deal(uuid) from public, anon;
grant execute on function public.create_deal(uuid) to authenticated, service_role;