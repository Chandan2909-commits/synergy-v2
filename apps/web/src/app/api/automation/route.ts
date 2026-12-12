import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { ensureDefaultWorkspace, resolveBusinessRecord, safeJsonParse } from '@/lib/server/workspaceDb';

export const dynamic = 'force-dynamic';

const DEFAULT_SLOTS = ['09:00', '12:00', '15:00', '18:00', '21:00'];
export const DEFAULT_PLATFORM_FORMATS: Record<string, 'carousel' | 'text_only' | 'both'> = {
  instagram: 'carousel',
  threads: 'both',
  x: 'both',
  facebook: 'carousel',
  linkedin: 'text_only',
};

export function parseTargetPlatformConfig(raw: string | null | undefined) {
  const parsed = safeJsonParse<any>(raw, ['instagram']);
  if (Array.isArray(parsed)) {
    return {
      platforms: parsed as string[],
      platformFormats: { ...DEFAULT_PLATFORM_FORMATS },
    };
  }
  if (parsed && typeof parsed === 'object') {
    return {
      platforms: Array.isArray(parsed.platforms) ? parsed.platforms : ['instagram'],
      platformFormats: {
        ...DEFAULT_PLATFORM_FORMATS,
        ...(parsed.formats || {}),
        instagram: 'carousel' as const, // Instagram always carousel
      },
    };
  }
  return {
    platforms: ['instagram'],
    platformFormats: { ...DEFAULT_PLATFORM_FORMATS },
  };
}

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

    if (workflows.length === 0) {
      const created = await prisma.automationWorkflow.create({
        data: {
          businessId: business.id,
          name: 'Autonomous Instagram 5x/Day Engine',
          description:
            'Automatically reads Brand Identity from Supabase, generates AI carousels & text posts, renders 1080x1350 JPEG slides on the server, and publishes 5x/day via official APIs.',
          triggerType: 'cron_daily_5x',
          cronSchedule: JSON.stringify(DEFAULT_SLOTS),
          targetPlatformsJson: JSON.stringify({
            platforms: ['instagram'],
            formats: DEFAULT_PLATFORM_FORMATS,
          }),
          contentCategoriesJson: JSON.stringify([
            'Industry insights & tactical breakdowns',
            'Common mistakes & harsh truths',
            'Step-by-step growth framework',
            'Case study & metrics proof',
            'Contrarian founder lesson',
          ]),
          assignedPersonasJson: JSON.stringify([
            'Brand Reader',
            'Writer',
            'Resvg Renderer',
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
      workflows: workflows.map((wf) => {
        const cfg = parseTargetPlatformConfig(wf.targetPlatformsJson);
        return {
          id: wf.id,
          businessId: wf.businessId,
          name: wf.name,
          description: wf.description || '',
          triggerType: wf.triggerType,
          slots: safeJsonParse<string[]>(wf.cronSchedule, DEFAULT_SLOTS),
          targetPlatforms: cfg.platforms,
          platformFormats: cfg.platformFormats,
          topics: safeJsonParse<string[]>(wf.contentCategoriesJson, []),
          personas: safeJsonParse<string[]>(wf.assignedPersonasJson, []),
          approvalMode: wf.approvalMode,
          isActive: wf.isActive,
          budgetUsd: wf.monthlyAiBudgetUsd,
          currentSpendUsd: wf.currentSpendUsd,
          lastRunAt: wf.lastRunAt ? wf.lastRunAt.toISOString() : null,
          executions: wf.executions,
        };
      }),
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
    const platforms =
      Array.isArray(body.targetPlatforms) && body.targetPlatforms.length > 0
        ? body.targetPlatforms
        : ['instagram'];
    const formats = {
      ...DEFAULT_PLATFORM_FORMATS,
      ...(body.platformFormats || {}),
      instagram: 'carousel' as const,
    };

    const wf = await prisma.automationWorkflow.create({
      data: {
        businessId: business.id,
        name: String(body.name || 'Autonomous Carousel Pipeline').trim(),
        description: String(body.description || '').trim(),
        triggerType: String(body.triggerType || 'cron_daily_5x'),
        cronSchedule: JSON.stringify(
          Array.isArray(body.slots) && body.slots.length > 0 ? body.slots : DEFAULT_SLOTS
        ),
        targetPlatformsJson: JSON.stringify({ platforms, formats }),
        contentCategoriesJson: JSON.stringify(Array.isArray(body.topics) ? body.topics : []),
        assignedPersonasJson: JSON.stringify([
          'Brand Reader',
          'Writer',
          'Resvg Renderer',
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
    const {
      id,
      isActive,
      approvalMode,
      slots,
      targetPlatforms,
      platformFormats,
      topics,
      name,
      description,
    } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Workflow ID is required.' }, { status: 400 });
    }

    const existing = await prisma.automationWorkflow.findUnique({ where: { id: String(id) } });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Workflow not found.' }, { status: 404 });
    }

    const currentCfg = parseTargetPlatformConfig(existing.targetPlatformsJson);
    const nextTargetJson =
      Array.isArray(targetPlatforms) || platformFormats
        ? JSON.stringify({
            platforms: Array.isArray(targetPlatforms) ? targetPlatforms : currentCfg.platforms,
            formats: {
              ...currentCfg.platformFormats,
              ...(platformFormats || {}),
              instagram: 'carousel',
            },
          })
        : undefined;

    const updated = await prisma.automationWorkflow.update({
      where: { id: String(id) },
      data: {
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
        ...(approvalMode !== undefined ? { approvalMode: String(approvalMode) } : {}),
        ...(name !== undefined ? { name: String(name) } : {}),
        ...(description !== undefined ? { description: String(description) } : {}),
        ...(Array.isArray(slots) ? { cronSchedule: JSON.stringify(slots) } : {}),
        ...(nextTargetJson ? { targetPlatformsJson: nextTargetJson } : {}),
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
