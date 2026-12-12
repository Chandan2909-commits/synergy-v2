import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import {
  ensureDefaultWorkspace,
  getGlobalAiKeysForOrg,
  safeJsonParse,
} from '@/lib/server/workspaceDb';
import { publishCarouselDirect, PublishPlatform } from '@/lib/server/socialPublisher';
import { upsertScheduledPostInSupabase } from '@/lib/server/scheduleDb';
import { getBrandDetailsForAI } from '@/lib/server/brandContext';
import {
  generateAutopilotCarouselCopy,
  renderCarouselSlidesServerSide,
} from '@/lib/server/serverCarouselRenderer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function handleAutopilotTick(options: { forceWorkflowId?: string } = {}) {
  await ensureDefaultWorkspace();

  const summary = {
    dueScheduledProcessed: 0,
    autopilotRuns: [] as Array<{ workflowId: string; status: string; message: string; postId?: string }>,
  };

  // -------------------------------------------------------------------------
  // 1. PROCESS ANY DUE MANUAL SCHEDULED POSTS IN SUPABASE
  // -------------------------------------------------------------------------
  const duePosts = await prisma.scheduledPost.findMany({
    where: {
      status: 'scheduled',
      scheduledTime: { lte: new Date() },
    },
    include: {
      content: {
        include: { carouselSlides: { orderBy: { slideNumber: 'asc' } } },
      },
    },
    take: 5,
  });

  for (const sp of duePosts) {
    const content = sp.content;
    if (!content) continue;

    const slides = content.carouselSlides
      .map((s) => s.imageUrl)
      .filter(Boolean) as string[];
    if (slides.length === 0) continue;

    const platforms = safeJsonParse<PublishPlatform[]>(
      content.targetPlatformsJson,
      ['instagram']
    );

    await prisma.scheduledPost.update({
      where: { id: sp.id },
      data: { status: 'publishing' },
    });

    try {
      await publishCarouselDirect({
        businessId: content.businessId,
        postId: content.id,
        title: content.title,
        caption: content.masterCopy,
        slides,
        platforms,
      });
      summary.dueScheduledProcessed++;
    } catch (err: any) {
      await prisma.scheduledPost.update({
        where: { id: sp.id },
        data: { status: 'failed' },
      });
    }
  }

  // -------------------------------------------------------------------------
  // 2. RUN ACTIVE 5x/DAY AUTOPILOT WORKFLOWS
  // -------------------------------------------------------------------------
  const workflows = await prisma.automationWorkflow.findMany({
    where: options.forceWorkflowId
      ? { id: options.forceWorkflowId }
      : { isActive: true },
    include: {
      business: { include: { brandKit: true } },
    },
  });

  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  for (const wf of workflows) {
    const slots = safeJsonParse<string[]>(wf.cronSchedule, [
      '09:00',
      '12:00',
      '15:00',
      '18:00',
      '21:00',
    ]);
    const topics = safeJsonParse<string[]>(wf.contentCategoriesJson, [
      'Autonomous Marketing Systems',
    ]);
    const targetPlatforms = safeJsonParse<PublishPlatform[]>(
      wf.targetPlatformsJson,
      ['instagram']
    );

    // Count how many autopilot runs already succeeded today for this workflow
    const runsToday = await prisma.workflowExecution.count({
      where: {
        workflowId: wf.id,
        startedAt: { gte: startOfDay },
        status: { in: ['success', 'requires_approval'] },
      },
    });

    if (!options.forceWorkflowId) {
      if (runsToday >= slots.length) {
        summary.autopilotRuns.push({
          workflowId: wf.id,
          status: 'skipped',
          message: `Daily quota (${slots.length}/day) already reached today.`,
        });
        continue;
      }

      // Check if current UTC time has passed the next slot (`HH:MM`)
      const nextSlotStr = slots[runsToday] || '09:00';
      const [hh, mm] = nextSlotStr.split(':').map(Number);
      const slotMinutes = (hh || 0) * 60 + (mm || 0);
      const nowMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
      if (nowMinutes < slotMinutes) {
        summary.autopilotRuns.push({
          workflowId: wf.id,
          status: 'waiting',
          message: `Next slot ${nextSlotStr} UTC not reached yet.`,
        });
        continue;
      }
    }

    const execution = await prisma.workflowExecution.create({
      data: {
        workflowId: wf.id,
        status: 'running',
      },
    });

    try {
      const biz = wf.business;
      const bk = biz?.brandKit;
      const aiKeys = biz
        ? await getGlobalAiKeysForOrg(biz.organizationId)
        : {};
      const geminiKey = aiKeys.gemini || process.env.GEMINI_API_KEY || '';
      const openaiKey = aiKeys.openai || process.env.OPENAI_API_KEY || '';

      const topicIndex = (runsToday + now.getDate()) % Math.max(topics.length, 1);
      const chosenTopic =
        topics[topicIndex] || `${biz?.name || 'Synergy'} Growth Insights`;

      const brandDetails = await getBrandDetailsForAI(wf.businessId);
      const copy = await generateAutopilotCarouselCopy({
        topic: chosenTopic,
        brandName: brandDetails.brandName,
        industry: biz?.industry || 'Technology & AI',
        brandVoice: brandDetails.brandVoice,
        brandContextPrompt: brandDetails.promptBlock,
        geminiApiKey: geminiKey,
        openaiApiKey: openaiKey,
      });

      const handleBase = (bk?.brandName || biz?.name || 'synergy')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '');

      const jpegSlides = await renderCarouselSlidesServerSide(copy.slides, {
        brandName: bk?.brandName || biz?.name || 'CrossTech',
        handle: `@${handleBase || 'brand'}`,
        primaryColor: bk?.primaryColor || '#172554',
        accentColor: bk?.accentColor || '#38bdf8',
        secondaryColor: bk?.secondaryColor || '#f4f5f7',
      });

      const postId = `auto-${Date.now()}`;
      const isManualApproval = wf.approvalMode === 'manual';

      await upsertScheduledPostInSupabase({
        id: postId,
        businessId: wf.businessId,
        title: `[Autopilot #${runsToday + 1}] ${copy.title}`,
        caption: copy.caption,
        slides: jpegSlides,
        platforms: targetPlatforms,
        scheduledFor: now.toISOString(),
        status: isManualApproval ? 'pending_approval' : 'publishing',
        runner: 'autopilot_cron',
      });

      let outcomeStatus = 'requires_approval';
      if (!isManualApproval) {
        const result = await publishCarouselDirect({
          businessId: wf.businessId,
          postId,
          title: `[Autopilot #${runsToday + 1}] ${copy.title}`,
          caption: copy.caption,
          slides: jpegSlides,
          platforms: targetPlatforms,
        });
        outcomeStatus = result.overallStatus === 'published' ? 'success' : 'failed';
      }

      await prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
          status: outcomeStatus,
          completedAt: new Date(),
          stepResultsJson: JSON.stringify({ postId, topic: chosenTopic, slidesCount: jpegSlides.length }),
        },
      });

      await prisma.automationWorkflow.update({
        where: { id: wf.id },
        data: { lastRunAt: new Date() },
      });

      summary.autopilotRuns.push({
        workflowId: wf.id,
        status: outcomeStatus,
        postId,
        message: isManualApproval
          ? `Drafted & queued "${copy.title}" for approval.`
          : `Generated & published "${copy.title}" directly via API.`,
      });
    } catch (err: any) {
      await prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
          status: 'failed',
          completedAt: new Date(),
          errorMessage: err?.message || 'Autopilot slot execution failed',
        },
      });
      summary.autopilotRuns.push({
        workflowId: wf.id,
        status: 'failed',
        message: err?.message || 'Autopilot execution failed',
      });
    }
  }

  return summary;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const workflowId = searchParams.get('workflowId') || undefined;
    const summary = await handleAutopilotTick({ forceWorkflowId: workflowId });
    return NextResponse.json({ success: true, ...summary });
  } catch (err: any) {
    console.error('[Cron Autopilot GET Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Autopilot tick failed' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const summary = await handleAutopilotTick({
      forceWorkflowId: body.workflowId ? String(body.workflowId) : undefined,
    });
    return NextResponse.json({ success: true, ...summary });
  } catch (err: any) {
    console.error('[Cron Autopilot POST Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Autopilot trigger failed' },
      { status: 500 }
    );
  }
}
