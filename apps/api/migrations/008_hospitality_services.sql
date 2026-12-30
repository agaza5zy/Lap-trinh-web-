-- Add sample services only to previously seeded lab databases. No deletion or price changes.
IF EXISTS (SELECT 1 FROM rooms)
BEGIN
  INSERT INTO services(name, price)
  SELECT v.name, v.price
  FROM (VALUES (N'Nhà hàng - suất ăn',180000),(N'Spa thư giãn',350000),(N'Dịch vụ phòng',80000)) v(name,price)
  WHERE NOT EXISTS (SELECT 1 FROM services s WHERE s.name=v.name);
END;
