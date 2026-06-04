import plugins.org.rd.plugin.crafterwf.WorkflowContext
import plugins.org.rd.plugin.crafterwf.service.TaskService

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)

def assigneeId = params.assigneeId ? Long.parseLong(params.assigneeId as String) : WorkflowContext.resolveUserId(applicationContext, request)
def assigneeUsername = params.assigneeUsername ?: WorkflowContext.resolveUsername(applicationContext, request)
def actorUserId = WorkflowContext.resolveUserId(applicationContext, request)
def actorUsername = WorkflowContext.resolveUsername(applicationContext, request)
def title = params.title
def priority = params.priority
def startOn = params.startOn ? TaskService.parseDueOn(params.startOn) : null
def dueOn = params.dueOn ? TaskService.parseDueOn(params.dueOn) : null
def targetType = params.targetType ?: params.target_type
def targetId = params.targetId ?: params.target_id

return ctx.taskService.createTask(
    siteId, title, priority, assigneeId, assigneeUsername, startOn, dueOn,
    targetType, targetId, actorUserId, actorUsername
)
