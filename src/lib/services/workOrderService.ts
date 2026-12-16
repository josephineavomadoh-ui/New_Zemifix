import { Prisma } from '@prisma/client';
import type { AuthenticatedUser } from '../auth';
import {
  withSecurityContext,
  type SecurityAccessScope,
} from './securityContextService';
import { generateUuidV7 } from '../uuid';
import { appendAuditLog } from './auditService';
import { notifyStaff, notifyCustomerContact } from './notificationService';
import { advancePmPlanOnCompletion } from './preventiveSchedulerService';

const securityAccessScopes = new Set<string>([
  'Company',
  'BranchAndBelow',
  'Branch',
  'Department',
  'Own',
]);

function withWorkOrderContext<T>(
  user: AuthenticatedUser,
  callback: (tx: Prisma.TransactionClient) => Promise<T>,
  existingTx?: Prisma.TransactionClient
): Promise<T> {
  if (!user?.id || !securityAccessScopes.has(user.accessScope)) {
    throw new Error('SECURITY_CONTEXT_INVALID: A valid staff user and access scope are required.');
  }

  return withSecurityContext(
    {
      userId: user.id,
      branchId: user.branchId,
      branchPath: user.branch.path ?? '',
      departmentId: user.departmentId,
      accessScope: user.accessScope as SecurityAccessScope,
      realm: 'STAFF',
    },
    callback,
    existingTx
  );
}

