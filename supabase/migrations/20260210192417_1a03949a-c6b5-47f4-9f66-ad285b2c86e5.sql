ALTER TABLE notification_channels DROP CONSTRAINT notification_channels_event_type_check;
ALTER TABLE notification_channels ADD CONSTRAINT notification_channels_event_type_check
  CHECK (event_type = ANY (ARRAY['confirmation', 'cancellation', 'reminder', 'new_reservation_admin']));