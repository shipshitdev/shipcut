// @vitest-environment jsdom

import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstallCommand } from './InstallCommand';

function renderIntoDom() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(<InstallCommand compact />);
  });

  return {
    container,
    cleanup: () => {
      act(() => {
        root.unmount();
      });
      document.body.innerHTML = '';
    },
  };
}

describe('InstallCommand', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('copies the desktop install command by default', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const view = renderIntoDom();
    const button = Array.from(view.container.querySelectorAll('button')).find((node) =>
      node.textContent?.includes('Copy'),
    );

    if (!(button instanceof HTMLButtonElement)) {
      throw new Error('Expected copy button');
    }

    await act(async () => {
      button.click();
    });

    expect(writeText).toHaveBeenCalledWith(`brew tap shipshitdev/tap
brew install --cask shipcut`);
    expect(button.textContent).toBe('Copied!');

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(button.textContent).toBe('Copy');
    view.cleanup();
    vi.useRealTimers();
  });

  it('switches to the CLI command before copying', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    const view = renderIntoDom();
    const cliTab = Array.from(view.container.querySelectorAll('button')).find((node) =>
      node.textContent?.includes('CLI'),
    );
    const copyButton = Array.from(view.container.querySelectorAll('button')).find((node) =>
      node.textContent?.includes('Copy'),
    );

    if (!(cliTab instanceof HTMLButtonElement) || !(copyButton instanceof HTMLButtonElement)) {
      throw new Error('Expected CLI tab and copy button');
    }

    await act(async () => {
      cliTab.click();
    });

    expect(view.container.textContent).toContain('npx @shipshitdev/shipcut process');

    await act(async () => {
      copyButton.click();
    });

    expect(writeText).toHaveBeenCalledWith(
      'npx @shipshitdev/shipcut process --youtube-url "https://www.youtube.com/watch?v=..."',
    );
    view.cleanup();
  });
});
