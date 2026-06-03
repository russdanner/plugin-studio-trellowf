package plugins.org.rd.plugin.crafterwf.dao

import plugins.org.rd.plugin.crafterwf.db.WorkflowDb

class WorkflowStepDao {

    private final WorkflowDb db

    WorkflowStepDao(WorkflowDb db) {
        this.db = db
    }

    List<Map> findByWorkflow(String siteId, String workflowId) {
        db.withSql { sql ->
            return sql.rows(
                'SELECT id, workflow_id, site_id, name, description, position, color, is_terminal, ' +
                'created_on, modified_on FROM ' + db.table('wf_workflow_step') +
                ' WHERE site_id = ? AND workflow_id = ? ORDER BY position ASC',
                [siteId, workflowId]
            ).collect { toMap(it) }
        }
    }

    Map findById(String siteId, String stepId) {
        db.withSql { sql ->
            def row = sql.firstRow(
                'SELECT id, workflow_id, site_id, name, description, position, color, is_terminal, ' +
                'created_on, modified_on FROM ' + db.table('wf_workflow_step') +
                ' WHERE site_id = ? AND id = ?',
                [siteId, stepId]
            )
            return row ? toMap(row) : null
        }
    }

    Map insert(String siteId, String workflowId, String name, BigDecimal position, String color = null) {
        def id = WorkflowDb.uuid()
        def now = WorkflowDb.now()
        db.withSql { sql ->
            sql.executeInsert(
                'INSERT INTO ' + db.table('wf_workflow_step') +
                ' (id, workflow_id, site_id, name, description, position, color, is_terminal, created_on, modified_on) ' +
                'VALUES (?, ?, ?, ?, NULL, ?, ?, 0, ?, ?)',
                [id, workflowId, siteId, name, position, color, now, now]
            )
        }
        return findById(siteId, id)
    }

    void insertDefaults(String siteId, String workflowId) {
        def defaults = [
            [name: 'Backlog', position: new BigDecimal('1000'), color: 'blue'],
            [name: 'In Progress', position: new BigDecimal('2000'), color: 'orange'],
            [name: 'Done', position: new BigDecimal('3000'), color: 'green', isTerminal: true]
        ]
        defaults.each { step ->
            def id = WorkflowDb.uuid()
            def now = WorkflowDb.now()
            db.withSql { sql ->
                sql.executeInsert(
                    'INSERT INTO ' + db.table('wf_workflow_step') +
                    ' (id, workflow_id, site_id, name, description, position, color, is_terminal, created_on, modified_on) ' +
                    'VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)',
                    [id, workflowId, siteId, step.name, step.position, step.color, step.isTerminal ? 1 : 0, now, now]
                )
            }
        }
    }

    void update(String siteId, String stepId, String name, String color, boolean isTerminal, BigDecimal position) {
        def now = WorkflowDb.now()
        db.withSql { sql ->
            sql.executeUpdate(
                'UPDATE ' + db.table('wf_workflow_step') +
                ' SET name = ?, color = ?, is_terminal = ?, position = ?, modified_on = ? ' +
                'WHERE site_id = ? AND id = ?',
                [name, color, isTerminal ? 1 : 0, position, now, siteId, stepId]
            )
        }
    }

    void delete(String siteId, String stepId) {
        db.withSql { sql ->
            sql.execute(
                'DELETE FROM ' + db.table('wf_workflow_step') + ' WHERE site_id = ? AND id = ?',
                [siteId, stepId]
            )
        }
    }

    void deleteByWorkflow(String siteId, String workflowId) {
        db.withSql { sql ->
            sql.execute(
                'DELETE FROM ' + db.table('wf_workflow_step') + ' WHERE site_id = ? AND workflow_id = ?',
                [siteId, workflowId]
            )
        }
    }

    private static Map toMap(row) {
        return [
            id          : row.id,
            workflow_id : row.workflow_id,
            site_id     : row.site_id,
            name        : row.name,
            description : row.description,
            position    : row.position,
            color       : row.color,
            is_terminal : row.is_terminal,
            created_on  : row.created_on,
            modified_on : row.modified_on
        ]
    }
}
