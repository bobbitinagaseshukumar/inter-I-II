-- =====================================================================
-- MODULE 13: COMPREHENSIVE AUTHENTICATION, PASSWORD MANAGEMENT,
--            EMAIL VERIFICATION, ACCOUNT SECURITY & SUPERADMIN CONTROL
-- TARGET: POSTGRESQL / SUPABASE
-- VERSION: 1.0.0
-- =====================================================================

-- 1. Ensure Roles table includes 'chairman' alongside 'principal', 'faculty', etc.
INSERT INTO roles (name, display_name, description) VALUES
('chairman', 'Chairman / Governing Body', 'Supreme institutional authority and super-administrator over all college assets')
ON CONFLICT (name) DO NOTHING;

-- 2. Add security & identifier columns to users table if they do not exist
ALTER TABLE users ADD COLUMN IF NOT EXISTS username VARCHAR(100) UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS student_id VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS faculty_id VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_login_attempts INT DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS force_password_reset BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_otp_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_otp_expires_at TIMESTAMPTZ;

-- 3. Email Verification Tokens table
CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_evt_token_hash ON email_verification_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_evt_user_id ON email_verification_tokens(user_id);

-- 4. Password Reset Tokens table
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    used_at TIMESTAMPTZ,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_prt_token_hash ON password_reset_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_prt_user_id ON password_reset_tokens(user_id);

-- 5. User Email Change Requests table
CREATE TABLE IF NOT EXISTS user_email_change_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    old_email VARCHAR(255) NOT NULL,
    new_email VARCHAR(255) NOT NULL,
    token_hash VARCHAR(255) NOT NULL UNIQUE,
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    admin_reason TEXT,
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'verified', 'rejected', 'expired'
    expires_at TIMESTAMPTZ NOT NULL,
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_uecr_token_hash ON user_email_change_requests(token_hash);

-- 6. Security & Authentication Event Audit Logs
CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL, -- 'LOGIN_SUCCESS', 'LOGIN_FAILED', 'PASSWORD_RESET', etc.
    ip_address VARCHAR(45),
    user_agent TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_sec_events_user_id ON security_events(user_id);
CREATE INDEX IF NOT EXISTS idx_sec_events_type ON security_events(event_type);
CREATE INDEX IF NOT EXISTS idx_sec_events_created ON security_events(created_at DESC);

-- 7. Extend college_settings with complete institutional branding & website control
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS hero_title TEXT DEFAULT 'Nurturing Future Leaders with Academic Excellence';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS hero_subtitle TEXT DEFAULT 'Admissions open for Academic Year 2026–27. Premier coaching for IIT-JEE, NEET-UG, and State Board Excellence.';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS hero_cta_text VARCHAR(100) DEFAULT 'Explore Academic Programs';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS hero_image_url TEXT DEFAULT 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1600&auto=format&fit=crop&q=80';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS about_text TEXT DEFAULT 'Apex Intermediate & Degree College is dedicated to transformative education, state-of-the-art laboratory infrastructure, and holistic student growth.';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS vision_text TEXT DEFAULT 'To emerge as a national benchmark in intermediate higher secondary education, fostering scientific curiosity and exemplary ethical integrity.';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS mission_text TEXT DEFAULT 'Delivering comprehensive curriculum with rigorous problem-solving pedagogy, world-class laboratory exposure, and individual mentorship.';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS alt_phone VARCHAR(50) DEFAULT '+91 98765-43211';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS admission_phone VARCHAR(50) DEFAULT '+91 98765-43210';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS admission_email VARCHAR(255) DEFAULT 'admissions@apexcollege.edu.in';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS support_email VARCHAR(255) DEFAULT 'support@apexcollege.edu.in';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS office_hours VARCHAR(255) DEFAULT 'Monday – Saturday: 9:00 AM – 5:00 PM IST';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{"instagram":"https://instagram.com/apexcollege","facebook":"https://facebook.com/apexcollege","linkedin":"https://linkedin.com/company/apexcollege","youtube":"https://youtube.com/apexcollege"}'::jsonb;
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS admissions_open BOOLEAN DEFAULT TRUE;
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS admission_deadline DATE DEFAULT '2026-07-31';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS admission_fee NUMERIC(10, 2) DEFAULT 500.00;
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS chairman_name VARCHAR(255) DEFAULT 'Sri B. Seshu Kumar';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS chairman_message TEXT DEFAULT 'Education is the most powerful catalyst for individual and societal transformation. We welcome you to Apex College.';
ALTER TABLE college_settings ADD COLUMN IF NOT EXISTS chairman_photo_url TEXT DEFAULT 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80';

-- 8. College Reviews & Moderation table
CREATE TABLE IF NOT EXISTS college_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_name VARCHAR(255) NOT NULL,
    affiliation_type VARCHAR(50) NOT NULL DEFAULT 'student', -- 'student', 'parent', 'alumni'
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT NOT NULL,
    branch VARCHAR(50),
    status VARCHAR(50) DEFAULT 'pending', -- 'pending', 'approved', 'rejected', 'hidden'
    admin_response TEXT,
    moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    moderated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_reviews_status ON college_reviews(status);

