import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import {
  diagnosticErrorPayload,
  emitDiagnostic,
  PUBLISH_TARGET_INTEGRATION_KEYS,
  type PublishArtifact,
  type RenderArtifact,
  type ShipcutDiagnosticsSink,
  type ShipcutPublishIntegrations,
} from '@shipcut/shared';

function openUrl(url: string, diagnostics?: ShipcutDiagnosticsSink): Promise<void> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    emitDiagnostic(diagnostics, {
      type: 'publish.open_url.started',
      level: 'debug',
      payload: { url },
    });

    const proc = spawn('open', [url], {
      stdio: 'ignore',
    });

    proc.on('error', (error) => {
      emitDiagnostic(diagnostics, {
        type: 'publish.open_url.failed',
        level: 'error',
        payload: {
          url,
          elapsedMs: Date.now() - startedAt,
          ...diagnosticErrorPayload(error),
        },
      });
      reject(error);
    });

    proc.on('close', (code) => {
      if (code === 0) {
        emitDiagnostic(diagnostics, {
          type: 'publish.open_url.completed',
          level: 'debug',
          payload: {
            url,
            elapsedMs: Date.now() - startedAt,
          },
        });
        resolve();
        return;
      }

      const error = new Error(`open ${url} failed with code ${code}`);
      emitDiagnostic(diagnostics, {
        type: 'publish.open_url.failed',
        level: 'error',
        payload: {
          url,
          exitCode: code,
          elapsedMs: Date.now() - startedAt,
          ...diagnosticErrorPayload(error),
        },
      });
      reject(error);
    });
  });
}

export function buildPublishArtifacts(
  renders: RenderArtifact[],
  workspaceDir: string,
  integrations: ShipcutPublishIntegrations,
  diagnostics?: ShipcutDiagnosticsSink,
): PublishArtifact[] {
  const publishDir = path.join(workspaceDir, 'publish');
  fs.mkdirSync(publishDir, { recursive: true });

  const artifacts: PublishArtifact[] = [];

  for (const render of renders) {
    const integrationKey = PUBLISH_TARGET_INTEGRATION_KEYS[render.target];
    const integration = integrations[integrationKey];
    if (!integration?.enabled) {
      continue;
    }

    const metadataPath = path.join(publishDir, `${render.id}-${render.target}.json`);
    fs.writeFileSync(
      metadataPath,
      JSON.stringify(
        {
          integrationKey,
          accountLabel: integration.accountLabel || null,
          title: render.title,
          description: render.description,
          durationSec: render.durationSec,
          outputPath: render.outputPath,
          captionPath: render.captionPath ?? null,
          target: render.target,
        },
        null,
        2,
      ),
    );

    artifacts.push({
      target: render.target,
      uploadUrl: integration.uploadUrl,
      status: 'manual',
      artifactPath: render.outputPath,
      metadataPath,
    });
  }

  emitDiagnostic(diagnostics, {
    type: 'publish.artifacts.generated',
    level: 'info',
    payload: {
      workspaceDir,
      publishDir,
      count: artifacts.length,
    },
  });

  return artifacts;
}

export async function launchPublishAssist(
  artifacts: PublishArtifact[],
  diagnostics?: ShipcutDiagnosticsSink,
): Promise<void> {
  for (const artifact of artifacts) {
    await openUrl(artifact.uploadUrl, diagnostics);
  }
}
