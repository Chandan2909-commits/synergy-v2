import { NextResponse } from 'next/server';
import { prisma } from '@/lib/server/prisma';
import { resolveBusinessRecord } from '@/lib/server/workspaceDb';

export const dynamic = 'force-dynamic';

interface TelemetryMetricInput {
  platform?: string;
  accountId?: string;
  externalPostId?: string;
  metricName: string;
  value: number;
  source?: string;
  collectedAt?: string;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get('businessId');
    const platform = searchParams.get('platform');
    const limit = Math.min(Number(searchParams.get('limit') || 100), 500);

    const business = await resolveBusinessRecord(businessId);

    const snapshots = await prisma.analyticsSnapshot.findMany({
      where: {
        businessId: business.id,
        ...(platform ? { platform } : {}),
      },
      orderBy: { collectedAt: 'desc' },
      take: limit,
    });

    return NextResponse.json({
      success: true,
      businessId: business.id,
      count: snapshots.length,
      snapshots,
    });
  } catch (err: any) {
    console.error('[Analytics Callback GET Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch telemetry snapshots' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const business = await resolveBusinessRecord(body.businessId);
    const defaultPlatform = String(body.platform || 'instagram').toLowerCase();
    const defaultSource = String(body.source || 'callback_webhook');

    const rawMetrics: TelemetryMetricInput[] = Array.isArray(body.metrics)
      ? body.metrics
      : body.metricName !== undefined && body.value !== undefined
        ? [
            {
              platform: defaultPlatform,
              accountId: body.accountId,
              externalPostId: body.externalPostId,
              metricName: body.metricName,
              value: Number(body.value),
              source: defaultSource,
              collectedAt: body.collectedAt,
            },
          ]
        : [];

    if (rawMetrics.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Provide either { metricName, value } or { metrics: [{ metricName, value, platform? }] }.',
        },
        { status: 400 }
      );
    }

    const rows = rawMetrics
      .filter((m) => m.metricName && Number.isFinite(Number(m.value)))
      .map((m) => ({
        businessId: business.id,
        platform: String(m.platform || defaultPlatform).toLowerCase(),
        accountId: m.accountId ? String(m.accountId) : null,
        externalPostId: m.externalPostId ? String(m.externalPostId) : null,
        metricName: String(m.metricName),
        value: Number(m.value),
        source: String(m.source || defaultSource),
        collectedAt: m.collectedAt ? new Date(m.collectedAt) : new Date(),
      }));

    if (rows.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid numeric telemetry metrics provided.' },
        { status: 400 }
      );
    }

    const result = await prisma.analyticsSnapshot.createMany({ data: rows });

    return NextResponse.json({
      success: true,
      businessId: business.id,
      inserted: result.count,
    });
  } catch (err: any) {
    console.error('[Analytics Callback POST Error]', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to ingest telemetry' },
      { status: 500 }
    );
  }
}
