// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import SchoolBrand from '../components/common/SchoolBrand';

vi.mock('../../assets/kanchi-logo-animation.mp4', () => ({ default: '/kanchi-logo-animation.mp4' }));

describe('SchoolBrand', () => {
  beforeEach(() => {
    vi.stubGlobal('React', React);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders a video element with correct playback attributes', () => {
    const { container } = render(<SchoolBrand />);

    const video = container.querySelector('video');
    expect(video).not.toBeNull();
    expect(video.autoplay).toBe(true);
    expect(video.loop).toBe(true);
    expect(video.muted).toBe(true);
    expect(video.playsInline).toBe(true);
    expect(video.getAttribute('aria-label')).toBe('Kanchi Skill Education animated logo');
  });

  it('preserves aspect ratio with aspect-video wrapper', () => {
    const { container } = render(<SchoolBrand />);

    const wrapper = container.querySelector('.aspect-video');
    expect(wrapper).not.toBeNull();
    expect(wrapper.className).toContain('w-24');
  });

  it('applies correct size class for each size variant', () => {
    const cases = [
      ['header', 'w-24'],
      ['sidebar', 'w-36'],
      ['login', 'w-56'],
      ['footer', 'w-36'],
      ['hero', 'w-48'],
    ];
    for (const [size, expectedClass] of cases) {
      const { container } = render(<SchoolBrand size={size} />);
      const wrapper = container.querySelector('.aspect-video');
      expect(wrapper.className).toContain(expectedClass);
    }
  });

  it('centers the logo when align=center', () => {
    const { container } = render(<SchoolBrand align="center" />);
    expect(container.firstChild.className).toContain('justify-center');
  });

  it('uses object-contain so the full logo is visible without cropping', () => {
    const { container } = render(<SchoolBrand />);
    const video = container.querySelector('video');
    expect(video.className).toContain('object-contain');
  });
});
