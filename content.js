// Content script for Fake Twitter Account Detector
// Injected into Twitter profile pages to extract profile details

console.log('Fake Twitter Account Detector content script loaded on:', window.location.href);

// Ensure the script is properly initialized
if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    console.log('Chrome runtime available, setting up message listener');
} else {
    console.error('Chrome runtime not available');
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Content script received message:', request);
  
  try {
    if (request.action === "scanProfile") {
      console.log('Starting profile extraction...');
      const profileData = extractProfileData();
      console.log('Profile data extracted:', profileData);
      
      const analysis = analyzeProfile(profileData);
      console.log('Analysis completed:', analysis);
      
      sendResponse({ success: true, data: analysis });
    } else if (request.action === "ping") {
      // Handle ping for testing
      sendResponse({ success: true, message: "Content script is alive" });
    } else {
      console.warn('Unknown action received:', request.action);
      sendResponse({ success: false, error: 'Unknown action' });
    }
  } catch (error) {
    console.error('Error in content script message handler:', error);
    sendResponse({ success: false, error: error.message });
  }
  
  return true; // Indicate we will respond asynchronously
});

// Extract profile data from Twitter DOM using comprehensive approach
function extractProfileData() {
  const data = {
    username: "",
    displayName: "",
    bio: "",
    profileImage: "",
    followerCount: 0,
    followingCount: 0,
    joinDate: "",
    isVerified: false,
    tweetCount: 0
  };

  // Variable to track stats section for debugging
  let statsSection = null;
  
  try {
    // Extract username from URL
    const urlPath = window.location.pathname;
    const usernameMatch = urlPath.match(/^\/([^\/]+)/);
    if (usernameMatch) {
      data.username = usernameMatch[1];
    }
    
    // Get page text for various extractions
    const pageText = document.body.textContent;

    // Extract display name - multiple approaches
    let displayNameElement = document.querySelector('[data-testid="UserName"] span');
    if (!displayNameElement) {
      displayNameElement = document.querySelector('[data-testid="UserName"]');
    }
    if (!displayNameElement) {
      // Try finding by role or other attributes
      displayNameElement = document.querySelector('[role="heading"]');
    }
    if (!displayNameElement) {
      // Look for any element containing the username from URL
      const usernameElements = document.querySelectorAll('h1, h2, h3, span, div');
      for (const element of usernameElements) {
        if (element.textContent.includes(data.username) && element.textContent.length < 50) {
          displayNameElement = element;
          break;
        }
      }
    }
    if (displayNameElement) {
      data.displayName = displayNameElement.textContent.trim();
    }

    // Extract bio
    const bioElement = document.querySelector('[data-testid="UserDescription"]');
    if (bioElement) {
      data.bio = bioElement.textContent.trim();
    }

    // Extract profile image - comprehensive approach
    let profileImageElement = document.querySelector('[data-testid="UserAvatar-Container-unknown"] img');
    if (!profileImageElement) {
      profileImageElement = document.querySelector('[data-testid="UserAvatar-Container"] img');
    }
    if (!profileImageElement) {
      profileImageElement = document.querySelector('[role="img"][aria-label*="profile"] img');
    }
    if (!profileImageElement) {
      const avatarContainer = document.querySelector('[data-testid*="UserAvatar"]');
      if (avatarContainer) {
        profileImageElement = avatarContainer.querySelector('img');
      }
    }
    if (!profileImageElement) {
      // Try finding any image in the profile header area
      const headerArea = document.querySelector('header') || document.querySelector('[data-testid="primaryColumn"]');
      if (headerArea) {
        const images = headerArea.querySelectorAll('img');
        for (const img of images) {
          if (img.src && img.src.includes('profile_images') && !img.src.includes('default_profile')) {
            profileImageElement = img;
            break;
          }
        }
      }
    }
    
    if (profileImageElement) {
      data.profileImage = profileImageElement.src;
    }

    // Extract follower and following counts using very precise methods
    // First try to find the stats section specifically
    statsSection = document.querySelector('[data-testid="UserProfileStats"]');
    
    if (!statsSection) {
      // Try to find stats in the profile header area with more specific targeting
      const profileHeader = document.querySelector('[data-testid="UserProfileHeader"]') || 
                           document.querySelector('header') || 
                           document.querySelector('[data-testid="primaryColumn"]');
      
      if (profileHeader) {
        // Look specifically for follower/following links and their containers
        const followerLink = profileHeader.querySelector('a[href*="/followers"]');
        const followingLink = profileHeader.querySelector('a[href*="/following"]');
        
        if (followerLink || followingLink) {
          // Find the common parent container that holds both stats
          const followerContainer = followerLink ? followerLink.closest('div') : null;
          const followingContainer = followingLink ? followingLink.closest('div') : null;
          
          if (followerContainer && followingContainer) {
            // Find the common ancestor that contains both
            let commonParent = followerContainer;
            while (commonParent && !commonParent.contains(followingContainer)) {
              commonParent = commonParent.parentElement;
            }
            if (commonParent) {
              statsSection = commonParent;
            }
          } else if (followerContainer) {
            statsSection = followerContainer;
          } else if (followingContainer) {
            statsSection = followingContainer;
          }
        }
      }
    }
    
    if (!statsSection) {
      // Last resort: look for any element that contains both "Followers" and "Following" text
      const allElements = document.querySelectorAll('div, section, article');
      for (const element of allElements) {
        const text = element.textContent;
        if (text.includes('Followers') && text.includes('Following') && 
            (text.match(/\d/) || text.includes('K') || text.includes('M') || text.includes('B'))) {
          statsSection = element;
          break;
        }
      }
    }

    // Extract counts using very precise methods
    if (statsSection) {
      // First try to extract directly from follower/following links
      const followerLink = statsSection.querySelector('a[href*="/followers"]');
      const followingLink = statsSection.querySelector('a[href*="/following"]');
      
      if (followerLink) {
        const followerText = followerLink.textContent.trim();
        const followerMatch = followerText.match(/(\d+(?:\.\d+)?[KMB]?)/);
        if (followerMatch) {
          data.followerCount = parseCount(followerMatch[1]);
        }
      }
      
      if (followingLink) {
        const followingText = followingLink.textContent.trim();
        const followingMatch = followingText.match(/(\d+(?:\.\d+)?[KMB]?)/);
        if (followingMatch) {
          data.followingCount = parseCount(followingMatch[1]);
        }
      }
      
      // If direct link extraction failed, try the stats section text
      if (data.followerCount === 0 || data.followingCount === 0) {
        const statsText = statsSection.textContent;
        
        // Extract follower count if not already found
        if (data.followerCount === 0) {
          const followerPatterns = [
            /(\d+(?:\.\d+)?[KMB]?)\s*Followers?/i,
            /Followers?\s*(\d+(?:\.\d+)?[KMB]?)/i
          ];
          
          for (const pattern of followerPatterns) {
            const match = statsText.match(pattern);
            if (match) {
              data.followerCount = parseCount(match[1]);
              break;
            }
          }
        }

        // Extract following count if not already found
        if (data.followingCount === 0) {
          const followingPatterns = [
            /(\d+(?:\.\d+)?[KMB]?)\s*Following/i,
            /Following\s*(\d+(?:\.\d+)?[KMB]?)/i
          ];
          
          for (const pattern of followingPatterns) {
            const match = statsText.match(pattern);
            if (match) {
              data.followingCount = parseCount(match[1]);
              break;
            }
          }
        }
      }
    } else {
      // Fallback: try to find follower/following links anywhere in the page
      const allFollowerLinks = document.querySelectorAll('a[href*="/followers"]');
      const allFollowingLinks = document.querySelectorAll('a[href*="/following"]');
      
      // Find the most relevant follower link (closest to profile header)
      for (const link of allFollowerLinks) {
        const text = link.textContent.trim();
        const match = text.match(/(\d+(?:\.\d+)?[KMB]?)/);
        if (match) {
          data.followerCount = parseCount(match[1]);
          break;
        }
      }
      
      // Find the most relevant following link (closest to profile header)
      for (const link of allFollowingLinks) {
        const text = link.textContent.trim();
        const match = text.match(/(\d+(?:\.\d+)?[KMB]?)/);
        if (match) {
          data.followingCount = parseCount(match[1]);
          break;
        }
      }
    }

    // Extract join date using comprehensive search
    const joinPatterns = [
      /Joined\s+([A-Za-z]+\s+\d{4})/i,
      /Joined\s+(\d{4})/i,
      /Member since\s+([A-Za-z]+\s+\d{4})/i
    ];
    
    for (const pattern of joinPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.joinDate = match[1];
        break;
      }
    }

    // Check verification status using comprehensive and precise methods
    let isVerified = false;
    
    // Method 1: Look for verification badges in the display name area (most reliable)
    const displayNameForVerification = document.querySelector('[data-testid="UserName"]') || 
                                       document.querySelector('[role="heading"]');
    
    if (displayNameForVerification) {
      // Look in the immediate parent container of the display name
      const displayNameContainer = displayNameForVerification.closest('div');
      if (displayNameContainer) {
        // Search for verification badges in this container
        const verificationElements = displayNameContainer.querySelectorAll('svg, [data-testid*="verified"], [aria-label*="Verified"], [role="img"]');
        
        for (const element of verificationElements) {
          const ariaLabel = element.getAttribute('aria-label') || '';
          const parentText = element.closest('div')?.textContent || '';
          
          // Check if this is a verification badge
          if ((ariaLabel.toLowerCase().includes('verified') || 
               ariaLabel.toLowerCase().includes('checkmark') ||
               ariaLabel.toLowerCase().includes('blue')) &&
              !parentText.includes('Get verified') &&
              !parentText.includes('Verify')) {
            isVerified = true;
            console.log('Found verification badge near display name:', ariaLabel);
            break;
          }
        }
      }
    }
    
    // Method 2: Look for verification badges using specific selectors in profile area
    if (!isVerified) {
      const verifiedSelectors = [
        '[data-testid="icon-verified"]',
        '[data-testid="icon-verified-fill"]',
        '[aria-label*="Verified account"]',
        '[aria-label*="Verified"]',
        '[role="img"][aria-label*="Verified"]',
        'svg[aria-label*="Verified"]',
        '[data-testid*="verified"]'
      ];
      
      for (const selector of verifiedSelectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
          const rect = element.getBoundingClientRect();
          const isInProfileArea = rect.top < window.innerHeight * 0.7; // Top 70% of page
          
          if (isInProfileArea) {
            const parentText = element.closest('div')?.textContent || '';
            const ariaLabel = element.getAttribute('aria-label') || '';
            
            // Make sure it's not a "Get verified" button
            if (!parentText.includes('Get verified') && 
                !parentText.includes('Verify') &&
                !ariaLabel.includes('Get verified')) {
              isVerified = true;
              console.log('Found verification element:', selector, ariaLabel);
              break;
            }
          }
        }
        if (isVerified) break;
      }
    }
    
    // Method 3: Look for any SVG elements that might be verification badges
    if (!isVerified) {
      const allSvgElements = document.querySelectorAll('svg');
      for (const svg of allSvgElements) {
        const ariaLabel = svg.getAttribute('aria-label') || '';
        const parentText = svg.closest('div')?.textContent || '';
        const rect = svg.getBoundingClientRect();
        
        // Check if it's in the profile area
        const isInProfileArea = rect.top < window.innerHeight * 0.7;
        
        if (isInProfileArea && 
            (ariaLabel.toLowerCase().includes('verified') ||
             ariaLabel.toLowerCase().includes('checkmark') ||
             ariaLabel.toLowerCase().includes('blue')) &&
            !parentText.includes('Get verified') &&
            !parentText.includes('Verify')) {
          isVerified = true;
          console.log('Found verification SVG:', ariaLabel);
          break;
        }
      }
    }
    
    // Method 4: Check for verification text in the profile header
    if (!isVerified) {
      const profileHeader = document.querySelector('[data-testid="UserProfileHeader"]') || 
                           document.querySelector('header') || 
                           document.querySelector('[data-testid="primaryColumn"]');
      
      if (profileHeader) {
        const headerText = profileHeader.textContent;
        // Look for "Verified" text but exclude "Get verified" buttons
        if (headerText.includes('Verified') && 
            !headerText.includes('Get verified') &&
            !headerText.includes('Verify')) {
          isVerified = true;
          console.log('Found verification text in profile header');
        }
      }
    }
    
    // Method 5: Look for any icon elements that might be verification badges
    if (!isVerified) {
      const allIcons = document.querySelectorAll('[role="img"], [data-testid*="icon"]');
      for (const icon of allIcons) {
        const rect = icon.getBoundingClientRect();
        const isInProfileArea = rect.top < window.innerHeight * 0.7;
        
        if (isInProfileArea) {
          const ariaLabel = icon.getAttribute('aria-label') || '';
          const parentText = icon.closest('div')?.textContent || '';
          
          if ((ariaLabel.includes('Verified') || 
               ariaLabel.includes('checkmark') || 
               ariaLabel.includes('blue')) &&
              !parentText.includes('Get verified') &&
              !parentText.includes('Verify')) {
            isVerified = true;
            console.log('Found verification icon:', ariaLabel);
            break;
          }
        }
      }
    }
    
    // Final verification: If we found a verification badge, make sure it's not overridden by "Get verified" button
    if (isVerified) {
      // Double-check that there's no "Get verified" button in the profile header that might indicate the account is not verified
      const profileHeader = document.querySelector('[data-testid="UserProfileHeader"]') || 
                           document.querySelector('header') || 
                           document.querySelector('[data-testid="primaryColumn"]');
      
      if (profileHeader) {
        const headerText = profileHeader.textContent;
        // If we find "Get verified" button in the profile header, it might indicate the account is not verified
        // But we need to be careful - sometimes "Get verified" buttons appear for the logged-in user, not the profile being viewed
        if (headerText.includes('Get verified') || headerText.includes('Verify')) {
          console.log('Found "Get verified" button in profile header - checking context...');
          // Don't override the verification status if we already found a verification badge
          // The "Get verified" button might be for the logged-in user, not the profile being viewed
        }
      }
    }
    
    data.isVerified = isVerified;

    // Extract tweet count if available
    const tweetPatterns = [
      /(\d+(?:\.\d+)?[KMB]?)\s*Tweets?/i,
      /Tweets?\s*(\d+(?:\.\d+)?[KMB]?)/i
    ];
    
    for (const pattern of tweetPatterns) {
      const match = pageText.match(pattern);
      if (match) {
        data.tweetCount = parseCount(match[1]);
        break;
      }
    }

  } catch (error) {
    console.error('Error extracting profile data:', error);
    // Try to extract at least basic information even if there's an error
    if (!data.username) {
      const urlPath = window.location.pathname;
      const usernameMatch = urlPath.match(/^\/([^\/]+)/);
      if (usernameMatch) {
        data.username = usernameMatch[1];
      }
    }
    if (!data.displayName && data.username) {
      data.displayName = data.username;
    }
  }

  // Debug logging
  console.log('Extracted profile data:', data);
  console.log('Profile image found:', !!data.profileImage);
  console.log('Verification status:', data.isVerified);
  console.log('Follower count:', data.followerCount);
  console.log('Following count:', data.followingCount);
  console.log('Join date:', data.joinDate);
  
  // Additional debugging for stats extraction
  if (statsSection) {
    console.log('Stats section found:', statsSection.textContent);
    
    // Debug the specific links found
    const followerLink = statsSection.querySelector('a[href*="/followers"]');
    const followingLink = statsSection.querySelector('a[href*="/following"]');
    
    if (followerLink) {
      console.log('Follower link found:', followerLink.textContent.trim());
    }
    if (followingLink) {
      console.log('Following link found:', followingLink.textContent.trim());
    }
  } else {
    console.log('No stats section found, using fallback method');
    
    // Debug all follower/following links on the page
    const allFollowerLinks = document.querySelectorAll('a[href*="/followers"]');
    const allFollowingLinks = document.querySelectorAll('a[href*="/following"]');
    
    console.log('All follower links found:', allFollowerLinks.length);
    allFollowerLinks.forEach((link, index) => {
      console.log(`Follower link ${index}:`, link.textContent.trim());
    });
    
    console.log('All following links found:', allFollowingLinks.length);
    allFollowingLinks.forEach((link, index) => {
      console.log(`Following link ${index}:`, link.textContent.trim());
    });
  }

  // Validate extracted counts for reasonableness
  validateExtractedCounts(data);
  
  return data;
}

