-- =============================================================================
-- Flat Finder Chennai System — Sample Seed Data
-- =============================================================================
-- Run this script AFTER database/schema.sql to populate the DB with demo data.
-- Safe to re-run: uses INSERT IGNORE so duplicate rows are silently skipped.
--
-- SAMPLE LOGIN CREDENTIALS (for testing / demo purposes only)
-- ---------------------------------------------------------------
--   Student account:
--     Email    : rahul.kumar@srmist.edu.in
--     Password : password123
--
--   Admin account:
--     Email    : admin@flatpgfinder.in
--     Password : password123
--
-- Passwords are stored as PBKDF2-SHA256 hashes (werkzeug format).
-- Plain-text passwords are NOT stored anywhere in this file.
-- =============================================================================

USE defaultdb;

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
-- Student user (userType = 'user')
INSERT IGNORE INTO Users (id, username, email, contactNo, password_hash, userType) VALUES (
    1,
    'Rahul Kumar',
    'rahul.kumar@srmist.edu.in',
    '9876543210',
    'pbkdf2:sha256:1000000$DoPrOopRq16NPIcZ$17f20b51ac4aa45a9129760198ff6743537c9ac53947fb1e1855419ff3c3dd73',
    'user'
);

-- Admin user (userType = 'admin')
INSERT IGNORE INTO Users (id, username, email, contactNo, password_hash, userType) VALUES (
    2,
    'Admin Consultant',
    'admin@flatpgfinder.in',
    '9444123456',
    'pbkdf2:sha256:1000000$oq4RXL3lsuZNzFFb$abd829302f7cb1fdb740d33be4b601b4f223034686cc80ddb6b0fc605fd79682',
    'admin'
);

-- Additional student user for richer demo data
INSERT IGNORE INTO Users (id, username, email, contactNo, password_hash, userType) VALUES (
    3,
    'Priya Sharma',
    'priya.sharma@srmist.edu.in',
    '9123456789',
    'pbkdf2:sha256:1000000$Qij2WFd5U6RDSJAW$b67b04d66c696e1585576900faf932d08ad8a7df070cccea3066fda500d6a52e',
    'user'
);

-- ---------------------------------------------------------------------------
-- Flats
-- ---------------------------------------------------------------------------
-- Flat 1 — Available, Kattankulathur main road
INSERT IGNORE INTO Flats (id, flat_name, location, facilities, price, total_rooms, available_rooms, status, image_url) VALUES (
    1,
    'Sunrise PG for Boys',
    'Kattankulathur Main Road, Chennai',
    'WiFi, AC, Attached Bathroom, Laundry, 24/7 Security, Mess Available',
    7500.00,
    10,
    6,
    'Available',
    'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800'
);

-- Flat 2 — Fast Filling, Guduvanchery
INSERT IGNORE INTO Flats (id, flat_name, location, facilities, price, total_rooms, available_rooms, status, image_url) VALUES (
    2,
    'Green Valley PG',
    'Guduvanchery, Chennai',
    'WiFi, Fan Rooms, Common Bathroom, Parking, Mess Available, RO Water',
    5500.00,
    8,
    2,
    'Fast Filling',
    'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800'
);

-- Flat 3 — Occupied, Perungalathur
INSERT IGNORE INTO Flats (id, flat_name, location, facilities, price, total_rooms, available_rooms, status, image_url) VALUES (
    3,
    'SRM Boys Hostel Annex',
    'Perungalathur, Chennai',
    'WiFi, AC, Gym, Cafeteria, 24/7 Security, Housekeeping',
    9000.00,
    12,
    0,
    'Occupied',
    'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800'
);

-- Flat 4 — Available, Vandalur
INSERT IGNORE INTO Flats (id, flat_name, location, facilities, price, total_rooms, available_rooms, status, image_url) VALUES (
    4,
    'Lakshmi Ladies PG',
    'Vandalur, Chennai',
    'WiFi, AC, Attached Bathroom, Mess, CCTV, Wardrobe, Study Table',
    8000.00,
    6,
    4,
    'Available',
    'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800'
);

