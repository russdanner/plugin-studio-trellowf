import plugins.org.rd.plugin.crafterwf.WorkflowContext

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)

def targetUserId = params.userId ? Long.parseLong(params.userId as String) : WorkflowContext.resolveUserId(applicationContext, request)
def title = params.title
def message = params.message ?: params.body
def targetType = params.targetType ?: params.target_type
def targetId = params.targetId ?: params.target_id

return ctx.notificationService.createNotification(
    siteId, targetUserId, title, message, targetType, targetId
)
