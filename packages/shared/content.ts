import { z } from "zod";
import { contentStatusSchema, LOCALES, orgTypeSchema } from "./enums";
import {
  hasAnyField,
  httpsUrlSchema,
  longTextSchema,
  shortTextSchema,
  utcDatetimeSchema,
  uuidSchema,
} from "./fields";
import {
  homeSectionContentSchemas,
  type HomeSectionKey,
} from "./home-sections";
import { isAvailableIn, isFilled, localizedField } from "./publishing";

/** Kept here too: `packages/db` tests import the keys from this file. */
export {
  HOME_SECTION_KEYS,
  homeSectionKeySchema,
  type HomeSectionKey,
} from "./home-sections";

/**
 * The `:type` of `/api/admin/content/:type`. `site_settings` and `courses` have
 * their own routes and permissions, so they're not here. `project_images` and
 * `project_services` nest in `projects`.
 */
export const CONTENT_TYPES = [
  "home_sections",
  "home_stats",
  "pages",
  "timeline_items",
  "expertise_areas",
  "services",
  "projects",
  "faqs",
  "partners",
  "testimonials",
  "posts",
  "resources",
  "media_items",
] as const;

export const contentTypeSchema = z.enum(CONTENT_TYPES);

export type ContentType = z.infer<typeof contentTypeSchema>;

/** `pages` keeps about, privacy and terms. The 13 home sections are hidden, never deleted. */
export const UNDELETABLE_CONTENT_TYPES = ["home_sections", "pages"] as const;

/** The `:type` of `DELETE /api/admin/:type/:id`. */
export const ADMIN_DELETE_TYPES = [
  "home_stats",
  "timeline_items",
  "expertise_areas",
  "services",
  "projects",
  "faqs",
  "partners",
  "testimonials",
  "posts",
  "resources",
  "media_items",
  "documents",
  "courses",
  "consultations",
  "library_photos",
] as const;

export const adminDeleteTypeSchema = z.enum(ADMIN_DELETE_TYPES);

export type AdminDeleteType = z.infer<typeof adminDeleteTypeSchema>;

export const PAGE_KEYS = ["about", "privacy", "terms"] as const;

export const pageKeySchema = z.enum(PAGE_KEYS);

export type PageKey = z.infer<typeof pageKeySchema>;

export const TIMELINE_KINDS = ["career", "qualification"] as const;

export const timelineKindSchema = z.enum(TIMELINE_KINDS);

export type TimelineKind = z.infer<typeof timelineKindSchema>;

export const FAQ_CATEGORIES = [
  "consultations",
  "training",
  "documents",
  "account",
] as const;

export const faqCategorySchema = z.enum(FAQ_CATEGORIES);

export type FaqCategory = z.infer<typeof faqCategorySchema>;

export const MEDIA_CATEGORIES = ["media", "events", "conferences"] as const;

export const mediaCategorySchema = z.enum(MEDIA_CATEGORIES);

export type MediaCategory = z.infer<typeof mediaCategorySchema>;

export const RESOURCE_KINDS = ["guide", "template", "working_paper"] as const;

export const resourceKindSchema = z.enum(RESOURCE_KINDS);

export type ResourceKind = z.infer<typeof resourceKindSchema>;

export const RESOURCE_ACCESS_MODES = ["direct", "email"] as const;

export const resourceAccessSchema = z.enum(RESOURCE_ACCESS_MODES);

export type ResourceAccess = z.infer<typeof resourceAccessSchema>;

/** A Tiptap document. It's stored as JSON and never as HTML (§9). */
export const tiptapDocSchema = z.looseObject({
  type: z.literal("doc"),
  content: z.array(z.json()).optional(),
});

export type TiptapDoc = z.infer<typeof tiptapDocSchema>;

const slugSchema = z
  .string()
  .regex(/^[\p{L}\p{N}]+(-[\p{L}\p{N}]+)*$/u)
  .max(200);

const uploadKeySchema = z.string().min(1);
const positionSchema = z.int().nonnegative();

/**
 * Optional `<name>Ar` and `<name>En` fields. A row is available in a language
 * when that language's required fields are filled (§7): see `isAvailableIn`.
 */
function localized<Name extends string, Schema extends z.ZodType>(
  name: Name,
  schema: Schema,
) {
  return {
    [`${name}Ar`]: schema.optional(),
    [`${name}En`]: schema.optional(),
  } as Record<`${Name}Ar` | `${Name}En`, z.ZodOptional<Schema>>;
}

const shared = { status: contentStatusSchema };

