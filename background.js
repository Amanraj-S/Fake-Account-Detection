// Background service worker for Fake Twitter Account Detector
// Handles minimal background tasks

// Listen for extension installation
chrome.runtime.onInstalled.addListener(() => {
  console.log('Fake Twitter Account Detector extension installed');
});

// Listen for extension icon click (optional - we're using popup)
chrome.action.onClicked.addListener((tab) => {
  // This won't be used since we have a popup, but keeping for future features
  console.log('Extension icon clicked on tab:', tab.id);
});

// Handle any background messages (if needed in future)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "ping") {
    sendResponse({ status: "alive" });
  }
}); 