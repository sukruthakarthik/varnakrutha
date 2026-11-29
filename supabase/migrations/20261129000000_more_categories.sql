-- Adds the Digital and Abstract artwork categories.
alter type public.artwork_category add value if not exists 'digital' before 'other';
alter type public.artwork_category add value if not exists 'abstract' before 'other';
