# 🗄️ LinkVault - Database Schema Documentation

## 1. High-Level Entity Relationship Diagram (ERD)

The database consists of two primary entities: **Users** and **Links**. There is a **One-to-Many (1:N)** relationship between them (One User can own multiple Links).

```mermaid
erDiagram
    USERS ||--o{ LINKS : "owns"
    USERS {
        integer id PK
        string email UK
        string password "Hashed (Bcrypt)"
    }
    LINKS {
        string id PK "NanoID (10 chars)"
        integer userId FK
        string deleteToken "NanoID (20 chars)"
        string type "'file' OR 'text'"
        string content "Text data (if type=text)"
        string filePath "Path on disk (if type=file)"
        string originalName "Original filename"
        string password "Hashed Link Password"
        integer views "Current Count"
        integer maxViews "View Limit"
        datetime expiresAt
        datetime createdAt
    }
```

## 2. SQL Table Definitions (DDL)

These are the exact Data Definition Language (DDL) commands used in your `server/index.js` to create the structure.

### Table A: `users`

Stores account information for registered members.

```sql
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,  -- Unique numeric ID
    email TEXT UNIQUE,                     -- Login email (Must be unique)
    password TEXT                          -- Bcrypt hash of the user's password
);
```

### Table B: `links`

Stores metadata for every uploaded file or text snippet.

```sql
CREATE TABLE IF NOT EXISTS links (
    id TEXT PRIMARY KEY,                   -- Public ID (e.g., 'Xy9AzP2')
    deleteToken TEXT,                      -- Secret token for manual deletion
    userId INTEGER,                        -- Foreign Key linking to users.id
    type TEXT,                             -- Enum: 'file' or 'text'
    content TEXT,                          -- The secret text (NULL if type is file)
    filePath TEXT,                         -- Server path 'uploads/...' (NULL if text)
    originalName TEXT,                     -- Name for download (e.g. 'resume.pdf')
    password TEXT,                         -- Bcrypt hash for link protection
    views INTEGER DEFAULT 0,               -- Current view count
    maxViews INTEGER,                      -- Max allowed views (NULL = infinite)
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP, -- Auto-timestamp
    expiresAt DATETIME                     -- ISO8601 String for expiration
);
```

## 3. Detailed Column Dictionary

Use this section for your Project Documentation or to explain the schema during an interview.

### Entity: `users`

| Column Name | Data Type | Constraints | Description |
|-------------|-----------|-------------|-------------|
| `id` | INTEGER | PRIMARY KEY, AUTOINCREMENT | Unique identifier for each user |
| `email` | TEXT | UNIQUE, NOT NULL | User's email address for authentication |
| `password` | TEXT | NOT NULL | Bcrypt-hashed password (never stored in plain text) |

### Entity: `links`

| Column Name | Data Type | Constraints | Description & Usage |
|-------------|-----------|-------------|---------------------|
| `id` | TEXT | PRIMARY KEY | The Public ID. We use a 10-char NanoID (URL-safe) instead of an integer. This prevents "Enumeration Attacks" (hackers guessing view/1, view/2, etc.). |
| `deleteToken` | TEXT | NOT NULL | A secondary 20-char secret. Required to delete the file. It is never shown to the public viewer, only to the uploader. |
| `userId` | INTEGER | FOREIGN KEY, NULLABLE | Links this upload to a specific user. If NULL, it means the upload was done by a "Guest." |
| `type` | TEXT | NOT NULL | Discriminator column. Values are either `text` (store data in DB) or `file` (store data on Disk). |
| `content` | TEXT | NULLABLE | The secret text content (only populated if `type='text'`). NULL for file uploads. |
| `filePath` | TEXT | NULLABLE | Points to the physical location on the server's disk (e.g., `uploads/xy7z-data.pdf`). Keeps the DB size small. NULL for text shares. |
| `originalName` | TEXT | NULLABLE | Original filename provided by the user. Used for download headers and display purposes. |
| `password` | TEXT | NULLABLE | If set, this stores a hashed version of the link's password. We never store plain text passwords. NULL means no password protection. |
| `views` | INTEGER | DEFAULT 0 | Current number of times this link has been accessed. Incremented on each view. |
| `maxViews` | INTEGER | NULLABLE | Maximum allowed views before the link expires. NULL means unlimited views. |
| `createdAt` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Timestamp of when the link was created. Auto-populated by SQLite. |
| `expiresAt` | DATETIME | NOT NULL | Critical for the Cron Job. The background worker compares `CURRENT_TIME > expiresAt` to find rows to delete. |

## 4. Design Decisions & Trade-offs

### Why not store files INSIDE the database (BLOB)?

**Decision**: We store `filePath` (string) in the DB and the actual file in the `uploads/` folder.

**Reasoning**: 
- Storing large binary files (BLOBs) in SQLite bloats the database file rapidly, slowing down queries and backups.
- The filesystem is optimized for file storage; the database is optimized for metadata.
- Separation of concerns: Database handles relationships and queries, filesystem handles binary data.
- Easier backup strategy: Database can be backed up separately from uploaded files.

### Why NanoID instead of Auto-Increment ID for Links?

**Decision**: `id` is a random string (e.g., `V1StG9Y`), not a number (1, 2, 3).

**Reasoning**:
- **Security**: Prevents users from guessing other links by simply changing the URL number.
- **Uniqueness**: NanoID has a negligible collision probability, making it safe for distributed systems.
- **URL-Safe**: NanoID uses characters that don't require URL encoding.
- **Obfuscation**: Makes it harder for attackers to enumerate and discover all uploaded content.

