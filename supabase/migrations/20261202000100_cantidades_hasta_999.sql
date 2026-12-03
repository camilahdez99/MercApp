-- =============================================================================
-- MercApp · Cantidades hasta 999 (semana 8)
-- La app limita los campos de cantidad a 3 caracteres; la base exige lo mismo.
-- Antes: productos hasta 100.000 y lista hasta 10.000.
-- =============================================================================

alter table public.productos   drop constraint productos_cantidad_tope;
alter table public.productos   add  constraint productos_cantidad_tope   check (cantidad <= 999);

alter table public.lista_items drop constraint lista_items_cantidad_tope;
alter table public.lista_items add  constraint lista_items_cantidad_tope check (cantidad <= 999);
