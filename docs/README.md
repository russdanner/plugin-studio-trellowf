# Crafter Workflow — Design Documentation

Design and implementation reference for the first-party **`crafter-workflow`** database and service layer inside the Studio plugin (`org.rd.plugin.crafterwf`).

These documents describe **what** the system does and **how** it is structured. **All diagrams use [Mermaid](https://mermaid.js.org/).**

## Documents

| Document | Description |
|----------|-------------|
| [CANONICAL_MODEL.md](./CANONICAL_MODEL.md) | **Authoritative glossary** — core entities and deferred features |
| [FUNCTIONAL_SPEC.md](./FUNCTIONAL_SPEC.md) | Behavior, Studio UI widgets, and CrafterCMS integration |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | MariaDB schema `crafter-workflow`, ER diagrams, migrations |
| [ARCHITECTURE_DIAGRAM.md](./ARCHITECTURE_DIAGRAM.md) | Stack, domain, services, widgets, migrations |
| [API_CONTRACT.md](./API_CONTRACT.md) | Plugin REST API — endpoints and payloads |
| [AUTHORIZATION.md](./AUTHORIZATION.md) | Studio site roles (no plugin permission tables in current phase) |
| [NOTIFICATIONS.md](./NOTIFICATIONS.md) | In-app notifications (email delivery deferred) |
| [TASKS.md](./TASKS.md) | User tasks, assignees, package linking |
| [AUDIT_LOG.md](./AUDIT_LOG.md) | Append-only audit trail |
| [EXTENSIONS.md](./EXTENSIONS.md) | Cross-cutting features index |
| [GROOVY_SANDBOX.md](./GROOVY_SANDBOX.md) | Studio Groovy sandbox rules and whitelist |
| [POTENTIAL_REQUIREMENTS.md](./POTENTIAL_REQUIREMENTS.md) | Stakeholder requirements inventory (PDF) |

## Design principles

```mermaid
flowchart TB
    P1[Do not modify Crafter Studio schema]
    P2[Single schema, many sites via site_id]
    P3[Studio roles for access control]
    P4[Workflow defined by ordered WorkflowSteps]
    P5[Greenfield — canonical names only]
```

1. **Do not modify Crafter Studio schema** — all plugin data lives in schema `` `crafter-workflow` ``.
2. **Single schema, many sites** — row-level isolation via `site_id`.
3. **Studio roles for access control** — no plugin permission tables in the current phase.
4. **Workflow defined by steps** — **WorkflowSteps** are ordered columns on a **Workflow**.
5. **Greenfield rewrite** — canonical names only; legacy Trello/card/board shims remain only where UI migration is incomplete.

## Current domain model

```mermaid
flowchart TB
    W[Workflow] --> WS[WorkflowStep]
    WS --> WP[WorkflowPackage]
    WP --> CR[Content refs / links]
    WP --> CM[Comment]
    CONTENT[Content path] --> CM
    WP --> T[Task]
    WP --> AL[AuditLogEntry]
    T --> AL
    T --> N[Notification]
    CM --> N
    USER[Studio user] --> N
    USER --> T
```

| Entity | Meaning |
|--------|---------|
| **Workflow** | Named editorial process for a site |
| **WorkflowStep** | Ordered kanban column; packages sit in one step at a time |
| **WorkflowPackage** | Unit of work: content refs, links, comments, tasks |
| **Comment** | Thread on a package or content path; step snapshot for package comments |
| **Task** | Assignable to-do with optional target link |
| **Notification** | In-app alert to a Studio user |
| **AuditLogEntry** | Append-only record of task/package actions |

**Deferred:** WorkflowRole, WorkflowHook, WorkflowStepRule, email notification delivery.

See [CANONICAL_MODEL.md](./CANONICAL_MODEL.md) and [ARCHITECTURE_DIAGRAM.md](./ARCHITECTURE_DIAGRAM.md).

## Implemented capabilities (summary)

| Area | Status |
|------|--------|
| Kanban board (workflows, steps, packages) | ✅ |
| Content/link attachments, Crafter publish/review | ✅ |
| Generic comments (package + content), @mentions | ✅ |
| In-app notifications + bell widget | ✅ |
| Tasks panel + package tasks | ✅ |
| Audit log + Project Tools tab | ✅ |
| Project Tools workflow admin | ✅ |
| Email notifications / preferences UI | ❌ deferred |
| Per-workflow RBAC, step rules, Groovy hooks | ❌ deferred |

## Schema version

Current migration target: **V006** (`wf_audit_log`). Check status via **Project Tools → General → Schema status**, or `admin/schema/status.json`.
