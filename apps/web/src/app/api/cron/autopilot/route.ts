import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import {
  ensureDefaultWorkspace,
  getGlobalAiKeysForOrg,
  safeJsonParse,
} from '@/lib/server/workspaceDb';
import { publishCarouselDirect, PublishPlatform } from '@/lib/server/socialPublisher';
import { upsertScheduledPostInSupabase } from '@/lib/server/scheduleDb';
import {
  generateAutopilotCarouselCopy,
  renderCarouselSlidesServerSide,
} from '@/lib/server/serverCarouselRenderer';
import { getBrandDetailsForAI } from '@/lib/server/brandContext';
import { parseTargetPlatformConfig } from '@/app/api/automation/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function generateWorkflowAssets(wf: any, runsToday: number) {
  const now = new Date();
  const topics = safeJsonParse<string[]>(wf.contentCategoriesJson, [
    'Autonomous Marketing Systems',
  ]);
  const biz = wf.business;
  const bk = biz?.brandKit;
  const aiKeys = biz ? await getGlobalAiKeysForOrg(biz.organizationId) : {};
  const geminiKey = aiKeys.gemini || process.env.GEMINI_API_KEY || '';
  const openaiKey = aiKeys.openai || process.env.OPENAI_API_KEY || '';

  const topicIndex = (runsToday + now.getDate()) % Math.max(topics.length, 1);
  const chosenTopic = topics[topicIndex] || `${biz?.name || 'Synergy'} Growth Insights`;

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

  const handleBase = brandDetails.brandName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const jpegSlides = await renderCarouselSlidesServerSide(copy.slides, {
    brandName: brandDetails.brandName,
    handle: `@${handleBase || 'brand'}`,
    primaryColor: bk?.primaryColor || '#172554',
    accentColor: bk?.accentColor || '#38bdf8',
    secondaryColor: bk?.secondaryColor || '#f4f5f7',
  });

  return { chosenTopic, copy, jpegSlides, brandName: brandDetails.brandName };
}

async function handleSingleWorkflowRun(
  wf: any,
  runsToday: number,
  prepared?: { title: string; caption: string; textPost: string; jpegSlides: string[]; chosenTopic?: string }
) {
  const now = new Date();
  const cfg = parseTargetPlatformConfig(wf.targetPlatformsJson);
  const targetPlatforms = cfg.platforms as PublishPlatform[];
  const platformFormats = cfg.platformFormats;

  const execution = await prisma.workflowExecution.create({
    data: { workflowId: wf.id, status: 'running' },
  });

  try {
    const assets = prepared
      ? prepared
      : await (() =>
          generateWorkflowAssets(wf, runsToday).then((res) => ({
            title: res.copy.title,
            caption: res.copy.caption,
            textPost: res.copy.textPost,
            jpegSlides: res.jpegSlides,
            chosenTopic: res.chosenTopic,
          })))();

    const postId = `auto-${Date.now()}`;
    const isManualApproval = wf.approvalMode === 'manual';
    const postTitle = `[Autopilot #${runsToday + 1}] ${assets.title}`;

    await upsertScheduledPostInSupabase({
      id: postId,
      businessId: wf.businessId,
      title: postTitle,
      caption: assets.caption,
      slides: assets.jpegSlides,
      platforms: targetPlatforms,
      scheduledFor: now.toISOString(),
      status: isManualApproval ? 'pending_approval' : 'publishing',
      runner: 'autopilot_cron',
    });

    if (isManualApproval) {
      await prisma.workflowExecution.update({
        where: { id: execution.id },
        data: {
          status: 'requires_approval',
          completedAt: new Date(),
          stepResultsJson: JSON.stringify({ postId, topic: assets.chosenTopic }),
        },
      });
      await prisma.automationWorkflow.update({
        where: { id: wf.id },
        data: { lastRunAt: new Date() },
      });
      return {
        workflowId: wf.id,
        status: 'requires_approval',
        postId,
        results: [],
        message: `Drafted "${assets.title}" for approval.`,
      };
    }

    const result = await publishCarouselDirect({
      businessId: wf.businessId,
      postId,
      title: postTitle,
      caption: assets.caption,
      textPost: assets.textPost,
      slides: assets.jpegSlides,
      platforms: targetPlatforms,
      platformFormats,
      slotIndex: runsToday,
    });

    const anySuccess = result.results.some((r) => r.success);
    const outcomeStatus = anySuccess ? 'success' : 'failed';
    const errorMsg = anySuccess
      ? null
      : result.results.map((r) => `${r.platform}: ${r.error}`).join(' | ');

    await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: outcomeStatus,
        completedAt: new Date(),
        errorMessage: errorMsg,
        stepResultsJson: JSON.stringify({
          postId,
          topic: assets.chosenTopic,
          results: result.results,
        }),
      },
    });

    await prisma.automationWorkflow.update({
      where: { id: wf.id },
      data: { lastRunAt: new Date() },
    });

    return {
      workflowId: wf.id,
      status: outcomeStatus,
      postId,
      results: result.results,
      message: anySuccess
        ? `Published "${assets.title}" directly (${result.results
            .filter((r) => r.success)
            .map((r) => `${r.platform}:${r.formatUsed || 'post'}`)
            .join(', ')}).`
        : errorMsg || 'Publish failed across selected platforms.',
    };
  } catch (err: any) {
    await prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: 'failed',
        completedAt: new Date(),
        errorMessage: err?.message || 'Autopilot execution failed',
      },
    });
    return {
      workflowId: wf.id,
      status: 'failed',
      results: [],
      message: err?.message || 'Autopilot execution failed',
    };
  }
}

