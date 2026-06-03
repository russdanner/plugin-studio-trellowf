package plugins.org.rd.plugin.crafterwf.service

import plugins.org.rd.plugin.crafterwf.dao.WorkflowDao
import plugins.org.rd.plugin.crafterwf.dao.WorkflowPackageAttachmentDao
import plugins.org.rd.plugin.crafterwf.dao.WorkflowPackageDao
import plugins.org.rd.plugin.crafterwf.dao.WorkflowStepDao
import plugins.org.rd.plugin.crafterwf.model.AuditOperation
import plugins.org.rd.plugin.crafterwf.model.AuditTargetType
import plugins.org.rd.plugin.crafterwf.model.CommentTargetType
import plugins.org.rd.plugin.crafterwf.service.AuditLogService

class WorkflowPackageService {

    private final WorkflowPackageDao packageDao
    private final WorkflowPackageAttachmentDao attachmentDao
    private final CommentService commentService
    private final WorkflowStepDao stepDao
    private final WorkflowDao workflowDao
    private final AuditLogService auditLogService

    WorkflowPackageService(WorkflowPackageDao packageDao, WorkflowPackageAttachmentDao attachmentDao,
                           CommentService commentService, WorkflowStepDao stepDao, WorkflowDao workflowDao,
                           AuditLogService auditLogService) {
        this.packageDao = packageDao
        this.attachmentDao = attachmentDao
        this.commentService = commentService
        this.stepDao = stepDao
        this.workflowDao = workflowDao
        this.auditLogService = auditLogService
    }

    Map getPackage(String siteId, String workflowPackageId, String previewServer) {
        def pkg = requirePackage(siteId, workflowPackageId)
        def contentRefs = attachmentDao.findContentRefs(siteId, workflowPackageId)
        def links = attachmentDao.findLinks(siteId, workflowPackageId)

        return [
            workflowPackage: [
                id              : pkg.id,
                workflowId      : pkg.workflow_id,
                workflowStepId  : pkg.workflow_step_id,
                title           : pkg.title,
                description     : pkg.description,
                coverColor      : pkg.cover_color,
                status          : pkg.status
            ],
            contentRefs    : contentRefs.collect { ref ->
                [
                    id          : ref.id,
                    contentPath : ref.content_path,
                    displayName : ref.display_name,
                    previewUrl  : buildContentPreviewUrl(previewServer, siteId, ref.content_path),
                    sortOrder   : ref.sort_order
                ]
            },
            links          : links.collect { link ->
                [
                    id        : link.id,
                    name      : link.name,
                    url       : link.url,
                    sortOrder : link.sort_order
                ]
            },
            comments       : listPackageComments(siteId, workflowPackageId, true)
        ]
    }

    /** UI-compatible attachment list (content + links). */
    Map getAttachmentsForUi(String siteId, String workflowPackageId, String previewServer) {
        def contentRefs = attachmentDao.findContentRefs(siteId, workflowPackageId)
        def links = attachmentDao.findLinks(siteId, workflowPackageId)
        def attachments = []

        contentRefs.each { ref ->
            attachments << [
                id   : ref.id,
                name : normalizeDisplayName(ref.display_name, ref.content_path),
                url  : buildContentPreviewUrl(previewServer, siteId, ref.content_path),
                _type: 'content'
            ]
        }
        links.each { link ->
            attachments << [
                id   : link.id,
                name : link.name,
                url  : link.url,
                _type: 'link'
            ]
        }

        return [attachments: attachments]
    }

    Map createPackage(String siteId, String workflowStepId, String title, String description,
                      String coverColor, Long userId, String username) {
        def step = stepDao.findById(siteId, workflowStepId)
        if (!step) {
            throw new IllegalArgumentException("WorkflowStep not found: ${workflowStepId}")
        }
        def position = new BigDecimal('1000')
        def pkg = packageDao.insert(siteId, step.workflow_id, workflowStepId, title, description, coverColor, position, userId)
        auditLogService.record(
            siteId,
            userId,
            username,
            AuditOperation.PACKAGE_CREATED,
            AuditTargetType.PACKAGE,
            pkg.id as String,
            "Created package \"${pkg.title}\" in step \"${step.name}\""
        )
        return toCreatedDto(pkg)
    }

