-- Fresh production bootstrap generated from the current Prisma schema and additive panel SQL.

-- Requires an empty public schema and an owner-level database connection.

-- No historical business, account, session, or unpublished data is included.

BEGIN;

SET LOCAL search_path = public, extensions;

DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public') THEN RAISE EXCEPTION 'Bootstrap requires an empty public schema'; END IF; END $$;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPERADMIN', 'ADMIN', 'CLIENT');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING_SETUP', 'ACTIVE', 'TEMP_ACCESS', 'PASSWORD_RESET_REQUIRED', 'DISABLED', 'LOCKED', 'INVITATION_EXPIRED', 'RESET_EXPIRED');

-- CreateEnum
CREATE TYPE "AccountTokenType" AS ENUM ('INVITATION', 'PASSWORD_RESET', 'TEMP_LOGIN');

-- CreateEnum
CREATE TYPE "SessionAccessScope" AS ENUM ('FULL_ACCESS', 'PASSWORD_CHANGE_ONLY');

-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('PENDING', 'CONFIRMED', 'DECLINED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "InquiryStatus" AS ENUM ('new', 'pending_response', 'answered', 'follow_up', 'closed', 'spam');

-- CreateEnum
CREATE TYPE "InquiryPriority" AS ENUM ('low', 'normal', 'high');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'READ', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'PASSWORD_CHANGE', 'PROFILE_UPDATE', 'SETTINGS_CHANGE', 'APPROVAL', 'REJECTION', 'SUBMISSION', 'FILE_UPLOAD', 'FILE_DELETE', 'PERMISSION_CHANGE', 'ROLE_ASSIGNMENT', 'TEAM_MEMBER_INVITED', 'INVITATION_RESENT', 'PASSWORD_RESET_LINK_SENT', 'TEMP_ACCESS_CODE_SENT', 'PASSWORD_CHANGED', 'TEMP_ACCESS_EXPIRED', 'ACCOUNT_LOCKED', 'ACCOUNT_DISABLED', 'ACCOUNT_ACTIVATED', 'ROLE_CHANGED', 'SYSTEM_CONFIG', 'EXPORT', 'ERROR');

-- CreateEnum
CREATE TYPE "AuditStatus" AS ENUM ('SUCCESS', 'FAILED', 'WARNING', 'INFO');

-- CreateEnum
CREATE TYPE "EmailType" AS ENUM ('EMAIL_VERIFICATION', 'TEAM_INVITATION', 'TEAM_PASSWORD_RESET', 'TEAM_TEMP_ACCESS', 'INQUIRY_REPLY', 'ADMIN_NOTIFICATION', 'GENERAL');

-- CreateEnum
CREATE TYPE "EmailStatus" AS ENUM ('QUEUED', 'PENDING', 'SENT', 'DELIVERED', 'FAILED', 'BOUNCED', 'RETRIED', 'NOT_SENT', 'PENDING_DEMO', 'SENT_DEMO');

-- CreateEnum
CREATE TYPE "TriggerSource" AS ENUM ('SYSTEM', 'N8N_WORKFLOW', 'MANUAL_RESEND');

-- CreateEnum
CREATE TYPE "RelatedModule" AS ENUM ('INQUIRY', 'USER', 'ADMIN_NOTIFICATION');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'APPROVED', 'SCHEDULED', 'PUBLISHED', 'EXPIRED', 'REJECTED', 'CANCELLED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ContentType" AS ENUM ('GALLERY_ITEM', 'FACILITY', 'RULES', 'PRIVACY', 'TERMS', 'ABOUT', 'CONTACT');

-- CreateEnum
CREATE TYPE "MediaAssetStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'TRASHED', 'DELETED');

-- CreateEnum
CREATE TYPE "CommandCenterJobType" AS ENUM ('PUBLISH_VERSION', 'EXPIRE_VERSION', 'DELETE_MEDIA');

-- CreateEnum
CREATE TYPE "CommandCenterJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'SUCCESS', 'FAILED', 'RETRYING', 'CANCELLED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('INQUIRY', 'TESTIMONY', 'EMAIL', 'WORKFLOW', 'SYSTEM');

