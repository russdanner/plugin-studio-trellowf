import plugins.org.rd.plugin.crafterwf.WorkflowContext
import plugins.org.rd.plugin.crafterwf.service.TaskService

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)
def userId = WorkflowContext.resolveUserId(applicationContext)
def username = WorkflowContext.resolveUsername(applicationContext, request)

def workflowPackageId = params.workflowPackageId ?: params.cardId
if (!workflowPackageId) {
    throw new IllegalArgumentException('workflowPackageId is required')
}

def dueOn = null
if (params.containsKey('dueOn')) {
    dueOn = params.dueOn ? TaskService.parseDueOn(params.dueOn) : null
}

return ctx.packageService.updatePackageDueOn(siteId, workflowPackageId as String, dueOn, userId, username)