// Validate extracted counts for reasonableness
function validateExtractedCounts(data) {
  // Check for suspicious following counts (e.g., if following > 1M, it's likely wrong)
  if (data.followingCount > 1000000) {
    console.warn('Suspicious following count detected:', data.followingCount);
    console.warn('This might be incorrectly extracted. Attempting to re-extract...');
    
    // Try to find the correct following count by looking for more specific patterns
    const pageText = document.body.textContent;
    const specificFollowingPatterns = [
      /Following\s+(\d+(?:\.\d+)?[KMB]?)/i,
      /(\d+(?:\.\d+)?[KMB]?)\s+Following/i
    ];
    
    for (const pattern of specificFollowingPatterns) {
      const matches = pageText.matchAll(pattern);
      for (const match of matches) {
        const count = parseCount(match[1]);
        if (count > 0 && count < 100000) { // Much more reasonable range for following
          console.log('Found more reasonable following count:', count);
          data.followingCount = count;
          break;
        }
      }
    }
  }
  
  // Additional validation: check if following count is unreasonably high compared to followers
  if (data.followingCount > data.followerCount * 0.5 && data.followerCount > 1000) {
    console.warn('Following count seems too high relative to followers:', data.followingCount);
    console.warn('Attempting to find a more reasonable following count...');
    
    // Look for any following count that's more reasonable
    const pageText = document.body.textContent;
    const followingMatches = pageText.matchAll(/(\d+(?:\.\d+)?[KMB]?)\s*Following/gi);
    
    for (const match of followingMatches) {
      const count = parseCount(match[1]);
      if (count > 0 && count < data.followerCount * 0.1) { // Following should be much less than followers
        console.log('Found more reasonable following count:', count);
        data.followingCount = count;
        break;
      }
    }
  }
  
  // Check for suspicious follower counts
  if (data.followerCount > 100000000) {
    console.warn('Suspicious follower count detected:', data.followerCount);
  }
}

