package plugins.org.rd.plugin.crafterwf.service

import plugins.org.rd.plugin.crafterwf.dao.WorkflowDao
import plugins.org.rd.plugin.crafterwf.dao.WorkflowPackageDao
import plugins.org.rd.plugin.crafterwf.dao.WorkflowStepDao
import plugins.org.rd.plugin.crafterwf.db.WorkflowDb
import plugins.org.rd.plugin.crafterwf.model.StepActionType

class WorkflowAdminService {

    private final WorkflowDb db
    private final WorkflowDao workflowDao
    private final WorkflowStepDao stepDao
    private final WorkflowPackageDao packageDao
    private final def applicationContext

    WorkflowAdminService(WorkflowDb db, WorkflowDao workflowDao, WorkflowStepDao stepDao,
                         WorkflowPackageDao packageDao, def applicationContext = null) {
        this.db = db
        this.workflowDao = workflowDao
        this.stepDao = stepDao
        this.packageDao = packageDao
        this.applicationContext = applicationContext
    }

    Map getSchemaStatus() {
        return db.getSchemaStatus()
    }

    Map installSchema() {
        try {
            db.installSchema()
            def status = db.getSchemaStatus()
            status.installed = status.installed == true
            return status
        } catch (Exception e) {
            return schemaInstallFailure(e)
        }
    }

    private static Map schemaInstallFailure(Exception e) {
        def msg = e.message ?: e.class.simpleName
        def accessDenied = msg?.toLowerCase()?.contains('access denied') ||
            msg?.contains('1044')
        return [
            installed       : false,
            schemaName      : 'crafter-workflow',
            version         : 0,
            error           : accessDenied
                ? 'The Studio database user cannot create or use the crafter-workflow schema.'
                : 'Schema installation failed.',
            remedialAction  : accessDenied
                ? 'As MariaDB root, run: ./scripts/grant-workflow-schema.sh (or see docs/DATABASE_SCHEMA.md).'
                : 'Check Studio logs for the underlying SQL error.',
            detail          : msg
        ]
    }

    List<Map> listWorkflows(String siteId) {
        return workflowDao.findAllBySite(siteId).collect { workflow ->
            def steps = stepDao.findByWorkflow(siteId, workflow.id)
            def packageCount = packageDao.countActiveByWorkflow(siteId, workflow.id)
            [
                id            : workflow.id,
                name          : workflow.name,
                description   : workflow.description,
                backgroundUrl : workflow.background_url,
                position      : workflow.position,
                isDefault     : workflow.is_default as boolean,
                stepCount     : steps.size(),
                packageCount  : packageCount
            ]
        }
    }

    Map getWorkflow(String siteId, String workflowId) {
        def workflow = requireWorkflow(siteId, workflowId)
        def steps = stepDao.findByWorkflow(siteId, workflowId)
        return [
            workflow: toWorkflowDto(workflow),
            steps   : steps.collect { toStepDto(it) }
        ]
    }

    Map createWorkflow(String siteId, String name, String description, boolean withDefaultSteps, Long userId) {
        def workflow = workflowDao.insert(siteId, name, description ?: '', userId)
        if (withDefaultSteps) {
            stepDao.insertDefaults(siteId, workflow.id)
        }
        return getWorkflow(siteId, workflow.id)
    }

    Map updateWorkflow(String siteId, String workflowId, String name, String description, String backgroundUrl, Long userId) {
        requireWorkflow(siteId, workflowId)
        workflowDao.update(siteId, workflowId, name, description, backgroundUrl, userId)
        return getWorkflow(siteId, workflowId)
    }

