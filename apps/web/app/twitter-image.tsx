import OgImage from './opengraph-image';

export const dynamic = 'force-static';
export const alt = 'ShipCut — One livestream in. Long-form recap and shorts out.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function TwitterImage() {
  return OgImage();
}