-- ---------------------------------------------------------------------------
-- Rooms  (sample room types for Flat 1 and Flat 2)
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO Rooms (id, flatId, room_type, count) VALUES (1, 1, 'Single Occupancy', 4);
INSERT IGNORE INTO Rooms (id, flatId, room_type, count) VALUES (2, 1, 'Double Sharing',   4);
INSERT IGNORE INTO Rooms (id, flatId, room_type, count) VALUES (3, 1, 'Triple Sharing',   2);

INSERT IGNORE INTO Rooms (id, flatId, room_type, count) VALUES (4, 2, 'Double Sharing',   5);
INSERT IGNORE INTO Rooms (id, flatId, room_type, count) VALUES (5, 2, 'Triple Sharing',   3);

-- ---------------------------------------------------------------------------
-- InterestRequests
-- ---------------------------------------------------------------------------
-- Rahul (user id 1) interested in Sunrise PG (flat id 1) — Pending
INSERT IGNORE INTO InterestRequests (id, user_id, flat_id, name, contact, status) VALUES (
    1, 1, 1, 'Rahul Kumar', '9876543210', 'Pending'
);

-- Priya (user id 3) interested in Lakshmi Ladies PG (flat id 4) — Pending
INSERT IGNORE INTO InterestRequests (id, user_id, flat_id, name, contact, status) VALUES (
    2, 3, 4, 'Priya Sharma', '9123456789', 'Pending'
);

-- Rahul interested in Green Valley PG (flat id 2) — already Contacted
INSERT IGNORE INTO InterestRequests (id, user_id, flat_id, name, contact, status) VALUES (
    3, 1, 2, 'Rahul Kumar', '9876543210', 'Contacted'
);

-- ---------------------------------------------------------------------------
-- Feedback
-- ---------------------------------------------------------------------------
-- Rahul reviews Sunrise PG
INSERT IGNORE INTO Feedback (id, flat_id, user_id, userName, ratings, feedback_text) VALUES (
    1, 1, 1, 'Rahul Kumar', 4,
    'Great location, very close to SRM main gate. Mess food is decent. WiFi speed could be better but overall a comfortable stay.'
);

-- Priya reviews Lakshmi Ladies PG
INSERT IGNORE INTO Feedback (id, flat_id, user_id, userName, ratings, feedback_text) VALUES (
    2, 4, 3, 'Priya Sharma', 5,
    'Excellent PG for girls! Very safe, clean rooms, and the warden is very helpful. Highly recommend for SRM students.'
);

-- Rahul reviews Green Valley PG
INSERT IGNORE INTO Feedback (id, flat_id, user_id, userName, ratings, feedback_text) VALUES (
    3, 2, 1, 'Rahul Kumar', 3,
    'Affordable and decent. Rooms are a bit small but the location near Guduvanchery station is convenient. Filling up fast so book early.'
);

-- ---------------------------------------------------------------------------
-- Complaints
-- ---------------------------------------------------------------------------
-- Student complaint about maintenance
INSERT IGNORE INTO Complaints (id, sender, recipient, complain, description) VALUES (
    1,
    'Rahul Kumar',
    'Admin Consultant',
    'Water supply issue in Sunrise PG',
    'The water supply in Block A has been irregular for the past three days. The overhead tank is not being filled on time. Requesting immediate attention from the property management team.'
);

-- Admin complaint about a tenant
INSERT IGNORE INTO Complaints (id, sender, recipient, complain, description) VALUES (
    2,
    'Admin Consultant',
    'Rahul Kumar',
    'Late rent payment notice',
    'This is a formal notice regarding the pending rent payment for the month of January. Please clear the dues within 5 working days to avoid any service disruption.'
);

-- Student complaint about noise
INSERT IGNORE INTO Complaints (id, sender, recipient, complain, description) VALUES (
    3,
    'Priya Sharma',
    'Admin Consultant',
    'Noise disturbance in Lakshmi Ladies PG',
    'There is excessive noise from the common area after 10 PM on weekdays, which is affecting studies. Kindly enforce the quiet hours policy as mentioned in the house rules.'
);

-- ---------------------------------------------------------------------------
-- LeaveRequests  (optional demo records)
-- ---------------------------------------------------------------------------
INSERT IGNORE INTO LeaveRequests (id, user_id, flat_id, intended_leave_date, reason) VALUES (
    1, 1, 2, '2025-05-31',
    'Shifting to a flat closer to SRM campus for the upcoming semester. Thank you for the accommodation.'
);
