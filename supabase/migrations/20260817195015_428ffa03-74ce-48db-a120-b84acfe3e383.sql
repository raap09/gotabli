DELETE FROM public.reservations
WHERE guest_email IN ('teste.min@example.com','teste.buyout@example.com','teste.colisao@example.com','teste.fora@example.com');

UPDATE public.environments
SET is_exclusive = false,
    min_people = NULL,
    exclusive_blocks_full_shift = false,
    exclusive_block_duration_minutes = NULL,
    booking_message = NULL
WHERE id = 'b2bdb7e9-41db-4b81-9106-f0ef985e6f5e';