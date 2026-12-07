import { z } from "zod";
import { CONTENT_TYPES } from "./content";

/**
 * Every `audit_log.action` the app writes. The strings are stored, so a value
 * here never changes: add a new one instead.
 */
export const AUDIT_ACTIONS = [
  // Phase 2
  "content.publish",
  "content.unpublish",
  "content.edit",
  "approval.grant",
  "approval.withdraw",
  "settings.update",
  // Phase 3
  "team.invite",
  "team.role_change",
  "team.disable",
  "team.enable",
  "role.create",
  "role.update",
  "client.disable",
  "client.enable",
  "account.disable",
  "email_template.update",
  // Phase 4
  "consultation.status",
  "consultation.assign",
  "consultation.reply",
  "meeting.create",
  "meeting.update",
  "record.delete",
  "document.create",
  "document.update",
  "document_request.recommend",
  "document_request.grant",
  "document_request.contact_first",
  "document_request.revoke",
  "document.view",
  "document.download",
  // Phase 5
  "course.create",
  "course.update",
  "newsletter.export",
  // Phase 8: the photo library (§6.27)
  "library.upload",
  "library.move",
  "library.use",
] as const;

export const auditActionSchema = z.enum(AUDIT_ACTIONS);

export type AuditAction = z.infer<typeof auditActionSchema>;

/**
 * Every `audit_log.entity` the app writes: the table the action touched. Team,
 * client and account actions are on `profiles`. `record.delete` uses the
 * deleted row's table (a content type, `documents`, `courses` or
 * `consultations`).
 */
export const AUDIT_ENTITIES = [
  ...CONTENT_TYPES,
  "site_settings",
  "profiles",
  "roles",
  "email_templates",
  // Phase 4
  "consultations",
  "meetings",
  "documents",
  "document_requests",
  "courses",
  // Phase 5
  "newsletter_subscribers",
  "custom_training_requests",
  // Phase 8
  "library_photos",
] as const;

export const auditEntitySchema = z.enum(AUDIT_ENTITIES);

export type AuditEntity = z.infer<typeof auditEntitySchema>;
