ALTER TABLE payments ADD method varchar(20) NOT NULL DEFAULT 'BANK_QR',currency char(3) NOT NULL DEFAULT 'VND' CHECK(currency='VND'),is_simulated bit NOT NULL DEFAULT 1 CHECK(is_simulated=1),expires_at datetime2,updated_at datetime2 DEFAULT sysutcdatetime(),failure_reason varchar(40)
CREATE UNIQUE INDEX one_pending ON payments(booking_id) WHERE status IN ('CREATED','PENDING') AND provider='mock'
ALTER TABLE refunds ADD decision nvarchar(300),created_at datetime2 default sysutcdatetime()
CREATE INDEX ix_refunds ON refunds(payment_id,status)
ALTER TABLE notifications_outbox ADD lease_until datetime2
CREATE INDEX ix_outbox ON notifications_outbox(status,next_retry_at)
