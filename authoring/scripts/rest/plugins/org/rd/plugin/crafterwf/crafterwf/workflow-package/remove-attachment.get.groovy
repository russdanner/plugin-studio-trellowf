import plugins.org.rd.plugin.crafterwf.WorkflowContext

def siteId = WorkflowContext.requireSiteId(params)
def ctx = WorkflowContext.create(applicationContext, pluginConfig, false)

def workflowPackageId = params.workflowPackageId ?: params.cardId
def attachmentId = params.attachmentId
def attachmentType = params.attachmentType ?: 'content'

if (!workflowPackageId || !attachmentId) {
    throw new IllegalArgumentException('workflowPackageId and attachmentId are required')
}

ctx.packageService.removeAttachment(siteId, workflowPackageId, attachmentId, attachmentType)
return [removed: true, attachmentId: attachmentId]