-- CreateEnum
CREATE TYPE "NotificationPriority" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "N8nWorkflowStatus" AS ENUM ('QUEUED', 'PROCESSING', 'SUCCESS', 'FAILED', 'RETRYING', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EventCategoryStatus" AS ENUM ('active', 'hidden', 'archived');

-- CreateEnum
CREATE TYPE "PackageStatus" AS ENUM ('active', 'inactive', 'hidden', 'archived');

-- CreateEnum
CREATE TYPE "TestimonyStatus" AS ENUM ('pending_review', 'approved', 'hidden', 'flagged', 'deleted');

-- CreateEnum
CREATE TYPE "SupportFaqStatus" AS ENUM ('draft', 'published', 'hidden', 'archived', 'needs_review');

-- CreateEnum
CREATE TYPE "SupportCategoryStatus" AS ENUM ('active', 'hidden', 'archived');

-- CreateEnum
CREATE TYPE "SupportRelatedModule" AS ENUM ('packages', 'venue', 'inquiries', 'testimonies', 'general');

-- CreateTable
CREATE TABLE "zion_admin_bookings" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "clientName" VARCHAR(180) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(40) NOT NULL,
    "eventType" VARCHAR(100) NOT NULL,
    "packageName" VARCHAR(180) NOT NULL,
    "venue" VARCHAR(100) NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "guests" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "depositCents" INTEGER NOT NULL,
    "paymentRule" VARCHAR(30) NOT NULL,
    "approval" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "reservation" VARCHAR(20) NOT NULL DEFAULT 'REQUESTED',
    "verification" VARCHAR(20) NOT NULL DEFAULT 'UNREVIEWED',
    "verificationNote" TEXT NOT NULL DEFAULT '',
    "verifiedBy" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "notes" TEXT NOT NULL DEFAULT '',
    "decisionReason" TEXT NOT NULL DEFAULT '',
    "policyVersion" INTEGER NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT NOT NULL,
    "updatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zion_admin_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zion_admin_cash_payments" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "receiptNumber" VARCHAR(80) NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL,
    "recordedBy" TEXT NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "voidedAt" TIMESTAMP(3),
    "voidedBy" TEXT,
    "voidReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zion_admin_cash_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zion_admin_contracts" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "bookingRevision" INTEGER NOT NULL,
    "body" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    "createdBy" TEXT NOT NULL,
    "finalizedBy" TEXT,
    "signedBy" TEXT,
    "signedAt" TIMESTAMP(3),
    "signedReference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zion_admin_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zion_admin_policy" (
    "id" TEXT NOT NULL DEFAULT 'venue',
    "reviewed" BOOLEAN NOT NULL DEFAULT false,
    "paymentRule" VARCHAR(30) NOT NULL DEFAULT 'DEPOSIT_REQUIRED',
    "cashInstructions" TEXT NOT NULL DEFAULT 'Pay cash at Zion Events Place after staff approval. Ask staff to confirm the amount and payment deadline before paying.',
    "contractTerms" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zion_admin_policy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zion_admin_outbox" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "event" VARCHAR(40) NOT NULL,
    "recipient" VARCHAR(255) NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zion_admin_outbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zion_admin_rate_limits" (
    "key" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "windowAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zion_admin_rate_limits_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT,
    "full_name" VARCHAR(255),
    "contact_number" VARCHAR(20),
    "address_region_code" VARCHAR(20),
    "address_region" VARCHAR(120),
    "address_province_code" VARCHAR(20),
    "address_province" VARCHAR(120),
    "address_city_code" VARCHAR(20),
    "address_city" VARCHAR(120),
    "address_barangay_code" VARCHAR(20),
    "address_barangay" VARCHAR(120),
    "profile_image" VARCHAR(500),
    "role" "Role" NOT NULL DEFAULT 'CLIENT',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    "created_by" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "last_password_changed_at" TIMESTAMP(3),
    "password_change_attempt_count" INTEGER NOT NULL DEFAULT 0,
    "password_change_locked_until" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_type" "AccountTokenType" NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip_address" VARCHAR(100),
    "user_agent" TEXT,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "locked_at" TIMESTAMP(3),

    CONSTRAINT "account_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "session_token_hash" TEXT NOT NULL,
    "access_scope" "SessionAccessScope" NOT NULL DEFAULT 'FULL_ACCESS',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_history" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "clientName" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "startTime" TEXT,
    "endTime" TEXT,
    "status" "EventStatus" NOT NULL DEFAULT 'PENDING',
    "eventType" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "pax" INTEGER NOT NULL,
    "notes" TEXT,
    "source" VARCHAR(80),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskList" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "icon" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskList_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT,
    "startDate" TIMESTAMP(3),
    "dueDate" TIMESTAMP(3),
    "dueTime" TEXT,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "hasAttachment" BOOLEAN NOT NULL DEFAULT false,
    "listId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiries" (
    "id" TEXT NOT NULL,
    "inquiry_reference" VARCHAR(80) NOT NULL,
    "full_name" VARCHAR(180) NOT NULL,
    "phone_number" VARCHAR(40),
    "email" VARCHAR(255) NOT NULL,
    "preferred_contact_time" VARCHAR(100),
    "message" TEXT NOT NULL,
    "event_interest" VARCHAR(180),
    "package_interest" VARCHAR(255),
    "requested_event_date" TIMESTAMP(3),
    "source_page" VARCHAR(80) NOT NULL DEFAULT 'contact_us',
    "status" "InquiryStatus" NOT NULL DEFAULT 'new',
    "priority" "InquiryPriority" NOT NULL DEFAULT 'normal',
    "assigned_to" VARCHAR(180),
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answered_at" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiry_notes" (
    "id" TEXT NOT NULL,
    "inquiry_id" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "created_by" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inquiry_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inquiry_activity" (
    "id" TEXT NOT NULL,
    "inquiry_id" TEXT NOT NULL,
    "action" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "performed_by" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inquiry_activity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "testimonies" (
    "id" TEXT NOT NULL,
    "client_name" VARCHAR(160) NOT NULL,
    "nickname" VARCHAR(120),
    "email" VARCHAR(255),
    "event_type" VARCHAR(160) NOT NULL,
    "event_date" TIMESTAMP(3) NOT NULL,
    "package_name" VARCHAR(255),
    "overall_rating" INTEGER NOT NULL,
    "approach_rating" INTEGER NOT NULL,
    "food_rating" INTEGER NOT NULL,
    "service_rating" INTEGER NOT NULL,
    "venue_rating" INTEGER,
    "communication_rating" INTEGER,
    "comment" TEXT NOT NULL,
    "photo_url" TEXT,
    "photo_path" TEXT,
    "status" "TestimonyStatus" NOT NULL DEFAULT 'pending_review',
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_by" TEXT,
    "approved_at" TIMESTAMP(3),
    "hidden_by" TEXT,
    "hidden_at" TIMESTAMP(3),
    "deleted_by" TEXT,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "testimonies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "category_key" TEXT NOT NULL,
    "description" TEXT,
    "cover_image_url" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "status" "EventCategoryStatus" NOT NULL DEFAULT 'active',
    "client_visible" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "event_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "packages" (
    "id" TEXT NOT NULL,
    "event_category_id" TEXT NOT NULL,
    "package_name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'PHP',
    "pax_included" INTEGER NOT NULL DEFAULT 0,
    "excess_pax_fee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reservation_fee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "down_payment_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "full_payment_amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "check_in_time" TEXT,
    "check_out_time" TEXT,
    "package_image_url" TEXT,
    "contract_item_description" TEXT,
    "contract_inclusion_description" TEXT,
    "status" "PackageStatus" NOT NULL DEFAULT 'active',
    "client_visible" BOOLEAN NOT NULL DEFAULT true,
    "current_version" INTEGER NOT NULL DEFAULT 1,
    "internal_notes" TEXT,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_inclusions" (
    "id" TEXT NOT NULL,
    "package_id" TEXT NOT NULL,
    "inclusion_name" TEXT NOT NULL,
    "description" TEXT,
    "is_free" BOOLEAN NOT NULL DEFAULT true,
    "is_optional" BOOLEAN NOT NULL DEFAULT false,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "package_inclusions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "package_versions" (
    "id" TEXT NOT NULL,
    "package_id" TEXT NOT NULL,
    "version_number" INTEGER NOT NULL,
    "snapshot_data" JSONB NOT NULL,
    "change_summary" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "package_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_categories" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "status" "SupportCategoryStatus" NOT NULL DEFAULT 'active',
    "client_visible" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "support_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_faq_entries" (
    "id" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "category_id" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "related_module" "SupportRelatedModule" NOT NULL DEFAULT 'general',
    "status" "SupportFaqStatus" NOT NULL DEFAULT 'draft',
    "client_visible" BOOLEAN NOT NULL DEFAULT false,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "internal_notes" TEXT,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "current_draft_version_id" TEXT,
    "current_published_version_id" TEXT,

    CONSTRAINT "support_faq_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_faq_versions" (
    "id" TEXT NOT NULL,
    "faq_entry_id" TEXT NOT NULL,
    "old_question" TEXT,
    "old_answer" TEXT,
    "new_question" TEXT,
    "new_answer" TEXT,
    "change_summary" TEXT,
    "changed_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "version_number" INTEGER,
    "question" TEXT,
    "answer" TEXT,
    "category_id" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "related_module" "SupportRelatedModule",
    "client_visible" BOOLEAN,
    "priority" INTEGER,
    "internal_notes" TEXT,
    "publication_status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "publish_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "published_by" TEXT,

    CONSTRAINT "support_faq_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "user_id" TEXT,
    "user_name" TEXT NOT NULL,
    "user_role" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "module" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "AuditStatus" NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "previous_values" JSONB,
    "new_values" JSONB,
    "metadata" JSONB,
    "source" VARCHAR(80),

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "id" TEXT NOT NULL,
    "settings" JSONB NOT NULL,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "email_logs" (
    "id" TEXT NOT NULL,
    "recipient_email" TEXT NOT NULL,
    "recipient_name" TEXT,
    "email_type" "EmailType" NOT NULL,
    "related_module" "RelatedModule",
    "related_record_id" TEXT,
    "subject" TEXT NOT NULL,
    "trigger_source" "TriggerSource" NOT NULL,
    "workflow_name" TEXT,
    "workflow_execution_id" TEXT,
    "provider_message_id" TEXT,
    "status" "EmailStatus" NOT NULL DEFAULT 'QUEUED',
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "last_attempt_at" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "delivered_at" TIMESTAMP(3),
    "failed_at" TIMESTAMP(3),
    "error_message" TEXT,
    "failure_reason" TEXT,
    "email_preview" TEXT,
    "payload_summary" JSONB,
    "resent_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL DEFAULT 'SYSTEM',
    "priority" "NotificationPriority" NOT NULL DEFAULT 'MEDIUM',
    "related_module" TEXT,
    "related_record_id" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "created_for" TEXT,
    "created_by" TEXT,
    "source" VARCHAR(80),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "n8n_workflow_logs" (
    "id" TEXT NOT NULL,
    "workflow_name" TEXT NOT NULL,
    "workflow_execution_id" TEXT,
    "related_module" TEXT,
    "related_record_id" TEXT,
    "trigger_source" TEXT,
    "request_payload" JSONB,
    "response_payload" JSONB,
    "status" "N8nWorkflowStatus" NOT NULL DEFAULT 'PROCESSING',
    "error_message" TEXT,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "n8n_workflow_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gallery_collections" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "event_category_id" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "gallery_collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_items" (
    "id" TEXT NOT NULL,
    "type" "ContentType" NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "collection_id" TEXT,
    "event_category_id" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "content_versions" (
    "id" TEXT NOT NULL,
    "content_item_id" TEXT NOT NULL,
    "version_number" INTEGER NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "payload" JSONB NOT NULL,
    "change_summary" TEXT,
    "internal_notes" TEXT,
    "publish_at" TIMESTAMP(3),
    "published_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "approved_at" TIMESTAMP(3),
    "approved_by" TEXT,
    "published_by" TEXT,
    "archived_at" TIMESTAMP(3),
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "content_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_assets" (
    "id" TEXT NOT NULL,
    "provider" VARCHAR(40) NOT NULL DEFAULT 'supabase',
    "bucket" VARCHAR(120) NOT NULL,
    "object_path" TEXT NOT NULL,
    "checksum" VARCHAR(64) NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL,
    "original_filename" VARCHAR(255) NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "status" "MediaAssetStatus" NOT NULL DEFAULT 'DRAFT',
    "public_url" TEXT,
    "trash_eligible_at" TIMESTAMP(3),
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "command_center_jobs" (
    "id" TEXT NOT NULL,
    "type" "CommandCenterJobType" NOT NULL,
    "resource_type" VARCHAR(80) NOT NULL,
    "resource_id" TEXT NOT NULL,
    "status" "CommandCenterJobStatus" NOT NULL DEFAULT 'QUEUED',
    "scheduled_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lease_owner" VARCHAR(120),
    "lease_expires_at" TIMESTAMP(3),
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "max_attempts" INTEGER NOT NULL DEFAULT 5,
    "idempotency_key" VARCHAR(160) NOT NULL,
    "payload" JSONB,
    "result" JSONB,
    "safe_error" TEXT,
    "completed_at" TIMESTAMP(3),
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "command_center_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "zion_admin_bookings_reference_key" ON "zion_admin_bookings"("reference");

-- CreateIndex
CREATE INDEX "zion_admin_bookings_startsAt_reservation_idx" ON "zion_admin_bookings"("startsAt", "reservation");

-- CreateIndex
CREATE INDEX "zion_admin_bookings_approval_createdAt_idx" ON "zion_admin_bookings"("approval", "createdAt");

-- CreateIndex
CREATE INDEX "zion_admin_bookings_email_idx" ON "zion_admin_bookings"("email");

-- CreateIndex
CREATE UNIQUE INDEX "zion_admin_cash_payments_receiptNumber_key" ON "zion_admin_cash_payments"("receiptNumber");

-- CreateIndex
CREATE INDEX "zion_admin_cash_payments_bookingId_receivedAt_idx" ON "zion_admin_cash_payments"("bookingId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "zion_admin_contracts_bookingId_version_key" ON "zion_admin_contracts"("bookingId", "version");

-- CreateIndex
CREATE INDEX "zion_admin_outbox_status_nextAttemptAt_idx" ON "zion_admin_outbox"("status", "nextAttemptAt");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "account_tokens_user_id_idx" ON "account_tokens"("user_id");

-- CreateIndex
CREATE INDEX "account_tokens_token_hash_idx" ON "account_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "account_tokens_token_type_idx" ON "account_tokens"("token_type");

-- CreateIndex
CREATE INDEX "account_tokens_expires_at_idx" ON "account_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "account_tokens_used_at_idx" ON "account_tokens"("used_at");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_session_token_hash_key" ON "sessions"("session_token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_access_scope_idx" ON "sessions"("access_scope");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE INDEX "sessions_revoked_at_idx" ON "sessions"("revoked_at");

-- CreateIndex
CREATE INDEX "password_history_user_id_created_at_idx" ON "password_history"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "Task_listId_idx" ON "Task"("listId");

-- CreateIndex
CREATE UNIQUE INDEX "inquiries_inquiry_reference_key" ON "inquiries"("inquiry_reference");

-- CreateIndex
CREATE INDEX "inquiries_submitted_at_idx" ON "inquiries"("submitted_at");

-- CreateIndex
CREATE INDEX "inquiries_status_idx" ON "inquiries"("status");

-- CreateIndex
CREATE INDEX "inquiries_priority_idx" ON "inquiries"("priority");

-- CreateIndex
CREATE INDEX "inquiries_assigned_to_idx" ON "inquiries"("assigned_to");

-- CreateIndex
CREATE INDEX "inquiries_event_interest_idx" ON "inquiries"("event_interest");

-- CreateIndex
CREATE INDEX "inquiries_requested_event_date_idx" ON "inquiries"("requested_event_date");

-- CreateIndex
CREATE INDEX "inquiries_preferred_contact_time_idx" ON "inquiries"("preferred_contact_time");

-- CreateIndex
CREATE INDEX "inquiries_status_priority_submitted_at_idx" ON "inquiries"("status", "priority", "submitted_at");

-- CreateIndex
CREATE INDEX "inquiry_notes_inquiry_id_idx" ON "inquiry_notes"("inquiry_id");

-- CreateIndex
CREATE INDEX "inquiry_notes_created_at_idx" ON "inquiry_notes"("created_at");

-- CreateIndex
CREATE INDEX "inquiry_activity_inquiry_id_idx" ON "inquiry_activity"("inquiry_id");

-- CreateIndex
CREATE INDEX "inquiry_activity_created_at_idx" ON "inquiry_activity"("created_at");

-- CreateIndex
CREATE INDEX "testimonies_status_idx" ON "testimonies"("status");

-- CreateIndex
CREATE INDEX "testimonies_is_public_idx" ON "testimonies"("is_public");

-- CreateIndex
CREATE INDEX "testimonies_is_featured_idx" ON "testimonies"("is_featured");

-- CreateIndex
CREATE INDEX "testimonies_submitted_at_idx" ON "testimonies"("submitted_at");

-- CreateIndex
CREATE INDEX "testimonies_event_date_idx" ON "testimonies"("event_date");

-- CreateIndex
CREATE INDEX "testimonies_event_type_idx" ON "testimonies"("event_type");

-- CreateIndex
CREATE INDEX "testimonies_overall_rating_idx" ON "testimonies"("overall_rating");

-- CreateIndex
CREATE INDEX "testimonies_status_is_public_submitted_at_idx" ON "testimonies"("status", "is_public", "submitted_at");

-- CreateIndex
CREATE UNIQUE INDEX "event_categories_slug_key" ON "event_categories"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "event_categories_category_key_key" ON "event_categories"("category_key");

-- CreateIndex
CREATE INDEX "event_categories_status_idx" ON "event_categories"("status");

-- CreateIndex
CREATE INDEX "event_categories_client_visible_idx" ON "event_categories"("client_visible");

-- CreateIndex
CREATE INDEX "event_categories_display_order_idx" ON "event_categories"("display_order");

-- CreateIndex
CREATE INDEX "event_categories_status_client_visible_idx" ON "event_categories"("status", "client_visible");

-- CreateIndex
CREATE INDEX "packages_event_category_id_idx" ON "packages"("event_category_id");

-- CreateIndex
CREATE INDEX "packages_status_idx" ON "packages"("status");

-- CreateIndex
CREATE INDEX "packages_client_visible_idx" ON "packages"("client_visible");

-- CreateIndex
CREATE INDEX "packages_status_client_visible_idx" ON "packages"("status", "client_visible");

-- CreateIndex
CREATE INDEX "packages_updated_at_idx" ON "packages"("updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "packages_event_category_id_slug_key" ON "packages"("event_category_id", "slug");

-- CreateIndex
CREATE INDEX "package_inclusions_package_id_idx" ON "package_inclusions"("package_id");

-- CreateIndex
CREATE INDEX "package_inclusions_display_order_idx" ON "package_inclusions"("display_order");

-- CreateIndex
CREATE INDEX "package_versions_package_id_idx" ON "package_versions"("package_id");

-- CreateIndex
CREATE INDEX "package_versions_created_at_idx" ON "package_versions"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "package_versions_package_id_version_number_key" ON "package_versions"("package_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "support_categories_slug_key" ON "support_categories"("slug");

-- CreateIndex
CREATE INDEX "support_categories_status_idx" ON "support_categories"("status");

-- CreateIndex
CREATE INDEX "support_categories_client_visible_idx" ON "support_categories"("client_visible");

-- CreateIndex
CREATE INDEX "support_categories_display_order_idx" ON "support_categories"("display_order");

-- CreateIndex
CREATE INDEX "support_categories_status_client_visible_idx" ON "support_categories"("status", "client_visible");

-- CreateIndex
CREATE UNIQUE INDEX "support_faq_entries_current_draft_version_id_key" ON "support_faq_entries"("current_draft_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "support_faq_entries_current_published_version_id_key" ON "support_faq_entries"("current_published_version_id");

-- CreateIndex
CREATE INDEX "support_faq_entries_category_id_idx" ON "support_faq_entries"("category_id");

-- CreateIndex
CREATE INDEX "support_faq_entries_status_idx" ON "support_faq_entries"("status");

-- CreateIndex
CREATE INDEX "support_faq_entries_client_visible_idx" ON "support_faq_entries"("client_visible");

-- CreateIndex
CREATE INDEX "support_faq_entries_related_module_idx" ON "support_faq_entries"("related_module");

-- CreateIndex
CREATE INDEX "support_faq_entries_priority_idx" ON "support_faq_entries"("priority");

-- CreateIndex
CREATE INDEX "support_faq_entries_updated_at_idx" ON "support_faq_entries"("updated_at");

-- CreateIndex
CREATE INDEX "support_faq_entries_status_client_visible_idx" ON "support_faq_entries"("status", "client_visible");

-- CreateIndex
CREATE INDEX "support_faq_versions_faq_entry_id_idx" ON "support_faq_versions"("faq_entry_id");

-- CreateIndex
CREATE INDEX "support_faq_versions_publication_status_publish_at_idx" ON "support_faq_versions"("publication_status", "publish_at");

-- CreateIndex
CREATE INDEX "support_faq_versions_created_at_idx" ON "support_faq_versions"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "support_faq_versions_faq_entry_id_version_number_key" ON "support_faq_versions"("faq_entry_id", "version_number");

-- CreateIndex
CREATE INDEX "audit_logs_timestamp_idx" ON "audit_logs"("timestamp");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_module_idx" ON "audit_logs"("module");

-- CreateIndex
CREATE INDEX "audit_logs_status_idx" ON "audit_logs"("status");

-- CreateIndex
CREATE INDEX "audit_logs_timestamp_action_idx" ON "audit_logs"("timestamp", "action");

-- CreateIndex
CREATE INDEX "audit_logs_timestamp_user_id_idx" ON "audit_logs"("timestamp", "user_id");

-- CreateIndex
CREATE INDEX "email_logs_created_at_idx" ON "email_logs"("created_at");

-- CreateIndex
CREATE INDEX "email_logs_recipient_email_idx" ON "email_logs"("recipient_email");

-- CreateIndex
CREATE INDEX "email_logs_email_type_idx" ON "email_logs"("email_type");

-- CreateIndex
CREATE INDEX "email_logs_status_idx" ON "email_logs"("status");

-- CreateIndex
CREATE INDEX "email_logs_trigger_source_idx" ON "email_logs"("trigger_source");

-- CreateIndex
CREATE INDEX "email_logs_related_module_related_record_id_idx" ON "email_logs"("related_module", "related_record_id");

-- CreateIndex
CREATE INDEX "email_logs_created_at_status_idx" ON "email_logs"("created_at", "status");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- CreateIndex
CREATE INDEX "notifications_is_read_idx" ON "notifications"("is_read");

-- CreateIndex
CREATE INDEX "notifications_type_idx" ON "notifications"("type");

-- CreateIndex
CREATE INDEX "notifications_priority_idx" ON "notifications"("priority");

-- CreateIndex
CREATE INDEX "notifications_created_for_idx" ON "notifications"("created_for");

-- CreateIndex
CREATE INDEX "notifications_related_module_related_record_id_idx" ON "notifications"("related_module", "related_record_id");

-- CreateIndex
CREATE INDEX "n8n_workflow_logs_created_at_idx" ON "n8n_workflow_logs"("created_at");

-- CreateIndex
CREATE INDEX "n8n_workflow_logs_status_idx" ON "n8n_workflow_logs"("status");

-- CreateIndex
CREATE INDEX "n8n_workflow_logs_workflow_name_idx" ON "n8n_workflow_logs"("workflow_name");

-- CreateIndex
CREATE INDEX "n8n_workflow_logs_workflow_execution_id_idx" ON "n8n_workflow_logs"("workflow_execution_id");

-- CreateIndex
CREATE INDEX "n8n_workflow_logs_related_module_related_record_id_idx" ON "n8n_workflow_logs"("related_module", "related_record_id");

-- CreateIndex
CREATE INDEX "n8n_workflow_logs_created_at_status_idx" ON "n8n_workflow_logs"("created_at", "status");

-- CreateIndex
CREATE UNIQUE INDEX "gallery_collections_slug_key" ON "gallery_collections"("slug");

-- CreateIndex
CREATE INDEX "gallery_collections_display_order_idx" ON "gallery_collections"("display_order");

-- CreateIndex
CREATE INDEX "gallery_collections_event_category_id_idx" ON "gallery_collections"("event_category_id");

-- CreateIndex
CREATE INDEX "content_items_type_display_order_idx" ON "content_items"("type", "display_order");

-- CreateIndex
CREATE INDEX "content_items_collection_id_idx" ON "content_items"("collection_id");

-- CreateIndex
CREATE INDEX "content_items_event_category_id_idx" ON "content_items"("event_category_id");

-- CreateIndex
CREATE UNIQUE INDEX "content_items_type_slug_key" ON "content_items"("type", "slug");

-- CreateIndex
CREATE INDEX "content_versions_status_publish_at_idx" ON "content_versions"("status", "publish_at");

-- CreateIndex
CREATE INDEX "content_versions_status_expires_at_idx" ON "content_versions"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "content_versions_content_item_id_version_number_key" ON "content_versions"("content_item_id", "version_number");

-- CreateIndex
CREATE INDEX "media_assets_checksum_idx" ON "media_assets"("checksum");

-- CreateIndex
CREATE INDEX "media_assets_status_trash_eligible_at_idx" ON "media_assets"("status", "trash_eligible_at");

-- CreateIndex
CREATE UNIQUE INDEX "media_assets_bucket_object_path_key" ON "media_assets"("bucket", "object_path");

-- CreateIndex
CREATE UNIQUE INDEX "command_center_jobs_idempotency_key_key" ON "command_center_jobs"("idempotency_key");

-- CreateIndex
CREATE INDEX "command_center_jobs_status_scheduled_at_idx" ON "command_center_jobs"("status", "scheduled_at");

-- CreateIndex
CREATE INDEX "command_center_jobs_lease_expires_at_idx" ON "command_center_jobs"("lease_expires_at");

-- CreateIndex
CREATE INDEX "command_center_jobs_resource_type_resource_id_idx" ON "command_center_jobs"("resource_type", "resource_id");

-- AddForeignKey
ALTER TABLE "zion_admin_cash_payments" ADD CONSTRAINT "zion_admin_cash_payments_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "zion_admin_bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zion_admin_contracts" ADD CONSTRAINT "zion_admin_contracts_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "zion_admin_bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_tokens" ADD CONSTRAINT "account_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_history" ADD CONSTRAINT "password_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_listId_fkey" FOREIGN KEY ("listId") REFERENCES "TaskList"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_notes" ADD CONSTRAINT "inquiry_notes_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inquiry_activity" ADD CONSTRAINT "inquiry_activity_inquiry_id_fkey" FOREIGN KEY ("inquiry_id") REFERENCES "inquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "packages" ADD CONSTRAINT "packages_event_category_id_fkey" FOREIGN KEY ("event_category_id") REFERENCES "event_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_inclusions" ADD CONSTRAINT "package_inclusions_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "package_versions" ADD CONSTRAINT "package_versions_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "packages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_faq_entries" ADD CONSTRAINT "support_faq_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "support_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_faq_entries" ADD CONSTRAINT "support_faq_entries_current_draft_version_id_fkey" FOREIGN KEY ("current_draft_version_id") REFERENCES "support_faq_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_faq_entries" ADD CONSTRAINT "support_faq_entries_current_published_version_id_fkey" FOREIGN KEY ("current_published_version_id") REFERENCES "support_faq_versions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "support_faq_versions" ADD CONSTRAINT "support_faq_versions_faq_entry_id_fkey" FOREIGN KEY ("faq_entry_id") REFERENCES "support_faq_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_items" ADD CONSTRAINT "content_items_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "gallery_collections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "content_versions" ADD CONSTRAINT "content_versions_content_item_id_fkey" FOREIGN KEY ("content_item_id") REFERENCES "content_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- Admin-only data must never be readable through Supabase's public Data API.
ALTER TABLE zion_admin_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE zion_admin_cash_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE zion_admin_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE zion_admin_policy ENABLE ROW LEVEL SECURITY;
ALTER TABLE zion_admin_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE zion_admin_rate_limits ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE role_name TEXT;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON zion_admin_bookings, zion_admin_cash_payments, zion_admin_contracts, zion_admin_policy, zion_admin_outbox, zion_admin_rate_limits FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
ALTER TABLE zion_admin_bookings ADD CONSTRAINT admin_booking_amounts CHECK ("totalCents" > 0 AND "depositCents" >= 0 AND "depositCents" <= "totalCents" AND guests > 0 AND "endsAt" > "startsAt");
ALTER TABLE zion_admin_bookings ADD CONSTRAINT admin_booking_states CHECK (approval IN ('PENDING','APPROVED','REJECTED') AND reservation IN ('REQUESTED','CONFIRMED','CANCELLED','COMPLETED') AND verification IN ('UNREVIEWED','VERIFIED','FLAGGED') AND "paymentRule" IN ('DEPOSIT_REQUIRED','FULL_PAYMENT_REQUIRED','NO_PAYMENT_REQUIRED'));
ALTER TABLE zion_admin_cash_payments ADD CONSTRAINT admin_positive_cash CHECK ("amountCents" > 0);
ALTER TABLE zion_admin_contracts ADD CONSTRAINT admin_contract_states CHECK (status IN ('DRAFT','ISSUED','SIGNED'));


-- Additive, independent developer control plane. Apply with developer:setup.

CREATE TABLE IF NOT EXISTS zion_developer_accounts (
  id text PRIMARY KEY,
  email varchar(254) NOT NULL UNIQUE,
  name varchar(100) NOT NULL,
  password_hash text NOT NULL,
  totp_secret text NOT NULL,
  last_totp_step bigint NOT NULL DEFAULT -1,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS zion_developer_sessions (
  id text PRIMARY KEY,
  developer_id text NOT NULL REFERENCES zion_developer_accounts(id),
  token_hash text NOT NULL UNIQUE,
  csrf_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zion_developer_session_owner ON zion_developer_sessions(developer_id);
CREATE TABLE IF NOT EXISTS zion_developer_rate_limits (
  key text PRIMARY KEY,
  attempts integer NOT NULL,
  window_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS zion_developer_audit (
  id text PRIMARY KEY,
  actor text NOT NULL,
  action varchar(60) NOT NULL,
  target varchar(180) NOT NULL,
  result varchar(20) NOT NULL CHECK (result IN ('success','denied','pending','failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zion_developer_audit_time ON zion_developer_audit(created_at DESC);
CREATE TABLE IF NOT EXISTS zion_developer_documents (
  id text PRIMARY KEY,
  kind varchar(20) NOT NULL DEFAULT 'knowledge' CHECK (kind IN ('knowledge','template')),
  title varchar(160) NOT NULL,
  content text NOT NULL CHECK (length(content) <= 30000),
  source varchar(500) NOT NULL DEFAULT '',
  revision integer NOT NULL DEFAULT 1,
  published_revision integer,
  archived boolean NOT NULL DEFAULT false,
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS zion_developer_document_revisions (
  document_id text NOT NULL REFERENCES zion_developer_documents(id),
  revision integer NOT NULL,
  title varchar(160) NOT NULL,
  content text NOT NULL,
  source varchar(500) NOT NULL,
  actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, revision)
);
CREATE TABLE IF NOT EXISTS zion_developer_configuration (
  id text PRIMARY KEY CHECK (id = 'orchestration'),
  revision integer NOT NULL DEFAULT 1,
  value jsonb NOT NULL,
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS zion_developer_review (
  id text PRIMARY KEY,
  fingerprint text NOT NULL UNIQUE,
  question varchar(500) NOT NULL,
  occurrences integer NOT NULL DEFAULT 1,
  resolved boolean NOT NULL DEFAULT false,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '30 days',
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Supabase/PostgREST and other non-owner roles must not expose this control plane.
-- Runtime access requires the table owner or an explicitly privileged server role.
DO $$
DECLARE developer_table text; public_role text;
BEGIN
  FOREACH developer_table IN ARRAY ARRAY[
    'zion_developer_accounts','zion_developer_sessions','zion_developer_rate_limits',
    'zion_developer_audit','zion_developer_documents','zion_developer_document_revisions',
    'zion_developer_configuration','zion_developer_review'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', developer_table);
    EXECUTE format('REVOKE ALL ON TABLE %I FROM PUBLIC', developer_table);
    FOREACH public_role IN ARRAY ARRAY['anon','authenticated'] LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = public_role) THEN
        EXECUTE format('REVOKE ALL ON TABLE %I FROM %I', developer_table, public_role);
      END IF;
    END LOOP;
  END LOOP;
END $$;


-- Additive anonymous receptionist memory. No account, staff booking or payment authority.

CREATE TABLE IF NOT EXISTS zion_receptionist_conversations (
  id uuid PRIMARY KEY,
  token_hash varchar(64) NOT NULL UNIQUE,
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  processing_turn_id uuid,
  processing_token uuid,
  processing_until timestamptz,
  processing_fingerprint varchar(64),
  encrypted_pending text,
  encrypted_state text NOT NULL CHECK (length(encrypted_state) <= 160000),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zion_receptionist_expiry ON zion_receptionist_conversations(expires_at);
CREATE TABLE IF NOT EXISTS zion_receptionist_requests (
  request_id varchar(150) PRIMARY KEY,
  conversation_id uuid NOT NULL REFERENCES zion_receptionist_conversations(id) ON DELETE CASCADE,
  state_revision integer NOT NULL,
  fingerprint varchar(64) NOT NULL,
  status varchar(20) NOT NULL CHECK (status IN ('prepared','processing','completed','failed')),
  lease_until timestamptz NOT NULL,
  lease_token varchar(64) NOT NULL DEFAULT '',
  encrypted_request text NOT NULL,
  encrypted_result text,
  retry_at timestamptz,
  attempts integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zion_receptionist_request_owner ON zion_receptionist_requests(conversation_id);
ALTER TABLE zion_receptionist_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE zion_receptionist_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON zion_receptionist_conversations, zion_receptionist_requests FROM PUBLIC;
DO $$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON zion_receptionist_conversations, zion_receptionist_requests FROM %I', role_name);
    END IF;
  END LOOP;
END $$;


DO $$ DECLARE tbl record; role_name text; BEGIN FOR tbl IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl.tablename); EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', tbl.tablename); FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', tbl.tablename, role_name); END IF; END LOOP; END LOOP; END $$;

COMMIT;
