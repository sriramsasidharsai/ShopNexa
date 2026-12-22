-- =====================================================================
-- Kora Retail — MySQL 8.0+ Demo Seed Script (32 Products, INR Currency)
-- Run AFTER 01_schema_mysql.sql
-- =====================================================================

USE kora_retail_db;

INSERT INTO categories (name, slug, description, image_url) VALUES
('Electronics', 'electronics', 'Precision audio, ultrabooks, monitors, and desk technology.', ''),
('Fashion', 'fashion', 'Tailored overshirts, heavyweight knits, and footwear.', ''),
('Accessories', 'accessories', 'Minimalist watches, full-grain leather goods, and eyewear.', ''),
('Home Appliances', 'home-appliances', 'Compact espresso bars, air purifiers, and lighting.', '');

INSERT INTO products (sku, name, slug, description, price, compare_at_price, category_id, brand, is_featured) VALUES
('EL-AUD-101','Kora Studio ANC Headphones','kora-studio-anc-headphones','Closed-back wireless headphones with adaptive hybrid ANC.',18999.00,22999.00,1,'Kora Acoustics',1),
('EL-LAP-102','AirBook 14 Aluminum Ultrabook','airbook-14-aluminum-ultrabook','Fanless CNC aluminum 14-inch laptop with 2.8K IPS screen.',74990.00,82990.00,1,'Kora Compute',1),
('EL-KEY-103','Tactile 75 Wireless Mechanical Keyboard','tactile-75-wireless-keyboard','Gasket-mounted 75% hot-swappable mechanical keyboard.',8499.00,9999.00,1,'Kora Compute',0),
('EL-EAR-104','Pulse Pro True Wireless Earbuds','pulse-pro-tws-earbuds','Dual-driver TWS earbuds with LDAC and IPX5 protection.',6999.00,8499.00,1,'Kora Acoustics',0),
('EL-SPK-105','Mono Reference Desk Speaker','mono-reference-desk-speaker','60W studio Bluetooth speaker wrapped in acoustic wool.',12499.00,NULL,1,'Kora Acoustics',0),
('EL-MON-106','Frame 27 4K IPS Studio Monitor','frame-27-4k-monitor','Calibrated 27-inch UHD display with 90W USB-C PD.',31990.00,36990.00,1,'Kora Compute',0),
('EL-CAM-107','Optic 4K Desk Webcam','optic-4k-desk-webcam','Sony CMOS 4K streaming webcam with privacy shutter.',7990.00,NULL,1,'Kora Compute',0),
('EL-CHG-108','Volt 100W GaN Travel Charger','volt-100w-gan-charger','Compact 4-port GaN wall adapter with PD 3.1.',3799.00,4499.00,1,'Kora Power',0),
('FA-OUT-201','Tailored Merino Wool Overshirt','tailored-merino-wool-overshirt','320 GSM slate-navy merino overshirt with horn buttons.',5499.00,6999.00,2,'Kora Atelier',1),
('FA-KNT-202','Charcoal Ribbed Crewneck Knit','charcoal-ribbed-crewneck-knit','7-gauge combed cotton fisherman-rib sweater.',3299.00,3999.00,2,'Kora Atelier',0),
('FA-SHF-203','Oxford Essential Crisp Shirt','oxford-essential-crisp-shirt','Long-staple brushed cotton button-down Oxford shirt.',2499.00,NULL,2,'Kora Atelier',0),
('FA-TRS-204','Pleated Twill Everyday Trousers','pleated-twill-everyday-trousers','Tapered single-pleat stretch cotton twill chinos.',3499.00,4299.00,2,'Kora Atelier',0),
('FA-TEE-205','Heavyweight Boxy Supima Tee','heavyweight-boxy-supima-tee','240 GSM Supima jersey t-shirt with bound neck.',1299.00,NULL,2,'Kora Basics',0),
('FA-JKT-206','Weatherproof Field Utility Jacket','weatherproof-field-utility-jacket','3-layer seam-taped matte waterproof shell jacket.',6799.00,7999.00,2,'Kora Atelier',0),
('FA-SNK-207','Minimalist Court Leather Sneakers','minimalist-court-leather-sneakers','Full-grain calf leather low-top cupsole sneakers.',5999.00,7299.00,2,'Kora Footwear',0),
('FA-LIN-208','Belgian Linen Summer Band Collar Shirt','belgian-linen-band-collar-shirt','Airy enzyme-washed pure flax linen shirt.',2899.00,NULL,2,'Kora Basics',0),
('AC-WTC-301','Meridian Steel Chronograph Watch','meridian-steel-chronograph-watch','39mm 316L steel chronograph with sapphire crystal.',14999.00,17999.00,3,'Kora Horology',1),
('AC-BAG-302','Transit 22L Waxed Canvas Backpack','transit-22l-canvas-backpack','Structured daily commuter backpack with 16-inch sleeve.',4899.00,5999.00,3,'Kora Carry',1),
('AC-WAL-303','Slim Bifold Full-Grain Wallet','slim-bifold-full-grain-wallet','RFID-shielded leather bifold for 6-8 cards.',1899.00,2299.00,3,'Kora Carry',0),
('AC-SUN-304','Acetate Polarized Wayfarer Sunglasses','acetate-polarized-sunglasses','Italian cellulose acetate UV400 polarized eyewear.',3699.00,4499.00,3,'Kora Optics',0),
('AC-BLT-305','Brushed Nickel Dress Leather Belt','brushed-nickel-dress-belt','Vegetable-tanned 32mm belt with solid buckle.',1699.00,NULL,3,'Kora Carry',0),
('AC-SLV-306','Magnetic Wool Laptop Sleeve 14"','magnetic-wool-laptop-sleeve-14','Zipperless merino-felt magnetic laptop sleeve.',2199.00,NULL,3,'Kora Carry',0),
('AC-BTL-307','Vacuum Insulated Steel Flask 750ml','vacuum-insulated-steel-flask','Double-wall 304 stainless vacuum bottle.',1499.00,1799.00,3,'Kora Goods',0),
('AC-DUF-308','Weekender Full-Grain Holdall 40L','weekender-holdall-40l','Cabin-approved travel duffle with ballistic base.',7999.00,9499.00,3,'Kora Carry',0),
('HM-ESP-401','Barista Compact Steel Espresso Machine','barista-compact-espresso-machine','PID single-boiler espresso bar with 58mm portafilter.',34990.00,39990.00,4,'Kora Living',1),
('HM-AIR-402','AeroPure H13 True HEPA Air Purifier','aeropure-h13-air-purifier','Whisper-quiet PM2.5 purifier for rooms up to 450 sq ft.',12999.00,15499.00,4,'Kora Living',0),
('HM-KTL-403','Precision Gooseneck Electric Kettle','precision-gooseneck-kettle','Matte steel PID pour-over kettle with timer.',4999.00,5999.00,4,'Kora Living',0),
('HM-LMP-404','Arc Architectural LED Desk Lamp','arc-architectural-desk-lamp','CRI 97+ glare-free aluminum task lamp.',5499.00,NULL,4,'Kora Light',0),
('HM-BLN-405','Vortex Countertop High-Speed Blender','vortex-high-speed-blender','1200W brushless motor blender with Tritan jar.',8999.00,10499.00,4,'Kora Living',0),
('HM-VAC-406','Glide Cordless Stick Vacuum','glide-cordless-stick-vacuum','150AW cordless cyclone vacuum with wall dock.',16499.00,19999.00,4,'Kora Living',0),
('HM-HUM-407','Mist Ceramic Ultrasonic Humidifier','mist-ceramic-humidifier','2.4L matte stoneware ultrasonic humidifier.',3999.00,NULL,4,'Kora Living',0),
('HM-GRD-408','Conical Burr Coffee Grinder','conical-burr-coffee-grinder','38mm steel burr grinder with 41 stepped settings.',9499.00,11299.00,4,'Kora Living',0);

