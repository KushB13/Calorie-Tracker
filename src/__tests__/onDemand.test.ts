import { createElement, Suspense, type FC } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { LoadError, forgetFailedLoads, onDemand } from '@/lib/onDemand';

const Food: FC<{ name: string }> = ({ name }) => createElement('p', null, name);
const html = (screen: FC<{ name: string }>) =>
  renderToString(createElement(Suspense, { fallback: 'waiting' }, createElement(screen, { name: 'Oats' })));

it('downloads once, and then draws straight away', async () => {
  const load = vi.fn(async () => Food);
  const Screen = onDemand(load);
  expect(load).not.toHaveBeenCalled();
  await Promise.all([Screen.preload(), Screen.preload()]);
  expect(html(Screen)).toContain('<p>Oats</p>');
  expect(load).toHaveBeenCalledTimes(1);
});

it('tries again after a download ahead of time failed', async () => {
  const load = vi.fn(async () => Food).mockRejectedValueOnce(new Error('offline'));
  const Screen = onDemand(load);
  await Screen.preload(); // Quiet: nobody asked for this screen yet
  await Screen.preload();
  expect(html(Screen)).toContain('Oats');
});

it('keeps failed downloads apart from real crashes, and can forget them', async () => {
  const load = vi.fn(async () => Food).mockRejectedValueOnce(new Error('offline'));
  const Screen = onDemand(load);
  const errors: unknown[] = [];
  const { renderToReadableStream } = await import('react-dom/server.edge');
  const draw = async () => {
    const stream = await renderToReadableStream(createElement(Screen, { name: 'Oats' }), {
      onError: (e: unknown) => void errors.push(e),
    });
    return new Response(stream).text();
  };
  await expect(draw()).rejects.toThrow(LoadError);
  await expect(draw()).rejects.toThrow(LoadError);
  forgetFailedLoads();
  expect(await draw()).toContain('Oats');
});
