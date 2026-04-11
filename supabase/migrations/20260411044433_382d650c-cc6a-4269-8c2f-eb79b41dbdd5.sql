-- environments.max_capacity: tratar NULLs existentes antes de adicionar constraint
UPDATE environments SET max_capacity = 1 WHERE max_capacity IS NULL OR max_capacity <= 0;
ALTER TABLE environments ALTER COLUMN max_capacity SET NOT NULL;
ALTER TABLE environments ALTER COLUMN max_capacity SET DEFAULT 1;
ALTER TABLE environments ADD CONSTRAINT env_cap_positive CHECK (max_capacity > 0);

-- tables.capacity: já é NOT NULL, adicionar apenas o CHECK
ALTER TABLE tables ADD CONSTRAINT tables_cap_positive CHECK (capacity > 0);

-- restaurants.max_capacity_per_slot: permitir NULL, mas quando presente deve ser > 0
ALTER TABLE restaurants ADD CONSTRAINT restaurants_cap_positive
  CHECK (max_capacity_per_slot IS NULL OR max_capacity_per_slot > 0);