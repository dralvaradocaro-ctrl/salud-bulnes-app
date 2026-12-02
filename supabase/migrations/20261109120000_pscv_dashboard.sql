-- Panel PSCV: notas sobre protocolos, reuniones (acta, asistencia, registro gráfico) y archivos.
-- Requiere 20260922150000_pscv_workspace.sql. Sigue sin almacenar datos de pacientes.

alter table public.pscv_workspace_items drop constraint if exists pscv_workspace_items_kind_check;
alter table public.pscv_workspace_items add constraint pscv_workspace_items_kind_check
  check (kind in ('task', 'event', 'roster', 'resource', 'medication', 'note', 'meeting'));

-- Reuniones y notas guardan campos estructurados (JSON) en details.
alter table public.pscv_workspace_items drop constraint if exists pscv_workspace_items_details_check;
alter table public.pscv_workspace_items add constraint pscv_workspace_items_details_check
  check (length(details) <= 20000);

-- Tareas recurrentes: al completarse, el panel crea la siguiente con la nueva fecha.
alter table public.pscv_workspace_items add column if not exists recurrence text not null default ''
  check (recurrence in ('', 'weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly'));

alter table public.pscv_workspace_items add constraint pscv_meeting_has_date
  check (kind <> 'meeting' or item_date is not null);

-- Archivos de reuniones (acta en PDF, fotos del registro gráfico). Privado: solo integrantes PSCV.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pscv-files', 'pscv-files', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

create policy pscv_files_read on storage.objects for select to authenticated
  using (bucket_id = 'pscv-files' and exists (select 1 from public.pscv_members where user_id = auth.uid()));
create policy pscv_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'pscv-files' and exists (select 1 from public.pscv_members where user_id = auth.uid()));
create policy pscv_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pscv-files' and exists (select 1 from public.pscv_members where user_id = auth.uid()));
