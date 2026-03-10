// This script is designed to optimize the Largest Contentful Paint (LCP) image
// by ensuring it loads eagerly with a high fetch priority.
// It should be placed as early as possible in your Shopify theme.liquid file,
// ideally right after the opening <body> tag or within the <head> section,
// to execute before the browser starts rendering and loading images.

// --- Configuration ---
// Define common lazy loading attributes or classes that might be present on images.
// This helps the script identify and remove existing lazy loading behaviors.
const LAZY_LOADING_ATTRIBUTES = [
  'loading',        // Standard HTML lazy loading attribute (e.g., loading="lazy")
  'data-src',       // Common for many lazy loading libraries (e.g., Lazysizes)
  'data-srcset',    // Used with data-src for responsive images
  'data-sizes',     // Used with data-src for responsive images
  'data-lazy',      // Custom lazy loading attribute
  'data-was-processed', // Some lazy loaders might use this
];

// Define common class names that indicate lazy loading.
const LAZY_LOADING_CLASSES = [
  'lazyload',       // Common class for Lazysizes and similar libraries
  'lazyloading',
  'lazyloaded',
  'js-lazyload',
  'lozad',          // For Lozad.js
];

// --- Core LCP Optimization Logic ---

/**
 * Optimizes a given image element for LCP by removing lazy loading attributes
 * and adding high fetch priority and eager loading.
 * @param {HTMLImageElement} imgElement - The image element to optimize.
 */
function optimizeLCPImage(imgElement) {
  if (!imgElement || !(imgElement instanceof HTMLImageElement)) {
    console.warn("optimizeLCPImage received an invalid element.");
    return;
  }

  // Check if the image has already been optimized by this script.
  // This prevents redundant processing if the observer fires multiple times
  // or if the element is somehow processed again.
  if (imgElement.hasAttribute('data-lcp-optimized')) {
    console.log("LCP image already optimized:", imgElement.src);
    return;
  }

  console.log("Optimizing LCP image:", imgElement.src);

  // 1. Remove common lazy loading attributes
  LAZY_LOADING_ATTRIBUTES.forEach(attr => {
    if (imgElement.hasAttribute(attr)) {
      imgElement.removeAttribute(attr);
      console.log(`Removed attribute '${attr}' from LCP image.`);
    }
  });

  // 2. Remove common lazy loading classes
  LAZY_LOADING_CLASSES.forEach(className => {
    if (imgElement.classList.contains(className)) {
      imgElement.classList.remove(className);
      console.log(`Removed class '${className}' from LCP image.`);
    }
  });

  // 3. Ensure standard src and srcset are set (if using data-src/data-srcset)
  // This is crucial for images whose actual source was in a data-attribute.
  if (imgElement.hasAttribute('data-src') && !imgElement.src) {
    imgElement.src = imgElement.getAttribute('data-src');
    console.log("Restored 'src' from 'data-src'.");
  }
  if (imgElement.hasAttribute('data-srcset') && !imgElement.srcset) {
    imgElement.srcset = imgElement.getAttribute('data-srcset');
    console.log("Restored 'srcset' from 'data-srcset'.");
  }

  // 4. Add high fetch priority and eager loading
  imgElement.setAttribute('fetchpriority', 'high');
  imgElement.setAttribute('loading', 'eager');
  console.log("Added 'fetchpriority=high' and 'loading=eager' to LCP image.");

  // 5. Mark the image as optimized to prevent re-processing
  imgElement.setAttribute('data-lcp-optimized', 'true');
}

// --- PerformanceObserver for LCP ---

// Check if PerformanceObserver is supported by the browser.
if ('PerformanceObserver' in window) {
  // Create a new PerformanceObserver instance.
  // The callback function will be executed whenever a new LCP entry is observed.
  const observer = new PerformanceObserver((entryList) => {
    const entries = entryList.getEntries();
    // Get the last (most recent) LCP entry.
    const lcpEntry = entries[entries.length - 1];

    if (lcpEntry) {
      // The 'element' property of an LCP entry is the DOM element that was the LCP.
      const lcpElement = lcpEntry.element;

      // Ensure the LCP element is an image (HTMLImageElement).
      // LCP can also be text blocks, background images, or video posters.
      // This script specifically targets <img> tags.
      if (lcpElement && lcpElement.tagName === 'IMG') {
        optimizeLCPImage(lcpElement);
        // Disconnect the observer once the LCP image is found and optimized
        // to prevent unnecessary further observations.
        observer.disconnect();
        console.log("LCP observer disconnected after optimizing image.");
      } else if (lcpElement) {
        // Log if LCP is not an image, so you know what the actual LCP element is.
        console.log("LCP element is not an <img> tag. Type:", lcpElement.tagName, lcpElement);
        // If you need to optimize other LCP types (e.g., background images),
        // you would need different strategies (e.g., preload links, critical CSS).
      }
    }
  });

  // Start observing for 'largest-contentful-paint' entries.
  // { buffered: true } means it will include entries that occurred before the observer was created.
  observer.observe({ type: 'largest-contentful-paint', buffered: true });
  console.log("PerformanceObserver for LCP initialized.");
} else {
  console.warn("PerformanceObserver is not supported in this browser. LCP image optimization script will not run.");
  // Fallback for older browsers (less effective):
  // You could target the first image in the main content area here,
  // but it's less accurate than LCP API.
  document.addEventListener('DOMContentLoaded', () => {
    const firstImage = document.querySelector('img'); // Very generic, might not be LCP
    if (firstImage) {
      // optimizeLCPImage(firstImage); // Uncomment with caution, less precise
    }
  });
}
