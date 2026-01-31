// Scanic scan options (defaults from library docs; adjust as needed)
// Presets are starting points; tune to your typical lighting/background.
export const SCANIC_PRESETS = {
  // Balanced for most daylight/office scenes
  balanced: {
    mode: 'extract', // 'detect' | 'extract'
    output: 'dataurl', // 'canvas' | 'dataurl' | 'imagedata' | 'base64'
    debug: false, // true | false (adds debug overlays to output)
    maxProcessingDimension: 900, // px, e.g. 600-1600
    lowThreshold: 70, // 0-255, lower -> more sensitive edges
    highThreshold: 180, // 0-255, higher -> fewer edges
    dilationKernelSize: 3, // odd, e.g. 1,3,5,7
    dilationIterations: 1, // >=0
    minArea: 1200, // px^2, e.g. 500-20000
    epsilon: undefined // 0.0-0.1 or undefined, lower -> closer to contour
  },
  // Low light or shadowed scenes (try to pull edges out of noise)
  lowLight: {
    mode: 'extract',
    output: 'dataurl',
    debug: false,
    maxProcessingDimension: 1200,
    lowThreshold: 50,
    highThreshold: 140,
    dilationKernelSize: 5,
    dilationIterations: 2,
    minArea: 1500,
    epsilon: undefined
  },
  // Low-contrast paper/background (light paper on light table)
  lowContrast: {
    mode: 'extract',
    output: 'dataurl',
    debug: false,
    maxProcessingDimension: 1200,
    lowThreshold: 40,
    highThreshold: 120,
    dilationKernelSize: 5,
    dilationIterations: 2,
    minArea: 1500,
    epsilon: 0.03
  }
};

export const DEFAULT_SCANIC_PRESET = 'balanced';