    Map saveWorkflowDefinition(String siteId, String workflowId, Map workflowFields, List stepsInput, Long userId) {
        requireWorkflow(siteId, workflowId)
        if (!stepsInput || stepsInput.isEmpty()) {
            throw new IllegalArgumentException('At least one workflow step is required')
        }

        workflowDao.update(
            siteId,
            workflowId,
            workflowFields.name?.toString() ?: 'Workflow',
            workflowFields.description?.toString() ?: '',
            (workflowFields.backgroundUrl ?: workflowFields.backgroundColor)?.toString(),
            userId
        )

        def existingSteps = stepDao.findByWorkflow(siteId, workflowId)
        def existingIds = existingSteps.collect { it.id as String } as Set
        def keptIds = [] as Set
        def firstKeptStepId = null
        def savedStepIds = []
        def clientKeyToStepId = [:]

        stepsInput.eachWithIndex { rawStep, idx ->
            def step = rawStep instanceof Map ? rawStep : [:]
            def name = step.name?.toString()?.trim()
            if (!name) {
                throw new IllegalArgumentException('Each workflow step requires a name')
            }
            def color = step.color?.toString() ?: 'blue'
            def isTerminal = step.isTerminal == true || step.isTerminal == 'true' || step.isTerminal == 1
            def allowAddPackage = resolveAllowAddPackage(step)
            def position = new BigDecimal((idx + 1) * 1000)
            def stepId = step.id?.toString()
            def stepActions = extractStepActions(step, false)

            if (stepId && existingIds.contains(stepId)) {
                stepDao.update(siteId, stepId, name, color, isTerminal, position, allowAddPackage, stepActions)
                keptIds << stepId
                savedStepIds << stepId
                if (step.clientKey) {
                    clientKeyToStepId[step.clientKey as String] = stepId
                }
                if (!firstKeptStepId) {
                    firstKeptStepId = stepId
                }
            } else {
                def created = stepDao.insert(siteId, workflowId, name, position, color)
                stepDao.update(siteId, created.id, name, color, isTerminal, position, allowAddPackage, stepActions)
                keptIds << created.id
                savedStepIds.add(String.valueOf(created.id))
                if (step.clientKey) {
                    clientKeyToStepId[step.clientKey as String] = String.valueOf(created.id)
                }
                if (!firstKeptStepId) {
                    firstKeptStepId = created.id
                }
            }
        }

        stepsInput.eachWithIndex { rawStep, idx ->
            def step = rawStep instanceof Map ? rawStep : [:]
            def stepId = savedStepIds[idx] as String
            def stepActions = extractStepActions(step, true)
            def actionType = stepActions.actionType
            def successStepId = resolveSuccessStepId(step, stepActions, keptIds, clientKeyToStepId, savedStepIds)
            stepDao.updateActionSuccessStep(siteId, stepId, successStepId)
        }

        def removedIds = existingIds - keptIds
        removedIds.each { removedId ->
            if (firstKeptStepId && packageDao.countActiveByStep(siteId, removedId) > 0) {
                packageDao.reassignPackagesStep(siteId, removedId, firstKeptStepId, userId)
            }
            stepDao.delete(siteId, removedId)
        }

        return getWorkflow(siteId, workflowId)
    }

    void deleteWorkflow(String siteId, String workflowId) {
        requireWorkflow(siteId, workflowId)
        def activePackages = packageDao.countActiveByWorkflow(siteId, workflowId)
        if (activePackages > 0) {
            throw new IllegalStateException("Cannot delete workflow with ${activePackages} active packages. Archive packages first.")
        }
        stepDao.deleteByWorkflow(siteId, workflowId)
        workflowDao.delete(siteId, workflowId)
    }

    Map getPublishingTargets(String siteId) {
        def environments = PublishingEnvironmentSupport.resolvePublishingEnvironments(applicationContext, siteId)
        def targets = [environments.live]
        if (environments.staging) {
            targets << environments.staging
        }
        return [
            stagingEnabled: environments.stagingEnabled as boolean,
            targets       : targets,
            live          : environments.live,
            staging       : environments.staging
        ]
    }

    private Map requireWorkflow(String siteId, String workflowId) {
        def workflow = workflowDao.findById(siteId, workflowId)
        if (!workflow) {
            throw new IllegalArgumentException("Workflow not found: ${workflowId}")
        }
        return workflow
    }

    private static Map toWorkflowDto(Map workflow) {
        return [
            id              : workflow.id,
            name            : workflow.name,
            description     : workflow.description,
            backgroundUrl   : workflow.background_url,
            backgroundColor : workflow.background_url,
            position        : workflow.position,
            isDefault       : workflow.is_default as boolean
        ]
    }

    private static Map toStepDto(Map step) {
        def actionType = WorkflowStepDao.resolveActionType(step)
        return [
            id                 : step.id,
            name               : step.name,
            description        : step.description,
            position           : step.position,
            color              : step.color ?: 'blue',
            isTerminal         : step.is_terminal as boolean,
            allowAddPackage    : WorkflowStepDao.allowsAddPackage(step),
            actionType         : actionType ?: StepActionType.NONE,
            actionSuccessStepId: step.step_action_success_step_id
        ]
    }

    private static boolean resolveAllowAddPackage(Map step) {
        return step.allowAddPackage == true || step.allowAddPackage == 'true' || step.allowAddPackage == 1 ||
            step.allowAddPackage == '1'
    }

    private static Map extractStepActions(Map step, boolean includeSuccessStep) {
        def actionType = StepActionType.normalize(step.actionType)
        def result = [actionType: actionType]
        if (includeSuccessStep) {
            result.actionSuccessStepId = step.actionSuccessStepId?.toString()?.trim()
            result.actionSuccessStepClientKey = step.actionSuccessStepClientKey?.toString()?.trim()
        }
        return result
    }

    private static String resolveSuccessStepId(Map step, Map stepActions, Set keptIds,
                                               Map clientKeyToStepId, List savedStepIds) {
        if (!stepActions.actionType) {
            return null
        }
        def successStepId = stepActions.actionSuccessStepId
        if (successStepId && keptIds.contains(successStepId)) {
            return successStepId
        }
        def clientKey = stepActions.actionSuccessStepClientKey
        if (clientKey && clientKeyToStepId[clientKey]) {
            return String.valueOf(clientKeyToStepId[clientKey])
        }
        if (step.actionSuccessStepIndex != null) {
            def index = step.actionSuccessStepIndex instanceof Number
                ? (step.actionSuccessStepIndex as Number).intValue()
                : Integer.parseInt(step.actionSuccessStepIndex as String)
            if (index >= 0 && index < savedStepIds.size()) {
                return String.valueOf(savedStepIds[index])
            }
        }
        return null
    }
}
