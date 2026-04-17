import { readdir } from 'node:fs/promises';
import path from 'node:path';
import type { Metadata } from 'next';
import { importPage } from 'nextra/pages';
import type { ComponentType, ReactNode } from 'react';

import { useMDXComponents } from '../../mdx-components';

type PageProps = {
  params: Promise<{ mdxPath?: string[] }>;
};

export const dynamicParams = false;

const CONTENT_DIR = path.join(process.cwd(), 'content');

async function collectDocRoutes(dir: string, parentSegments: string[] = []): Promise<string[][]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const routes: string[][] = [];

  for (const entry of entries) {
    if (entry.name.startsWith('_')) {
      continue;
    }

    if (entry.isDirectory()) {
      routes.push(
        ...(await collectDocRoutes(path.join(dir, entry.name), [...parentSegments, entry.name])),
      );
      continue;
    }

    if (!entry.isFile() || !entry.name.endsWith('.mdx')) {
      continue;
    }

    const slug = entry.name.replace(/\.mdx$/, '');
    routes.push(slug === 'index' ? parentSegments : [...parentSegments, slug]);
  }

  return routes;
}

export async function generateStaticParams() {
  const routes = await collectDocRoutes(CONTENT_DIR);

  return routes.map((mdxPath) => ({ mdxPath }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolvedParams = await params;
  const { metadata } = await importPage(resolvedParams.mdxPath ?? []);

  return metadata;
}

export default async function CatchAllDocsPage({ params }: PageProps) {
  const resolvedParams = await params;
  const { default: MDXContent, metadata, toc } = await importPage(resolvedParams.mdxPath ?? []);
  const Wrapper = useMDXComponents().wrapper as ComponentType<{
    children: ReactNode;
    metadata: typeof metadata;
    toc: typeof toc;
  }>;

  return (
    <Wrapper metadata={metadata} toc={toc}>
      <MDXContent params={resolvedParams} />
    </Wrapper>
  );
}
