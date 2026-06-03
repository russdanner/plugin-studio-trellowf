import plugins.org.rd.plugin.crafterwf.WorkflowContext

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)
def userId = WorkflowContext.resolveUserId(applicationContext)
def username = WorkflowContext.resolveUsername(applicationContext, request)

def workflowPackageId = params.workflowPackageId ?: params.cardId
def workflowStepId = params.workflowStepId ?: params.listId
def index = params.index != null ? Integer.parseInt(params.index as String) : 0

if (!workflowPackageId || !workflowStepId) {
    throw new IllegalArgumentException('workflowPackageId and workflowStepId are required')
}

return ctx.packageService.movePackage(siteId, workflowPackageId, workflowStepId, index, userId, username)
