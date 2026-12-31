-- Immutable private media: no shared bucket or public URL, no overwrites.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('growthops-private-media','growthops-private-media',false,20971520,array['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
on conflict(id) do nothing;
create policy "growthops own media insert" on storage.objects for insert to authenticated with check (
 bucket_id='growthops-private-media' and (storage.foldername(name))[1]=(select auth.uid())::text
 and cardinality(storage.foldername(name))=1 and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false'
);
create policy "growthops own media read" on storage.objects for select to authenticated using (
 bucket_id='growthops-private-media' and (storage.foldername(name))[1]=(select auth.uid())::text
 and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false'
);
create policy "growthops own media delete" on storage.objects for delete to authenticated using (
 bucket_id='growthops-private-media' and (storage.foldername(name))[1]=(select auth.uid())::text
 and coalesce((select auth.jwt()->>'is_anonymous'),'false')='false'
);
