-- Pasabuy database schema
-- Compatible with MariaDB/MySQL 10.4+
-- This script preserves existing tables and rows.

CREATE DATABASE IF NOT EXISTS `pasabuy`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `pasabuy`;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `user` (
  `user_id` INT NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(255) NOT NULL,
  `fullname` VARCHAR(255) NOT NULL,
  `email` VARCHAR(100) NOT NULL,
  `phone` VARCHAR(20) DEFAULT NULL,
  `password` VARCHAR(255) NOT NULL,
  `role` ENUM('customer', 'pasabuyer') NOT NULL DEFAULT 'customer',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uq_user_username` (`username`),
  UNIQUE KEY `uq_user_email` (`email`),
  UNIQUE KEY `uq_user_phone` (`phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `user`
  MODIFY `phone` VARCHAR(20) DEFAULT NULL,
  MODIFY `password` VARCHAR(255) NOT NULL;

SET @role_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'user'
    AND COLUMN_NAME = 'role'
);
SET @role_migration = IF(
  @role_column_exists = 0,
  'ALTER TABLE `user` ADD COLUMN `role` ENUM(''customer'', ''pasabuyer'') NOT NULL DEFAULT ''customer''',
  'SELECT 1'
);
PREPARE role_migration_statement FROM @role_migration;
EXECUTE role_migration_statement;
DEALLOCATE PREPARE role_migration_statement;