export async function getScopedWorkOrderFilter(
  user: AuthenticatedUser,
  tx?: Prisma.TransactionClient
) {
  if (!tx) {
    return withWorkOrderContext(user, (activeTx) =>
      getScopedWorkOrderFilter(user, activeTx)
    );
  }

  const now = new Date();
  const accessScope = user?.accessScope || 'Company';

  const grants = user?.id ? await tx.userScopeGrant.findMany({
    where: {
      userId: user.id,
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    select: { branchId: true, departmentId: true },
  }) : [];

  const grantedBranchIds = grants.map((g) => g.branchId).filter((id): id is string => Boolean(id));
  const grantedDeptIds = grants.map((g) => g.departmentId).filter((id): id is string => Boolean(id));

  const userBranch = user?.branchId
    ? await tx.branch.findUnique({ where: { id: user.branchId }, select: { path: true } })
    : null;

  let baseFilter: any = {};

  if (accessScope === 'Company' || !user) {
    baseFilter = {};
  } else if (accessScope === 'BranchAndBelow') {
    if (!userBranch || !userBranch.path) {
      if (user?.branchId) {
        baseFilter = { branchId: user.branchId };
      } else {
        baseFilter = {};
      }
    } else {
      const userBranchPathPrefix = userBranch.path.endsWith('/') ? userBranch.path : `${userBranch.path}/`;

      let grantedBranchPaths: string[] = [];
      if (grantedBranchIds.length > 0) {
        const gBranches = await tx.branch.findMany({
          where: { id: { in: grantedBranchIds } },
          select: { path: true },
        });
        grantedBranchPaths = gBranches.map((b) => (b.path.endsWith('/') ? b.path : `${b.path}/`));
      }

      const pathOrConditions = [
        { branch: { path: { startsWith: userBranchPathPrefix } } },
        ...grantedBranchPaths.map((p) => ({ branch: { path: { startsWith: p } } })),
      ];

      baseFilter = { OR: pathOrConditions };
    }
  } else if (accessScope === 'Branch') {
    const validBranchIds = [user.branchId, ...grantedBranchIds].filter((id): id is string => Boolean(id));
    if (validBranchIds.length === 0) {
      baseFilter = { id: '00000000-0000-0000-0000-000000000000' };
    } else {
      baseFilter = { branchId: { in: validBranchIds } };
    }
  } else if (accessScope === 'Department') {
    const validDeptIds = [user.departmentId, ...grantedDeptIds].filter((id): id is string => Boolean(id));
    if (validDeptIds.length === 0) {
      baseFilter = { id: '00000000-0000-0000-0000-000000000000' };
    } else {
      baseFilter = { departmentId: { in: validDeptIds } };
    }
  } else if (accessScope === 'Own') {
    baseFilter = {
      OR: [
        { assignedUserId: user?.id },
        { supervisorUserId: user?.id },
      ],
    };
  } else {
    throw new Error(`UNSUPPORTED_ACCESS_SCOPE: Access scope "${accessScope}" is unknown.`);
  }

  // Always ensure explicitly assigned or supervised work orders are visible to the user regardless of branch/department scoping
  if (!user || accessScope === 'Company' || accessScope === 'Own') {
    return {
      deletedAt: null,
      ...baseFilter,
    };
  }

  return {
    deletedAt: null,
    OR: [
      baseFilter,
      { assignedUserId: user.id },
      { supervisorUserId: user.id },
    ],
  };
}

export async function createWorkOrder(
  user: AuthenticatedUser,
  params: {
    title: string;
    description: string;
    type?: 'CORRECTIVE' | 'PREVENTIVE' | 'EMERGENCY' | 'INSPECTION' | 'GENERAL';
    priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | 'EMERGENCY';
    assetId?: string | null;
    locationId?: string | null;
    branchId?: string | null;
    departmentId?: string | null;
    supervisorUserId?: string | null;
    assignedUserId?: string | null;
    plannedStart?: Date | null;
    plannedEnd?: Date | null;
    estimatedHours?: number;
    estimatedCost?: number;
    customerId?: string | null;
    siteId?: string | null;
    contractId?: string | null;
    slaPolicyId?: string | null;
    maintenancePlanId?: string | null;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    let branchId = params.branchId ?? user.branchId;
    let departmentId = params.departmentId ?? user.departmentId ?? null;

    if (params.assetId) {
      const asset = await tx.asset.findUnique({ where: { id: params.assetId } });
      if (!asset || asset.deletedAt !== null) {
        throw new Error('ASSET_NOT_FOUND: Target asset does not exist or is deleted.');
      }
      if (asset.branchId) branchId = asset.branchId;
    }

    if (params.locationId) {
      const loc = await tx.location.findUnique({ where: { id: params.locationId } });
      if (!loc || loc.deletedAt !== null) {
        throw new Error('LOCATION_NOT_FOUND: Target location does not exist.');
      }
      branchId = loc.branchId;
      if (loc.departmentId) departmentId = loc.departmentId;
    }

    // SLA & Contract Snapshot Logic
    let activeSlaPolicyId = params.slaPolicyId ?? null;
    if (params.contractId && params.customerId) {
      const contract = await tx.customerContract.findUnique({
        where: { id: params.contractId },
        include: { contractSites: true },
      });
      if (contract) {
        if (!activeSlaPolicyId) activeSlaPolicyId = contract.slaPolicyId;
      }
    }

    let slaRespTarget: number | null = null;
    let slaResTarget: number | null = null;
    let slaSnapshotPolicyId: string | null = null;
    let slaSnapshotCalendarId: string | null = null;
    let slaSnapshotCalendarVersion: number | null = null;
    let slaSnapshotCalendarData: any = null;

    if (activeSlaPolicyId) {
      const policy = await tx.slaPolicy.findUnique({
        where: { id: activeSlaPolicyId },
        include: { calendar: true, rules: true },
      });

      if (policy) {
        const priority = params.priority ?? 'MEDIUM';
        const rule = policy.rules.find((r: any) => r.priority === priority);

        slaRespTarget = rule?.responseTargetMinutes ?? 60;
        slaResTarget = rule?.resolutionTargetMinutes ?? 480;
        slaSnapshotPolicyId = policy.id;
        slaSnapshotCalendarId = policy.calendarId;
        slaSnapshotCalendarVersion = policy.calendar?.version ?? 1;
        slaSnapshotCalendarData = policy.calendar ?? {};
      }
    }

    const ts = Date.now();
    const woNumber = `WO-${new Date().getFullYear()}-${ts.toString().slice(-6)}`;
    const woUuid = generateUuidV7();

    const initialStatus = params.assignedUserId ? 'ASSIGNED' : 'OPEN';

    const wo = await tx.workOrder.create({
      data: {
        id: woUuid,
        workOrderNumber: woNumber,
        title: params.title,
        description: params.description,
        type: params.type ?? 'CORRECTIVE',
        priority: params.priority ?? 'MEDIUM',
        status: initialStatus,
        assetId: params.assetId ?? null,
        locationId: params.locationId ?? null,
        branchId,
        departmentId,
        supervisorUserId: params.supervisorUserId ?? user.id,
        assignedUserId: params.assignedUserId ?? null,
        plannedStart: params.plannedStart ?? null,
        plannedEnd: params.plannedEnd ?? null,
        estimatedHours: new Prisma.Decimal(params.estimatedHours ?? 0),
        estimatedCost: new Prisma.Decimal(params.estimatedCost ?? 0),
        customerId: params.customerId ?? null,
        siteId: params.siteId ?? null,
        contractId: params.contractId ?? null,
        maintenancePlanId: (params as any).maintenancePlanId ?? null,
        slaPolicyId: activeSlaPolicyId,
        slaResponseTargetMinutes: slaRespTarget,
        slaResolutionTargetMinutes: slaResTarget,
        slaSnapshotPolicyId,
        slaSnapshotCalendarId,
        slaSnapshotCalendarVersion,
        slaSnapshotCalendarData,
        slaCycle: 1,
      },
    });

    const statusHistUuid = generateUuidV7();
    await tx.$executeRaw`
      INSERT INTO "work_order_status_history" ("id", "workOrderId", "fromStatus", "toStatus", "changedByUserId", "reason", "changedAt")
      VALUES (${statusHistUuid}::uuid, ${wo.id}::uuid, 'DRAFT'::"WorkOrderStatus", ${initialStatus}::"WorkOrderStatus", ${user.id}::uuid, 'Work order created', NOW())
    `;

    if (params.assignedUserId) {
      const assignHistUuid = generateUuidV7();
      await tx.$executeRaw`
        INSERT INTO "work_order_assignment_history" ("id", "workOrderId", "assignedUserId", "assignedByUserId", "assignedAt")
        VALUES (${assignHistUuid}::uuid, ${wo.id}::uuid, ${params.assignedUserId}::uuid, ${user.id}::uuid, NOW())
      `;
    }

    await appendAuditLog(tx, {
      actorUserId: user.id,
      action: 'CREATED_WORK_ORDER',
      resource: 'work_order',
      resourceId: wo.id,
      payload: { workOrderNumber: woNumber, title: params.title, type: params.type, priority: params.priority },
    });

    if (wo.assignedUserId) {
      await notifyStaff(tx, {
        recipientUserId: wo.assignedUserId,
        eventType: 'WORK_ORDER_ASSIGNED',
        eventKey: `work-order-assigned:${wo.id}:${wo.createdAt.toISOString()}`,
        variables: { workOrderNumber: wo.workOrderNumber, title: wo.title },
        context: { branchId: wo.branchId, departmentId: wo.departmentId },
        link: `/work-orders/${wo.id}`,
      });
    }

    return wo;
  }, existingTx);
}

