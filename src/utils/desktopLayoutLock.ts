export const DESKTOP_REFERENCE_WIDTH = 1360;
export const MIN_SUPPORTED_VIEWPORT_WIDTH = 280;

export interface LaptopLayoutLockConfig {
  isScaledMobileOrTablet: boolean;
  referenceWidthPx: number;
  viewportWidthPx: number;
  zoomScale: number;
  containerStyle: {
    width: string;
    minWidth: string;
    zoom?: number;
  };
}

/**
 * Keeps the application fluid at every viewport size.
 * Mobile and tablet layouts should reflow naturally instead of shrinking a
 * desktop canvas with CSS zoom, which makes touch targets and text unusable.
 */
export function computeLaptopLayoutLock(viewportWidth: number): LaptopLayoutLockConfig {
  const safeViewport = Math.max(
    MIN_SUPPORTED_VIEWPORT_WIDTH,
    Math.round(viewportWidth || DESKTOP_REFERENCE_WIDTH),
  );

  return {
    isScaledMobileOrTablet: false,
    referenceWidthPx: DESKTOP_REFERENCE_WIDTH,
    viewportWidthPx: safeViewport,
    zoomScale: 1,
    containerStyle: {
      width: '100%',
      minWidth: '0',
      zoom: 1,
    },
  };
}
