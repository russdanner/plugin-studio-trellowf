package plugins.org.rd.plugin.crafterwf.db

import org.slf4j.Logger
import org.slf4j.LoggerFactory

class SchemaMigrator {

    private static final Logger logger = LoggerFactory.getLogger(SchemaMigrator)
    private static final String LOCK_NAME = 'crafter_workflow_schema_migrate'
    private static final int LATEST_SCHEMA_VERSION = 6

    private final WorkflowDb db

    SchemaMigrator(WorkflowDb db) {
        this.db = db
    }

    void migrateIfNeeded() {
        db.withSql { sql ->
            if (isSchemaReady(sql)) {
                return
            }

            def locked = false
            for (int attempt = 0; attempt < 5 && !locked; attempt++) {
                locked = sql.firstRow('SELECT GET_LOCK(?, 10) AS acquired', [LOCK_NAME])?.acquired == 1
            }
            if (!locked) {
                if (isSchemaReady(sql)) {
                    return
                }
                logger.warn('Could not acquire schema migration lock for `{}`; deferring migration', db.schemaName)
                return
            }
            try {
                if (isSchemaReady(sql)) {
                    return
                }
                sql.execute('CREATE SCHEMA IF NOT EXISTS ' + db.qualifiedSchema())
                ensureVersionTable(sql)
                def current = currentVersion(sql)
                if (current < 1) {
                    applyV001(sql)
                    recordVersion(sql, 1, 'Initial workflow schema')
                }
                current = currentVersion(sql)
                if (current < 2 || !tableExists(sql, 'wf_comment')) {
                    applyV002(sql)
                }
                if (currentVersion(sql) < 2) {
                    recordVersion(sql, 2, 'Generic comment targets')
                }
                current = currentVersion(sql)
                if (current < 3 || !columnExists(sql, 'wf_comment', 'archived_on')) {
                    applyV003(sql)
                }
                if (currentVersion(sql) < 3) {
                    recordVersion(sql, 3, 'Comment archive support')
                }
                current = currentVersion(sql)
                if (current < 4 || !notificationTableReady(sql)) {
                    applyV004(sql)
                }
                if (currentVersion(sql) < 4) {
                    recordVersion(sql, 4, 'User notifications')
                }
                current = currentVersion(sql)
                if (current < 5 || !taskTableReady(sql)) {
                    applyV005(sql)
                }
                if (currentVersion(sql) < 5) {
                    recordVersion(sql, 5, 'Tasks')
                }
                current = currentVersion(sql)
                if (current < 6 || !auditTableReady(sql)) {
                    applyV006(sql)
                }
                if (currentVersion(sql) < 6) {
                    recordVersion(sql, 6, 'Audit log')
                }
            } finally {
                sql.execute('SELECT RELEASE_LOCK(?)', [LOCK_NAME])
            }
        }
    }

    private boolean isSchemaReady(sql) {
        try {
            def schemaRow = sql.firstRow(
                'SELECT COUNT(*) AS c FROM information_schema.schemata WHERE LOWER(schema_name) = LOWER(?)',
                [db.schemaName]
            )
            if (!schemaRow || (schemaRow.c as int) == 0) {
                return false
            }
            if (!tableExists(sql, 'wf_comment')) {
                return false
            }
            if (!columnExists(sql, 'wf_comment', 'archived_on')) {
                return false
            }
            if (!notificationTableReady(sql)) {
                return false
            }
            if (!taskTableReady(sql)) {
                return false
            }
            if (!auditTableReady(sql)) {
                return false
            }
            def versionRow = sql.firstRow('SELECT MAX(version) AS v FROM ' + db.table('wf_schema_version'))
            def version = versionRow?.v != null ? versionRow.v as int : 0
            return version >= LATEST_SCHEMA_VERSION
        } catch (Exception ignored) {
            return false
        }
    }

