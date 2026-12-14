-- What the FitLab score needs (lib/nutrition/food-score.ts, built like Yuka's: Nutri-Score, additives, organic):
-- per 100 g sugars, saturated fat, salt, fibre and fruit/vegetables/nuts %, Open Food Facts' own Nutri-Score
-- (points and letter), the additives (tags like 'en:e471') and whether the product is organic.
-- Filled by scripts/off-import (bulk) and by the food-search Edge Function (search and barcode).
alter table public.food_items
  add column if not exists sugars100 numeric,
  add column if not exists sat_fat100 numeric,
  add column if not exists salt100 numeric,
  add column if not exists fiber100 numeric,
  add column if not exists fvl100 numeric,
  add column if not exists nutriscore_score integer,
  add column if not exists nutriscore_grade text,
  add column if not exists additives text[],
  add column if not exists organic boolean;
