
-- Add max_capacity to environments (for environment-only mode)
ALTER TABLE public.environments ADD COLUMN max_capacity integer DEFAULT NULL;

-- Add max_capacity_per_slot to restaurants (for establishment-level mode)
ALTER TABLE public.restaurants ADD COLUMN max_capacity_per_slot integer DEFAULT NULL;
