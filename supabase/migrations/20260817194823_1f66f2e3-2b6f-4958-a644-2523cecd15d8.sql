UPDATE public.environments
SET is_exclusive = true,
    min_people = 10,
    exclusive_blocks_full_shift = false,
    exclusive_block_duration_minutes = 180,
    booking_message = 'Teste buyout (temporário)'
WHERE id = 'c600e3b6-14d9-4cc4-8253-fc7c7c0cfc7f';