-- Recetas en la nube. Cada receta pertenece a una cuenta (owner_id): solo su dueño la crea, edita y borra.
-- Si el dueño la marca como pública (is_public), cualquiera puede leerla, tenga o no cuenta.
create table public.recetas (
  id             uuid primary key default gen_random_uuid(),
  owner_id       text not null default auth.uid(),            -- text, para coincidir con auth.uid()
  local_id       text not null,                               -- id que la app usa en el navegador (r-<hora>-<azar>)
  parent_id      text,                                        -- local_id de la receta de la que sale (árbol de variantes)
  name           text not null check (char_length(name) between 1 and 200),
  region         text not null default '' check (char_length(region) <= 100),
  place          text not null default '' check (char_length(place) <= 200),
  author         text not null default '' check (char_length(author) <= 200),
  ingredients    text not null check (char_length(ingredients) <= 20000),
  steps          text not null check (char_length(steps) <= 20000),
  story          text not null default '' check (char_length(story) <= 20000),
  audio          text not null default '' check (audio = '' or (audio like 'data:audio/%' and char_length(audio) <= 3000000)),
  image          text not null default '' check (image = '' or (image like 'data:image/%' and char_length(image) <= 400000) or image ~ '^img/[a-z0-9-]+\.(svg|jpe?g|png|webp)$'),
  is_public      boolean not null default false,
  app_updated_at bigint not null default 0,                   -- updatedAt de la app (milisegundos): gana la versión más reciente
  created_at     timestamptz not null default now(),
  unique (owner_id, local_id)
);
create index recetas_owner_idx  on public.recetas (owner_id);
create index recetas_public_idx on public.recetas (created_at desc) where is_public;

alter table public.recetas enable row level security;

create policy recetas_select on public.recetas for select to anon, authenticated
  using (is_public or owner_id = (select auth.uid()));
create policy recetas_insert_own on public.recetas for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy recetas_update_own on public.recetas for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy recetas_delete_own on public.recetas for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Quien no tiene cuenta no ve quién es el dueño (owner_id): solo las columnas de la receta.
grant select (id, local_id, parent_id, name, region, place, author, ingredients, steps, story, audio, image, is_public, app_updated_at, created_at)
  on public.recetas to anon;
grant select, insert, update, delete on public.recetas to authenticated;