CREATE TABLE IF NOT EXISTS `pasabuy_requests` (
  `id` BIGINT UNSIGNED NOT NULL,
  `customer_id` INT NOT NULL,
  `pasabuyer_id` INT DEFAULT NULL,
  `item` VARCHAR(255) NOT NULL,
  `store` VARCHAR(255) NOT NULL,
  `budget` DECIMAL(10,2) NOT NULL,
  `delivery_address` VARCHAR(500) NOT NULL,
  `province` VARCHAR(255) DEFAULT NULL,
  `city` VARCHAR(255) DEFAULT NULL,
  `barangay` VARCHAR(255) DEFAULT NULL,
  `notes` TEXT DEFAULT NULL,
  `status` ENUM('open', 'accepted', 'ready', 'on-the-way', 'delivered', 'cancelled') NOT NULL DEFAULT 'open',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_requests_customer` (`customer_id`),
  KEY `idx_requests_pasabuyer` (`pasabuyer_id`),
  KEY `idx_requests_status` (`status`),
  CONSTRAINT `fk_requests_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `user` (`user_id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_requests_pasabuyer`
    FOREIGN KEY (`pasabuyer_id`) REFERENCES `user` (`user_id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tracking_updates` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `request_id` BIGINT UNSIGNED NOT NULL,
  `latitude` DECIMAL(10,7) NOT NULL,
  `longitude` DECIMAL(10,7) NOT NULL,
  `simulated` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_tracking_request` (`request_id`, `updated_at`),
  CONSTRAINT `fk_tracking_request`
    FOREIGN KEY (`request_id`) REFERENCES `pasabuy_requests` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `messages` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `request_id` BIGINT UNSIGNED NOT NULL,
  `sender_id` INT NOT NULL,
  `sender_role` ENUM('customer', 'pasabuyer') NOT NULL,
  `message` VARCHAR(500) NOT NULL,
  `sent_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_messages_request` (`request_id`, `sent_at`),
  CONSTRAINT `fk_messages_request`
    FOREIGN KEY (`request_id`) REFERENCES `pasabuy_requests` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_messages_sender`
    FOREIGN KEY (`sender_id`) REFERENCES `user` (`user_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `feedback` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `request_id` BIGINT UNSIGNED NOT NULL,
  `customer_id` INT NOT NULL,
  `rating` TINYINT UNSIGNED NOT NULL,
  `comment` VARCHAR(280) DEFAULT NULL,
  `submitted_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_feedback_request` (`request_id`),
  KEY `idx_feedback_customer` (`customer_id`),
  CONSTRAINT `chk_feedback_rating` CHECK (`rating` BETWEEN 1 AND 5),
  CONSTRAINT `fk_feedback_request`
    FOREIGN KEY (`request_id`) REFERENCES `pasabuy_requests` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_feedback_customer`
    FOREIGN KEY (`customer_id`) REFERENCES `user` (`user_id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `products` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `product_name` VARCHAR(100) NOT NULL,
  `store_name` VARCHAR(255) NOT NULL,
  `image_url` VARCHAR(500) DEFAULT NULL,
  `category` VARCHAR(50) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `price` DECIMAL(10,2) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 0,
  `status` ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @product_store_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'store_name'
);
SET @product_store_migration = IF(
  @product_store_column_exists = 0,
  'ALTER TABLE `products` ADD COLUMN `store_name` VARCHAR(255) NOT NULL DEFAULT '''' AFTER `product_name`',
  'SELECT 1'
);
PREPARE product_store_migration_statement FROM @product_store_migration;
EXECUTE product_store_migration_statement;
DEALLOCATE PREPARE product_store_migration_statement;
ALTER TABLE `products` MODIFY `store_name` VARCHAR(255) NOT NULL;

SET @product_image_column_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'image_url'
);
SET @product_image_migration = IF(
  @product_image_column_exists = 0,
  'ALTER TABLE `products` ADD COLUMN `image_url` VARCHAR(500) DEFAULT NULL AFTER `store_name`',
  'SELECT 1'
);
PREPARE product_image_migration_statement FROM @product_image_migration;
EXECUTE product_image_migration_statement;
DEALLOCATE PREPARE product_image_migration_statement;

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Rice (5 kg)', 'Puregold Dasmariñas', 'assets/products/rice-photo.jpg', 'Groceries',
       'Sample listing and price. Confirm availability with the shop.', 285.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Rice (5 kg)' AND `store_name` = 'Puregold Dasmariñas'
);

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Fresh milk (1 L)', 'SM City Dasmariñas', 'assets/products/milk-photo.jpg', 'Groceries',
       'Sample listing and price. Confirm availability with the shop.', 99.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Fresh milk (1 L)' AND `store_name` = 'SM City Dasmariñas'
);

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Eggs (1 dozen)', 'WalterMart Dasmariñas', 'assets/products/eggs-photo.jpg', 'Groceries',
       'Sample listing and price. Confirm availability with the shop.', 125.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Eggs (1 dozen)' AND `store_name` = 'WalterMart Dasmariñas'
);

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Bread loaf', 'Savemore Market Paliparan', 'assets/products/bread-photo.webp', 'Bakery',
       'Sample listing and price. Confirm availability with the shop.', 80.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Bread loaf' AND `store_name` = 'Savemore Market Paliparan'
);

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Instant noodles (5-pack)', '7-Eleven', 'assets/products/noodles-photo.jpg', 'Snacks',
       'Sample listing and price. Confirm availability with the shop.', 75.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Instant noodles (5-pack)' AND `store_name` = '7-Eleven'
);

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Shampoo (170 mL)', 'Watsons', 'assets/products/shampoo-photo.jpg', 'Personal care',
       'Sample listing and price. Confirm availability with the shop.', 129.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Shampoo (170 mL)' AND `store_name` = 'Watsons'
);

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Storage basket', 'Miniso', 'assets/products/basket-photo.jpg', 'Home',
       'Sample listing and price. Confirm availability with the shop.', 199.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Storage basket' AND `store_name` = 'Miniso'
);

INSERT INTO `products` (`product_name`, `store_name`, `image_url`, `category`, `description`, `price`, `quantity`, `status`)
SELECT 'Ruled notebook', 'National Book Store', 'assets/products/notebook-photo.jpg', 'School supplies',
       'Sample listing and price. Confirm availability with the shop.', 45.00, 0, 'active'
WHERE NOT EXISTS (
  SELECT 1 FROM `products` WHERE `product_name` = 'Ruled notebook' AND `store_name` = 'National Book Store'
);

UPDATE `products` SET `image_url` = 'assets/products/rice-photo.jpg'
WHERE `product_name` = 'Rice (5 kg)' AND `store_name` = 'Puregold Dasmariñas'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/rice.svg');
UPDATE `products` SET `image_url` = 'assets/products/milk-photo.jpg'
WHERE `product_name` = 'Fresh milk (1 L)' AND `store_name` = 'SM City Dasmariñas'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/milk.svg');
UPDATE `products` SET `image_url` = 'assets/products/eggs-photo.jpg'
WHERE `product_name` = 'Eggs (1 dozen)' AND `store_name` = 'WalterMart Dasmariñas'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/eggs.svg');
UPDATE `products` SET `image_url` = 'assets/products/bread-photo.webp'
WHERE `product_name` = 'Bread loaf' AND `store_name` = 'Savemore Market Paliparan'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/bread.svg');
UPDATE `products` SET `image_url` = 'assets/products/noodles-photo.jpg'
WHERE `product_name` = 'Instant noodles (5-pack)' AND `store_name` = '7-Eleven'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/noodles.svg');
UPDATE `products` SET `image_url` = 'assets/products/shampoo-photo.jpg'
WHERE `product_name` = 'Shampoo (170 mL)' AND `store_name` = 'Watsons'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/shampoo.svg');
UPDATE `products` SET `image_url` = 'assets/products/basket-photo.jpg'
WHERE `product_name` = 'Storage basket' AND `store_name` = 'Miniso'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/basket.svg');
UPDATE `products` SET `image_url` = 'assets/products/notebook-photo.jpg'
WHERE `product_name` = 'Ruled notebook' AND `store_name` = 'National Book Store'
  AND (`image_url` IS NULL OR `image_url` = '' OR `image_url` = 'assets/products/notebook.svg');

INSERT INTO `user` (`username`, `fullname`, `email`, `password`, `role`)
SELECT 'customer', 'Demo Customer', 'customer@example.com',
       '$2y$12$u732r5NqkuKOcWH3rQ1eEubd5NZ4cIrjAGueU7xMCQJuFpVmOjftW', 'customer'
WHERE NOT EXISTS (
  SELECT 1 FROM `user` WHERE `username` = 'customer' OR `email` = 'customer@example.com'
);

INSERT INTO `user` (`username`, `fullname`, `email`, `password`, `role`)
SELECT 'pasabuyer', 'Demo Pasabuyer', 'pasabuyer@example.com',
       '$2y$12$u732r5NqkuKOcWH3rQ1eEubd5NZ4cIrjAGueU7xMCQJuFpVmOjftW', 'pasabuyer'
WHERE NOT EXISTS (
  SELECT 1 FROM `user` WHERE `username` = 'pasabuyer' OR `email` = 'pasabuyer@example.com'
);