    Map getStatus() {
        try {
            return db.withSql { sql ->
                def schemaRow = sql.firstRow(
                    'SELECT COUNT(*) AS c FROM information_schema.schemata WHERE LOWER(schema_name) = LOWER(?)',
                    [db.schemaName]
                )
                if (!schemaRow || (schemaRow.c as int) == 0) {
                    return [installed: false, schemaName: db.schemaName, version: 0]
                }
                try {
                    def versionRow = sql.firstRow(
                        'SELECT MAX(version) AS v FROM ' + db.table('wf_schema_version')
                    )
                    def version = versionRow?.v != null ? versionRow.v as int : 0
                    def commentTableReady = false
                    def archiveColumnsReady = false
                    try {
                        commentTableReady = tableExists(sql, 'wf_comment')
                        archiveColumnsReady = commentTableReady && columnExists(sql, 'wf_comment', 'archived_on')
                    } catch (Exception ignored) {
                        commentTableReady = false
                        archiveColumnsReady = false
                    }
                    def notificationReady = false
                    try {
                        notificationReady = notificationTableReady(sql)
                    } catch (Exception ignored) {
                        notificationReady = false
                    }
                    def taskReady = false
                    try {
                        taskReady = taskTableReady(sql)
                    } catch (Exception ignored) {
                        taskReady = false
                    }
                    def auditReady = false
                    try {
                        auditReady = auditTableReady(sql)
                    } catch (Exception ignored) {
                        auditReady = false
                    }
                    return [
                        installed  : version >= LATEST_SCHEMA_VERSION && commentTableReady && archiveColumnsReady && notificationReady && taskReady && auditReady,
                        schemaName : db.schemaName,
                        version    : version
                    ]
                } catch (Exception tableError) {
                    return [installed: false, schemaName: db.schemaName, version: 0, detail: tableError.message]
                }
            }
        } catch (Exception e) {
            return [installed: false, schemaName: db.schemaName, version: 0, error: e.message]
        }
    }

