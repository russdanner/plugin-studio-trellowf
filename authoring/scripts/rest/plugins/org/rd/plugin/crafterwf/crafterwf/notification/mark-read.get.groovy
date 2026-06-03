import plugins.org.rd.plugin.crafterwf.WorkflowContext

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)
def userId = WorkflowContext.resolveUserId(applicationContext, request)

def notificationId = params.notificationId
def markAll = params.markAll == 'true'
def read = params.read != 'false'

if (markAll) {
    return ctx.notificationService.markAllRead(siteId, userId)
}

if (!notificationId) {
    throw new IllegalArgumentException('notificationId is required unless markAll=true')
}

return ctx.notificationService.markRead(siteId, userId, notificationId, read)
