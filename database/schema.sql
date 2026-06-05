-- =============================================================================
-- Flat Finder Chennai System — Database Schema
-- =============================================================================
-- Run this script to (re-)create the schema from scratch.
-- Safe to re-run: drops all tables in reverse dependency order before
-- recreating them.
-- =============================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------------
-- Database
-- ---------------------------------------------------------------------------
USE defaultdb;

-- ---------------------------------------------------------------------------
-- Drop tables in reverse dependency order
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS LeaveRequests;
DROP TABLE IF EXISTS Complaints;
DROP TABLE IF EXISTS Feedback;
DROP TABLE IF EXISTS InterestRequests;
DROP TABLE IF EXISTS Rooms;
DROP TABLE IF EXISTS Flats;
DROP TABLE IF EXISTS Users;

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
CREATE TABLE Users (
    id            INT           AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(100)  NOT NULL,
    email         VARCHAR(255)  NOT NULL UNIQUE,
    contactNo     VARCHAR(15)   NOT NULL,
    password_hash VARCHAR(255)  NOT NULL,
    userType      ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- Flats
-- ---------------------------------------------------------------------------
CREATE TABLE Flats (
    id              INT            AUTO_INCREMENT PRIMARY KEY,
    flat_name       VARCHAR(200)   NOT NULL,
    location        VARCHAR(200)   NOT NULL,
    facilities      TEXT,
    price           DECIMAL(10, 2) NOT NULL,
    total_rooms     INT            NOT NULL DEFAULT 0,
    available_rooms INT            NOT NULL DEFAULT 0,
    status          ENUM('Available', 'Fast Filling', 'Occupied') NOT NULL DEFAULT 'Available',
    image_url       VARCHAR(500),
    created_at      TIMESTAMP      DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- Rooms  (depends on Flats)
-- ---------------------------------------------------------------------------
CREATE TABLE Rooms (
    id        INT          AUTO_INCREMENT PRIMARY KEY,
    flatId    INT          NOT NULL,
    room_type VARCHAR(100) NOT NULL,
    count     INT          NOT NULL DEFAULT 0,
    CONSTRAINT fk_rooms_flat FOREIGN KEY (flatId) REFERENCES Flats(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- InterestRequests  (depends on Users,  Flats)
-- ---------------------------------------------------------------------------
CREATE TABLE InterestRequests (
    id           INT          AUTO_INCREMENT PRIMARY KEY,
    user_id      INT          NOT NULL,
    flat_id      INT          NOT NULL,
    name         VARCHAR(200) NOT NULL,
    contact      VARCHAR(15)  NOT NULL,
    status       ENUM('Pending', 'Contacted') NOT NULL DEFAULT 'Pending',
    request_date TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_flat   UNIQUE KEY (user_id, flat_id),
    CONSTRAINT fk_ir_user FOREIGN KEY (user_id) REFERENCES Users(id),
    CONSTRAINT fk_ir_flat FOREIGN KEY (flat_id) REFERENCES Flats(id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------------
-- Feedback  (depends on Flats, Users)
-- ---------------------------------------------------------------------------
CREATE TABLE Feedback (
    id            INT          AUTO_INCREMENT PRIMARY KEY,
    flat_id       INT          NOT NULL,
    user_id       INT          NOT NULL,
    userName      VARCHAR(200) NOT NULL,
    ratings       TINYINT      NOT NULL CHECK (ratings BETWEEN 1 AND 5),
    feedback_text TEXT         NOT NULL,
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fb_flat FOREIGN KEY (flat_id) REFERENCES Flats(id) ON DELETE CASCADE,
    CONSTRAINT fk_fb_user FOREIGN KEY (user_id) REFERENCES Users(id)
);

-- ---------------------------------------------------------------------------
-- Complaints  (no FK dependencies)
-- ---------------------------------------------------------------------------
CREATE TABLE Complaints (
    id          INT          AUTO_INCREMENT PRIMARY KEY,
    sender      VARCHAR(200) NOT NULL,
    recipient   VARCHAR(200) NOT NULL,
    complain    VARCHAR(300) NOT NULL,
    description TEXT         NOT NULL,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------------
-- LeaveRequests  (depends on Users, Flats)
-- ---------------------------------------------------------------------------
CREATE TABLE LeaveRequests (
    id                  INT  AUTO_INCREMENT PRIMARY KEY,
    user_id             INT  NOT NULL,
    flat_id             INT  NOT NULL,
    intended_leave_date DATE NOT NULL,
    reason              TEXT,
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lr_user FOREIGN KEY (user_id) REFERENCES Users(id),
    CONSTRAINT fk_lr_flat FOREIGN KEY (flat_id) REFERENCES Flats(id) ON DELETE CASCADE
);

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------------
-- Add distance_from_srm column to Flats (safe — only if not already present)
-- ---------------------------------------------------------------------------
SET @col_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'flat_pg_finder'
      AND TABLE_NAME   = 'Flats'
      AND COLUMN_NAME  = 'distance_from_srm'
);

SET @sql = IF(
    @col_exists = 0,
    'ALTER TABLE Flats ADD COLUMN distance_from_srm FLOAT NULL COMMENT ''Distance from SRM main gate in km''',
    'SELECT ''distance_from_srm column already exists, skipping.'''
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------------
-- Add whatsapp_number column to Flats (safe — only if not already present)
-- ---------------------------------------------------------------------------
SET @wa_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'flat_pg_finder'
      AND TABLE_NAME   = 'Flats'
      AND COLUMN_NAME  = 'whatsapp_number'
);

SET @wa_sql = IF(
    @wa_exists = 0,
    'ALTER TABLE Flats ADD COLUMN whatsapp_number VARCHAR(15) NULL COMMENT ''WhatsApp contact number with country code''',
    'SELECT ''whatsapp_number column already exists, skipping.'''
);

PREPARE wa_stmt FROM @wa_sql;
EXECUTE wa_stmt;
DEALLOCATE PREPARE wa_stmt;

-- ---------------------------------------------------------------------------
-- Add is_flagged column to Feedback (safe — only if not already present)
-- ---------------------------------------------------------------------------
SET @flag_exists = (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = 'flat_pg_finder'
      AND TABLE_NAME   = 'Feedback'
      AND COLUMN_NAME  = 'is_flagged'
);

SET @flag_sql = IF(
    @flag_exists = 0,
    'ALTER TABLE Feedback ADD COLUMN is_flagged TINYINT(1) NOT NULL DEFAULT 0 COMMENT ''1 = flagged for admin review''',
    'SELECT ''is_flagged column already exists, skipping.'''
);

PREPARE flag_stmt FROM @flag_sql;
EXECUTE flag_stmt;
DEALLOCATE PREPARE flag_stmt;

-- ---------------------------------------------------------------------------
-- Add UNIQUE constraint on InterestRequests(user_id, flat_id) to prevent
-- duplicate interest submissions at the database level.
-- Safe to re-run: checks information_schema before applying.
-- ---------------------------------------------------------------------------
SET @uq_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'flat_pg_finder'
      AND TABLE_NAME         = 'InterestRequests'
      AND CONSTRAINT_NAME    = 'uq_user_flat'
      AND CONSTRAINT_TYPE    = 'UNIQUE'
);

SET @uq_sql = IF(
    @uq_exists = 0,
    'ALTER TABLE InterestRequests ADD UNIQUE KEY uq_user_flat (user_id, flat_id)',
    'SELECT ''uq_user_flat already exists, skipping.'''
);

PREPARE uq_stmt FROM @uq_sql;
EXECUTE uq_stmt;
DEALLOCATE PREPARE uq_stmt;

-- ---------------------------------------------------------------------------
-- Fix FK cascade rules so that deleting a Flat automatically removes all
-- child rows in InterestRequests, Feedback, and LeaveRequests.
--
-- Each block:
--   1. Drops the old constraint (no cascade).
--   2. Re-adds it with ON DELETE CASCADE.
-- Safe to re-run: IF NOT EXISTS guards prevent duplicate constraint errors.
-- ---------------------------------------------------------------------------

-- InterestRequests.fk_ir_flat -----------------------------------------------
SET @ir_fk_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'flat_pg_finder'
      AND TABLE_NAME         = 'InterestRequests'
      AND CONSTRAINT_NAME    = 'fk_ir_flat_cascade'
      AND CONSTRAINT_TYPE    = 'FOREIGN KEY'
);

SET @ir_sql = IF(
    @ir_fk_exists = 0,
    'ALTER TABLE InterestRequests
         DROP FOREIGN KEY fk_ir_flat,
         ADD  CONSTRAINT  fk_ir_flat
              FOREIGN KEY (flat_id) REFERENCES Flats(id) ON DELETE CASCADE',
    'SELECT ''fk_ir_flat cascade already applied, skipping.'''
);

PREPARE ir_stmt FROM @ir_sql;
EXECUTE ir_stmt;
DEALLOCATE PREPARE ir_stmt;

-- Feedback.fk_fb_flat -------------------------------------------------------
SET @fb_fk_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'flat_pg_finder'
      AND TABLE_NAME         = 'Feedback'
      AND CONSTRAINT_NAME    = 'fk_fb_flat_cascade'
      AND CONSTRAINT_TYPE    = 'FOREIGN KEY'
);

SET @fb_sql = IF(
    @fb_fk_exists = 0,
    'ALTER TABLE Feedback
         DROP FOREIGN KEY fk_fb_flat,
         ADD  CONSTRAINT  fk_fb_flat
              FOREIGN KEY (flat_id) REFERENCES Flats(id) ON DELETE CASCADE',
    'SELECT ''fk_fb_flat cascade already applied, skipping.'''
);

PREPARE fb_stmt FROM @fb_sql;
EXECUTE fb_stmt;
DEALLOCATE PREPARE fb_stmt;

-- LeaveRequests.fk_lr_flat --------------------------------------------------
SET @lr_fk_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'flat_pg_finder'
      AND TABLE_NAME         = 'LeaveRequests'
      AND CONSTRAINT_NAME    = 'fk_lr_flat_cascade'
      AND CONSTRAINT_TYPE    = 'FOREIGN KEY'
);

SET @lr_sql = IF(
    @lr_fk_exists = 0,
    'ALTER TABLE LeaveRequests
         DROP FOREIGN KEY fk_lr_flat,
         ADD  CONSTRAINT  fk_lr_flat
              FOREIGN KEY (flat_id) REFERENCES Flats(id) ON DELETE CASCADE',
    'SELECT ''fk_lr_flat cascade already applied, skipping.'''
);

PREPARE lr_stmt FROM @lr_sql;
EXECUTE lr_stmt;
DEALLOCATE PREPARE lr_stmt;

-- ---------------------------------------------------------------------------
-- SiteFeedback  (website experience ratings — no FK dependencies)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS SiteFeedback (
    id            INT          AUTO_INCREMENT PRIMARY KEY,
    rating        TINYINT      NOT NULL CHECK (rating BETWEEN 1 AND 5),
    feedback_text TEXT,
    page          VARCHAR(50),
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);
