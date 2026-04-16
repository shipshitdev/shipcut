import type { ShipcutJob } from '@shipcut/shared';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, DollarSign, Film, Folder, Sparkles } from '@shipcut/ui';

type CostsViewProps = {
  jobs: ShipcutJob[];
  onSelectJob: (jobId: string) => void;
};

type StatCardProps = {
  label: string;
  value: number | string;
  subtitle: string;
};

function StatCard({ label, value, subtitle }: StatCardProps) {
  return (
    <Card className="h-full">
      <CardContent className="p-5 pt-5">
        <div className="text-3xl font-semibold text-primary">{value}</div>
        <div className="mt-1 text-xs tracking-[0.12em] text-secondary uppercase">{label}</div>
        <div className="mt-2 text-[11px] text-muted">{subtitle}</div>
      </CardContent>
    </Card>
  );
}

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
  const orderedJobs = [...jobs].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  const totalWorkUnits = orderedJobs.reduce((sum, job) => sum + estimateWorkUnits(job), 0);
  const totalRenders = orderedJobs.reduce((sum, job) => sum + job.renders.length, 0);
  const totalPublishBundles = orderedJobs.reduce((sum, job) => sum + job.publishArtifacts.length, 0);
  const averageWorkUnits =
    orderedJobs.length > 0 ? Math.round(totalWorkUnits / orderedJobs.length) : 0;

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-primary">
      <div className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-base font-semibold text-primary">Costs</h1>
          <p className="text-xs text-muted">
            ShipCut does not record billed token usage yet. This view mirrors ShipCode&apos;s workflow
            shell with local workload summaries until real cost telemetry is wired.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="flex max-w-5xl flex-col gap-6">
          <Card className="border-dashed">
            <CardHeader>
              <CardTitle>Telemetry Status</CardTitle>
              <CardDescription>
                No provider billing pipeline exists in ShipCut today. These cards show workload pressure,
                output volume, and likely expensive sources so the layout matches ShipCode without fake dollar numbers.
              </CardDescription>
            </CardHeader>
          </Card>

          <div className="flex gap-4">
            <div className="min-w-0 flex-1">
              <StatCard
                label="Sources"
                value={orderedJobs.length}
                subtitle="Tracked source workspaces in this desktop app."
              />
            </div>
            <div className="min-w-0 flex-1">
              <StatCard
                label="Work Units"
                value={totalWorkUnits}
                subtitle="Composite estimate from sections, highlights, renders, publishes, and events."
              />
            </div>
            <div className="min-w-0 flex-1">
              <StatCard
                label="Rendered Outputs"
                value={totalRenders}
                subtitle="Long cuts and shorts already generated."
              />
            </div>
            <div className="min-w-0 flex-1">
              <StatCard
                label="Avg / Source"
                value={averageWorkUnits}
                subtitle="Mean workload units per source."
              />
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>By Source</CardTitle>
              <CardDescription>Sources with the heaviest processing footprint float to the top.</CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              {orderedJobs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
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
                            <div className="truncate text-sm font-medium text-primary">{job.title}</div>
                            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-secondary">
                              <span className="rounded-md border border-border bg-tertiary px-2 py-1">
                                {estimateWorkUnits(job)} units
                              </span>
                              <span className="rounded-md border border-border bg-tertiary px-2 py-1">
                                {job.renders.length} renders
                              </span>
                              <span className="rounded-md border border-border bg-tertiary px-2 py-1">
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
                  <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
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
                              <div className="truncate text-sm font-medium text-primary">{job.title}</div>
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
                <CardDescription>Sources already carrying manual publish handoff work.</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {totalPublishBundles === 0 ? (
                  <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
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
                              <div className="truncate text-sm font-medium text-primary">{job.title}</div>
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