export async function getWorkOrders(user: AuthenticatedUser, existingTx?: Prisma.TransactionClient) {
  return await withWorkOrderContext(user, async (tx) => {
    const scopeFilter = await getScopedWorkOrderFilter(user, tx);
    return tx.workOrder.findMany({
      where: {
        ...scopeFilter,
        deletedAt: null,
      },
      select: {
        id: true,
        workOrderNumber: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        type: true,
        plannedStart: true,
        plannedEnd: true,
        actualStart: true,
        actualEnd: true,
        createdAt: true,
        updatedAt: true,
        assetId: true,
        locationId: true,
        branchId: true,
        departmentId: true,
        assignedUserId: true,
        supervisorUserId: true,
        customerId: true,
        siteId: true,
        contractId: true,
        slaPolicyId: true,
        slaResponseTargetMinutes: true,
        slaResolutionTargetMinutes: true,
        asset: { select: { id: true, name: true, assetTag: true, status: true, imageUrl: true } },
        location: { select: { id: true, name: true, code: true } },
        branch: { select: { id: true, name: true, code: true } },
        supervisorUser: { select: { id: true, name: true, email: true } },
        assignedUser: { select: { id: true, name: true, email: true } },
        customer: { select: { id: true, name: true, customerNumber: true } },
        site: { select: { id: true, name: true } },
        contract: { select: { id: true, contractNumber: true } },
        slaPolicy: { select: { id: true, name: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }, existingTx);
}

export async function getPaginatedWorkOrders(
  user: AuthenticatedUser,
  params?: { page?: number; pageSize?: number },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const scopeFilter = await getScopedWorkOrderFilter(user, tx);
    const page = Math.max(1, params?.page ?? 1);
    const pageSize = Math.min(200, Math.max(1, params?.pageSize ?? 50));
    const skip = (page - 1) * pageSize;

    const [totalCount, workOrders] = await Promise.all([
      tx.workOrder.count({ where: { ...scopeFilter, deletedAt: null } }),
      tx.workOrder.findMany({
        where: {
          ...scopeFilter,
          deletedAt: null,
        },
        select: {
          id: true,
          workOrderNumber: true,
          title: true,
          description: true,
          status: true,
          priority: true,
          type: true,
          plannedStart: true,
          plannedEnd: true,
          actualStart: true,
          actualEnd: true,
          createdAt: true,
          updatedAt: true,
          assetId: true,
          locationId: true,
          branchId: true,
          departmentId: true,
          assignedUserId: true,
          supervisorUserId: true,
          customerId: true,
          siteId: true,
          contractId: true,
          slaPolicyId: true,
          slaResponseTargetMinutes: true,
          slaResolutionTargetMinutes: true,
          asset: { select: { id: true, name: true, assetTag: true, status: true, imageUrl: true } },
          location: { select: { id: true, name: true, code: true } },
          branch: { select: { id: true, name: true, code: true } },
          supervisorUser: { select: { id: true, name: true, email: true } },
          assignedUser: { select: { id: true, name: true, email: true } },
          customer: { select: { id: true, name: true, customerNumber: true } },
          site: { select: { id: true, name: true } },
          contract: { select: { id: true, contractNumber: true } },
          slaPolicy: { select: { id: true, name: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
    ]);

    return {
      workOrders,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize),
      },
    };
  }, existingTx);
}

export async function getWorkOrderById(
  user: AuthenticatedUser,
  id: string,
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const scopeFilter = await getScopedWorkOrderFilter(user, tx);

    const workOrder = await tx.workOrder.findFirst({
      where: {
        id,
        ...scopeFilter,
        deletedAt: null,
      },
      include: {
        asset: {
          select: {
            id: true,
            name: true,
            assetTag: true,
            status: true,
            modelNumber: true,
            serialNumber: true,
            manufacturer: true,
            imageUrl: true,
            category: { select: { name: true } },
            location: { select: { name: true } },
            branch: { select: { name: true } },
          },
        },
        location: { select: { id: true, name: true, code: true, building: true, room: true } },
        branch: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
        supervisorUser: { select: { id: true, name: true, email: true } },
        assignedUser: { select: { id: true, name: true, email: true } },
        tasks: { orderBy: { taskOrder: 'asc' } },
        checklists: { orderBy: { itemOrder: 'asc' } },
        labor: { include: { technicianUser: { select: { name: true, email: true } } }, orderBy: { createdAt: 'desc' } },
        parts: { orderBy: { createdAt: 'desc' } },
        statusHistory: { include: { changedByUser: { select: { name: true } } }, orderBy: { changedAt: 'desc' } },
        assignmentHistory: { include: { assignedUser: { select: { name: true } }, assignedByUser: { select: { name: true } } }, orderBy: { assignedAt: 'desc' } },
        sourceWorkRequests: true,
        attachments: { orderBy: { createdAt: 'desc' } },
      },
    });

    return workOrder;
  }, existingTx);
}

export async function createWorkOrderComment(
  user: AuthenticatedUser,
  params: {
    workOrderId: string;
    commentText: string;
    isCustomerVisible?: boolean;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const scopeFilter = await getScopedWorkOrderFilter(user, tx);
    const wo = await tx.workOrder.findFirst({
      where: { id: params.workOrderId, ...scopeFilter, deletedAt: null },
    });
    if (!wo) {
      throw new Error('WORK_ORDER_NOT_FOUND: Work order not found or not in user scope.');
    }

    const commentUuid = generateUuidV7();
    const comment = await tx.workOrderComment.create({
      data: {
        id: commentUuid,
        workOrderId: wo.id,
        authorUserId: user.id,
        commentText: params.commentText,
        isCustomerVisible: params.isCustomerVisible ?? false,
      },
    });

    await appendAuditLog(tx, {
      actorUserId: user.id,
      action: 'ADDED_WORK_ORDER_COMMENT',
      resource: 'work_order_comment',
      resourceId: comment.id,
      payload: { workOrderId: wo.id, isCustomerVisible: comment.isCustomerVisible },
    });

    return comment;
  }, existingTx);
}

export async function addWorkOrderAttachmentMetadata(
  user: AuthenticatedUser,
  params: {
    workOrderId: string;
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
    isCustomerVisible?: boolean;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const scopeFilter = await getScopedWorkOrderFilter(user, tx);
    const wo = await tx.workOrder.findFirst({
      where: { id: params.workOrderId, ...scopeFilter, deletedAt: null },
    });
    if (!wo) {
      throw new Error('WORK_ORDER_NOT_FOUND: Work order not found or not in user scope.');
    }

    const attachmentUuid = generateUuidV7();
    const attachment = await tx.workOrderAttachment.create({
      data: {
        id: attachmentUuid,
        workOrderId: wo.id,
        uploaderUserId: user.id,
        fileName: params.fileName,
        fileUrl: params.fileUrl,
        fileSize: params.fileSize,
        mimeType: params.mimeType,
        isCustomerVisible: params.isCustomerVisible ?? false,
      },
    });

    await appendAuditLog(tx, {
      actorUserId: user.id,
      action: 'ADDED_WORK_ORDER_ATTACHMENT',
      resource: 'work_order_attachment',
      resourceId: attachment.id,
      payload: { workOrderId: wo.id, fileName: params.fileName, fileSize: params.fileSize },
    });

    return attachment;
  }, existingTx);
}

export async function transitionWorkOrderStatus(
  user: AuthenticatedUser,
  params: {
    workOrderId: string;
    newStatus: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'OPEN' | 'ASSIGNED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'VERIFIED' | 'CLOSED' | 'CANCELLED';
    reason?: string;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const [wo] = await tx.$queryRaw<Array<{
      id: string;
      status: string;
      workOrderNumber: string;
      actualStart: Date | null;
    }>>`
      SELECT id, status, "workOrderNumber", "actualStart" FROM "work_orders" WHERE id = ${params.workOrderId}::uuid FOR UPDATE
    `;

    if (!wo) throw new Error('WORK_ORDER_NOT_FOUND: Work order does not exist.');

    const currentStatus = wo.status;

    // Lifecycle Transition Guards
    if (currentStatus === 'CLOSED' && params.newStatus !== 'CLOSED') {
      throw new Error('FINALIZED_WORK_ORDER: Closed work order cannot be modified.');
    }

    if (currentStatus === 'CANCELLED' && params.newStatus !== 'CANCELLED') {
      throw new Error('FINALIZED_WORK_ORDER: Cancelled work order cannot be reopened.');
    }

    if (params.newStatus === 'VERIFIED' && currentStatus !== 'COMPLETED') {
      throw new Error('INVALID_TRANSITION: Work order must be completed before verification.');
    }

    if (params.newStatus === 'CLOSED' && currentStatus !== 'VERIFIED' && currentStatus !== 'COMPLETED') {
      throw new Error('INVALID_TRANSITION: Work order must be verified before closing.');
    }

    // Check mandatory checklist items before COMPLETED
    if (params.newStatus === 'COMPLETED') {
      const incompleteChecklists = await tx.workOrderChecklistItem.findMany({
        where: { workOrderId: wo.id, isMandatory: true, passFail: null },
      });

      if (incompleteChecklists.length > 0) {
        throw new Error('INCOMPLETE_CHECKLISTS: Cannot complete work order with pending mandatory checklist items.');
      }
    }

    const now = new Date();

    const updated = await tx.workOrder.update({
      where: { id: wo.id },
      data: {
        status: params.newStatus as any,
        ...(params.newStatus === 'IN_PROGRESS' && !wo.actualStart ? { actualStart: now } : {}),
        ...(params.newStatus === 'COMPLETED' ? { actualEnd: now } : {}),
        ...(params.newStatus === 'CANCELLED' ? { cancellationReason: params.reason } : {}),
      },
    });

    if (params.newStatus === 'COMPLETED' && currentStatus !== 'COMPLETED') {
      await advancePmPlanOnCompletion(wo.id, tx);
    }

    const statusHistUuid = generateUuidV7();
    await tx.$executeRaw`
      INSERT INTO "work_order_status_history" ("id", "workOrderId", "fromStatus", "toStatus", "changedByUserId", "reason", "changedAt")
      VALUES (${statusHistUuid}::uuid, ${wo.id}::uuid, ${currentStatus}::"WorkOrderStatus", ${params.newStatus}::"WorkOrderStatus", ${user.id}::uuid, ${params.reason ?? 'Status transition'}, ${now})
    `;

    await appendAuditLog(tx, {
      actorUserId: user.id,
      action: 'TRANSITIONED_WORK_ORDER_STATUS',
      resource: 'work_order',
      resourceId: wo.id,
      payload: { workOrderNumber: wo.workOrderNumber, fromStatus: currentStatus, toStatus: params.newStatus },
    });

    if (currentStatus !== params.newStatus) {
      const recipients = [...new Set([updated.assignedUserId, updated.supervisorUserId].filter(
        (id): id is string => Boolean(id)
      ))];
      for (const recipientUserId of recipients) {
        await notifyStaff(tx, {
          recipientUserId,
          eventType: 'WORK_ORDER_STATUS_CHANGED',
          eventKey: `work-order-status:${wo.id}:${currentStatus}:${params.newStatus}:${updated.updatedAt.toISOString()}`,
          variables: {
            workOrderNumber: wo.workOrderNumber,
            fromStatus: currentStatus,
            toStatus: params.newStatus,
          },
          context: { branchId: updated.branchId, departmentId: updated.departmentId },
          link: `/work-orders/${updated.id}`,
        });
      }
    }

    if (currentStatus !== params.newStatus && updated.customerId && updated.siteId) {
      const portalContacts = await tx.customerContact.findMany({
        where: {
          customerId: updated.customerId,
          isActive: true,
          deletedAt: null,
          siteGrants: { some: { customerSiteId: updated.siteId, customerId: updated.customerId } },
        },
        select: { id: true },
      });
      for (const contact of portalContacts) {
        await notifyCustomerContact(tx, {
          recipientContactId: contact.id,
          customerId: updated.customerId,
          eventType: 'CUSTOMER_WORK_ORDER_STATUS',
          eventKey: `customer-work-order-status:${wo.id}:${currentStatus}:${params.newStatus}:${updated.updatedAt.toISOString()}`,
          variables: { workOrderNumber: wo.workOrderNumber, status: params.newStatus },
          context: { customerId: updated.customerId, siteId: updated.siteId },
          link: '/portal/work-orders',
        });
      }
    }

    return updated;
  }, existingTx);
}

export async function assignWorkOrder(
  user: AuthenticatedUser,
  params: {
    workOrderId: string;
    assignedUserId: string;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const wo = await tx.workOrder.findUnique({ where: { id: params.workOrderId } });
    if (!wo || wo.deletedAt !== null) throw new Error('WORK_ORDER_NOT_FOUND: Work order does not exist.');

    const targetUser = await tx.user.findUnique({ where: { id: params.assignedUserId } });
    if (!targetUser || !targetUser.isActive || targetUser.deletedAt !== null) {
      throw new Error('TARGET_USER_NOT_FOUND: Assigned user is inactive or does not exist.');
    }

    const updated = await tx.workOrder.update({
      where: { id: wo.id },
      data: {
        assignedUserId: params.assignedUserId,
        ...(wo.status === 'OPEN' ? { status: 'ASSIGNED' } : {}),
      },
    });

    const assignHistUuid = generateUuidV7();
    await tx.$executeRaw`
      INSERT INTO "work_order_assignment_history" ("id", "workOrderId", "assignedUserId", "assignedByUserId", "assignedAt")
      VALUES (${assignHistUuid}::uuid, ${wo.id}::uuid, ${params.assignedUserId}::uuid, ${user.id}::uuid, NOW())
    `;

    if (wo.assignedUserId !== updated.assignedUserId) {
    const eventTimestamp = updated.updatedAt.toISOString();
    await notifyStaff(tx, {
      recipientUserId: updated.assignedUserId!,
      eventType: 'WORK_ORDER_ASSIGNED',
      eventKey: `work-order-assigned:${wo.id}:${eventTimestamp}`,
      variables: { workOrderNumber: wo.workOrderNumber },
      context: { branchId: wo.branchId, departmentId: wo.departmentId },
      link: `/work-orders/${wo.id}`,
    });
    if (wo.assignedUserId) {
      await notifyStaff(tx, {
        recipientUserId: wo.assignedUserId,
        eventType: 'WORK_ORDER_REASSIGNED',
        eventKey: `work-order-reassigned:${wo.id}:${eventTimestamp}`,
        variables: { workOrderNumber: wo.workOrderNumber },
        context: { branchId: wo.branchId, departmentId: wo.departmentId },
        link: `/work-orders/${wo.id}`,
      });
    }
    }

    return updated;
  }, existingTx);
}