// Parse count strings like "1.2K", "5M", "123"
function parseCount(countStr) {
  if (!countStr) return 0;
  
  // Remove any non-numeric characters except K, M, B, and decimal points
  const cleanStr = countStr.replace(/[^\d.KMB]/g, '');
  
  // Handle empty string after cleaning
  if (!cleanStr) return 0;
  
  try {
    if (cleanStr.includes('K')) {
      return Math.floor(parseFloat(cleanStr.replace('K', '')) * 1000);
    } else if (cleanStr.includes('M')) {
      return Math.floor(parseFloat(cleanStr.replace('M', '')) * 1000000);
    } else if (cleanStr.includes('B')) {
      return Math.floor(parseFloat(cleanStr.replace('B', '')) * 1000000000);
    } else {
      return parseInt(cleanStr) || 0;
    }
  } catch (error) {
    console.error('Error parsing count:', countStr, error);
    return 0;
  }
}

// Analyze profile using heuristics
function analyzeProfile(profileData) {
  let suspicionScore = 0;
  const heuristics = [];

  // Heuristic 1: No profile picture or default avatar (20 points)
  const hasProfileImage = profileData.profileImage && 
                         !profileData.profileImage.includes('default_profile') &&
                         !profileData.profileImage.includes('default_profile_images') &&
                         profileData.profileImage.length > 0;
  
  if (!hasProfileImage) {
    suspicionScore += 20;
    heuristics.push({
      name: "No Profile Picture",
      description: "Account has no profile picture or uses default avatar",
      weight: 20,
      triggered: true
    });
  } else {
    heuristics.push({
      name: "No Profile Picture",
      description: "Account has no profile picture or uses default avatar",
      weight: 20,
      triggered: false
    });
  }

  // Heuristic 2: Very low follower count or bad ratio (25 points)
  const followerRatio = profileData.followingCount > 0 ? profileData.followerCount / profileData.followingCount : 0;
  
  if (profileData.followerCount < 10 || followerRatio < 0.1) {
    suspicionScore += 25;
    heuristics.push({
      name: "Low Follower Count/Ratio",
      description: "Very few followers or suspicious follower/following ratio",
      weight: 25,
      triggered: true
    });
  } else {
    heuristics.push({
      name: "Low Follower Count/Ratio",
      description: "Very few followers or suspicious follower/following ratio",
      weight: 25,
      triggered: false
    });
  }

  // Heuristic 3: Recently joined Twitter (20 points)
  const currentYear = new Date().getFullYear();
  const joinYear = extractYearFromJoinDate(profileData.joinDate);
  
  if (joinYear && (currentYear - joinYear) <= 1) {
    suspicionScore += 20;
    heuristics.push({
      name: "Recently Joined",
      description: "Account created within the last year",
      weight: 20,
      triggered: true
    });
  } else {
    heuristics.push({
      name: "Recently Joined",
      description: "Account created within the last year",
      weight: 20,
      triggered: false
    });
  }

  // Heuristic 4: No bio or suspiciously short bio (15 points)
  if (!profileData.bio || profileData.bio.length < 10) {
    suspicionScore += 15;
    heuristics.push({
      name: "No/Suspicious Bio",
      description: "No bio or suspiciously short bio",
      weight: 15,
      triggered: true
    });
  } else {
    heuristics.push({
      name: "No/Suspicious Bio",
      description: "No bio or suspiciously short bio",
      weight: 15,
      triggered: false
    });
  }

  // Heuristic 5: Not verified (20 points)
  if (!profileData.isVerified) {
    suspicionScore += 20;
    heuristics.push({
      name: "Not Verified",
      description: "Account is not verified",
      weight: 20,
      triggered: true
    });
  } else {
    heuristics.push({
      name: "Not Verified",
      description: "Account is not verified",
      weight: 20,
      triggered: false
    });
  }

  const trustScore = Math.max(0, 100 - suspicionScore);
  
  return {
    profileData,
    suspicionScore,
    trustScore,
    heuristics,
    timestamp: new Date().toISOString()
  };
}

// Extract year from join date string
function extractYearFromJoinDate(joinDateStr) {
  if (!joinDateStr) return null;
  
  // Handle formats like "March 2023", "2023", etc.
  const yearMatch = joinDateStr.match(/\b(20\d{2})\b/);
  if (yearMatch) {
    return parseInt(yearMatch[1]);
  }
  
  // Handle month year format
  const monthYearMatch = joinDateStr.match(/(\w+)\s+(20\d{2})/);
  if (monthYearMatch) {
    return parseInt(monthYearMatch[2]);
  }
  
  return null;
} 