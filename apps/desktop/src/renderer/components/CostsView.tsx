import type { ShipcutJob } from '@shipcut/shared';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatCard,
} from '@shipshitdev/ui';
import { DollarSign, Film, Sparkles } from 'lucide-react';

type CostsViewProps = {
  jobs: ShipcutJob[];
  onSelectJob: (jobId: string) => void;
};

function estimateWorkUnits(job: ShipcutJob): number {
  return (
    job.sections.length +
    job.highlights.length * 2 +
    job.shortsPlans.length * 3 +
    job.renders.length * 4 +
    job.publishArtifacts.length * 2 +
    job.activity.length
  );
}

export function CostsView({ jobs, onSelectJob }: CostsViewProps) {
  const orderedJobs = [...jobs].sort((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
  const totalWorkUnits = orderedJobs.reduce((sum, job) => sum + estimateWorkUnits(job), 0);
  const totalRenders = orderedJobs.reduce((sum, job) => sum + job.renders.length, 0);
  const totalPublishBundles = orderedJobs.reduce(
    (sum, job) => sum + job.publishArtifacts.length,
    0,
  );
  const averageWorkUnits =
    orderedJobs.length > 0 ? Math.round(totalWorkUnits / orderedJobs.length) : 0;

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-primary">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <div>
          <h1 className="text-base font-semibold text-primary">Costs</h1>
          <p className="text-xs text-muted">
            Render time, transcript load, and publish pressure per source.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="flex max-w-5xl flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard
              label="Sources"
              value={orderedJobs.length}
              subtitle="Tracked source workspaces."
            />
            <StatCard
              label="Work Units"
              value={totalWorkUnits}
              subtitle="Composite load across sections, highlights, renders, and publishes."
            />
            <StatCard
              label="Rendered Outputs"
              value={totalRenders}
              subtitle="Long cuts and shorts generated."
            />
            <StatCard
              label="Avg / Source"
              value={averageWorkUnits}
              subtitle="Mean work units per source."
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>By Source</CardTitle>
              <CardDescription>
                Sources with the heaviest processing footprint float to the top.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {orderedJobs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-xs text-muted">
                  No sources yet. Add a source to start building cost telemetry context.
                </div>
              ) : (
                <div className="space-y-2">
                  {[...orderedJobs]
                    .sort((left, right) => estimateWorkUnits(right) - estimateWorkUnits(left))
                    .map((job) => (
                      <Button
                        key={job.id}
                        variant="ghost"
                        className="h-auto w-full justify-start rounded-lg border border-transparent px-3 py-3 font-normal hover:bg-hover"
                        onClick={() => onSelectJob(job.id)}
                      >
                        <div className="flex w-full min-w-0 items-start gap-3">
                          <DollarSign size={14} className="mt-0.5 shrink-0 text-secondary" />
                          <div className="min-w-0 flex-1 text-left">
                            <div className="truncate text-sm font-medium text-primary">
                              {job.title}
                            </div>
                            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-secondary">
                              <span className="rounded-md border border-line bg-tertiary px-2 py-1">
                                {estimateWorkUnits(job)} units
                              </span>
                              <span className="rounded-md border border-line bg-tertiary px-2 py-1">
                                {job.renders.length} renders
                              </span>
                              <span className="rounded-md border border-line bg-tertiary px-2 py-1">
                                {job.publishArtifacts.length} publish bundles
                              </span>
                            </div>
                          </div>
                        </div>
                      </Button>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Render Pressure</CardTitle>
                <CardDescription>Outputs likely to dominate local machine time.</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {totalRenders === 0 ? (
                  <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-xs text-muted">
                    No renders yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {orderedJobs
                      .filter((job) => job.renders.length > 0)
                      .slice(0, 6)
                      .map((job) => (
                        <Button
                          key={`render:${job.id}`}
                          variant="ghost"
                          className="h-auto w-full justify-start rounded-lg border border-transparent px-3 py-3 font-normal hover:bg-hover"
                          onClick={() => onSelectJob(job.id)}
                        >
                          <div className="flex w-full min-w-0 items-start gap-3">
                            <Film size={14} className="mt-0.5 shrink-0 text-secondary" />
                            <div className="min-w-0 flex-1 text-left">
                              <div className="truncate text-sm font-medium text-primary">
                                {job.title}
                              </div>
                              <div className="mt-1 text-xs text-secondary">
                                {job.renders.length} outputs rendered
                              </div>
                            </div>
                          </div>
                        </Button>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Publish Load</CardTitle>
                <CardDescription>
                  Sources already carrying manual publish handoff work.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {totalPublishBundles === 0 ? (
                  <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-xs text-muted">
                    No publish bundles yet.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {orderedJobs
                      .filter((job) => job.publishArtifacts.length > 0)
                      .slice(0, 6)
                      .map((job) => (
                        <Button
                          key={`publish:${job.id}`}
                          variant="ghost"
                          className="h-auto w-full justify-start rounded-lg border border-transparent px-3 py-3 font-normal hover:bg-hover"
                          onClick={() => onSelectJob(job.id)}
                        >
                          <div className="flex w-full min-w-0 items-start gap-3">
                            <Sparkles size={14} className="mt-0.5 shrink-0 text-secondary" />
                            <div className="min-w-0 flex-1 text-left">
                              <div className="truncate text-sm font-medium text-primary">
                                {job.title}
                              </div>
                              <div className="mt-1 text-xs text-secondary">
                                {job.publishArtifacts.length} bundles waiting on upload
                              </div>
                            </div>
                          </div>
                        </Button>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