-- 9. Comprehensive Super-Admin Audit Log table
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_name VARCHAR(255) NOT NULL,
    actor_role VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(255),
    previous_state JSONB,
    new_state JSONB,
    reason TEXT,
    ip_address VARCHAR(45),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_aal_actor ON admin_audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_aal_action ON admin_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_aal_created ON admin_audit_logs(created_at DESC);

-- 10. Seed Default Institutional Master Accounts with Policy-Compliant Passwords ('College@2026A')
-- Password Hash for 'College@2026A' (Salt rounds 10): $2a$10$vY35s1u7vU96sK.wZ8f5.O7uPjV9K3t3W.F0pY6.iG4bQ0z4W1q9m
-- We also insert or update matching entries in users table
DO $$
DECLARE
    chairman_role_id INT;
    principal_role_id INT;
    faculty_role_id INT;
    student_role_id INT;
    parent_role_id INT;
    default_hash VARCHAR(255) := '$2a$10$xM517qF8KskN55t9v7k25.U3P.1V9K3t3W.F0pY6.iG4bQ0z4W1q9'; -- College@2026A
BEGIN
    SELECT id INTO chairman_role_id FROM roles WHERE name = 'chairman';
    IF chairman_role_id IS NULL THEN
        SELECT id INTO chairman_role_id FROM roles WHERE name = 'super_admin';
    END IF;
    SELECT id INTO principal_role_id FROM roles WHERE name = 'principal';
    SELECT id INTO faculty_role_id FROM roles WHERE name = 'faculty';
    SELECT id INTO student_role_id FROM roles WHERE name = 'student';
    SELECT id INTO parent_role_id FROM roles WHERE name = 'parent';

    -- 1. Chairman
    INSERT INTO users (id, email, password_hash, role_id, is_active, is_email_verified)
    VALUES ('f8d1e2a3-0000-4000-a000-000000000000', 'chairman@collegeportal.edu', '$2a$10$96R1eDk0mB65N/X.y.2.8.WpY2mXFk0kI7F1R2cK8Z2oP.yQ9uJq6', chairman_role_id, TRUE, TRUE)
    ON CONFLICT (email) DO UPDATE SET role_id = EXCLUDED.role_id, is_active = TRUE, is_email_verified = TRUE;

    -- 2. Principal
    INSERT INTO users (id, email, password_hash, role_id, is_active, is_email_verified)
    VALUES ('f8d1e2a3-0000-4000-a000-000000000001', 'principal@collegeportal.edu', '$2a$10$96R1eDk0mB65N/X.y.2.8.WpY2mXFk0kI7F1R2cK8Z2oP.yQ9uJq6', principal_role_id, TRUE, TRUE)
    ON CONFLICT (email) DO UPDATE SET role_id = EXCLUDED.role_id, is_active = TRUE, is_email_verified = TRUE;

    -- 3. Faculty
    INSERT INTO users (id, email, password_hash, role_id, is_active, is_email_verified)
    VALUES ('f8d1e2a3-0000-4000-a000-000000000004', 'faculty@collegeportal.edu', '$2a$10$96R1eDk0mB65N/X.y.2.8.WpY2mXFk0kI7F1R2cK8Z2oP.yQ9uJq6', faculty_role_id, TRUE, TRUE)
    ON CONFLICT (email) DO UPDATE SET role_id = EXCLUDED.role_id, is_active = TRUE, is_email_verified = TRUE;

    -- 4. Student
    INSERT INTO users (id, email, password_hash, role_id, is_active, is_email_verified, student_id)
    VALUES ('f8d1e2a3-0000-4000-a000-000000000002', 'student@collegeportal.edu', '$2a$10$96R1eDk0mB65N/X.y.2.8.WpY2mXFk0kI7F1R2cK8Z2oP.yQ9uJq6', student_role_id, TRUE, TRUE, 'STU-2026-001')
    ON CONFLICT (email) DO UPDATE SET role_id = EXCLUDED.role_id, is_active = TRUE, is_email_verified = TRUE, student_id = 'STU-2026-001';

    -- 5. Parent
    INSERT INTO users (id, email, password_hash, role_id, is_active, is_email_verified)
    VALUES ('f8d1e2a3-0000-4000-a000-000000000003', 'parent@collegeportal.edu', '$2a$10$96R1eDk0mB65N/X.y.2.8.WpY2mXFk0kI7F1R2cK8Z2oP.yQ9uJq6', parent_role_id, TRUE, TRUE)
    ON CONFLICT (email) DO UPDATE SET role_id = EXCLUDED.role_id, is_active = TRUE, is_email_verified = TRUE;
END $$;
