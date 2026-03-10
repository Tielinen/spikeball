// This script is designed to be placed in your Shopify theme.liquid file,
// ideally right after the opening <body> tag, or as early as possible in the <head>.
// It uses a MutationObserver to detect and intercept script tags as they are added to the DOM.
// Any script whose 'src' URL is not from a recognized Shopify domain will be automatically deferred.
// This helps prevent bottlenecks with Shopify's core script loading and improves performance metrics.

// These settings will apply to ALL external scripts automatically identified for deferral.
const GLOBAL_DEFERRAL_SETTINGS = {
  deferOnInteraction: true,
  
  deferOnTimeout: false,
  
  timeoutDelay: 5000,
  
  dataAttribute: "data-deferred-auto",
};

// --- Known Shopify Domains ---
// Scripts from these domains will NOT be deferred, as they are considered core Shopify assets.
// You can add more domains here if you identify other critical Shopify-related services.
const SHOPIFY_DOMAINS = [
  "cdn.shopify.com",
  "shopify.com",
  "myshopify.com",
  "shopside.dev"
];

// --- Internal State Variables ---
// Stores information about scripts that have been intercepted and are awaiting loading.
const interceptedScripts = [];
// A flag to ensure the deferred scripts are loaded only once to prevent redundant execution.
let scriptsLoaded = false;
// Reference to the MutationObserver instance, used to stop observing once scripts are loaded.
let observer = null;
// Flag to track if interaction listeners have been added to prevent adding them multiple times.
let interactionListenerAdded = false;

/**
 * Checks if a given URL's hostname belongs to a known Shopify domain.
 * @param {string} url - The URL of the script.
 * @returns {boolean} True if the URL is from a Shopify domain, false otherwise.
 */
function isShopifyDomain(url) {
  try {
    const hostname = new URL(url).hostname;
    // Check if the hostname ends with any of the defined Shopify domains.
    return SHOPIFY_DOMAINS.some(domain => hostname.endsWith(domain));
  } catch (e) {
    // Log a warning for invalid URLs that cannot be parsed.
    console.warn("Invalid URL encountered during domain check:", url, e);
    return false; // Treat invalid URLs as non-Shopify to be safe.
  }
}

// --- Core Deferral Logic ---

/**
 * Loads all scripts that were previously intercepted and marked for deferral.
 * This function is designed to be called once, when a deferral condition (e.g., user interaction, timeout) is met.
 */
function loadDeferredScripts() {
  // If scripts have already been loaded, exit immediately to prevent redundant operations.
  if (scriptsLoaded) {
    console.log("Deferred scripts already loaded. Skipping.");
    return;
  }
  scriptsLoaded = true; // Set the flag to true to indicate that the loading process has started.

  console.log("Loading automatically deferred external scripts...");

  // Iterate over each intercepted script and re-add it to the DOM for execution.
  interceptedScripts.forEach(scriptInfo => {
    const originalScriptElement = scriptInfo.element; // The original script element that was intercepted.
    const originalSrc = scriptInfo.originalSrc;       // The original 'src' URL of the script.

    const newScript = document.createElement('script');
    newScript.src = originalSrc;
    newScript.type = "text/javascript";

    Array.from(originalScriptElement.attributes).forEach(attr => {
      // Avoid copying 'src', 'type', and our custom 'dataAttribute' as they are handled explicitly.
      if (attr.name !== 'src' && attr.name !== 'type' && attr.name !== GLOBAL_DEFERRAL_SETTINGS.dataAttribute) {
        newScript.setAttribute(attr.name, attr.value);
      }
    });

    // Append the new script to the document body. Appending to the body is generally
    // safe for most external scripts and ensures they execute in the correct context
    // after the main DOM content has been parsed.
    document.body.appendChild(newScript);
    console.log(`Successfully loaded automatically deferred script: ${originalSrc}`);
  });

  // After all deferred scripts are loaded, disconnect the MutationObserver
  // and remove the interaction event listeners to clean up resources and prevent further monitoring.
  if (observer) {
    observer.disconnect();
    console.log("MutationObserver disconnected.");
  }
  removeInteractionListeners();
}