/** The photo of the About page and of an expertise area (§6.3, §6.4). */
export const MAX_IMAGE_ALT_LENGTH = 300;
export const MAX_IMAGE_CAPTION_LENGTH = 200;

/**
 * One photo in the public `media` bucket, with its alt text and caption per
 * language. Alt is required in every language a published row is available
 * in: see `missingImageAlt`.
 */
const photoFields = {
  imageKey: uploadKeySchema.optional(),
  ...localized(
    "imageAlt",
    z.string().trim().min(1).max(MAX_IMAGE_ALT_LENGTH),
  ),
  ...localized(
    "imageCaption",
    z.string().trim().min(1).max(MAX_IMAGE_CAPTION_LENGTH),
  ),
};

/** Content types with a photo (`photoFields`). */
export const PHOTO_CONTENT_TYPES = ["pages", "expertise_areas"] as const;

/**
 * The `imageAlt<Lang>` fields a published row with a photo still needs: one
 * for each language the row is available in. Empty when the row is a draft,
 * has no photo, or has every alt it needs. `row` is in the API shape.
 */
export function missingImageAlt(
  type: (typeof PHOTO_CONTENT_TYPES)[number],
  row: object,
): string[] {
  const fields = row as Record<string, unknown>;
  if (fields.status !== "published" || !isFilled(fields.imageKey)) return [];
  return LOCALES.filter((locale) => isAvailableIn(type, row, locale))
    .map((locale) => localizedField("imageAlt", locale))
    .filter((name) => !isFilled(fields[name]));
}

/** The message of the issue `missingImageAlt` adds, so a form can say "required". */
export const IMAGE_ALT_REQUIRED = "image_alt_required";

/** Adds an issue on each missing `imageAlt<Lang>`, so a form can mark the field. */
const requireImageAlt =
  (type: (typeof PHOTO_CONTENT_TYPES)[number]) =>
  (row: object, ctx: z.core.$RefinementCtx) => {
    for (const name of missingImageAlt(type, row)) {
      ctx.addIssue({ code: "custom", path: [name], message: IMAGE_ALT_REQUIRED });
    }
  };

const homeStatBody = z.strictObject({
  ...shared,
  ...localized("label", shortTextSchema),
  value: shortTextSchema.optional(),
  position: positionSchema.optional(),
});

const pageBody = z.strictObject({
  ...shared,
  key: pageKeySchema,
  ...localized("title", shortTextSchema),
  ...localized("body", tiptapDocSchema),
  ...photoFields,
});

const timelineItemBody = z.strictObject({
  ...shared,
  kind: timelineKindSchema,
  ...localized("title", shortTextSchema),
  ...localized("description", longTextSchema),
  period: shortTextSchema.optional(),
  position: positionSchema.optional(),
});

const expertiseAreaBody = z.strictObject({
  ...shared,
  slug: slugSchema,
  ...localized("title", shortTextSchema),
  ...localized("summary", longTextSchema),
  ...localized("body", tiptapDocSchema),
  ...photoFields,
  position: positionSchema.optional(),
});

const serviceBody = z.strictObject({
  ...shared,
  slug: slugSchema,
  expertiseId: uuidSchema.optional(),
  ...localized("title", shortTextSchema),
  ...localized("summary", longTextSchema),
  ...localized("audience", longTextSchema),
  ...localized("deliverables", longTextSchema),
  ...localized("stages", longTextSchema),
  isFeatured: z.boolean().optional(),
  position: positionSchema.optional(),
});

const projectImageSchema = z.strictObject({
  key: uploadKeySchema,
  ...localized("alt", shortTextSchema),
  position: positionSchema.optional(),
});

const projectBody = z.strictObject({
  ...shared,
  slug: slugSchema,
  expertiseId: uuidSchema.optional(),
  orgType: orgTypeSchema.optional(),
  ...localized("title", shortTextSchema),
  ...localized("orgName", shortTextSchema),
  ...localized("orgLabel", shortTextSchema),
  hideOrgName: z.boolean().optional(),
  ...localized("goal", longTextSchema),
  ...localized("role", longTextSchema),
  ...localized("duration", shortTextSchema),
  ...localized("activities", longTextSchema),
  ...localized("results", longTextSchema),
  ...localized("keyResult", shortTextSchema),
  isFeatured: z.boolean().optional(),
  images: z.array(projectImageSchema).optional(),
  serviceIds: z.array(uuidSchema).optional(),
});

const faqBody = z.strictObject({
  ...shared,
  category: faqCategorySchema,
  serviceId: uuidSchema.optional(),
  ...localized("question", shortTextSchema),
  ...localized("answer", longTextSchema),
  position: positionSchema.optional(),
});

