package plugins.org.rd.plugin.crafterwf.service

import plugins.org.rd.plugin.crafterwf.dao.WorkflowDao
import plugins.org.rd.plugin.crafterwf.dao.WorkflowPackageDao
import plugins.org.rd.plugin.crafterwf.dao.WorkflowStepDao
import plugins.org.rd.plugin.crafterwf.db.WorkflowDb

class WorkflowBoardService {

    private final WorkflowDao workflowDao
    private final WorkflowStepDao stepDao
    private final WorkflowPackageDao packageDao

    WorkflowBoardService(WorkflowDao workflowDao, WorkflowStepDao stepDao, WorkflowPackageDao packageDao, WorkflowDb db) {
        this.workflowDao = workflowDao
        this.stepDao = stepDao
        this.packageDao = packageDao
    }

    Map getBoard(String siteId, String workflowId, Long userId) {
        def workflow = resolveWorkflow(siteId, workflowId, userId)
        def steps = stepDao.findByWorkflow(siteId, workflow.id)
        def packages = packageDao.findActiveByWorkflow(siteId, workflow.id)

        def packagesByStep = packages.groupBy { it.workflow_step_id?.toString() }

        return [
            workflow      : toWorkflowDto(workflow),
            workflowSteps : steps.collect { step ->
                def stepKey = step.id?.toString()
                def stepPackages = (packagesByStep[stepKey] ?: []).collect { pkg ->
                    def counts = packageDao.countAttachments(siteId, pkg.id)
                    toPackageSummaryDto(pkg, counts)
                }
                toStepDto(step, stepPackages)
            }
        ]
    }

    private Map resolveWorkflow(String siteId, String workflowId, Long userId) {
        Map workflow = workflowId ? workflowDao.findById(siteId, workflowId) : null
        if (!workflow) {
            workflow = workflowDao.findDefaultForSite(siteId)
        }
        if (!workflow) {
            workflow = workflowDao.insert(siteId, 'Editorial Workflow', 'Default workflow board', userId)
            stepDao.insertDefaults(siteId, workflow.id)
        }
        return workflow
    }

    private static Map toWorkflowDto(Map workflow) {
        return [
            id            : workflow.id,
            name          : workflow.name,
            description   : workflow.description,
            backgroundUrl : workflow.background_url,
            position      : workflow.position
        ]
    }

    private static Map toStepDto(Map step, List packages) {
        return [
            id                : step.id,
            name              : step.name,
            position          : step.position != null ? step.position.doubleValue() : 0,
            color             : step.color,
            isTerminal        : step.is_terminal as boolean,
            actionType        : WorkflowStepDao.resolveActionType(step),
            allowAddPackage   : WorkflowStepDao.allowsAddPackage(step),
            workflowPackages  : packages
        ]
    }

    private static Map toPackageSummaryDto(Map pkg, Map counts) {
        return [
            id              : pkg.id,
            title           : pkg.title,
            description     : pkg.description,
            position        : pkg.position != null ? pkg.position.doubleValue() : 0,
            coverColor      : pkg.cover_color ?: 'blue',
            dueOn           : pkg.due_on,
            status          : pkg.status,
            attachmentCount : counts.attachments,
            commentCount    : counts.comments
        ]
    }
}
