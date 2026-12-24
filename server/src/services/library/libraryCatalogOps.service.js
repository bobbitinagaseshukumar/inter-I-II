import { query, withTransaction } from '../../database/index.js';
import { ApiError } from '../../utils/apiError.js';

export async function logLibraryAuditTx(client, actorId, action, entityType, entityId, details = {}) {
  await client.query(
    `INSERT INTO library_audit_logs (actor_id, action, entity_type, entity_id, details)
     VALUES ($1, $2, $3, $4, $5::jsonb)`,
    [actorId || null, action, entityType, String(entityId || ''), JSON.stringify(details)]
  );
}

export async function recalculateBookCopyCountersTx(client, bookId) {
  const res = await client.query(
    `SELECT
       COUNT(*) FILTER (WHERE is_deleted = FALSE AND status NOT IN ('withdrawn', 'archived'))::int AS total_copies,
       COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'available')::int AS available_copies,
       COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'issued')::int AS issued_copies,
       COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'reserved')::int AS reserved_copies,
       COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'lost')::int AS lost_copies,
       COUNT(*) FILTER (WHERE is_deleted = FALSE AND status IN ('damaged', 'under_maintenance'))::int AS damaged_copies
     FROM library_book_copies
     WHERE book_id = $1`,
    [bookId]
  );
  const c = res.rows[0] || {
    total_copies: 0, available_copies: 0, issued_copies: 0,
    reserved_copies: 0, lost_copies: 0, damaged_copies: 0,
  };
  await client.query(
    `UPDATE library_books
     SET total_copies = $2,
         available_copies = $3,
         issued_copies = $4,
         reserved_copies = $5,
         lost_copies = $6,
         damaged_copies = $7,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1`,
    [bookId, c.total_copies, c.available_copies, c.issued_copies, c.reserved_copies, c.lost_copies, c.damaged_copies]
  );
  return c;
}

