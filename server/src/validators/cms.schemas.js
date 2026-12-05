import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ALLOWED_TEMPLATES = [
  'standard',
  'landing',
  'full_width',
  'legal',
  'about_page',
  'academic_page',
  'branch_detail',
  'faculty_profile',
  'facility_detail',
  'news_article',
  'event_detail',
  'gallery_album',
  'general_information',
  'custom_landing',
];

const pageBodySchema = z.object({
  title: z.string().trim().min(2).max(255),
  slug: z.string().trim().toLowerCase().regex(slugRegex, 'Slug must use lowercase letters, numbers, and hyphens only').max(180),
  page_type: z.enum(['custom', 'about', 'academics', 'admissions', 'student_life', 'legal', 'facilities', 'faculty', 'news', 'events']).default('custom'),
  template: z.enum(['standard', 'landing', 'full_width', 'legal']).default('standard'),
  template_key: z.enum(ALLOWED_TEMPLATES).optional().default('general_information'),
  parent_page_id: z.string().uuid().optional().nullable(),
  page_configuration: z.record(z.any()).optional().default({}),
  page_visibility: z.enum(['public', 'unlisted', 'hidden']).optional().default('public'),
  effective_date: z.string().optional().nullable(),
  display_order: z.coerce.number().int().min(0).max(9999).optional().default(0),
  summary: z.string().max(2000).optional().nullable(),
  content_html: z.string().max(150000).optional().nullable(),
  sections_json: z.array(z.record(z.any())).optional().default([]),
  seo_title: z.string().max(255).optional().nullable(),
  seo_description: z.string().max(600).optional().nullable(),
  seo_keywords: z.string().max(500).optional().nullable(),
  og_image_url: z.string().max(1000).optional().nullable(),
  no_index: z.boolean().optional().default(false),
  show_in_menu: z.boolean().optional().default(false),
  expected_version: z.coerce.number().int().positive().optional(),
  save_as_draft: z.boolean().optional().default(true),
  publish_now: z.boolean().optional().default(false),
  change_note: z.string().max(400).optional(),
});

export const cmsPageCreateSchema = z.object({ body: pageBodySchema });
export const cmsPageUpdateSchema = z.object({ body: pageBodySchema.partial() });
export const cmsPageSectionsReorderSchema = z.object({
  body: z.object({
    ordered_section_ids: z.array(z.string().min(1)).min(1),
  }),
});

export const cmsPageStatusSchema = z.object({
  body: z.object({
    status: z.enum(['DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']),
    scheduled_for: z.string().datetime().optional().nullable(),
    note: z.string().max(400).optional(),
  }),
});

const navigationBodySchema = z.object({
  menu_location: z.enum(['header', 'footer', 'utility']).default('header'),
  parent_id: z.string().uuid().optional().nullable(),
  label: z.string().trim().min(1).max(120),
  url: z.string().trim().min(1).max(255).refine(
    (v) => !/^(?:javascript|vbscript|data):/i.test(v.trim()),
    'Unsafe destination URL scheme is not allowed'
  ),
  destination_type: z.enum(['internal', 'external', 'anchor']).optional().default('internal'),
  page_slug: z.string().max(180).optional().nullable(),
  description: z.string().max(255).optional().nullable(),
  target: z.enum(['_self', '_blank']).default('_self'),
  badge_text: z.string().max(40).optional().nullable(),
  display_order: z.coerce.number().int().min(0).default(0),
  is_visible: z.boolean().default(true),
  is_cta: z.boolean().default(false),
});

export const cmsNavigationCreateSchema = z.object({ body: navigationBodySchema });
export const cmsNavigationUpdateSchema = z.object({ body: navigationBodySchema.partial() });