/**
 * The route must refuse `status: "published"` unless `canPublish` passes:
 * `consent_confirmed` and `admin_approved` are both true (§6.11).
 * `admin_approved` and `approved_by` are set only by the approve routes.
 */
const partnerBody = z.strictObject({
  ...shared,
  ...localized("name", shortTextSchema),
  logoKey: uploadKeySchema.optional(),
  consentConfirmed: z.boolean().optional(),
  position: positionSchema.optional(),
});

/**
 * The route must refuse `status: "published"` unless `canPublish` passes:
 * `consent_confirmed` and `admin_approved` are both true (§6.11).
 * `admin_approved` and `approved_by` are set only by the approve routes.
 */
const testimonialBody = z.strictObject({
  ...shared,
  ...localized("quote", longTextSchema),
  ...localized("author", shortTextSchema),
  partnerId: uuidSchema.optional(),
  letterKey: uploadKeySchema.optional(),
  consentConfirmed: z.boolean().optional(),
  position: positionSchema.optional(),
});

/** A post may have one language. Publishing in a language needs that language's slug. */
const postBody = z.strictObject({
  ...shared,
  ...localized("slug", slugSchema),
  expertiseId: uuidSchema.optional(),
  ...localized("title", shortTextSchema),
  ...localized("excerpt", longTextSchema),
  ...localized("body", tiptapDocSchema),
  coverKey: uploadKeySchema.optional(),
  ...localized("readingMinutes", z.int().positive()),
  publishedAt: utcDatetimeSchema.optional(),
});

const resourceBody = z.strictObject({
  ...shared,
  expertiseId: uuidSchema.optional(),
  kind: resourceKindSchema,
  ...localized("title", shortTextSchema),
  ...localized("description", longTextSchema),
  key: uploadKeySchema,
  access: resourceAccessSchema,
});

const mediaItemBody = z.strictObject({
  ...shared,
  category: mediaCategorySchema,
  ...localized("title", shortTextSchema),
  ...localized("outlet", shortTextSchema),
  date: z.iso.date().optional(),
  imageKey: uploadKeySchema.optional(),
  url: httpsUrlSchema.optional(),
  videoUrl: httpsUrlSchema.optional(),
});

/** `POST /api/admin/content/:type`. `home_sections` has none: the 13 are seeded. */
export const contentCreateBodySchemas = {
  home_stats: homeStatBody,
  pages: pageBody.superRefine(requireImageAlt("pages")),
  timeline_items: timelineItemBody,
  expertise_areas: expertiseAreaBody.superRefine(
    requireImageAlt("expertise_areas"),
  ),
  services: serviceBody,
  projects: projectBody,
  faqs: faqBody,
  partners: partnerBody,
  testimonials: testimonialBody,
  posts: postBody,
  resources: resourceBody,
  media_items: mediaItemBody,
} as const;

export type CreatableContentType = keyof typeof contentCreateBodySchemas;

export type ContentCreateBody<Type extends CreatableContentType> = z.infer<
  (typeof contentCreateBodySchemas)[Type]
>;

/** One home section's editable fields, with `content_*` checked against that key's schema. */
const homeSectionFieldsFor = <Key extends HomeSectionKey>(key: Key) => ({
  ...shared,
  key: z.literal(key),
  position: positionSchema.optional(),
  isVisible: z.boolean().optional(),
  ...localized("content", homeSectionContentSchemas[key]),
});

/** `PATCH` body for one home section. It goes by `key`, plus at least one field. */
const homeSectionUpdate = <Key extends HomeSectionKey>(key: Key) =>
  z
    .strictObject(homeSectionFieldsFor(key))
    .partial()
    .required({ key: true })
    .refine((fields) => hasAnyField(fields, ["key"]));

/** Dashboard row for one home section. */
const homeSectionRow = <Key extends HomeSectionKey>(key: Key) =>
  z
    .strictObject(homeSectionFieldsFor(key))
    .partial()
    .required({ key: true })
    .extend({ updatedAt: utcDatetimeSchema });

/** Listed one by one so each key keeps its own content type. */
const homeSectionUpdateSchema = z.discriminatedUnion("key", [
  homeSectionUpdate("hero"),
  homeSectionUpdate("letter"),
  homeSectionUpdate("stats"),
  homeSectionUpdate("expertise"),
  homeSectionUpdate("audiences"),
  homeSectionUpdate("services"),
  homeSectionUpdate("projects"),
  homeSectionUpdate("partners"),
  homeSectionUpdate("testimonials"),
  homeSectionUpdate("media"),
  homeSectionUpdate("latest"),
  homeSectionUpdate("newsletter"),
  homeSectionUpdate("contact"),
]);