async function handleAutopilotTick(options: { forceWorkflowId?: string } = {}) {
  await ensureDefaultWorkspace();

  const summary = {
    dueScheduledProcessed: 0,
    autopilotRuns: [] as any[],
  };

  // 1. Due Manual Scheduled Posts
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
    const slides = content.carouselSlides.map((s) => s.imageUrl).filter(Boolean) as string[];
    if (slides.length === 0) continue;

    const platforms = safeJsonParse<PublishPlatform[]>(content.targetPlatformsJson, ['instagram']);
    await prisma.scheduledPost.update({ where: { id: sp.id }, data: { status: 'publishing' } });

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
    } catch {
      await prisma.scheduledPost.update({ where: { id: sp.id }, data: { status: 'failed' } });
    }
  }

  // 2. Active Autopilot Workflows
  const workflows = await prisma.automationWorkflow.findMany({
    where: options.forceWorkflowId ? { id: options.forceWorkflowId } : { isActive: true },
    include: { business: { include: { brandKit: true } } },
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
          message: `Daily quota (${slots.length}/day) reached today.`,
        });
        continue;
      }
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

    const res = await handleSingleWorkflowRun(wf, runsToday);
    summary.autopilotRuns.push(res);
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
    const workflowId = body.workflowId ? String(body.workflowId) : undefined;
    const step = body.step ? String(body.step) : 'all';

    // Staged execution for real-time progress bar UI
    if (workflowId && step !== 'all') {
      const wf = await prisma.automationWorkflow.findUnique({
        where: { id: workflowId },
        include: { business: { include: { brandKit: true } } },
      });
      if (!wf) {
        return NextResponse.json({ success: false, error: 'Workflow not found.' }, { status: 404 });
      }

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const runsToday = await prisma.workflowExecution.count({
        where: {
          workflowId: wf.id,
          startedAt: { gte: startOfDay },
          status: { in: ['success', 'requires_approval'] },
        },
      });

      if (step === 'generate') {
        const assets = await generateWorkflowAssets(wf, runsToday);
        return NextResponse.json({
          success: true,
          step: 'generate',
          brandName: assets.brandName,
          chosenTopic: assets.chosenTopic,
          title: assets.copy.title,
          caption: assets.copy.caption,
          textPost: assets.copy.textPost,
          slidesCount: assets.jpegSlides.length,
          jpegSlides: assets.jpegSlides,
        });
      }

      if (step === 'publish') {
        const runRes = await handleSingleWorkflowRun(wf, runsToday, {
          title: String(body.title || 'Autopilot Carousel'),
          caption: String(body.caption || ''),
          textPost: String(body.textPost || body.caption || ''),
          jpegSlides: Array.isArray(body.jpegSlides) ? body.jpegSlides : [],
          chosenTopic: body.chosenTopic ? String(body.chosenTopic) : undefined,
        });
        return NextResponse.json({
          success: runRes.status !== 'failed',
          step: 'publish',
          ...runRes,
          error: runRes.status === 'failed' ? runRes.message : undefined,
        });
      }
    }

    const summary = await handleAutopilotTick({ forceWorkflowId: workflowId });
    return NextResponse.json({ success: true, ...summary });
  } catch (err: any) {
    console.error('[Cron Autopilot POST Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Autopilot trigger failed' },
      { status: 500 }
    );
  }
}
