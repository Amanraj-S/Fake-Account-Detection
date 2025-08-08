# 🔍 Fake Twitter Account Detector

A Chrome extension that helps users determine whether a Twitter profile is likely fake or real using visible public information and simple AI-free heuristics.

## 🎯 Features

- **Profile Analysis**: Analyzes Twitter profiles using 5 key heuristics
- **Trust Score**: Provides a trust score (0-100) based on suspicion level
- **Detailed Breakdown**: Shows which heuristics were triggered and why
- **Real-time Scanning**: Works on any Twitter profile page
- **Modern UI**: Beautiful, intuitive interface with clear visual feedback

## 🧠 How It Works

The extension uses 5 heuristics to detect potentially fake accounts:

1. **No Profile Picture** (20 points) - No profile picture or default avatar
2. **Low Follower Count/Ratio** (25 points) - Very few followers or suspicious follower/following ratio
3. **Recently Joined** (20 points) - Account created within the last year
4. **No/Suspicious Bio** (15 points) - No bio or suspiciously short bio
5. **Not Verified** (20 points) - Account is not verified

**Trust Score = 100 - Suspicion Score**

- **70-100**: High Trust - Likely Real Account ✅
- **40-69**: Medium Trust - Exercise Caution ⚠️
- **0-39**: Low Trust - Potentially Fake ❌

## 📦 Installation

### Method 1: Load Unpacked Extension (Development)

1. Download or clone this repository
2. Open Chrome and go to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension folder
5. The extension should now appear in your extensions list

### Method 2: Chrome Web Store (Future)

*This extension will be available on the Chrome Web Store once published.*

## 🚀 Usage

1. **Navigate to a Twitter profile** (e.g., `https://twitter.com/username`)
2. **Click the extension icon** in your Chrome toolbar
3. **Click "Scan Current Profile"** to analyze the account
4. **Review the results**:
   - Trust Score with color-coded indicator
   - Profile information summary
   - Detailed breakdown of triggered heuristics

## 📁 Project Structure

```
hackthon/
├── manifest.json          # Extension configuration (MV3)
├── content.js             # Injected into Twitter pages
├── background.js          # Service worker
├── popup/
│   ├── popup.html         # Extension popup UI
│   └── popup.js           # Popup functionality
├── icons/                 # Extension icons
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md              # This file
```

## 🔧 Technical Details

- **Manifest Version**: 3 (Latest Chrome extension standard)
- **Permissions**: `activeTab`, `scripting`
- **Host Permissions**: `twitter.com/*`, `x.com/*`
- **Content Script**: Automatically injected on Twitter pages
- **Communication**: Uses `chrome.runtime.sendMessage` for popup-content script communication

## 🎨 UI Features

- **Responsive Design**: Works on different screen sizes
- **Loading States**: Visual feedback during analysis
- **Error Handling**: Clear error messages for different scenarios
- **Color-coded Results**: Green (safe), Orange (caution), Red (suspicious)
- **Modern Styling**: Gradient backgrounds and smooth animations

## 🔮 Future Enhancements

- **MutationObserver Support**: Handle Twitter's dynamic page navigation
- **ML Model Integration**: Refine trust scores with machine learning
- **Export Results**: Download analysis as JSON or PDF
- **Batch Scanning**: Analyze multiple followers/following accounts
- **Historical Data**: Track account changes over time
- **Custom Heuristics**: Allow users to adjust heuristic weights

## 🛠️ Development

### Prerequisites
- Google Chrome browser
- Basic knowledge of JavaScript and Chrome Extensions

### Local Development
1. Clone the repository
2. Make your changes
3. Go to `chrome://extensions/`
4. Click "Reload" on the extension
5. Test your changes

### Debugging
- Use Chrome DevTools to debug the popup (right-click extension icon → Inspect)
- Check the Console tab for any errors
- Use `console.log()` statements in content.js for debugging

## 📝 Notes

- **Icon Files**: Replace the placeholder icon files with actual PNG images
- **Twitter Selectors**: Twitter's DOM structure may change, requiring updates to selectors in `content.js`
- **Rate Limiting**: Be mindful of Twitter's rate limits when testing
- **Privacy**: This extension only analyzes publicly available information

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is open source and available under the MIT License.

## ⚠️ Disclaimer

This extension is for educational and informational purposes only. The analysis is based on heuristics and should not be considered definitive proof of whether an account is fake or real. Always use your own judgment and critical thinking when evaluating online accounts.

---

**Built with ❤️ for safer social media experiences** 