import plugins.org.rd.plugin.crafterwf.WorkflowContext
import plugins.org.rd.plugin.crafterwf.service.TaskService

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)

def taskId = params.taskId ?: params.task_id
if (!taskId) {
    throw new IllegalArgumentException('taskId is required')
}

def updates = [:]
if (params.containsKey('title')) {
    updates.title = params.title
}
if (params.containsKey('priority')) {
    updates.priority = params.priority
}
if (params.containsKey('dueOn')) {
    updates.dueOn = params.dueOn ? TaskService.parseDueOn(params.dueOn) : null
}
if (params.containsKey('startOn')) {
    updates.startOn = params.startOn ? TaskService.parseDueOn(params.startOn) : null
}
if (params.containsKey('assigneeId')) {
    updates.assigneeId = Long.parseLong(params.assigneeId as String)
}
if (params.containsKey('assigneeUsername')) {
    updates.assigneeUsername = params.assigneeUsername
}
if (params.containsKey('targetType') || params.containsKey('target_type')) {
    updates.targetType = params.targetType ?: params.target_type
}
if (params.containsKey('targetId') || params.containsKey('target_id')) {
    updates.targetId = params.targetId ?: params.target_id
}

def actorUserId = WorkflowContext.resolveUserId(applicationContext, request)
def actorUsername = WorkflowContext.resolveUsername(applicationContext, request)

return ctx.taskService.updateTask(siteId, taskId as String, updates, actorUserId, actorUsername)
