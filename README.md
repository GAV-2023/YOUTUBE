# YT-Summarizer

AI-powered YouTube video summarizer that extracts key points from any YouTube video using advanced NLP and computer vision.

## Features

- 🎬 **YouTube Video Analysis**: Paste any YouTube URL and get instant summaries
- 🤖 **AI-Powered Summarization**: Uses Google Gemini AI for intelligent content extraction
- 📱 **Responsive Design**: Works seamlessly on desktop and mobile devices
- ⚡ **Fast Processing**: Get summaries in seconds
- 📋 **Easy Copy**: One-click copy functionality for generated summaries

## Tech Stack

- **Frontend**: Next.js 16, React 19, TypeScript
- **Styling**: Tailwind CSS, shadcn/ui components
- **AI**: Google Gemini AI, Supadata API
- **Testing**: Playwright (E2E)

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- API keys for Supadata and Google Gemini

### Installation

1. Clone the repository
```bash
git clone <repository-url>
cd yt-summarizer
```

2. Install dependencies
```bash
npm install
```

3. Create environment file
```bash
cp .env.local.example .env.local
```

4. Add your API keys to `.env.local`:
```env
SUPADATA_API_KEY=your_supadata_key
GEMINI_API_KEY=your_gemini_key
```

5. Run the development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Testing

### E2E Tests with Playwright

This project includes comprehensive end-to-end tests using Playwright to ensure all user scenarios work correctly.

#### Running Tests

```bash
# Run all tests in headless mode (CI)
npm run test:e2e

# Run tests with browser visible
npm run test:e2e:headed

# Run tests with Playwright UI mode
npm run test:e2e:ui

# Debug tests
npm run test:e2e:debug
```

#### Test Coverage

The E2E tests cover:

- ✅ Main page loading and UI elements
- ✅ Form validation and submission
- ✅ Loading states during API calls
- ✅ Success scenarios with summary display
- ✅ Error handling for invalid inputs
- ✅ Copy functionality
- ✅ Mobile responsiveness
- ✅ Prevention of duplicate form submissions

#### Browser Support

Tests run on:
- Chromium (Desktop Chrome)
- Firefox (Desktop Firefox)
- WebKit (Desktop Safari)
- Mobile Chrome (Pixel 5)
- Mobile Safari (iPhone 12)

#### Mocking Strategy

API calls are mocked during e2e tests to:
- Ensure consistent test results
- Avoid dependency on external APIs
- Test error scenarios reliably
- Control response timing for loading state tests

## Build & Deploy

### Build for Production

```bash
npm run build
```

### Start Production Server

```bash
npm run start
```

## API Reference

### POST /api/summarize

Summarizes a YouTube video based on its transcript.

**Request Body:**
```json
{
  "videoUrl": "https://www.youtube.com/watch?v=VIDEO_ID"
}
```

**Response:**
```json
{
  "summary": "# Summary in Markdown format\n\n- Key point 1\n- Key point 2\n\n**Conclusion:** Main takeaway"
}
```

**Error Response:**
```json
{
  "error": "Error message description"
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure all tests pass
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Powered by

- [Vercel](https://vercel.com) - Hosting & Analytics
- [Supadata](https://supadata.ai) - YouTube transcript extraction
- [Google Gemini](https://makersuite.google.com/app/apikey) - AI summarization
- [shadcn/ui](https://ui.shadcn.com) - UI components
- [Playwright](https://playwright.dev) - E2E testing