    private void ensureVersionTable(sql) {
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_schema_version') + ''' (
              version INT NOT NULL PRIMARY KEY,
              description VARCHAR(255),
              applied_on DATETIME NOT NULL
            )''')
    }

    private int currentVersion(sql) {
        def row = sql.firstRow('SELECT MAX(version) AS v FROM ' + db.table('wf_schema_version'))
        return row?.v != null ? row.v as int : 0
    }

    private void recordVersion(sql, int version, String description) {
        sql.executeInsert(
            'INSERT INTO ' + db.table('wf_schema_version') + ' (version, description, applied_on) VALUES (?, ?, ?)',
            [version, description, new Date()]
        )
    }

    private void applyV001(sql) {
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_workflow') + ''' (
              id CHAR(36) NOT NULL PRIMARY KEY,
              site_id VARCHAR(255) NOT NULL,
              name VARCHAR(255) NOT NULL,
              description TEXT,
              background_url VARCHAR(512),
              position INT NOT NULL DEFAULT 0,
              is_default TINYINT(1) NOT NULL DEFAULT 0,
              created_by BIGINT,
              created_on DATETIME NOT NULL,
              modified_by BIGINT,
              modified_on DATETIME NOT NULL,
              INDEX idx_workflow_site (site_id)
            )''')
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_workflow_step') + ''' (
              id CHAR(36) NOT NULL PRIMARY KEY,
              workflow_id CHAR(36) NOT NULL,
              site_id VARCHAR(255) NOT NULL,
              name VARCHAR(255) NOT NULL,
              description TEXT,
              position DECIMAL(20,10) NOT NULL,
              color VARCHAR(64),
              is_terminal TINYINT(1) NOT NULL DEFAULT 0,
              created_on DATETIME NOT NULL,
              modified_on DATETIME NOT NULL,
              INDEX idx_workflow_step_workflow (workflow_id, position)
            )''')
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_workflow_package') + ''' (
              id CHAR(36) NOT NULL PRIMARY KEY,
              workflow_id CHAR(36) NOT NULL,
              workflow_step_id CHAR(36) NOT NULL,
              site_id VARCHAR(255) NOT NULL,
              title VARCHAR(512) NOT NULL,
              description TEXT,
              position DECIMAL(20,10) NOT NULL,
              cover_color VARCHAR(64),
              status VARCHAR(16) NOT NULL DEFAULT 'active',
              created_by BIGINT,
              created_on DATETIME NOT NULL,
              modified_by BIGINT,
              modified_on DATETIME NOT NULL,
              closed_on DATETIME,
              INDEX idx_workflow_package_step (workflow_step_id, position),
              INDEX idx_workflow_package_workflow_status (workflow_id, status)
            )''')
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_workflow_package_content_ref') + ''' (
              id CHAR(36) NOT NULL PRIMARY KEY,
              workflow_package_id CHAR(36) NOT NULL,
              site_id VARCHAR(255) NOT NULL,
              content_path VARCHAR(1024) NOT NULL,
              display_name VARCHAR(512) NOT NULL,
              sort_order INT NOT NULL DEFAULT 0,
              created_by BIGINT,
              created_on DATETIME NOT NULL,
              UNIQUE KEY uk_content_ref (workflow_package_id, content_path(255)),
              INDEX idx_content_ref_package (workflow_package_id, sort_order)
            )''')
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_workflow_package_link') + ''' (
              id CHAR(36) NOT NULL PRIMARY KEY,
              workflow_package_id CHAR(36) NOT NULL,
              site_id VARCHAR(255) NOT NULL,
              name VARCHAR(512) NOT NULL,
              url VARCHAR(2048) NOT NULL,
              sort_order INT NOT NULL DEFAULT 0,
              created_on DATETIME NOT NULL,
              INDEX idx_link_package (workflow_package_id, sort_order)
            )''')
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_comment') + ''' (
              id CHAR(36) NOT NULL PRIMARY KEY,
              site_id VARCHAR(255) NOT NULL,
              target_id VARCHAR(1024) NOT NULL,
              target_type VARCHAR(64) NOT NULL,
              author_id BIGINT NOT NULL,
              author_username VARCHAR(255),
              body TEXT NOT NULL,
              created_on DATETIME NOT NULL,
              resolved_on DATETIME,
              resolved_by BIGINT,
              archived_on DATETIME,
              archived_by BIGINT,
              workflow_id CHAR(36),
              workflow_step_id CHAR(36),
              INDEX idx_comment_target (site_id, target_type, target_id(255), created_on),
              INDEX idx_comment_unresolved (site_id, target_type, target_id(255), resolved_on)
            )''')
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_notification') + ''' (
              id CHAR(36) NOT NULL PRIMARY KEY,
              site_id VARCHAR(255) NOT NULL,
              user_id BIGINT NOT NULL,
              title VARCHAR(512) NOT NULL,
              message TEXT,
              target_type VARCHAR(64),
              target_id VARCHAR(1024),
              read_b TINYINT(1) NOT NULL DEFAULT 0,
              resolved_b TINYINT(1) NOT NULL DEFAULT 0,
              archived_b TINYINT(1) NOT NULL DEFAULT 0,
              created_on DATETIME NOT NULL,
              modified_on DATETIME NOT NULL,
              INDEX idx_notif_user_list (site_id, user_id, archived_b, created_on),
              INDEX idx_notif_user_unread (site_id, user_id, read_b, archived_b)
            )''')
        sql.execute('CREATE TABLE IF NOT EXISTS ' + db.table('wf_user_notification_preference') + ''' (
              site_id VARCHAR(255) NOT NULL,
              user_id BIGINT NOT NULL,
              delivery_mode VARCHAR(32) NOT NULL DEFAULT 'immediate',
              summary_time VARCHAR(16),
              email_enabled TINYINT(1) NOT NULL DEFAULT 1,
              modified_on DATETIME NOT NULL,
              PRIMARY KEY (site_id, user_id)
            )''')
        logger.info('Applied crafter-workflow schema migration V001 to `{}`', db.schemaName)
    }

    private void applyV002(sql) {
        def commentTable = db.table('wf_comment')
        def legacyTable = db.table('wf_workflow_package_comment')
        def commentExists = tableExists(sql, 'wf_comment')
        def legacyExists = tableExists(sql, 'wf_workflow_package_comment')

        if (!commentExists) {
            sql.execute('CREATE TABLE IF NOT EXISTS ' + commentTable + ''' (
                  id CHAR(36) NOT NULL PRIMARY KEY,
                  site_id VARCHAR(255) NOT NULL,
                  target_id VARCHAR(1024) NOT NULL,
                  target_type VARCHAR(64) NOT NULL,
                  author_id BIGINT NOT NULL,
                  author_username VARCHAR(255),
                  body TEXT NOT NULL,
                  created_on DATETIME NOT NULL,
                  resolved_on DATETIME,
                  resolved_by BIGINT,
                  archived_on DATETIME,
                  archived_by BIGINT,
                  workflow_id CHAR(36),
                  workflow_step_id CHAR(36),
                  INDEX idx_comment_target (site_id, target_type, target_id(255), created_on),
                  INDEX idx_comment_unresolved (site_id, target_type, target_id(255), resolved_on)
                )''')
        }

        if (legacyExists) {
            def existingCount = sql.firstRow('SELECT COUNT(*) AS c FROM ' + commentTable)?.c ?: 0
            if ((existingCount as int) == 0) {
                sql.execute(
                    'INSERT INTO ' + commentTable +
                    ' (id, site_id, target_id, target_type, author_id, author_username, body, created_on, ' +
                    'resolved_on, resolved_by, workflow_id, workflow_step_id) ' +
                    'SELECT id, site_id, workflow_package_id, \'workflow_package\', author_id, author_username, body, ' +
                    'created_on, resolved_on, resolved_by, workflow_id, workflow_step_id FROM ' + legacyTable
                )
            }
            sql.execute('DROP TABLE ' + legacyTable)
        }

        logger.info('Applied crafter-workflow schema migration V002 to `{}`', db.schemaName)
    }

    private void applyV003(sql) {
        def commentTable = db.table('wf_comment')
        if (!columnExists(sql, 'wf_comment', 'archived_on')) {
            sql.execute('ALTER TABLE ' + commentTable + ' ADD COLUMN archived_on DATETIME NULL')
        }
        if (!columnExists(sql, 'wf_comment', 'archived_by')) {
            sql.execute('ALTER TABLE ' + commentTable + ' ADD COLUMN archived_by BIGINT NULL')
        }
        logger.info('Applied crafter-workflow schema migration V003 to `{}`', db.schemaName)
    }

    private void applyV004(sql) {
        def table = db.table('wf_notification')
        if (tableExists(sql, 'wf_notification') && !notificationTableReady(sql)) {
            sql.execute('DROP TABLE ' + table)
        }
        if (!tableExists(sql, 'wf_notification')) {
            sql.execute('CREATE TABLE ' + table + ''' (
                  id CHAR(36) NOT NULL PRIMARY KEY,
                  site_id VARCHAR(255) NOT NULL,
                  user_id BIGINT NOT NULL,
                  title VARCHAR(512) NOT NULL,
                  message TEXT,
                  target_type VARCHAR(64),
                  target_id VARCHAR(1024),
                  read_b TINYINT(1) NOT NULL DEFAULT 0,
                  resolved_b TINYINT(1) NOT NULL DEFAULT 0,
                  archived_b TINYINT(1) NOT NULL DEFAULT 0,
                  created_on DATETIME NOT NULL,
                  modified_on DATETIME NOT NULL,
                  INDEX idx_notif_user_list (site_id, user_id, archived_b, created_on),
                  INDEX idx_notif_user_unread (site_id, user_id, read_b, archived_b)
                )''')
        }
        logger.info('Applied crafter-workflow schema migration V004 to `{}`', db.schemaName)
    }

    private void applyV005(sql) {
        def table = db.table('wf_task')
        if (!tableExists(sql, 'wf_task')) {
            sql.execute('CREATE TABLE ' + table + ''' (
                  id CHAR(36) NOT NULL PRIMARY KEY,
                  site_id VARCHAR(255) NOT NULL,
                  title VARCHAR(512) NOT NULL,
                  priority VARCHAR(16) NOT NULL DEFAULT 'medium',
                  assignee_id BIGINT NOT NULL,
                  assignee_username VARCHAR(255),
                  due_on DATETIME NULL,
                  complete_b TINYINT(1) NOT NULL DEFAULT 0,
                  archived_b TINYINT(1) NOT NULL DEFAULT 0,
                  target_type VARCHAR(64),
                  target_id VARCHAR(1024),
                  created_on DATETIME NOT NULL,
                  modified_on DATETIME NOT NULL,
                  completed_on DATETIME NULL,
                  INDEX idx_task_assignee (site_id, assignee_id, archived_b, complete_b, due_on),
                  INDEX idx_task_target (site_id, target_type, target_id(255), archived_b)
                )''')
        }
        logger.info('Applied crafter-workflow schema migration V005 to `{}`', db.schemaName)
    }

    private void applyV006(sql) {
        def table = db.table('wf_audit_log')
        if (!tableExists(sql, 'wf_audit_log')) {
            sql.execute('CREATE TABLE ' + table + ''' (
                  id CHAR(36) NOT NULL PRIMARY KEY,
                  site_id VARCHAR(255) NOT NULL,
                  user_id BIGINT,
                  username VARCHAR(255) NOT NULL,
                  operation VARCHAR(64) NOT NULL,
                  target_type VARCHAR(64) NOT NULL,
                  target_id VARCHAR(1024) NOT NULL,
                  note TEXT,
                  created_on DATETIME NOT NULL,
                  INDEX idx_audit_site_created (site_id, created_on DESC),
                  INDEX idx_audit_target (site_id, target_type, target_id(255), created_on),
                  INDEX idx_audit_user (site_id, username, created_on),
                  INDEX idx_audit_operation (site_id, operation, created_on)
                )''')
        }
        logger.info('Applied crafter-workflow schema migration V006 to `{}`', db.schemaName)
    }

    private boolean notificationTableReady(sql) {
        return tableExists(sql, 'wf_notification') &&
            columnExists(sql, 'wf_notification', 'target_type') &&
            columnExists(sql, 'wf_notification', 'read_b')
    }

    private boolean taskTableReady(sql) {
        return tableExists(sql, 'wf_task') &&
            columnExists(sql, 'wf_task', 'priority') &&
            columnExists(sql, 'wf_task', 'complete_b')
    }

    private boolean auditTableReady(sql) {
        return tableExists(sql, 'wf_audit_log') &&
            columnExists(sql, 'wf_audit_log', 'operation') &&
            columnExists(sql, 'wf_audit_log', 'target_type')
    }

    private boolean columnExists(sql, String tableName, String columnName) {
        def row = sql.firstRow(
            'SELECT COUNT(*) AS c FROM information_schema.columns ' +
            'WHERE LOWER(table_schema) = LOWER(?) AND LOWER(table_name) = LOWER(?) AND LOWER(column_name) = LOWER(?)',
            [db.schemaName, tableName, columnName]
        )
        return row && (row.c as int) > 0
    }

    private boolean tableExists(sql, String tableName) {
        def row = sql.firstRow(
            'SELECT COUNT(*) AS c FROM information_schema.tables ' +
            'WHERE LOWER(table_schema) = LOWER(?) AND LOWER(table_name) = LOWER(?)',
            [db.schemaName, tableName]
        )
        return row && (row.c as int) > 0
    }
}
