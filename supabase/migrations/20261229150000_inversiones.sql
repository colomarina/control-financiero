-- Inversiones: las operaciones (hechos) y el último precio de cada día.
-- Spec: docs/superpowers/specs/2026-12-29-inversiones-design.md
-- Solo crea dos tablas en `public`. No toca las existentes ni otros esquemas.

create table if not exists public.operaciones (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo                  text not null,
  ticker                text not null,
  clase                 text not null,
  fecha                 date not null,
  cantidad              bigint not null default 0,
  usd_centavos          bigint not null default 0,
  ars_centavos          bigint,
  mep_centavos          bigint,
  aproximado            boolean not null default false,
  cobrado_usd_centavos  bigint not null default 0,
  created_at            timestamptz not null default now(),
  constraint operaciones_tipo_valido check (tipo in ('inicial', 'compra', 'venta', 'cobro', 'ajuste')),
  constraint operaciones_clase_valida check (clase in ('accion', 'cedear', 'bono')),
  constraint operaciones_ticker_valido check (ticker ~ '^[A-Z0-9.]{1,12}$'),
  constraint operaciones_no_negativos check (
    usd_centavos >= 0 and cobrado_usd_centavos >= 0
    and (ars_centavos is null or ars_centavos >= 0)
    and (mep_centavos is null or mep_centavos > 0)),
  -- Un cobro no mueve la cantidad; todo lo demás sí.
  constraint operaciones_cantidad_valida check (
    case when tipo = 'cobro' then cantidad = 0 else cantidad > 0 end),
  constraint operaciones_cobrado_solo_inicial check (tipo = 'inicial' or cobrado_usd_centavos = 0)
);

create index if not exists operaciones_user_fecha_ix on public.operaciones (user_id, fecha);

-- Un precio por activo y por día, el último consultado. 'MEP' es el dólar.
create table if not exists public.cotizaciones (
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ticker           text not null,
  fecha            date not null,
  precio_centavos  bigint not null,
  consultado_en    timestamptz not null default now(),
  primary key (user_id, ticker, fecha),
  constraint cotizaciones_precio_positivo check (precio_centavos > 0)
);

alter table public.operaciones  enable row level security;
alter table public.cotizaciones enable row level security;

-- La misma política que el resto: el dueño, y solo si es el usuario de finanzas.
do $$
declare t text;
begin
  foreach t in array array['operaciones', 'cotizaciones']
  loop
    execute format('drop policy if exists %I on public.%I', t || '_propias', t);
    execute format(
      $f$create policy %I on public.%I for all to authenticated
         using      (user_id = auth.uid() and auth.uid() = 'f0586087-896e-4606-8bfe-5cbdc9c80cef'::uuid)
         with check (user_id = auth.uid() and auth.uid() = 'f0586087-896e-4606-8bfe-5cbdc9c80cef'::uuid)$f$,
      t || '_propias', t
    );
  end loop;
end $$;

-- Explícito, aunque los default privileges ya lo cubran.
revoke all on public.operaciones, public.cotizaciones from anon;
revoke truncate, references, trigger on public.operaciones, public.cotizaciones from authenticated;
grant select, insert, update, delete on public.operaciones, public.cotizaciones to authenticated;