export async function recordWorkOrderLabor(
  user: AuthenticatedUser,
  params: {
    workOrderId: string;
    technicianUserId: string;
    workDate: Date;
    hoursWorked: number;
    hourlyRate?: number;
    skillCategory?: 'REGULAR' | 'OVERTIME' | 'EMERGENCY' | 'SPECIALIST';
    description?: string;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    if (params.hoursWorked <= 0) {
      throw new Error('INVALID_LABOR_HOURS: Hours worked must be greater than zero.');
    }

    const wo = await tx.workOrder.findUnique({
      where: { id: params.workOrderId },
      include: {
        contract: {
          include: { rateCards: true },
        },
      },
    });
    if (!wo) throw new Error('WORK_ORDER_NOT_FOUND: Work order does not exist.');

    // Deterministic Rate Card Hierarchy Selection
    let derivedCategory: 'REGULAR' | 'OVERTIME' | 'EMERGENCY' | 'SPECIALIST' = params.skillCategory ?? 'REGULAR';
    if (!params.skillCategory) {
      if (wo.priority === 'EMERGENCY') {
        derivedCategory = 'EMERGENCY';
      }
    }

    let finalRate = params.hourlyRate ?? 0;

    if (!params.hourlyRate && wo.contract?.rateCards) {
      const rateCards = wo.contract.rateCards;
      const matchingCard = rateCards.find((rc: any) => rc.category === derivedCategory)
                        ?? rateCards.find((rc: any) => rc.category === 'REGULAR');
      if (matchingCard) {
        finalRate = Number(matchingCard.hourlyRate);
      }
    }

    const laborUuid = generateUuidV7();
    const rate = new Prisma.Decimal(finalRate);
    const hours = new Prisma.Decimal(params.hoursWorked);
    const totalCost = hours.mul(rate);

    const labor = await tx.workOrderLabor.create({
      data: {
        id: laborUuid,
        workOrderId: params.workOrderId,
        technicianUserId: params.technicianUserId,
        workDate: params.workDate,
        hoursWorked: hours,
        skillCategory: derivedCategory,
        hourlyRate: rate,
        totalCost,
        description: params.description ?? null,
        recordedByUserId: user.id,
      },
    });

    await tx.workOrder.update({
      where: { id: params.workOrderId },
      data: {
        actualHours: new Prisma.Decimal(wo.actualHours).add(hours),
        totalCost: new Prisma.Decimal(wo.totalCost).add(totalCost),
      },
    });

    return labor;
  }, existingTx);
}