const homeSectionRowSchema = z.discriminatedUnion("key", [
  homeSectionRow("hero"),
  homeSectionRow("letter"),
  homeSectionRow("stats"),
  homeSectionRow("expertise"),
  homeSectionRow("audiences"),
  homeSectionRow("services"),
  homeSectionRow("projects"),
  homeSectionRow("partners"),
  homeSectionRow("testimonials"),
  homeSectionRow("media"),
  homeSectionRow("latest"),
  homeSectionRow("newsletter"),
  homeSectionRow("contact"),
]);

/** At least one field besides the identifier. */
const updateBody = <Shape extends z.ZodRawShape>(
  body: z.ZodObject<Shape>,
) =>
  body
    .partial()
    .extend({ id: uuidSchema })
    .refine((fields) => hasAnyField(fields, ["id"]));

/**
 * `PATCH /api/admin/content/:type`. `home_sections` goes by `key`, and a page's `key` is fixed.
 * A photo's alt rule is checked on what the body carries; the route checks it
 * again on the row as it will be (`missingImageAlt`).
 */
export const contentUpdateBodySchemas = {
  home_sections: homeSectionUpdateSchema,
  home_stats: updateBody(homeStatBody),
  pages: updateBody(pageBody.omit({ key: true })).superRefine(
    requireImageAlt("pages"),
  ),
  timeline_items: updateBody(timelineItemBody),
  expertise_areas: updateBody(expertiseAreaBody).superRefine(
    requireImageAlt("expertise_areas"),
  ),
  services: updateBody(serviceBody),
  projects: updateBody(projectBody),
  faqs: updateBody(faqBody),
  partners: updateBody(partnerBody),
  testimonials: updateBody(testimonialBody),
  posts: updateBody(postBody),
  resources: updateBody(resourceBody),
  media_items: updateBody(mediaItemBody),
} as const;

export type ContentUpdateBody<Type extends ContentType> = z.infer<
  (typeof contentUpdateBodySchemas)[Type]
>;

const rowFields = {
  id: uuidSchema,
  createdAt: utcDatetimeSchema,
  updatedAt: utcDatetimeSchema,
};

const approvalFields = { adminApproved: z.boolean() };

const rowOf = <Shape extends z.ZodRawShape>(body: z.ZodObject<Shape>) =>
  body.partial().extend(rowFields);

/**
 * One dashboard row of each type, for the team only. Null columns are left out.
 * `resources` has no `key`, because that's its `storage_key` and no response
 * carries one. The `*_path` columns stay as `logoKey`, `letterKey`, `coverKey`,
 * `imageKey` (media items, pages, expertise areas) and `images[].key`: the dashboard needs them to show the file.
 */
export const contentRowSchemas = {
  home_sections: homeSectionRowSchema,
  home_stats: rowOf(homeStatBody),
  pages: rowOf(pageBody),
  timeline_items: rowOf(timelineItemBody),
  expertise_areas: rowOf(expertiseAreaBody),
  services: rowOf(serviceBody),
  projects: rowOf(projectBody),
  faqs: rowOf(faqBody),
  partners: rowOf(partnerBody).extend(approvalFields),
  testimonials: rowOf(testimonialBody).extend(approvalFields),
  posts: rowOf(postBody),
  resources: rowOf(resourceBody.omit({ key: true })),
  media_items: rowOf(mediaItemBody),
} as const;

export type ContentRow<Type extends ContentType> = z.infer<
  (typeof contentRowSchemas)[Type]
>;

/** `/api/admin/content/:type` */
export const contentParamsSchema = z.strictObject({ type: contentTypeSchema });

export type ContentParams = z.infer<typeof contentParamsSchema>;

/** The `GET` response of `/api/admin/content/:type`. */
export const contentListResponseSchema = <Type extends ContentType>(
  type: Type,
) => z.strictObject({ rows: z.array(contentRowSchemas[type]) });

/** `DELETE /api/admin/:type/:id` */
export const adminDeleteParamsSchema = z.strictObject({
  type: adminDeleteTypeSchema,
  id: uuidSchema,
});

export type AdminDeleteParams = z.infer<typeof adminDeleteParamsSchema>;

export const adminDeleteRequestSchema = z.strictObject({ confirm: uuidSchema });

export type AdminDeleteRequest = z.infer<typeof adminDeleteRequestSchema>;

/** True when the body's `confirm` is the row in the path. */
export function isDeleteConfirmed(
  params: AdminDeleteParams,
  body: AdminDeleteRequest,
): boolean {
  return params.id === body.confirm;
}
