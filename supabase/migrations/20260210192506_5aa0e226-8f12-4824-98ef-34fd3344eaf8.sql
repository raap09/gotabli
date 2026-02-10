ALTER TABLE communication_logs DROP CONSTRAINT communication_logs_event_type_check;
ALTER TABLE communication_logs ADD CONSTRAINT communication_logs_event_type_check
  CHECK (event_type = ANY (ARRAY['confirmation', 'cancellation', 'reminder', 'new_reservation_admin']));