export async function recordWorkOrderPart(
  user: AuthenticatedUser,
  params: {
    workOrderId: string;
    partNumber: string;
    partName: string;
    quantityPlanned?: number;
    quantityConsumed?: number;
    unitCost?: number;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const wo = await tx.workOrder.findUnique({ where: { id: params.workOrderId } });
    if (!wo) throw new Error('WORK_ORDER_NOT_FOUND: Work order does not exist.');

    const partUuid = generateUuidV7();
    const qtyPlanned = new Prisma.Decimal(params.quantityPlanned ?? 1);
    const qtyConsumed = new Prisma.Decimal(params.quantityConsumed ?? 0);
    const cost = new Prisma.Decimal(params.unitCost ?? 0);

    const part = await tx.workOrderPart.create({
      data: {
        id: partUuid,
        workOrderId: params.workOrderId,
        partNumber: params.partNumber,
        partName: params.partName,
        quantityPlanned: qtyPlanned,
        quantityConsumed: qtyConsumed,
        unitCost: cost,
      },
    });

    const totalPartCost = qtyConsumed.mul(cost);
    if (totalPartCost.gt(0)) {
      await tx.workOrder.update({
        where: { id: params.workOrderId },
        data: {
          totalCost: new Prisma.Decimal(wo.totalCost).add(totalPartCost),
        },
      });
    }

    return part;
  }, existingTx);
}

