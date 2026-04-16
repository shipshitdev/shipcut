import type {
  PublishIntegrationKey,
  PublishTarget,
  ShipcutPublishIntegrations,
  ShipcutSettings,
} from './types';
import { PublishTarget as PublishTargetEnum } from './types';

export const DEFAULT_LONGFORM_TARGET_SEC = 600;

export const DEFAULT_SHORT_TARGETS: PublishTarget[] = [
  PublishTargetEnum.YouTubeShort,
  PublishTargetEnum.InstagramReel,
  PublishTargetEnum.TikTok,
];

export const DEFAULT_PUBLISH_UPLOAD_URLS: Record<PublishIntegrationKey, string> = {
  youtube: 'https://studio.youtube.com/channel/UC/videos/upload',
  instagram: 'https://www.instagram.com/',
  tiktok: 'https://www.tiktok.com/upload',
  x: 'https://x.com/compose/post',
};

export const PUBLISH_TARGET_INTEGRATION_KEYS: Record<PublishTarget, PublishIntegrationKey> = {
  [PublishTargetEnum.YouTubeLong]: 'youtube',
  [PublishTargetEnum.YouTubeShort]: 'youtube',
  [PublishTargetEnum.InstagramReel]: 'instagram',
  [PublishTargetEnum.TikTok]: 'tiktok',
  [PublishTargetEnum.XTimeline]: 'x',
};

export function createDefaultPublishIntegrations(): ShipcutPublishIntegrations {
  return {
    youtube: {
      enabled: true,
      accountLabel: '',
      uploadUrl: DEFAULT_PUBLISH_UPLOAD_URLS.youtube,
    },
    instagram: {
      enabled: true,
      accountLabel: '',
      uploadUrl: DEFAULT_PUBLISH_UPLOAD_URLS.instagram,
    },
    tiktok: {
      enabled: true,
      accountLabel: '',
      uploadUrl: DEFAULT_PUBLISH_UPLOAD_URLS.tiktok,
    },
    x: {
      enabled: true,
      accountLabel: '',
      uploadUrl: DEFAULT_PUBLISH_UPLOAD_URLS.x,
    },
  };
}

export const DEFAULT_SETTINGS: ShipcutSettings = {
  outputRoot: 'shipcut',
  defaultShortTargets: DEFAULT_SHORT_TARGETS,
  longformTargetSec: DEFAULT_LONGFORM_TARGET_SEC,
  enablePublishBrowserAssist: true,
  publishIntegrations: createDefaultPublishIntegrations(),
};

export const FFMPEG_AUDIO_FILTER =
  'highpass=f=80,lowpass=f=11000,afftdn=nr=10,anlmdn=s=7:p=0.001,speechnorm=e=6:r=0.0001:l=1,loudnorm=I=-16:TP=-1.5:LRA=11';
