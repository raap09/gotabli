UPDATE public.environments
SET is_exclusive = false, min_people = NULL, exclusive_block_duration_minutes = NULL, booking_message = NULL
WHERE id = 'c600e3b6-14d9-4cc4-8253-fc7c7c0cfc7f';

DELETE FROM public.reservations
WHERE guest_email IN ('teste.min@example.com','teste.buyout@example.com','teste.colisao@example.com');

UPDATE public.environments
SET is_exclusive = true,
    min_people = 10,
    exclusive_blocks_full_shift = false,
    exclusive_block_duration_minutes = 180,
    booking_message = 'Teste buyout (temporário)'
WHERE id = 'b2bdb7e9-41db-4b81-9106-f0ef985e6f5e';