export async function batchAssignWorkOrders(
  user: AuthenticatedUser,
  params: {
    workOrderIds: string[];
    assignedUserId: string;
    notes?: string;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    if (!params.workOrderIds || params.workOrderIds.length === 0) {
      throw new Error('INVALID_INPUT: At least one work order ID is required for batch assignment.');
    }

    const targetUser = await tx.user.findUnique({ where: { id: params.assignedUserId } });
    if (!targetUser || !targetUser.isActive || targetUser.deletedAt !== null) {
      throw new Error('TARGET_USER_NOT_FOUND: Target assigned technician is inactive or does not exist.');
    }

    const scopeFilter = await getScopedWorkOrderFilter(user, tx);

    const workOrders = await tx.workOrder.findMany({
      where: {
        id: { in: params.workOrderIds },
        ...scopeFilter,
        deletedAt: null,
      },
    });

    if (workOrders.length === 0) {
      throw new Error('NO_ACCESSIBLE_WORK_ORDERS: None of the target work orders were found in your access scope.');
    }

    const updatedWorkOrders: any[] = [];

    for (const wo of workOrders) {
      const updated = await tx.workOrder.update({
        where: { id: wo.id },
        data: {
          assignedUserId: params.assignedUserId,
          ...(wo.status === 'OPEN' || wo.status === 'APPROVED' ? { status: 'ASSIGNED' } : {}),
        },
      });

      const assignHistUuid = generateUuidV7();
      await tx.$executeRaw`
        INSERT INTO "work_order_assignment_history" ("id", "workOrderId", "assignedUserId", "assignedByUserId", "assignedAt")
        VALUES (${assignHistUuid}::uuid, ${wo.id}::uuid, ${params.assignedUserId}::uuid, ${user.id}::uuid, NOW())
      `;

      await appendAuditLog(tx, {
        actorUserId: user.id,
        action: 'BATCH_ASSIGNED_WORK_ORDER',
        resource: 'work_order',
        resourceId: wo.id,
        payload: { workOrderNumber: wo.workOrderNumber, assignedUserId: params.assignedUserId, notes: params.notes },
      });

      await notifyStaff(tx, {
        recipientUserId: params.assignedUserId,
        eventType: 'WORK_ORDER_ASSIGNED',
        eventKey: `batch-assigned:${wo.id}:${Date.now()}`,
        variables: { workOrderNumber: wo.workOrderNumber },
        context: { branchId: wo.branchId, departmentId: wo.departmentId },
        link: `/work-orders/${wo.id}`,
      });

      updatedWorkOrders.push(updated);
    }

    return { assignedCount: updatedWorkOrders.length, workOrders: updatedWorkOrders };
  }, existingTx);
}