-- Inventory (includes low-stock & out-of-stock samples)
INSERT INTO inventory (product_id, quantity_available, reorder_threshold, warehouse_location) VALUES
(1,26,8,'BLR-A1'),(2,12,5,'BLR-A2'),(3,5,8,'BLR-A2'),(4,42,10,'BLR-A1'),
(5,18,6,'DEL-B1'),(6,9,4,'BLR-A3'),(7,0,6,'BLR-A3'),(8,55,12,'BOM-C1'),
(9,24,8,'BOM-F1'),(10,34,10,'BOM-F1'),(11,48,12,'BOM-F2'),(12,21,8,'BOM-F2'),
(13,75,15,'DEL-F1'),(14,4,8,'DEL-F1'),(15,16,6,'BLR-F1'),(16,3,6,'BOM-F2'),
(17,15,5,'BLR-X1'),(18,28,8,'DEL-X1'),(19,62,12,'BOM-X1'),(20,22,6,'BLR-X1'),
(21,39,10,'BOM-X1'),(22,29,8,'BLR-X1'),(23,88,16,'DEL-X1'),(24,0,5,'DEL-X1'),
(25,11,4,'BLR-H1'),(26,19,6,'DEL-H1'),(27,27,8,'BLR-H1'),(28,23,7,'BOM-H1'),
(29,6,8,'DEL-H1'),(30,14,5,'BLR-H2'),(31,31,8,'BOM-H1'),(32,17,6,'BLR-H1');

