import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureDefaultWorkspace, resolveBusinessRecord, safeJsonParse } from '@/lib/server/workspaceDb';

export const dynamic = 'force-dynamic';

const DEFAULT_SLOTS = ['09:00', '12:00', '15:00', '18:00', '21:00'];

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get('businessId');

    await ensureDefaultWorkspace();
    const business = await resolveBusinessRecord(businessId);

    let workflows = await prisma.automationWorkflow.findMany({
      where: { businessId: business.id },
      include: {
        executions: { orderBy: { startedAt: 'desc' }, take: 5 },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Seed default 5x/Day Autopilot workflow if none exist yet for this business
    if (workflows.length === 0) {
      const created = await prisma.automationWorkflow.create({
        data: {
          businessId: business.id,
          name: 'Autonomous Instagram 5x/Day Engine',
          description:
            'Automatically generates Brand Kit carousels with AI, renders 1080x1350 slides server-side, and publishes 5 posts/day to selected social profiles without intervention.',
          triggerType: 'cron_daily_5x',
          cronSchedule: JSON.stringify(DEFAULT_SLOTS),
          targetPlatformsJson: JSON.stringify(['instagram']),
          contentCategoriesJson: JSON.stringify([
            'Industry insights & tactical breakdowns',
            'Common mistakes & harsh truths',
            'Step-by-step growth framework',
            'Case study & metrics proof',
            'Contrarian founder lesson',
          ]),
          assignedPersonasJson: JSON.stringify([
            'Strategist',
            'Writer',
            'Server Renderer',
            'Official API',
          ]),
          approvalMode: 'full_auto',
          isActive: false,
          monthlyAiBudgetUsd: 50,
        },
        include: {
          executions: true,
        },
      });
      workflows = [created];
    }

    return NextResponse.json({
      success: true,
      businessId: business.id,
      workflows: workflows.map((wf) => ({
        id: wf.id,
        businessId: wf.businessId,
        name: wf.name,
        description: wf.description || '',
        triggerType: wf.triggerType,
        slots: safeJsonParse<string[]>(wf.cronSchedule, DEFAULT_SLOTS),
        targetPlatforms: safeJsonParse<string[]>(wf.targetPlatformsJson, ['instagram']),
        topics: safeJsonParse<string[]>(wf.contentCategoriesJson, []),
        personas: safeJsonParse<string[]>(wf.assignedPersonasJson, []),
        approvalMode: wf.approvalMode,
        isActive: wf.isActive,
        budgetUsd: wf.monthlyAiBudgetUsd,
        currentSpendUsd: wf.currentSpendUsd,
        lastRunAt: wf.lastRunAt ? wf.lastRunAt.toISOString() : null,
        executions: wf.executions,
      })),
    });
  } catch (err: any) {
    console.error('[Automation GET Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load automation workflows' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const business = await resolveBusinessRecord(body.businessId);

    const wf = await prisma.automationWorkflow.create({
      data: {
        businessId: business.id,
        name: String(body.name || 'Autonomous Carousel Pipeline').trim(),
        description: String(body.description || '').trim(),
        triggerType: String(body.triggerType || 'cron_daily_5x'),
        cronSchedule: JSON.stringify(
          Array.isArray(body.slots) && body.slots.length > 0 ? body.slots : DEFAULT_SLOTS
        ),
        targetPlatformsJson: JSON.stringify(
          Array.isArray(body.targetPlatforms) && body.targetPlatforms.length > 0
            ? body.targetPlatforms
            : ['instagram']
        ),
        contentCategoriesJson: JSON.stringify(
          Array.isArray(body.topics) ? body.topics : []
        ),
        assignedPersonasJson: JSON.stringify([
          'Strategist',
          'Writer',
          'Server Renderer',
          'Official API',
        ]),
        approvalMode: String(body.approvalMode || 'full_auto'),
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      },
    });

    return NextResponse.json({ success: true, workflow: wf });
  } catch (err: any) {
    console.error('[Automation POST Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create workflow' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { id, isActive, approvalMode, slots, targetPlatforms, topics, name, description } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Workflow ID is required.' }, { status: 400 });
    }

    const updated = await prisma.automationWorkflow.update({
      where: { id: String(id) },
      data: {
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(approvalMode !== undefined ? { approvalMode: String(approvalMode) } : {}),
        ...(name !== undefined ? { name: String(name) } : {}),
        ...(description !== undefined ? { description: String(description) } : {}),
        ...(Array.isArray(slots) ? { cronSchedule: JSON.stringify(slots) } : {}),
        ...(Array.isArray(targetPlatforms)
          ? { targetPlatformsJson: JSON.stringify(targetPlatforms) }
          : {}),
        ...(Array.isArray(topics) ? { contentCategoriesJson: JSON.stringify(topics) } : {}),
      },
    });

    return NextResponse.json({ success: true, workflow: updated });
  } catch (err: any) {
    console.error('[Automation PATCH Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update workflow' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Workflow ID is required.' }, { status: 400 });
    }
    await prisma.automationWorkflow.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to delete workflow' },
      { status: 500 }
    );
  }
}