export async function rescheduleWorkOrder(
  user: AuthenticatedUser,
  params: {
    workOrderId: string;
    plannedStart?: Date | null;
    plannedEnd?: Date | null;
    estimatedHours?: number;
    assignedUserId?: string | null;
    notes?: string;
  },
  existingTx?: Prisma.TransactionClient
) {
  return await withWorkOrderContext(user, async (tx) => {
    const scopeFilter = await getScopedWorkOrderFilter(user, tx);
    const wo = await tx.workOrder.findFirst({
      where: { id: params.workOrderId, ...scopeFilter, deletedAt: null },
    });

    if (!wo) {
      throw new Error('WORK_ORDER_NOT_FOUND: Work order not found or not in user scope.');
    }

    if (params.assignedUserId) {
      const targetUser = await tx.user.findUnique({ where: { id: params.assignedUserId } });
      if (!targetUser || !targetUser.isActive || targetUser.deletedAt !== null) {
        throw new Error('TARGET_USER_NOT_FOUND: Assigned user is inactive or does not exist.');
      }
    }

    const updated = await tx.workOrder.update({
      where: { id: wo.id },
      data: {
        ...(params.plannedStart !== undefined ? { plannedStart: params.plannedStart } : {}),
        ...(params.plannedEnd !== undefined ? { plannedEnd: params.plannedEnd } : {}),
        ...(params.estimatedHours !== undefined ? { estimatedHours: new Prisma.Decimal(params.estimatedHours) } : {}),
        ...(params.assignedUserId !== undefined ? { assignedUserId: params.assignedUserId } : {}),
        ...(params.assignedUserId && (wo.status === 'OPEN' || wo.status === 'APPROVED') ? { status: 'ASSIGNED' } : {}),
      },
    });

    await appendAuditLog(tx, {
      actorUserId: user.id,
      action: 'RESCHEDULED_WORK_ORDER',
      resource: 'work_order',
      resourceId: wo.id,
      payload: {
        workOrderNumber: wo.workOrderNumber,
        plannedStart: params.plannedStart,
        plannedEnd: params.plannedEnd,
        assignedUserId: params.assignedUserId,
      },
    });

    return updated;
  }, existingTx);
}