INSERT INTO inventory_transactions (product_id, transaction_type, quantity_change, previous_stock, new_stock, reference_note, created_by)
SELECT product_id, 'INITIAL_SEED', quantity_available, 0, quantity_available,
       CONCAT('Initial warehouse stock at ', warehouse_location), 'seed_script'
FROM inventory;

-- Sample Customer Records (register your own login password or set via app registration)
INSERT INTO users (email, full_name, phone, role) VALUES
('ananya.sharma@example.in', 'Ananya Sharma', '+91 98450 21409', 'customer'),
('rohan.mehta@example.in', 'Rohan Mehta', '+91 98201 77412', 'customer'),
('priya.nair@example.in', 'Priya Nair', '+91 94440 55218', 'customer'),
('vikram.kapoor@example.in', 'Vikram Kapoor', '+91 98111 30945', 'customer');

INSERT INTO addresses (user_id, label, recipient_name, phone, line1, city, state, postal_code, is_default) VALUES
(1, 'Home', 'Ananya Sharma', '+91 98450 21409', '42 Indiranagar 100ft Road', 'Bengaluru', 'Karnataka', '560038', 1),
(2, 'Office', 'Rohan Mehta', '+91 98201 77412', '18 Bandra Kurla Complex', 'Mumbai', 'Maharashtra', '400051', 1),
(3, 'Home', 'Priya Nair', '+91 94440 55218', '14 Besant Nagar 2nd Avenue', 'Chennai', 'Tamil Nadu', '600090', 1),
(4, 'Home', 'Vikram Kapoor', '+91 98111 30945', '77 Golf Course Road', 'Gurugram', 'Haryana', '122009', 1);

INSERT INTO orders (order_number, user_id, address_id, shipping_snapshot, status, subtotal, discount_amount, delivery_charge, tax_amount, total_amount) VALUES
('KR-2026-100101', 1, 1, '{"recipientName":"Ananya Sharma","city":"Bengaluru","state":"Karnataka","postalCode":"560038"}', 'Delivered', 20898.00, 0.00, 0.00, 3762.00, 24660.00),
('KR-2026-100102', 2, 2, '{"recipientName":"Rohan Mehta","city":"Mumbai","state":"Maharashtra","postalCode":"400051"}', 'Delivered', 44489.00, 2224.00, 0.00, 7608.00, 49873.00),
('KR-2026-100103', 3, 3, '{"recipientName":"Priya Nair","city":"Chennai","state":"Tamil Nadu","postalCode":"600090"}', 'Confirmed', 13596.00, 0.00, 0.00, 2447.00, 16043.00),
('KR-2026-100104', 4, 4, '{"recipientName":"Vikram Kapoor","city":"Gurugram","state":"Haryana","postalCode":"122009"}', 'Shipped', 77189.00, 3859.00, 0.00, 13199.00, 86529.00);

INSERT INTO order_items (order_id, product_id, product_name_snapshot, product_sku_snapshot, unit_price, quantity, line_total) VALUES
(1, 1, 'Kora Studio ANC Headphones', 'EL-AUD-101', 18999.00, 1, 18999.00),
(1, 19, 'Slim Bifold Full-Grain Wallet', 'AC-WAL-303', 1899.00, 1, 1899.00),
(2, 25, 'Barista Compact Steel Espresso Machine', 'HM-ESP-401', 34990.00, 1, 34990.00),
(2, 32, 'Conical Burr Coffee Grinder', 'HM-GRD-408', 9499.00, 1, 9499.00),
(3, 9, 'Tailored Merino Wool Overshirt', 'FA-OUT-201', 5499.00, 2, 10998.00),
(3, 13, 'Heavyweight Boxy Supima Tee', 'FA-TEE-205', 1299.00, 2, 2598.00),
(4, 2, 'AirBook 14 Aluminum Ultrabook', 'EL-LAP-102', 74990.00, 1, 74990.00),
(4, 22, 'Magnetic Wool Laptop Sleeve 14"', 'AC-SLV-306', 2199.00, 1, 2199.00);

INSERT INTO payments (order_id, payment_reference, method, status, amount, paid_at) VALUES
(1, 'PAY-2026-100101', 'Card', 'Paid', 24660.00, NOW()),
(2, 'PAY-2026-100102', 'UPI', 'Paid', 49873.00, NOW()),
(3, 'PAY-2026-100103', 'NetBanking', 'Paid', 16043.00, NOW()),
(4, 'PAY-2026-100104', 'Card', 'Paid', 86529.00, NOW());
