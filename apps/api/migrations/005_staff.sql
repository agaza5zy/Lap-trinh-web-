CREATE TABLE guest_stays(id int identity primary key,item_id int references booking_items(id),guest_name nvarchar(100),verified_by int references users(id),arrived datetime2 default sysutcdatetime(),departed datetime2)
CREATE TABLE housekeeping_tasks(id int identity primary key,room_id int references rooms(id),assigned_to int references users(id),status varchar(16),note nvarchar(300),started_at datetime2 default sysutcdatetime(),completed_at datetime2)
CREATE TABLE shifts(id int identity primary key,staff_id int references users(id),opened_at datetime2 default sysutcdatetime(),closed_at datetime2,opening bigint,counted bigint,variance bigint,note nvarchar(300))
CREATE UNIQUE INDEX one_shift ON shifts(staff_id) WHERE closed_at IS NULL
CREATE TABLE cash_movements(id int identity primary key,shift_id int references shifts(id),payment_id int references payments(id),amount bigint,reason nvarchar(300),created_at datetime2 default sysutcdatetime())
CREATE TABLE staff_room_assignments(id int identity primary key,room_id int references rooms(id),staff_id int references users(id),start_date date,end_date date,status varchar(12) default 'ACTIVE',check(end_date>start_date))