export const LibraryCatalogOpsService = {
  async getReferenceOptions() {
    const [
      locationsRes,
      categoriesRes,
      authorsRes,
      publishersRes,
      branchesRes,
      departmentsRes,
      yearsRes,
      policiesRes,
      seatsRes,
      settingsRes,
    ] = await Promise.all([
      query(`SELECT * FROM libraries WHERE is_active = TRUE ORDER BY code ASC`),
      query(`SELECT * FROM library_categories WHERE is_active = TRUE ORDER BY sort_order ASC, name ASC`),
      query(`SELECT * FROM library_authors ORDER BY name ASC`),
      query(`SELECT * FROM library_publishers ORDER BY name ASC`),
      query(`SELECT id, name, code FROM branches WHERE COALESCE(is_deleted, FALSE) = FALSE AND is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, name, code FROM departments WHERE is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, name, is_current FROM academic_years ORDER BY start_date DESC`),
      query(`SELECT p.*, b.name AS branch_name, c.name AS category_name
             FROM library_circulation_policies p
             LEFT JOIN branches b ON b.id = p.branch_id
             LEFT JOIN library_categories c ON c.id = p.book_category_id
             ORDER BY p.priority_order ASC, p.created_at DESC`),
      query(`SELECT s.*, l.name AS location_name, l.code AS location_code
             FROM library_reading_room_seats s
             JOIN libraries l ON l.id = s.library_location_id
             WHERE s.is_active = TRUE
             ORDER BY l.code ASC, s.seat_code ASC`),
      query(`SELECT * FROM library_settings WHERE id = 1 LIMIT 1`),
    ]);

    return {
      locations: locationsRes.rows,
      categories: categoriesRes.rows,
      authors: authorsRes.rows,
      publishers: publishersRes.rows,
      branches: branchesRes.rows,
      departments: departmentsRes.rows,
      academic_years: yearsRes.rows,
      policies: policiesRes.rows,
      seats: seatsRes.rows,
      settings: settingsRes.rows[0] || null,
    };
  },

  async getDashboardOverview(filters = {}) {
    const ayId = filters.academicYearId ? Number(filters.academicYearId) : null;
    const branchId = filters.branchId ? Number(filters.branchId) : null;
    const categoryId = filters.categoryId || null;
    const loanStatus = filters.status || null;

    const [
      summaryRes,
      catDistRes,
      topBooksRes,
      overdueRes,
      recentLoansRes,
      recentLogsRes,
      visitsSummaryRes,
    ] = await Promise.all([
      query(`
        SELECT
          (SELECT COUNT(*)::int FROM library_books b WHERE b.is_archived = FALSE AND ($1::int IS NULL OR b.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2)) AS total_titles,
          (SELECT COUNT(*)::int FROM library_book_copies cp JOIN library_books b ON b.id = cp.book_id WHERE cp.is_deleted = FALSE AND cp.status NOT IN ('withdrawn', 'archived') AND ($1::int IS NULL OR b.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2)) AS total_copies,
          (SELECT COUNT(*)::int FROM library_book_copies cp JOIN library_books b ON b.id = cp.book_id WHERE cp.is_deleted = FALSE AND cp.status = 'available' AND ($1::int IS NULL OR b.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2)) AS available_copies,
          (SELECT COUNT(*)::int FROM library_book_copies cp JOIN library_books b ON b.id = cp.book_id WHERE cp.is_deleted = FALSE AND cp.status = 'issued' AND ($1::int IS NULL OR b.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2)) AS issued_copies,
          (SELECT COUNT(*)::int FROM library_book_copies cp JOIN library_books b ON b.id = cp.book_id WHERE cp.is_deleted = FALSE AND cp.status = 'reserved' AND ($1::int IS NULL OR b.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2)) AS reserved_copies,
          (SELECT COUNT(*)::int FROM library_book_copies cp JOIN library_books b ON b.id = cp.book_id WHERE cp.is_deleted = FALSE AND cp.status = 'lost' AND ($1::int IS NULL OR b.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2)) AS lost_copies,
          (SELECT COUNT(*)::int FROM library_book_copies cp JOIN library_books b ON b.id = cp.book_id WHERE cp.is_deleted = FALSE AND cp.status IN ('damaged', 'under_maintenance') AND ($1::int IS NULL OR b.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2)) AS damaged_copies,
          (SELECT COUNT(*)::int FROM library_memberships WHERE status = 'active' AND ($1::int IS NULL OR branch_id = $1)) AS active_members,
          (SELECT COUNT(*)::int FROM library_memberships WHERE status = 'active' AND member_category = 'student' AND ($1::int IS NULL OR branch_id = $1)) AS student_members,
          (SELECT COUNT(*)::int FROM library_memberships WHERE status = 'active' AND member_category = 'faculty' AND ($1::int IS NULL OR branch_id = $1)) AS faculty_members,
          (SELECT COUNT(*)::int FROM library_loans l JOIN library_books b ON b.id = l.book_id WHERE l.status IN ('active', 'overdue') AND ($1::int IS NULL OR l.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2) AND ($3::int IS NULL OR l.academic_year_id = $3)) AS active_loans,
          (SELECT COUNT(*)::int FROM library_loans l JOIN library_books b ON b.id = l.book_id WHERE l.status = 'returned' AND ($1::int IS NULL OR l.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2) AND ($3::int IS NULL OR l.academic_year_id = $3)) AS returned_loans,
          (SELECT COUNT(*)::int FROM library_loans l JOIN library_books b ON b.id = l.book_id WHERE (l.status = 'overdue' OR (l.status = 'active' AND l.due_date < CURRENT_TIMESTAMP)) AND ($1::int IS NULL OR l.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2) AND ($3::int IS NULL OR l.academic_year_id = $3)) AS overdue_loans,
          (SELECT COUNT(*)::int FROM library_loans l JOIN library_books b ON b.id = l.book_id WHERE l.issued_at >= DATE_TRUNC('month', CURRENT_DATE) AND ($1::int IS NULL OR l.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2) AND ($3::int IS NULL OR l.academic_year_id = $3)) AS monthly_issues,
          (SELECT COUNT(*)::int FROM library_loans l JOIN library_books b ON b.id = l.book_id WHERE l.returned_at >= DATE_TRUNC('month', CURRENT_DATE) AND ($1::int IS NULL OR l.branch_id = $1) AND ($2::uuid IS NULL OR b.category_id = $2) AND ($3::int IS NULL OR l.academic_year_id = $3)) AS monthly_returns,
          (SELECT COUNT(*)::int FROM library_reservations WHERE status IN ('requested', 'queued', 'available_for_collection')) AS active_reservations,
          (SELECT COALESCE(SUM(balance_amount), 0)::numeric(12,2) FROM library_fines WHERE status IN ('unpaid', 'partially_paid')) AS pending_fines_amount,
          (SELECT COALESCE(SUM(paid_amount), 0)::numeric(12,2) FROM library_fines) AS collected_fines_amount,
          (SELECT COUNT(*)::int FROM library_digital_resources WHERE is_active = TRUE) AS digital_resources_count,
          (SELECT COUNT(*)::int FROM library_visits WHERE visit_date = CURRENT_DATE) AS visits_today,
          (SELECT COUNT(*)::int FROM library_visits WHERE status = 'checked_in') AS current_reading_room_occupancy,
          (SELECT COUNT(*)::int FROM library_reading_room_seats WHERE is_active = TRUE) AS total_reading_room_seats
      `, [branchId, categoryId, ayId]),
      query(`
        SELECT COALESCE(c.name, b.category_name, 'Uncategorized') AS category_name,
               COUNT(DISTINCT b.id)::int AS titles_count,
               COUNT(cp.id) FILTER (WHERE cp.is_deleted = FALSE)::int AS copies_count
        FROM library_books b
        LEFT JOIN library_categories c ON c.id = b.category_id
        LEFT JOIN library_book_copies cp ON cp.book_id = b.id
        WHERE b.is_archived = FALSE
          AND ($1::int IS NULL OR b.branch_id = $1)
          AND ($2::uuid IS NULL OR b.category_id = $2)
        GROUP BY COALESCE(c.name, b.category_name, 'Uncategorized')
        ORDER BY copies_count DESC
        LIMIT 8
      `, [branchId, categoryId]),
      query(`
        SELECT b.id, b.title, b.primary_author, b.subject, COUNT(l.id)::int AS issue_count
        FROM library_books b
        LEFT JOIN library_loans l ON l.book_id = b.id
        WHERE b.is_archived = FALSE
          AND ($1::int IS NULL OR b.branch_id = $1)
          AND ($2::uuid IS NULL OR b.category_id = $2)
        GROUP BY b.id
        ORDER BY issue_count DESC, b.created_at DESC
        LIMIT 8
      `, [branchId, categoryId]),
      query(`
        SELECT l.id, l.loan_number, l.due_date, l.status,
               b.title AS book_title, cp.accession_number, cp.barcode,
               m.member_number,
               COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS borrower_name,
               GREATEST(0, EXTRACT(DAY FROM (CURRENT_TIMESTAMP - l.due_date))::int) AS overdue_days
        FROM library_loans l
        JOIN library_books b ON b.id = l.book_id
        JOIN library_book_copies cp ON cp.id = l.copy_id
        JOIN library_memberships m ON m.id = l.membership_id
        JOIN users u ON u.id = l.user_id
        LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
        LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
        WHERE (l.status = 'overdue' OR (l.status = 'active' AND l.due_date < CURRENT_TIMESTAMP))
          AND ($1::int IS NULL OR l.branch_id = $1)
          AND ($2::uuid IS NULL OR b.category_id = $2)
          AND ($3::int IS NULL OR l.academic_year_id = $3)
        ORDER BY l.due_date ASC
        LIMIT 12
      `, [branchId, categoryId, ayId]),
      query(`
        SELECT l.*, b.title AS book_title, cp.accession_number, cp.barcode,
               m.member_number, m.member_category,
               COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS borrower_name
        FROM library_loans l
        JOIN library_books b ON b.id = l.book_id
        JOIN library_book_copies cp ON cp.id = l.copy_id
        JOIN library_memberships m ON m.id = l.membership_id
        JOIN users u ON u.id = l.user_id
        LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
        LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
        WHERE ($1::int IS NULL OR l.branch_id = $1)
          AND ($2::uuid IS NULL OR b.category_id = $2)
          AND ($3::int IS NULL OR l.academic_year_id = $3)
          AND ($4::text IS NULL OR LOWER(l.status) = LOWER($4))
        ORDER BY l.issued_at DESC
        LIMIT 12
      `, [branchId, categoryId, ayId, loanStatus]),
      query(`
        SELECT al.*, u.email AS actor_name
        FROM library_audit_logs al
        LEFT JOIN users u ON u.id = al.actor_id
        ORDER BY al.created_at DESC
        LIMIT 15
      `),
      query(`
        SELECT visit_date, COUNT(*)::int AS visits_count
        FROM library_visits
        WHERE visit_date >= CURRENT_DATE - INTERVAL '14 days'
        GROUP BY visit_date
        ORDER BY visit_date ASC
      `),
    ]);

    return {
      kpis: summaryRes.rows[0] || {},
      category_distribution: catDistRes.rows,
      top_books: topBooksRes.rows,
      overdue_alerts: overdueRes.rows,
      recent_loans: recentLoansRes.rows,
      recent_activity: recentLogsRes.rows,
      visit_trends: visitsSummaryRes.rows,
    };
  },

  async saveCategory(payload, actorId) {
    return withTransaction(async (client) => {
      let row;
      if (payload.id) {
        const res = await client.query(
          `UPDATE library_categories
           SET code = $2, name = $3, category_type = $4, academic_level = $5, description = $6, is_active = $7, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *`,
          [payload.id, payload.code, payload.name, payload.category_type, payload.academic_level, payload.description || null, payload.is_active]
        );
        if (!res.rows.length) throw new ApiError(404, 'Category not found.');
        row = res.rows[0];
      } else {
        const res = await client.query(
          `INSERT INTO library_categories (code, name, category_type, academic_level, description, is_active)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, category_type = EXCLUDED.category_type, updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [payload.code, payload.name, payload.category_type, payload.academic_level, payload.description || null, payload.is_active]
        );
        row = res.rows[0];
      }
      await logLibraryAuditTx(client, actorId, 'SAVE_CATEGORY', 'library_category', row.id, { code: row.code, name: row.name });
      return row;
    });
  },

  async createAuthor(payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO library_authors (name, affiliation, biography)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [payload.name, payload.affiliation || null, payload.biography || null]
      );
      await logLibraryAuditTx(client, actorId, 'CREATE_AUTHOR', 'library_author', res.rows[0].id, { name: res.rows[0].name });
      return res.rows[0];
    });
  },

  async createPublisher(payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO library_publishers (name, address, contact_email, website)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (name) DO UPDATE SET address = EXCLUDED.address, contact_email = EXCLUDED.contact_email, website = EXCLUDED.website
         RETURNING *`,
        [payload.name, payload.address || null, payload.contact_email || null, payload.website || null]
      );
      await logLibraryAuditTx(client, actorId, 'SAVE_PUBLISHER', 'library_publisher', res.rows[0].id, { name: res.rows[0].name });
      return res.rows[0];
    });
  },

  async listBooks(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.includeArchived !== 'true') {
      conds.push('b.is_archived = FALSE');
    }
    if (filters.categoryId) {
      params.push(filters.categoryId);
      conds.push(`b.category_id = $${params.length}`);
    }
    if (filters.branchId) {
      params.push(Number(filters.branchId));
      conds.push(`b.branch_id = $${params.length}`);
    }
    if (filters.publicationYear) {
      params.push(Number(filters.publicationYear));
      conds.push(`b.publication_year = $${params.length}`);
    }
    if (filters.subject) {
      params.push(`%${filters.subject.trim()}%`);
      conds.push(`COALESCE(b.subject, '') ILIKE $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      conds.push(`(b.title ILIKE $${params.length} OR b.primary_author ILIKE $${params.length} OR COALESCE(b.isbn_13, '') ILIKE $${params.length} OR COALESCE(b.subject, '') ILIKE $${params.length} OR COALESCE(b.call_number, '') ILIKE $${params.length})`);
    }
    if (filters.availableOnly === 'true') {
      conds.push('COALESCE(cnt.available_copies, 0) > 0');
    }

    const res = await query(
      `SELECT b.*,
              c.name AS category_label,
              c.code AS category_code,
              br.name AS branch_name,
              p.name AS publisher_label,
              COALESCE(cnt.total_copies, 0)::int AS total_copies_live,
              COALESCE(cnt.available_copies, 0)::int AS available_copies_live,
              COALESCE(cnt.issued_copies, 0)::int AS issued_copies_live,
              COALESCE(cnt.reserved_copies, 0)::int AS reserved_copies_live,
              COALESCE(cnt.lost_copies, 0)::int AS lost_copies_live,
              COALESCE(cnt.damaged_copies, 0)::int AS damaged_copies_live
       FROM library_books b
       LEFT JOIN library_categories c ON c.id = b.category_id
       LEFT JOIN branches br ON br.id = b.branch_id
       LEFT JOIN library_publishers p ON p.id = b.publisher_id
       LEFT JOIN (
         SELECT book_id,
                COUNT(*) FILTER (WHERE is_deleted = FALSE AND status NOT IN ('withdrawn', 'archived'))::int AS total_copies,
                COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'available')::int AS available_copies,
                COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'issued')::int AS issued_copies,
                COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'reserved')::int AS reserved_copies,
                COUNT(*) FILTER (WHERE is_deleted = FALSE AND status = 'lost')::int AS lost_copies,
                COUNT(*) FILTER (WHERE is_deleted = FALSE AND status IN ('damaged', 'under_maintenance'))::int AS damaged_copies
         FROM library_book_copies
         GROUP BY book_id
       ) cnt ON cnt.book_id = b.id
       WHERE ${conds.join(' AND ')}
       ORDER BY b.created_at DESC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async saveBook(payload, actorId) {
    return withTransaction(async (client) => {
      // Resolve or create author & publisher gracefully
      let authorId = payload.author_id || null;
      if (!authorId && payload.primary_author) {
        const existingAuth = await client.query(`SELECT id FROM library_authors WHERE LOWER(name) = LOWER($1) LIMIT 1`, [payload.primary_author]);
        if (existingAuth.rows.length) {
          authorId = existingAuth.rows[0].id;
        } else {
          const insAuth = await client.query(`INSERT INTO library_authors (name) VALUES ($1) RETURNING id`, [payload.primary_author]);
          authorId = insAuth.rows[0].id;
        }
      }

      let publisherId = payload.publisher_id || null;
      if (!publisherId && payload.publisher_name) {
        const insPub = await client.query(
          `INSERT INTO library_publishers (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
          [payload.publisher_name]
        );
        publisherId = insPub.rows[0].id;
      }

      let catName = payload.category_name || null;
      if (payload.category_id && !catName) {
        const catRes = await client.query(`SELECT name FROM library_categories WHERE id = $1`, [payload.category_id]);
        if (catRes.rows.length) catName = catRes.rows[0].name;
      }

      let book;
      if (payload.id) {
        const upd = await client.query(
          `UPDATE library_books
           SET title = $2, subtitle = $3, isbn_10 = $4, isbn_13 = $5, author_id = $6, primary_author = $7,
               co_authors = $8, publisher_id = $9, publisher_name = $10, edition = $11, publication_year = $12,
               language = $13, category_id = $14, category_name = $15, branch_id = $16, academic_year_scope = $17,
               subject = $18, description = $19, keywords = $20, page_count = $21, physical_format = $22,
               recommended_academic_level = $23, call_number = $24, shelf_location = $25, rack_number = $26,
               is_reference_only = $27, is_restricted_circulation = $28, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *`,
          [
            payload.id, payload.title, payload.subtitle || null, payload.isbn_10 || null, payload.isbn_13 || null,
            authorId, payload.primary_author, payload.co_authors || [], publisherId, payload.publisher_name || null,
            payload.edition || null, payload.publication_year || null, payload.language || 'English',
            payload.category_id || null, catName, payload.branch_id || null, payload.academic_year_scope || 'all',
            payload.subject || null, payload.description || null, payload.keywords || [],
            payload.page_count || null, payload.physical_format || 'Paperback',
            payload.recommended_academic_level || 'Intermediate 1st & 2nd Year',
            payload.call_number || null, payload.shelf_location || null, payload.rack_number || null,
            Boolean(payload.is_reference_only), Boolean(payload.is_restricted_circulation),
          ]
        );
        if (!upd.rows.length) throw new ApiError(404, 'Book title not found.');
        book = upd.rows[0];
      } else {
        const ins = await client.query(
          `INSERT INTO library_books (
             title, subtitle, isbn_10, isbn_13, author_id, primary_author, co_authors,
             publisher_id, publisher_name, edition, publication_year, language,
             category_id, category_name, branch_id, academic_year_scope, subject, description, keywords,
             page_count, physical_format, recommended_academic_level, call_number, shelf_location, rack_number,
             is_reference_only, is_restricted_circulation, created_by
           )
           VALUES (
             $1, $2, $3, $4, $5, $6, $7,
             $8, $9, $10, $11, $12,
             $13, $14, $15, $16, $17, $18, $19,
             $20, $21, $22, $23, $24, $25,
             $26, $27, $28
           )
           RETURNING *`,
          [
            payload.title, payload.subtitle || null, payload.isbn_10 || null, payload.isbn_13 || null,
            authorId, payload.primary_author, payload.co_authors || [],
            publisherId, payload.publisher_name || null, payload.edition || null, payload.publication_year || null, payload.language || 'English',
            payload.category_id || null, catName, payload.branch_id || null, payload.academic_year_scope || 'all',
            payload.subject || null, payload.description || null, payload.keywords || [],
            payload.page_count || null, payload.physical_format || 'Paperback',
            payload.recommended_academic_level || 'Intermediate 1st & 2nd Year',
            payload.call_number || null, payload.shelf_location || null, payload.rack_number || null,
            Boolean(payload.is_reference_only), Boolean(payload.is_restricted_circulation), actorId || null,
          ]
        );
        book = ins.rows[0];
      }

      if (authorId) {
        await client.query(
          `INSERT INTO library_book_authors (book_id, author_id, author_role)
           VALUES ($1, $2, 'primary')
           ON CONFLICT (book_id, author_id) DO NOTHING`,
          [book.id, authorId]
        );
      }

      // Generate initial physical copies if requested on creation
      const initCount = Number(payload.initial_copies_count || 0);
      if (!payload.id && initCount > 0) {
        let locId = payload.library_location_id || null;
        if (!locId) {
          const defaultLoc = await client.query(`SELECT id FROM libraries WHERE is_active = TRUE ORDER BY code ASC LIMIT 1`);
          locId = defaultLoc.rows[0]?.id || null;
        }
        const suffix = String(Date.now()).slice(-6);
        for (let i = 1; i <= initCount; i++) {
          const accNo = `ACC-${suffix}-${String(i).padStart(3, '0')}`;
          const barcode = `LIB-BC-${suffix}-${String(i).padStart(3, '0')}`;
          const initStatus = payload.is_reference_only ? 'reference_only' : 'available';
          const cpRes = await client.query(
            `INSERT INTO library_book_copies (
               book_id, accession_number, barcode, library_location_id, shelf_location, rack_number,
               purchase_price, funding_source, status, created_by
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING id`,
            [
              book.id, accNo, barcode, locId, payload.shelf_location || null, payload.rack_number || null,
              Number(payload.purchase_price || 0), payload.funding_source || 'College Library Fund',
              initStatus, actorId || null,
            ]
          );
          await client.query(
            `INSERT INTO library_inventory_history (copy_id, new_status, new_condition, new_location_id, change_reason, changed_by)
             VALUES ($1, $2, 'Good Condition', $3, 'Initial accessioning on book catalog creation', $4)`,
            [cpRes.rows[0].id, initStatus, locId, actorId || null]
          );
        }
      }

      await recalculateBookCopyCountersTx(client, book.id);
      await logLibraryAuditTx(client, actorId, payload.id ? 'UPDATE_BOOK' : 'CREATE_BOOK', 'library_book', book.id, { title: book.title });
      const refreshed = await client.query(`SELECT * FROM library_books WHERE id = $1`, [book.id]);
      return refreshed.rows[0];
    });
  },

  async listCopies(filters = {}) {
    const params = [];
    const conds = ['cp.is_deleted = FALSE'];
    if (filters.bookId) {
      params.push(filters.bookId);
      conds.push(`cp.book_id = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conds.push(`cp.status = $${params.length}`);
    }
    if (filters.locationId) {
      params.push(filters.locationId);
      conds.push(`cp.library_location_id = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      conds.push(`(cp.accession_number ILIKE $${params.length} OR cp.barcode ILIKE $${params.length} OR b.title ILIKE $${params.length})`);
    }
    const res = await query(
      `SELECT cp.*,
              b.title AS book_title, b.primary_author, b.isbn_13, b.is_reference_only, b.call_number,
              l.name AS location_name, l.code AS location_code,
              active_loan.id AS active_loan_id, active_loan.loan_number, active_loan.due_date,
              COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS borrower_name, m.member_number
       FROM library_book_copies cp
       JOIN library_books b ON b.id = cp.book_id
       LEFT JOIN libraries l ON l.id = cp.library_location_id
       LEFT JOIN LATERAL (
         SELECT ln.id, ln.loan_number, ln.due_date, ln.membership_id, ln.user_id
         FROM library_loans ln
         WHERE ln.copy_id = cp.id AND ln.status IN ('active', 'overdue')
         ORDER BY ln.issued_at DESC
         LIMIT 1
       ) active_loan ON TRUE
       LEFT JOIN library_memberships m ON m.id = active_loan.membership_id
       LEFT JOIN users u ON u.id = active_loan.user_id
       LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
       LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
       WHERE ${conds.join(' AND ')}
       ORDER BY cp.created_at DESC
       LIMIT 300`,
      params
    );
    return res.rows;
  },

  async addCopy(payload, actorId) {
    return withTransaction(async (client) => {
      const dupCheck = await client.query(
        `SELECT accession_number, barcode FROM library_book_copies
         WHERE accession_number = $1 OR barcode = $2 LIMIT 1`,
        [payload.accession_number, payload.barcode]
      );
      if (dupCheck.rows.length) {
        throw new ApiError(409, `Duplicate accession number or barcode detected (${dupCheck.rows[0].accession_number} / ${dupCheck.rows[0].barcode}).`);
      }

      const bookRes = await client.query(`SELECT id, is_reference_only, is_archived FROM library_books WHERE id = $1`, [payload.book_id]);
      if (!bookRes.rows.length) throw new ApiError(404, 'Target book title not found.');
      if (bookRes.rows[0].is_archived) throw new ApiError(409, 'Cannot add physical copies to an archived book title.');

      const status = payload.status || (bookRes.rows[0].is_reference_only ? 'reference_only' : 'available');
      const res = await client.query(
        `INSERT INTO library_book_copies (
           book_id, accession_number, barcode, rfid_tag, library_location_id, shelf_location, rack_number,
           purchase_date, purchase_price, funding_source, condition, status, library_location_notes, created_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, COALESCE($8::date, CURRENT_DATE), $9, $10, $11, $12, $13, $14)
         RETURNING *`,
        [
          payload.book_id, payload.accession_number, payload.barcode, payload.rfid_tag || null,
          payload.library_location_id || null, payload.shelf_location || null, payload.rack_number || null,
          payload.purchase_date || null, Number(payload.purchase_price || 0), payload.funding_source || 'College Library Fund',
          payload.condition || 'Good Condition', status, payload.notes || null, actorId || null,
        ]
      );
      const copy = res.rows[0];
      await client.query(
        `INSERT INTO library_inventory_history (copy_id, new_status, new_condition, new_location_id, change_reason, changed_by)
         VALUES ($1, $2, $3, $4, 'New physical copy accessioned', $5)`,
        [copy.id, copy.status, copy.condition, copy.library_location_id, actorId || null]
      );
      await recalculateBookCopyCountersTx(client, payload.book_id);
      await logLibraryAuditTx(client, actorId, 'ADD_COPY', 'library_book_copy', copy.id, { accession_number: copy.accession_number, barcode: copy.barcode });
      return copy;
    });
  },

  async updateCopyStatus(copyId, payload, actorId) {
    return withTransaction(async (client) => {
      const existing = await client.query(`SELECT * FROM library_book_copies WHERE id = $1 FOR UPDATE`, [copyId]);
      if (!existing.rows.length) throw new ApiError(404, 'Physical copy not found.');
      const cur = existing.rows[0];

      if (cur.status === 'issued' && ['withdrawn', 'archived', 'available'].includes(payload.status)) {
        throw new ApiError(409, 'This physical copy currently has an active loan. Use the circulation return workflow instead of manual status override.');
      }

      const upd = await client.query(
        `UPDATE library_book_copies
         SET status = $2,
             condition = COALESCE($3, condition),
             library_location_id = COALESCE($4, library_location_id),
             shelf_location = COALESCE($5, shelf_location),
             rack_number = COALESCE($6, rack_number),
             damage_notes = COALESCE($7, damage_notes),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [
          copyId, payload.status, payload.condition || null, payload.library_location_id || null,
          payload.shelf_location || null, payload.rack_number || null, payload.damage_notes || null,
        ]
      );

      await client.query(
        `INSERT INTO library_inventory_history (
           copy_id, previous_status, new_status, previous_condition, new_condition,
           previous_location_id, new_location_id, change_reason, changed_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          copyId, cur.status, upd.rows[0].status, cur.condition, upd.rows[0].condition,
          cur.library_location_id, upd.rows[0].library_location_id, payload.change_reason || 'Copy updated', actorId || null,
        ]
      );

      await recalculateBookCopyCountersTx(client, cur.book_id);
      await logLibraryAuditTx(client, actorId, 'UPDATE_COPY_STATUS', 'library_book_copy', copyId, {
        from: cur.status,
        to: upd.rows[0].status,
        reason: payload.change_reason,
      });
      return upd.rows[0];
    });
  },

  async listMemberships(filters = {}) {
    const params = [];
    const conds = ['1=1'];
    if (filters.category) {
      params.push(filters.category);
      conds.push(`m.member_category = $${params.length}`);
    }
    if (filters.status) {
      params.push(filters.status);
      conds.push(`m.status = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search.trim()}%`);
      conds.push(`(m.member_number ILIKE $${params.length} OR u.email ILIKE $${params.length} OR COALESCE(sp.first_name, '') ILIKE $${params.length} OR COALESCE(fp.first_name, '') ILIKE $${params.length} OR COALESCE(sp.admission_number, '') ILIKE $${params.length} OR COALESCE(fp.employee_code, '') ILIKE $${params.length})`);
    }
    const res = await query(
      `SELECT m.*,
              COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS full_name,
              u.email, u.phone,
              sp.admission_number, sp.roll_number,
              fp.employee_code, fp.designation,
              b.name AS branch_name, d.name AS department_name, ay.name AS academic_year_name,
              (SELECT COUNT(*)::int FROM library_loans l WHERE l.membership_id = m.id AND l.status IN ('active', 'overdue')) AS active_loans_live,
              (SELECT COALESCE(SUM(f.balance_amount), 0)::numeric(10,2) FROM library_fines f WHERE f.membership_id = m.id AND f.status IN ('unpaid', 'partially_paid')) AS unpaid_fines_total
       FROM library_memberships m
       JOIN users u ON u.id = m.user_id
       LEFT JOIN student_profiles sp ON sp.id = m.student_profile_id
       LEFT JOIN faculty_profiles fp ON fp.id = m.faculty_profile_id
       LEFT JOIN branches b ON b.id = m.branch_id
       LEFT JOIN departments d ON d.id = m.department_id
       LEFT JOIN academic_years ay ON ay.id = m.academic_year_id
       WHERE ${conds.join(' AND ')}
       ORDER BY m.created_at DESC
       LIMIT 200`,
      params
    );
    return res.rows;
  },

  async listEligibleUsers() {
    const res = await query(`
      SELECT u.id,
             COALESCE(NULLIF(TRIM(CONCAT(sp.first_name, ' ', sp.last_name)), ''), NULLIF(TRIM(CONCAT(fp.first_name, ' ', fp.last_name)), ''), u.email) AS full_name,
             u.email, r.name AS role_name,
             sp.id AS student_profile_id, sp.admission_number, sp.roll_number,
             fp.id AS faculty_profile_id, fp.employee_code, fp.department_id,
             se.branch_id, se.academic_year_id,
             m.id AS existing_membership_id, m.member_number
      FROM users u
      JOIN roles r ON r.id = u.role_id
      LEFT JOIN student_profiles sp ON sp.user_id = u.id
      LEFT JOIN LATERAL (
        SELECT branch_id, academic_year_id FROM student_enrollments
        WHERE student_id = sp.id AND status = 'active'
        ORDER BY created_at DESC LIMIT 1
      ) se ON sp.id IS NOT NULL
      LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
      LEFT JOIN library_memberships m ON m.user_id = u.id
      WHERE u.is_active = TRUE
        AND r.name IN ('student', 'faculty', 'admin_staff', 'librarian', 'assistant_librarian')
      ORDER BY u.email ASC
      LIMIT 200
    `);
    return res.rows;
  },

  async createOrSyncMembership(payload, actorId) {
    return withTransaction(async (client) => {
      const userRes = await client.query(
        `SELECT u.id, u.email, sp.id AS student_profile_id, fp.id AS faculty_profile_id, fp.department_id AS fac_dept_id,
                (SELECT se.branch_id FROM student_enrollments se WHERE se.student_id = sp.id AND se.status = 'active' ORDER BY se.created_at DESC LIMIT 1) AS enr_branch_id,
                (SELECT se.academic_year_id FROM student_enrollments se WHERE se.student_id = sp.id AND se.status = 'active' ORDER BY se.created_at DESC LIMIT 1) AS enr_year_id,
                r.name AS role_name
         FROM users u
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
         LEFT JOIN roles r ON r.id = u.role_id
         WHERE u.id = $1
         LIMIT 1`,
        [payload.user_id]
      );
      if (!userRes.rows.length) throw new ApiError(404, 'User account not found.');
      const u = userRes.rows[0];

      const existing = await client.query(`SELECT * FROM library_memberships WHERE user_id = $1 FOR UPDATE`, [u.id]);
      if (existing.rows.length) {
        return existing.rows[0];
      }

      const category = payload.member_category
        || (u.student_profile_id ? 'student' : u.faculty_profile_id ? 'faculty' : 'staff');
      const polRes = await client.query(
        `SELECT max_books_allowed FROM library_circulation_policies WHERE member_category = $1 AND is_active = TRUE ORDER BY priority_order ASC LIMIT 1`,
        [category]
      );
      const defaultMax = polRes.rows[0]?.max_books_allowed || (category === 'faculty' ? 10 : 3);
      const maxBooks = payload.max_books_allowed || defaultMax;

      const ayRes = await client.query(`SELECT id FROM academic_years WHERE is_current = TRUE LIMIT 1`);
      const ayId = payload.academic_year_id || u.enr_year_id || ayRes.rows[0]?.id || null;
      const memberNumber = `LIB-${category === 'faculty' ? 'FAC' : category === 'student' ? 'STU' : 'STF'}-${String(Date.now()).slice(-6)}`;

      const ins = await client.query(
        `INSERT INTO library_memberships (
           member_number, user_id, student_profile_id, faculty_profile_id, member_category,
           department_id, branch_id, academic_year_id, start_date, expiry_date, status, max_books_allowed
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_DATE, COALESCE($9::date, (CURRENT_DATE + INTERVAL '365 days')::date), 'active', $10)
         RETURNING *`,
        [
          memberNumber, u.id, u.student_profile_id || null, u.faculty_profile_id || null, category,
          payload.department_id || u.fac_dept_id || null, payload.branch_id || u.enr_branch_id || null, ayId,
          payload.expiry_date || null, maxBooks,
        ]
      );
      await logLibraryAuditTx(client, actorId, 'CREATE_MEMBERSHIP', 'library_membership', ins.rows[0].id, {
        member_number: memberNumber,
        user_id: u.id,
        category,
      });
      return ins.rows[0];
    });
  },

  async updateMembershipStatus(id, payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE library_memberships
         SET status = $2,
             suspension_reason = COALESCE($3, suspension_reason),
             expiry_date = COALESCE($4::date, expiry_date),
             max_books_allowed = COALESCE($5, max_books_allowed),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [id, payload.status, payload.suspension_reason || null, payload.expiry_date || null, payload.max_books_allowed || null]
      );
      if (!res.rows.length) throw new ApiError(404, 'Library membership not found.');
      await logLibraryAuditTx(client, actorId, 'UPDATE_MEMBERSHIP_STATUS', 'library_membership', id, payload);
      return res.rows[0];
    });
  },

  async savePolicy(payload, actorId) {
    return withTransaction(async (client) => {
      let row;
      if (payload.id) {
        const res = await client.query(
          `UPDATE library_circulation_policies
           SET code = $2, name = $3, member_category = $4, branch_id = $5, book_category_id = $6,
               library_location_id = $7, max_books_allowed = $8, loan_duration_days = $9, max_renewals = $10,
               renewal_duration_days = $11, grace_period_days = $12, fine_amount_per_day = $13,
               max_fine_limit = $14, allow_reservations = $15, allow_reference_borrowing = $16,
               allow_self_renewal = $17, suspension_on_overdue_days = $18, is_active = $19, updated_at = CURRENT_TIMESTAMP
           WHERE id = $1
           RETURNING *`,
          [
            payload.id, payload.code, payload.name, payload.member_category, payload.branch_id || null,
            payload.book_category_id || null, payload.library_location_id || null, payload.max_books_allowed,
            payload.loan_duration_days, payload.max_renewals, payload.renewal_duration_days, payload.grace_period_days,
            payload.fine_amount_per_day, payload.max_fine_limit, payload.allow_reservations,
            payload.allow_reference_borrowing, payload.allow_self_renewal, payload.suspension_on_overdue_days,
            payload.is_active,
          ]
        );
        if (!res.rows.length) throw new ApiError(404, 'Policy not found.');
        row = res.rows[0];
      } else {
        const res = await client.query(
          `INSERT INTO library_circulation_policies (
             code, name, member_category, branch_id, book_category_id, library_location_id,
             max_books_allowed, loan_duration_days, max_renewals, renewal_duration_days, grace_period_days,
             fine_amount_per_day, max_fine_limit, allow_reservations, allow_reference_borrowing,
             allow_self_renewal, suspension_on_overdue_days, is_active
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
           ON CONFLICT (code) DO UPDATE SET
             name = EXCLUDED.name,
             max_books_allowed = EXCLUDED.max_books_allowed,
             loan_duration_days = EXCLUDED.loan_duration_days,
             fine_amount_per_day = EXCLUDED.fine_amount_per_day,
             updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [
            payload.code, payload.name, payload.member_category, payload.branch_id || null,
            payload.book_category_id || null, payload.library_location_id || null, payload.max_books_allowed,
            payload.loan_duration_days, payload.max_renewals, payload.renewal_duration_days, payload.grace_period_days,
            payload.fine_amount_per_day, payload.max_fine_limit, payload.allow_reservations,
            payload.allow_reference_borrowing, payload.allow_self_renewal, payload.suspension_on_overdue_days,
            payload.is_active,
          ]
        );
        row = res.rows[0];
      }
      await logLibraryAuditTx(client, actorId, 'SAVE_POLICY', 'library_policy', row.id, { code: row.code });
      return row;
    });
  },

  async listInventorySessions() {
    const res = await query(`
      SELECT s.*, l.name AS location_name, c.name AS category_name, u.email AS started_by_name
      FROM library_inventory_sessions s
      LEFT JOIN libraries l ON l.id = s.library_location_id
      LEFT JOIN library_categories c ON c.id = s.category_filter
      LEFT JOIN users u ON u.id = s.started_by_user_id
      ORDER BY s.created_at DESC
      LIMIT 50
    `);
    return res.rows;
  },

  async createInventorySession(payload, actorId) {
    return withTransaction(async (client) => {
      const code = payload.session_code || `AUDIT-${String(Date.now()).slice(-6)}`;
      const params = [];
      const conds = [`cp.is_deleted = FALSE AND cp.status NOT IN ('withdrawn', 'archived')`];
      if (payload.library_location_id) {
        params.push(payload.library_location_id);
        conds.push(`cp.library_location_id = $${params.length}`);
      }
      if (payload.shelf_filter) {
        params.push(payload.shelf_filter);
        conds.push(`cp.shelf_location = $${params.length}`);
      }
      const countRes = await client.query(`SELECT COUNT(*)::int AS expected_count FROM library_book_copies cp WHERE ${conds.join(' AND ')}`, params);
      const expected = countRes.rows[0]?.expected_count || 0;

      const ins = await client.query(
        `INSERT INTO library_inventory_sessions (
           session_code, session_name, library_location_id, category_filter, shelf_filter,
           started_by_user_id, total_expected_count, notes
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [code, payload.session_name, payload.library_location_id || null, payload.category_filter || null, payload.shelf_filter || null, actorId || null, expected, payload.notes || null]
      );
      await logLibraryAuditTx(client, actorId, 'START_INVENTORY_AUDIT', 'library_inventory_session', ins.rows[0].id, { code, expected });
      return ins.rows[0];
    });
  },

  async scanBarcodeInSession(sessionId, payload, actorId) {
    return withTransaction(async (client) => {
      const sessRes = await client.query(`SELECT * FROM library_inventory_sessions WHERE id = $1 FOR UPDATE`, [sessionId]);
      if (!sessRes.rows.length) throw new ApiError(404, 'Inventory audit session not found.');
      if (sessRes.rows[0].status !== 'in_progress') throw new ApiError(409, 'Audit session is already closed.');

      const copyRes = await client.query(
        `SELECT cp.*, b.title AS book_title FROM library_book_copies cp JOIN library_books b ON b.id = cp.book_id
         WHERE cp.barcode = $1 OR cp.accession_number = $1 LIMIT 1`,
        [payload.barcode]
      );
      if (!copyRes.rows.length) throw new ApiError(404, `No physical copy found for barcode/accession "${payload.barcode}".`);
      const copy = copyRes.rows[0];

      const dupScan = await client.query(`SELECT id FROM library_inventory_scans WHERE session_id = $1 AND copy_id = $2`, [sessionId, copy.id]);
      const verStatus = dupScan.rows.length ? 'duplicate' : payload.verification_status;

      const scanIns = await client.query(
        `INSERT INTO library_inventory_scans (
           session_id, copy_id, scanned_barcode, scanned_location, expected_location, verification_status, scanned_by_user_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [sessionId, copy.id, payload.barcode, payload.scanned_location || null, copy.shelf_location || null, verStatus, actorId || null]
      );

      await client.query(
        `UPDATE library_inventory_sessions
         SET scanned_count = scanned_count + 1,
             verified_count = verified_count + $2,
             misplaced_count = misplaced_count + $3,
             damaged_count = damaged_count + $4,
             discrepancies_count = discrepancies_count + $5,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [
          sessionId,
          verStatus === 'verified' ? 1 : 0,
          verStatus === 'misplaced' ? 1 : 0,
          verStatus === 'damaged' ? 1 : 0,
          verStatus === 'misplaced' || verStatus === 'damaged' ? 1 : 0,
        ]
      );
      return { scan: scanIns.rows[0], copy };
    });
  },

  async completeInventorySession(sessionId, actorId) {
    return withTransaction(async (client) => {
      const sessRes = await client.query(`SELECT * FROM library_inventory_sessions WHERE id = $1 FOR UPDATE`, [sessionId]);
      if (!sessRes.rows.length) throw new ApiError(404, 'Inventory audit session not found.');
      const sess = sessRes.rows[0];
      const missingCount = Math.max(0, Number(sess.total_expected_count || 0) - Number(sess.verified_count || 0));
      const upd = await client.query(
        `UPDATE library_inventory_sessions
         SET status = 'completed',
             missing_count = $2,
             discrepancies_count = discrepancies_count + $2,
             completed_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [sessionId, missingCount]
      );
      await logLibraryAuditTx(client, actorId, 'COMPLETE_INVENTORY_AUDIT', 'library_inventory_session', sessionId, { missingCount });
      return upd.rows[0];
    });
  },

  async updateSettings(payload, actorId) {
    return withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE library_settings
         SET parent_view_enabled = COALESCE($1, parent_view_enabled),
             default_hold_hours = COALESCE($2, default_hold_hours),
             auto_overdue_suspension_days = COALESCE($3, auto_overdue_suspension_days),
             fine_receipt_prefix = COALESCE($4, fine_receipt_prefix),
             loan_number_prefix = COALESCE($5, loan_number_prefix),
             allow_faculty_reference_loan = COALESCE($6, allow_faculty_reference_loan),
             allow_student_self_renewal = COALESCE($7, allow_student_self_renewal),
             reading_room_max_hours = COALESCE($8, reading_room_max_hours),
             updated_by = $9,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = 1
         RETURNING *`,
        [
          payload.parent_view_enabled, payload.default_hold_hours, payload.auto_overdue_suspension_days,
          payload.fine_receipt_prefix, payload.loan_number_prefix, payload.allow_faculty_reference_loan,
          payload.allow_student_self_renewal, payload.reading_room_max_hours, actorId || null,
        ]
      );
      await logLibraryAuditTx(client, actorId, 'UPDATE_LIBRARY_SETTINGS', 'library_settings', '1', payload);
      return res.rows[0];
    });
  },

  async listActivityLogs() {
    const res = await query(`
      SELECT al.*, u.email AS actor_name, u.email AS actor_email
      FROM library_audit_logs al
      LEFT JOIN users u ON u.id = al.actor_id
      ORDER BY al.created_at DESC
      LIMIT 150
    `);
    return res.rows;
  },
};