    Map movePackage(String siteId, String workflowPackageId, String workflowStepId, int index, Long userId,
                    String username) {
        def pkg = requirePackage(siteId, workflowPackageId)
        def previousStepId = pkg.workflow_step_id as String
        def step = stepDao.findById(siteId, workflowStepId)
        if (!step) {
            throw new IllegalArgumentException("WorkflowStep not found: ${workflowStepId}")
        }
        def position = new BigDecimal((index + 1) * 1000)
        packageDao.move(siteId, workflowPackageId, workflowStepId, position, userId)
        if (previousStepId != workflowStepId) {
            def previousStep = stepDao.findById(siteId, previousStepId)
            def fromName = previousStep?.name ?: previousStepId
            auditLogService.record(
                siteId,
                userId,
                username,
                AuditOperation.PACKAGE_STEP_CHANGED,
                AuditTargetType.PACKAGE,
                workflowPackageId,
                "Moved package \"${pkg.title}\" from \"${fromName}\" to \"${step.name}\""
            )
        }
        return packageDao.findById(siteId, workflowPackageId)
    }

    void archivePackage(String siteId, String workflowPackageId, Long userId) {
        requirePackage(siteId, workflowPackageId)
        packageDao.archive(siteId, workflowPackageId, userId)
    }

    List<Map> findPackagesWithCommentsByContentPath(String siteId, String contentPath,
                                                    boolean includeResolved = true, boolean includeArchived = false) {
        if (!contentPath?.trim()) {
            return []
        }
        def packages = attachmentDao.findPackagesByContentPath(siteId, contentPath.trim())
        return packages.collect { pkg ->
            [
                workflowPackageId : pkg.workflow_package_id,
                title             : pkg.title,
                coverColor        : pkg.cover_color,
                workflowStepId    : pkg.workflow_step_id,
                workflowStepName  : pkg.workflow_step_name,
                comments          : listPackageComments(
                    siteId, pkg.workflow_package_id as String, includeResolved, includeArchived
                )
            ]
        }
    }

    Map attachContent(String siteId, String workflowPackageId, String contentPath, String displayName,
                      String previewServer, Long userId) {
        requirePackage(siteId, workflowPackageId)
        def safeName = normalizeDisplayName(displayName, contentPath)
        def ref = attachmentDao.insertContentRef(siteId, workflowPackageId, contentPath, safeName, userId)
        return [
            id   : ref.id,
            name : normalizeDisplayName(ref.display_name, ref.content_path),
            url  : buildContentPreviewUrl(previewServer, siteId, ref.content_path),
            _type: 'content'
        ]
    }

    void removeAttachment(String siteId, String workflowPackageId, String attachmentId, String attachmentType) {
        requirePackage(siteId, workflowPackageId)
        if (attachmentType == 'link') {
            attachmentDao.deleteLink(siteId, attachmentId)
        } else {
            attachmentDao.deleteContentRef(siteId, attachmentId)
        }
    }

    List<Map> listPackageComments(String siteId, String workflowPackageId,
                                  boolean includeResolved = true, boolean includeArchived = false) {
        return commentService.listComments(
            siteId, CommentTargetType.WORKFLOW_PACKAGE, workflowPackageId, includeResolved, includeArchived
        )
    }

    Map createPackageComment(String siteId, String workflowPackageId, String body, Long userId, String authorUsername) {
        return commentService.createComment(
            siteId, CommentTargetType.WORKFLOW_PACKAGE, workflowPackageId, body, userId, authorUsername
        )
    }

    private Map requirePackage(String siteId, String workflowPackageId) {
        def pkg = packageDao.findById(siteId, workflowPackageId)
        if (!pkg) {
            throw new IllegalArgumentException("WorkflowPackage not found: ${workflowPackageId}")
        }
        return pkg
    }

    static String buildContentPreviewUrl(String server, String siteId, String contentPath) {
        if (!contentPath) {
            return contentPath
        }
        if (contentPath.startsWith('/static-assets/')) {
            return contentPath
        }
        if (!server) {
            return contentPath
        }
        def base = server.endsWith('/') ? server[0..-2] : server
        def encodedPath = java.net.URLEncoder.encode(contentPath, 'UTF-8').replace('+', '%20')
        return "${base}/studio/plugin%3Fsite%3D${siteId}%26type%3Dapps%26pluginId%3Dorg.rd.plugin.crafterwf%26name%3Dcrafterwf%26file%3Dapp.js%23/preview%3FcontentId%3D${encodedPath}%26siteId%3D${siteId}"
    }

    private static String normalizeDisplayName(String displayName, String contentPath) {
        def name = displayName?.trim()
        if (!name || name.equalsIgnoreCase('undefined') || name.equalsIgnoreCase('null')) {
            name = null
        }
        if (!name && contentPath) {
            def segments = contentPath.tokenize('/')
            name = segments ? segments.last() : contentPath
        }
        return name ?: 'Attachment'
    }

    private static Map toCreatedDto(Map pkg) {
        return [
            id             : pkg.id,
            workflowId     : pkg.workflow_id,
            workflowStepId : pkg.workflow_step_id,
            title          : pkg.title
        ]
    }
}