const bannerBodySchema = z.object({
  title: z.string().trim().min(2).max(255),
  subtitle: z.string().max(1500).optional().nullable(),
  badge_text: z.string().max(80).optional().nullable(),
  image_url: z.string().max(1000).optional().nullable(),
  mobile_image_url: z.string().max(1000).optional().nullable(),
  cta_text: z.string().max(80).optional().nullable(),
  cta_url: z.string().max(255).optional().nullable(),
  secondary_cta_text: z.string().max(80).optional().nullable(),
  secondary_cta_url: z.string().max(255).optional().nullable(),
  placement: z.enum(['hero', 'admissions', 'announcement_bar', 'campus_banner']).default('hero'),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  starts_at: z.string().optional().nullable(),
  ends_at: z.string().optional().nullable(),
  display_order: z.coerce.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const cmsBannerCreateSchema = z.object({ body: bannerBodySchema });
export const cmsBannerUpdateSchema = z.object({ body: bannerBodySchema.partial() });

const albumBodySchema = z.object({
  title: z.string().trim().min(2).max(255),
  slug: z.string().trim().toLowerCase().regex(slugRegex, 'Invalid album slug').max(180),
  description: z.string().max(2000).optional().nullable(),
  category: z.string().max(80).default('Campus Life'),
  cover_image_url: z.string().max(1000).optional().nullable(),
  event_date: z.string().optional().nullable(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  is_featured: z.boolean().default(false),
  display_order: z.coerce.number().int().min(0).default(0),
});

export const cmsAlbumCreateSchema = z.object({ body: albumBodySchema });
export const cmsAlbumUpdateSchema = z.object({ body: albumBodySchema.partial() });

const documentBodySchema = z.object({
  title: z.string().trim().min(2).max(255),
  slug: z.string().trim().toLowerCase().regex(slugRegex, 'Invalid document slug').max(180),
  category: z.enum(['prospectus', 'admission_form', 'academic_calendar', 'syllabus', 'scholarship_form', 'circular', 'handbook']).default('prospectus'),
  description: z.string().max(2000).optional().nullable(),
  file_url: z.string().trim().min(1).max(1000),
  storage_key: z.string().max(255).optional().nullable(),
  file_size_label: z.string().max(40).default('PDF'),
  academic_year: z.string().max(30).default('2026-2027'),
  branch_code: z.string().max(30).optional().nullable(),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  is_featured: z.boolean().default(false),
  display_order: z.coerce.number().int().min(0).default(0),
});

export const cmsDocumentCreateSchema = z.object({ body: documentBodySchema });
export const cmsDocumentUpdateSchema = z.object({ body: documentBodySchema.partial() });

export const cmsRedirectSchema = z.object({
  body: z.object({
    from_path: z.string().trim().min(1).max(255).refine((v) => v.startsWith('/'), 'from_path must start with /'),
    to_path: z.string().trim().min(1).max(255),
    status_code: z.coerce.number().int().refine((v) => v === 301 || v === 302, 'Status code must be 301 or 302').default(301),
    is_active: z.boolean().default(true),
  }),
});

export const publicContactEnquirySchema = z.object({
  body: z.object({
    full_name: z.string().trim().min(2, 'Full name is required').max(150),
    email: z.string().trim().email('Valid email is required').max(200),
    phone: z.string().trim().min(7, 'Valid contact number is required').max(30),
    enquiry_type: z.enum(['admission', 'academic', 'fee', 'general', 'callback', 'feedback']).default('general'),
    branch_interested: z.string().max(80).optional().nullable(),
    academic_year_interested: z.string().max(30).optional().nullable(),
    subject: z.string().trim().min(3, 'Subject is required').max(255),
    message: z.string().trim().min(10, 'Please enter a short message (at least 10 characters)').max(3000),
  }),
});

export const cmsEnquiryUpdateSchema = z.object({
  body: z.object({
    status: z.enum(['new', 'in_review', 'responded', 'closed', 'spam']).optional(),
    priority: z.enum(['normal', 'high', 'urgent']).optional(),
    admin_notes: z.string().max(2000).optional().nullable(),
    response_text: z.string().max(4000).optional().nullable(),
  }),
});

export const cmsHomepageSectionUpdateSchema = z.object({
  body: z.object({
    display_name: z.string().trim().min(2).max(120).optional(),
    section_type: z.string().trim().min(2).max(60).optional(),
    is_visible: z.boolean().optional(),
    display_order: z.coerce.number().int().min(1).max(100).optional(),
    heading: z.string().max(255).optional().nullable(),
    subheading: z.string().max(1200).optional().nullable(),
    max_items: z.coerce.number().int().min(1).max(24).optional(),
    layout_style: z.string().trim().min(1).max(50).optional(),
    section_config: z.record(z.any()).optional(),
    style_config: z.record(z.any()).optional(),
    save_as_draft: z.boolean().optional(),
    change_note: z.string().max(400).optional(),
    expected_version: z.coerce.number().int().optional().nullable(),
    expected_draft_updated_at: z.string().optional().nullable(),
  }),
});

export const cmsHomepageSectionCreateSchema = z.object({
  body: z.object({
    section_key: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]+$/, 'Section key may only contain lowercase letters, numbers, - and _').min(2).max(80),
    section_type: z.string().trim().min(2).max(60).default('custom'),
    display_name: z.string().trim().min(2).max(120),
    is_visible: z.boolean().default(true),
    display_order: z.coerce.number().int().min(1).max(100).optional(),
    heading: z.string().max(255).optional().nullable(),
    subheading: z.string().max(1200).optional().nullable(),
    max_items: z.coerce.number().int().min(1).max(24).default(4),
    layout_style: z.string().trim().min(1).max(50).default('grid'),
    section_config: z.record(z.any()).optional().default({}),
    style_config: z.record(z.any()).optional().default({}),
    save_as_draft: z.boolean().optional().default(true),
  }),
});

export const cmsHomepageSectionReorderSchema = z.object({
  body: z.object({
    ordered_keys: z.array(z.string().trim().min(1).max(80)).min(1).max(60),
    save_as_draft: z.boolean().optional().default(false),
  }),
});

export const cmsHomepagePublishSchema = z.object({
  body: z.object({
    change_note: z.string().max(400).optional(),
    scheduled_at: z.string().datetime().optional().nullable(),
    expected_version: z.coerce.number().int().optional().nullable(),
    expected_draft_updated_at: z.string().optional().nullable(),
  }).optional().default({}),
});

export const cmsNavigationReorderSchema = z.object({
  body: z.object({
    ordered_ids: z.array(z.string().uuid()).min(1).max(100),
  }),
});
