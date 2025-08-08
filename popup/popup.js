// Popup script for Fake Twitter Account Detector
// Handles UI interactions and communicates with content script

document.addEventListener('DOMContentLoaded', function() {
    const scanButton = document.getElementById('scanButton');
    const loading = document.getElementById('loading');
    const results = document.getElementById('results');
    const errorMessage = document.getElementById('errorMessage');
    const trustScore = document.getElementById('trustScore');
    const scoreCircle = document.getElementById('scoreCircle');
    const scoreDescription = document.getElementById('scoreDescription');
    const profileInfo = document.getElementById('profileInfo');
    const heuristicsList = document.getElementById('heuristicsList');

    // Add click event listener to scan button
    scanButton.addEventListener('click', scanProfile);
    
    // Test content script connection on popup load
    testContentScriptConnection();

    async function scanProfile() {
        // Show loading state
        setLoadingState(true);
        hideResults();
        hideError();

        try {
            // Get the active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            // Check if we're on a Twitter page
            if (!tab.url.includes('twitter.com') && !tab.url.includes('x.com')) {
                throw new Error('Not on Twitter');
            }

            // Check if we're on a profile page
            if (!isProfilePage(tab.url)) {
                throw new Error('Not a profile page');
            }

            // Try to inject content script if not already loaded
            try {
                await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    files: ['content.js']
                });
                console.log('Content script injected successfully');
                // Small delay to ensure script is fully loaded
                await new Promise(resolve => setTimeout(resolve, 100));
            } catch (error) {
                console.log('Content script may already be loaded:', error.message);
            }

            // Send message to content script with timeout
            const response = await Promise.race([
                chrome.tabs.sendMessage(tab.id, { action: "scanProfile" }),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Content script timeout')), 10000)
                )
            ]);
            
            if (response && response.success) {
                displayResults(response.data);
            } else if (response && response.error) {
                throw new Error(`Profile scan failed: ${response.error}`);
            } else {
                throw new Error('Failed to scan profile - no response from content script');
            }

        } catch (error) {
            console.error('Scan error:', error);
            if (error.message.includes('Could not establish connection')) {
                showError('Content script not available. Please refresh the page and try again.');
            } else {
                showError(error.message);
            }
        } finally {
            setLoadingState(false);
        }
    }

    function isProfilePage(url) {
        // Check if URL is a Twitter profile page
        const profilePattern = /^https:\/\/(twitter\.com|x\.com)\/[^\/]+\/?$/;
        return profilePattern.test(url);
    }

    function setLoadingState(isLoading) {
        if (isLoading) {
            scanButton.disabled = true;
            scanButton.textContent = '🔄 Scanning...';
            loading.style.display = 'block';
        } else {
            scanButton.disabled = false;
            scanButton.textContent = '🚀 Scan Current Profile';
            loading.style.display = 'none';
        }
    }

    function displayResults(data) {
        const { profileData, trustScore: score, heuristics } = data;

        // Update trust score
        trustScore.textContent = score;
        
        // Set score circle color based on trust score
        if (score >= 70) {
            scoreCircle.className = 'score-circle score-high';
            scoreDescription.textContent = '✅ High Trust - Likely Real Account';
        } else if (score >= 40) {
            scoreCircle.className = 'score-circle score-medium';
            scoreDescription.textContent = '⚠️ Medium Trust - Exercise Caution';
        } else {
            scoreCircle.className = 'score-circle score-low';
            scoreDescription.textContent = '❌ Low Trust - Potentially Fake';
        }

        // Display profile information
        displayProfileInfo(profileData);

        // Display heuristics breakdown
        displayHeuristics(heuristics);

        // Show results
        results.style.display = 'block';
    }

    function displayProfileInfo(profileData) {
        const infoHTML = `
            <div class="info-row">
                <span class="info-label">Username:</span>
                <span class="info-value">@${profileData.username || 'N/A'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Display Name:</span>
                <span class="info-value">${profileData.displayName || 'N/A'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Followers:</span>
                <span class="info-value">${formatNumber(profileData.followerCount)}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Following:</span>
                <span class="info-value">${formatNumber(profileData.followingCount)}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Join Date:</span>
                <span class="info-value">${profileData.joinDate || 'N/A'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Verified:</span>
                <span class="info-value">${profileData.isVerified ? '✅ Yes' : '❌ No'}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Bio:</span>
                <span class="info-value">${profileData.bio ? `"${profileData.bio.substring(0, 50)}${profileData.bio.length > 50 ? '...' : ''}"` : 'N/A'}</span>
            </div>
        `;
        
        profileInfo.innerHTML = infoHTML;
    }

    function displayHeuristics(heuristics) {
        const heuristicsHTML = heuristics.map(heuristic => {
            const icon = heuristic.triggered ? '❌' : '✅';
            const className = heuristic.triggered ? 'heuristic-triggered' : 'heuristic-safe';
            
            return `
                <div class="heuristic-item ${className}">
                    <div class="heuristic-icon">${icon}</div>
                    <div class="heuristic-content">
                        <div class="heuristic-name">${heuristic.name}</div>
                        <div class="heuristic-description">${heuristic.description}</div>
                    </div>
                    <div class="heuristic-weight">${heuristic.weight}pts</div>
                </div>
            `;
        }).join('');

        heuristicsList.innerHTML = heuristicsHTML;
    }

    function formatNumber(num) {
        if (num === 0) return '0';
        if (num < 1000) return num.toString();
        if (num < 1000000) return (num / 1000).toFixed(1) + 'K';
        if (num < 1000000000) return (num / 1000000).toFixed(1) + 'M';
        return (num / 1000000000).toFixed(1) + 'B';
    }

    function showError(message) {
        errorMessage.style.display = 'block';
        const errorText = errorMessage.querySelector('p');
        
        if (message === 'Not on Twitter') {
            errorText.textContent = '❌ Please navigate to Twitter (twitter.com or x.com) and try again.';
        } else if (message === 'Not a profile page') {
            errorText.textContent = '❌ Please navigate to a Twitter profile page and try again.';
        } else if (message === 'Failed to scan profile') {
            errorText.textContent = '❌ Failed to analyze profile. Please refresh the page and try again.';
        } else if (message === 'Failed to scan profile - no response from content script') {
            errorText.textContent = '❌ Content script not responding. Please refresh the page and try again.';
        } else if (message === 'Content script timeout') {
            errorText.textContent = '❌ Request timed out. Please refresh the page and try again.';
        } else if (message.includes('Profile scan failed:')) {
            errorText.textContent = `❌ ${message}. Please refresh the page and try again.`;
        } else {
            errorText.textContent = `❌ ${message}. Please refresh the page and try again.`;
        }
    }

    function hideError() {
        errorMessage.style.display = 'none';
    }

    function hideResults() {
        results.style.display = 'none';
    }

    // Test content script connection
    async function testContentScriptConnection() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab.url.includes('twitter.com') || tab.url.includes('x.com')) {
                const response = await chrome.tabs.sendMessage(tab.id, { action: "ping" });
                console.log('Content script connection test:', response);
            }
        } catch (error) {
            console.log('Content script not available:', error.message);
        }
    }

    // Check if we're on a Twitter page when popup opens
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
        const tab = tabs[0];
        if (!tab.url.includes('twitter.com') && !tab.url.includes('x.com')) {
            showError('Not on Twitter');
        } else if (!isProfilePage(tab.url)) {
            showError('Not a profile page');
        }
    });
}); 