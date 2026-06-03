import plugins.org.rd.plugin.crafterwf.WorkflowContext

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)
def userId = WorkflowContext.resolveUserId(applicationContext, request)

def commentId = params.commentId
def resolved = params.resolved == 'true'

if (!commentId) {
    throw new IllegalArgumentException('commentId is required')
}

return ctx.commentService.resolveComment(siteId, commentId, resolved, userId)