/**
 * Handles newly added nodes in the DOM.
 * This function is the callback for the MutationObserver. It intercepts script tags
 * that are identified as external and not yet processed.
 * @param {MutationRecord[]} mutationsList - A list of MutationRecord objects describing the changes that occurred.
 */
function handleMutations(mutationsList) {
  // If scripts have already been loaded, there's no need to intercept new ones.
  if (scriptsLoaded) {
    return;
  }

  // Iterate through each mutation record in the list.
  for (const mutation of mutationsList) {
    if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
      // Iterate through each node that was added.
      mutation.addedNodes.forEach(node => {
        // Check if the added node is a SCRIPT element and if it has a 'src' attribute (indicating an external script).
        if (node.nodeName === 'SCRIPT' && node.src) {
          const scriptElement = node;
          const scriptSrc = scriptElement.src;

          if (!isShopifyDomain(scriptSrc) && !scriptElement.hasAttribute(GLOBAL_DEFERRAL_SETTINGS.dataAttribute)) {
            console.log(`Automatically intercepted external script for deferral: ${scriptSrc}`);

            scriptElement.setAttribute(GLOBAL_DEFERRAL_SETTINGS.dataAttribute, "true");

            interceptedScripts.push({
              element: scriptElement,
              originalSrc: scriptSrc,
            });

            if (scriptElement.parentNode) {
              scriptElement.parentNode.removeChild(scriptElement);
              console.log(`Removed script from DOM: ${scriptSrc} (will be re-added later upon trigger)`);
            }
          }
        }
      });
    }
  }
}

// --- MutationObserver Initialization ---
// Initialize the MutationObserver to watch for changes in the DOM.
try {
  observer = new MutationObserver(handleMutations);
  // Start observing the entire document (document.documentElement) for added nodes.
  // 'childList: true' means we're interested in direct children being added/removed.
  // 'subtree: true' means we'll observe changes in all descendants of the target node.
  // This ensures we catch scripts added anywhere in the DOM (head, body, or within other elements).
  observer.observe(document.documentElement, { childList: true, subtree: true });
  console.log("MutationObserver initialized and observing for external scripts.");
} catch (error) {
  console.error("Failed to initialize MutationObserver:", error);
}

// --- Trigger Conditions for Loading Deferred Scripts ---

// 1. On User Interaction
// Define common interaction events that will trigger the loading of deferred scripts.
const interactionEvents = ['mousemove', 'scroll', 'touchstart', 'click'];

/**
 * Adds event listeners for user interaction to trigger script loading.
 * These listeners are set to run 'once' to ensure scripts are loaded on the very first interaction
 * and then the listeners are automatically removed.
 */
function addInteractionListeners() {
  if (!interactionListenerAdded) {
    interactionEvents.forEach(event => {
      window.addEventListener(event, loadDeferredScripts, { once: true });
    });
    interactionListenerAdded = true;
    console.log("Added interaction listeners for script deferral.");
  }
}

/**
 * Removes all interaction event listeners.
 * This function is called after the deferred scripts are loaded to clean up event listeners.
 */
function removeInteractionListeners() {
  if (interactionListenerAdded) {
    interactionEvents.forEach(event => {
      window.removeEventListener(event, loadDeferredScripts);
    });
    interactionListenerAdded = false;
    console.log("Removed interaction listeners.");
  }
}

// Determine if deferral on interaction is enabled in the global settings.
if (GLOBAL_DEFERRAL_SETTINGS.deferOnInteraction) {
  // Add interaction listeners only after the DOM is fully loaded,
  // but before the user starts interacting with the page. This ensures the page is ready.
  document.addEventListener("DOMContentLoaded", addInteractionListeners);
}

// 2. On Timeout (Fallback or Primary Trigger)
// Check if deferral on timeout is enabled in the global settings.
if (GLOBAL_DEFERRAL_SETTINGS.deferOnTimeout) {
  // Set a timeout to call 'loadDeferredScripts' after the specified delay.
  // This acts as a fallback if no user interaction occurs, or as a primary trigger.
  setTimeout(loadDeferredScripts, GLOBAL_DEFERRAL_SETTINGS.timeoutDelay);
  console.log(`Set timeout for automatically deferred scripts (${GLOBAL_DEFERRAL_SETTINGS.timeoutDelay}ms)`);
}