### Handling "Guest" vs. "Registered" Uploads

**Decision**: The `userId` column is nullable.

**Reasoning**: 
This allows us to use a single table for both types of users:
- If `userId` is `NULL` → It's a Guest upload (Anonymous).
- If `userId` is `5` → It belongs to User #5 (appears in their dashboard).

**Benefits**:
- Simplified schema (no need for separate guest_links table)
- Easier migration path (guests can "claim" their uploads by creating an account)
- Unified query logic for both user types

### Two-Token Security Architecture

**Decision**: Separate `id` (public) and `deleteToken` (private) fields.

**Reasoning**:
- **Defense in Depth**: Even if someone discovers a link ID, they cannot delete it without the secret token.
- **Principle of Least Privilege**: Viewers get read access via `id`, but only the uploader has deletion rights via `deleteToken`.
- **Non-repudiation**: The delete token serves as proof of ownership.

### Dual Expiration Strategy

**Decision**: Support both time-based (`expiresAt`) and view-based (`maxViews`) expiration.

**Reasoning**:
- **Flexibility**: Users can choose whichever model fits their use case.
- **Security**: Sensitive files can be set to expire after a single view.
- **Resource Management**: Time-based expiration ensures abandoned files don't consume disk space indefinitely.

## 5. Indexing Strategy

### Recommended Indexes for Production

```sql
-- Speed up user lookup during authentication
CREATE INDEX idx_users_email ON users(email);

-- Speed up user's dashboard query (fetching all their uploads)
CREATE INDEX idx_links_userId ON links(userId);

-- Speed up expiration cleanup job
CREATE INDEX idx_links_expiresAt ON links(expiresAt);

-- Composite index for expired file cleanup
CREATE INDEX idx_links_cleanup ON links(expiresAt, filePath) WHERE filePath IS NOT NULL;
```

## 6. Sample Queries

### Insert a New File Upload

```sql
INSERT INTO links (
    id, deleteToken, userId, type, filePath, 
    originalName, password, maxViews, expiresAt
) VALUES (
    'Xy9AzP2F4k',                    -- NanoID
    'dK3mN8pQ7rT2vW5xY9zA',         -- Delete token
    5,                               -- User ID (or NULL for guest)
    'file',                          -- Type
    'uploads/1234567890-document.pdf', -- File path
    'confidential-report.pdf',       -- Original name
    '$2b$10$...',                    -- Bcrypt hash (or NULL)
    3,                               -- Max 3 views
    '2026-02-16 10:30:00'            -- Expires tomorrow
);
```

### Fetch User's Active Uploads

```sql
SELECT id, originalName, views, maxViews, expiresAt, createdAt
FROM links
WHERE userId = 5
  AND (expiresAt > datetime('now') OR expiresAt IS NULL)
  AND (maxViews IS NULL OR views < maxViews)
ORDER BY createdAt DESC;
```

### Cleanup Expired Links (Cron Job)

```sql
SELECT id, filePath
FROM links
WHERE expiresAt <= datetime('now')
   OR (maxViews IS NOT NULL AND views >= maxViews);
```

## 7. Security Considerations

### Password Hashing

- **User Passwords**: Hashed using bcrypt with salt rounds ≥ 10
- **Link Passwords**: Also bcrypt-hashed, never stored in plain text
- **Comparison**: Always use `bcrypt.compare()` for verification

### SQL Injection Prevention

- All queries use parameterized statements
- Example: `db.run("SELECT * FROM links WHERE id = ?", [userInput])`

### Data Validation

- File extension validation before storage
- MIME type checking in Multer middleware
- Size limits enforced at upload time

## 8. Backup & Recovery Strategy

### Database Backup

```bash
# Create a backup of the SQLite database
sqlite3 database.sqlite ".backup 'backup-$(date +%Y%m%d).sqlite'"
```

### File System Backup

```bash
# Create a tarball of uploaded files
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz uploads/
```

## 9. Migration Path to Production

### From SQLite to PostgreSQL

If scaling beyond single-server deployment:

```sql
-- PostgreSQL equivalent schema
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL
);

CREATE TABLE links (
    id VARCHAR(10) PRIMARY KEY,
    delete_token VARCHAR(20) NOT NULL,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(10) NOT NULL CHECK (type IN ('file', 'text')),
    content TEXT,
    file_path VARCHAR(500),
    original_name VARCHAR(255),
    password VARCHAR(255),
    views INTEGER DEFAULT 0,
    max_views INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    expires_at TIMESTAMP NOT NULL
);
```

## 10. Database Statistics

### Current Limitations (SQLite)

- **Max Database Size**: 281 TB (theoretical)
- **Practical Limit**: ~1-10 GB for optimal performance
- **Concurrent Writes**: Limited (single writer at a time)
- **Concurrent Reads**: Unlimited

### When to Migrate

Consider PostgreSQL/MySQL when:
- Upload volume exceeds 1000 files/day
- Multiple server instances needed
- Advanced features required (replication, sharding)
- Database size approaches 5-10 GB

---

## 📚 Additional Resources

- [SQLite Documentation](https://www.sqlite.org/docs.html)
- [NanoID - Unique String ID Generator](https://github.com/ai/nanoid)
- [Bcrypt - Password Hashing](https://github.com/kelektiv/node.bcrypt.js)