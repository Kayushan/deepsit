# AI Builder Setup Guide

## Environment Configuration

Create a `.env` file in the root directory with the following variables:

```env
# Server Configuration
APP_PORT=3000

# OpenRouter API Keys (comma-separated for rotation)
# Get your API keys from: https://openrouter.ai/keys
OPENROUTER_KEYS=sk-or-v1-your-first-api-key-here,sk-or-v1-your-second-api-key-here

# Optional: Configure rate limiting
# MAX_REQUESTS_PER_IP=10
```

## Getting OpenRouter API Keys

1. Visit [OpenRouter](https://openrouter.ai/keys)
2. Sign up for an account
3. Generate API keys
4. Add multiple keys to the `OPENROUTER_KEYS` environment variable (comma-separated)

## Features

### API Key Rotation
- Multiple API keys are rotated in round-robin fashion
- Automatic retry with next key on rate limit errors (429)
- Fallback handling for failed requests

### Streaming Support
- Real-time token-by-token response streaming
- Preserves response flow for smooth UI updates
- Automatic HTML completion detection

### Security
- Rate limiting per IP address
- Input validation (max 4000 characters)
- POST-only endpoint access
- Proper error handling and logging

### Models
- Default: `openai/gpt-4o-mini`
- Can be extended to support multiple models
- Configurable via environment variables

## Installation

```bash
npm install
npm run dev
```

The server will start on `http://localhost:3000` (or the port specified in APP_PORT). 