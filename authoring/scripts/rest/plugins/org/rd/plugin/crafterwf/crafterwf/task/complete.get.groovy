import plugins.org.rd.plugin.crafterwf.WorkflowContext

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)

def taskId = params.taskId ?: params.task_id
if (!taskId) {
    throw new IllegalArgumentException('taskId is required')
}
def complete = params.complete != 'false'
def actorUserId = WorkflowContext.resolveUserId(applicationContext, request)
def actorUsername = WorkflowContext.resolveUsername(applicationContext, request)

return ctx.taskService.completeTask(siteId, taskId as String, complete, actorUserId, actorUsername)
