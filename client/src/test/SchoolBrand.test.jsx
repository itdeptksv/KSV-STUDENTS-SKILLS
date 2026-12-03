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

  it('crops transparent video margins with overflow-hidden container', () => {
    const { container } = render(<SchoolBrand />);

    const cropBox = container.firstChild.firstChild;
    expect(cropBox).not.toBeNull();
    expect(cropBox.style.overflow).toBe('hidden');
    expect(cropBox.style.width).toBe('156px');
    expect(cropBox.style.height).toBe('44px');
  });

  it('applies correct crop dimensions for each size variant', () => {
    const cases = [
      ['header', '156px', '44px'],
      ['sidebar', '200px', '56px'],
      ['login', '250px', '70px'],
      ['footer', '200px', '56px'],
      ['hero', '280px', '78px'],
    ];
    for (const [size, width, height] of cases) {
      const { container } = render(<SchoolBrand size={size} />);
      const cropBox = container.firstChild.firstChild;
      expect(cropBox.style.width).toBe(width);
      expect(cropBox.style.height).toBe(height);
    }
  });

  it('centers the logo when align=center', () => {
    const { container } = render(<SchoolBrand align="center" />);
    expect(container.firstChild.style.justifyContent).toBe('center');
  });

  it('centers the video inside the crop box without distorting aspect ratio', () => {
    const { container } = render(<SchoolBrand />);
    const video = container.querySelector('video');
    expect(video.style.position).toBe('absolute');
    expect(video.style.transform).toBe('translate(-50%, -50%)');
  });
});
