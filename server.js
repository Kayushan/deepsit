import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import bodyParser from "body-parser";
import fetch from "node-fetch";

// Load environment variables from .env file
dotenv.config();

const app = express();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.APP_PORT || 3000;

// API Key rotation setup
const OPENROUTER_KEYS = process.env.OPENROUTER_KEYS?.split(',').map(key => key.trim()).filter(Boolean) || [];
let currentKeyIndex = 0;

// Logging utility for server
const log = (prefix, message, data) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${prefix}] ${message}`, data || '');
};

const logError = (prefix, message, error) => {
  const timestamp = new Date().toISOString();
  console.error(`[${timestamp}] [${prefix}] ${message}`, error);
};

// Get next API key in round-robin fashion
const getNextApiKey = () => {
  if (OPENROUTER_KEYS.length === 0) {
    logError('API', 'No OpenRouter API keys configured');
    throw new Error('No OpenRouter API keys configured');
  }
  const key = OPENROUTER_KEYS[currentKeyIndex];
  const keyIndex = currentKeyIndex;
  currentKeyIndex = (currentKeyIndex + 1) % OPENROUTER_KEYS.length;
  
  log('API', `Using API key index: ${keyIndex}`, { 
    totalKeys: OPENROUTER_KEYS.length, 
    nextKeyIndex: currentKeyIndex 
  });
  
  return key;
};

// Rate limiting map
const ipAddresses = new Map();
const MAX_REQUESTS_PER_IP = 10; // Increased limit since we have proper API keys

app.use(cookieParser());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, "dist")));

// Request logging middleware
app.use((req, res, next) => {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0].trim() ||
             req.headers["x-real-ip"] ||
             req.socket.remoteAddress ||
             req.ip ||
             "0.0.0.0";
  
  log('Server', `${req.method} ${req.path}`, { 
    ip, 
    userAgent: req.headers['user-agent']?.substring(0, 100),
    timestamp: new Date().toISOString()
  });
  
  next();
});

// Rate limiting middleware
const rateLimit = (req, res, next) => {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0].trim() ||
             req.headers["x-real-ip"] ||
             req.socket.remoteAddress ||
             req.ip ||
             "0.0.0.0";

  const currentCount = ipAddresses.get(ip) || 0;
  ipAddresses.set(ip, currentCount + 1);
  
  log('RateLimit', `IP ${ip} request count: ${currentCount + 1}/${MAX_REQUESTS_PER_IP}`);
  
  if (currentCount + 1 > MAX_REQUESTS_PER_IP) {
    log('RateLimit', `Rate limit exceeded for IP: ${ip}`);
    return res.status(429).send({
      ok: false,
      message: "Rate limit exceeded. Please try again later.",
    });
  }
  
  next();
};

// AI endpoint with OpenRouter integration
app.post("/api/ask-ai", rateLimit, async (req, res) => {
  const startTime = Date.now();
  const { prompt, html, previousPrompt, model, fileName } = req.body;
  
  log('API', 'AI request received', {
    model: model || 'default',
    fileName,
    promptLength: prompt?.length || 0,
    hasHtml: !!html,
    hasPreviousPrompt: !!previousPrompt
  });
  
  if (!prompt) {
    logError('API', 'Missing prompt in request');
    return res.status(400).send({
      ok: false,
      message: "Missing required fields",
    });
  }

  // Validate input length
  if (prompt.length > 4000) {
    logError('API', 'Prompt too long', { length: prompt.length, maxLength: 4000 });
    return res.status(400).send({
      ok: false,
      message: "Prompt too long. Maximum 4000 characters allowed.",
    });
  }

  // Set up response headers for streaming
  res.setHeader("Content-Type", "text/plain");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  // Prepare messages for OpenRouter
  const messages = [
    {
      role: "system",
      content: "ONLY USE HTML, CSS AND JAVASCRIPT. If you want to use ICON make sure to import the library first. Try to create the best UI possible by using only HTML, CSS and JAVASCRIPT. Also, try to elaborate as much as you can, to create something unique. ALWAYS GIVE THE RESPONSE INTO A SINGLE HTML FILE"
    },
    ...(previousPrompt
      ? [
          {
            role: "user",
            content: previousPrompt,
          },
        ]
      : []),
    ...(html
      ? [
          {
            role: "assistant",
            content: `The current code is: ${html}.`,
          },
        ]
      : []),
    {
      role: "user",
      content: prompt,
    },
  ];

  // Use provided model or fallback to default
  const selectedModel = model || "openai/gpt-4o-mini";
  
  log('API', 'Preparing OpenRouter request', {
    model: selectedModel,
    messageCount: messages.length,
    totalTokens: messages.reduce((sum, msg) => sum + msg.content.length, 0)
  });
  
  const payload = {
    model: selectedModel,
    messages,
    stream: true,
    max_tokens: 12000,
  };

  let completeResponse = "";
  let retryCount = 0;
  const maxRetries = OPENROUTER_KEYS.length;
  let tokenCount = 0;

  while (retryCount < maxRetries) {
    try {
      const apiKey = getNextApiKey();
      
      log('API', `Attempt ${retryCount + 1}/${maxRetries} with OpenRouter`, {
        model: selectedModel,
        keyIndex: (currentKeyIndex - 1 + OPENROUTER_KEYS.length) % OPENROUTER_KEYS.length
      });
      
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "HTTP-Referer": req.headers.origin || "http://localhost:3000",
          "X-Title": "AI Builder",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        if (response.status === 429 && retryCount < maxRetries - 1) {
          log('API', `Rate limited, retrying with next key (attempt ${retryCount + 1})`);
          retryCount++;
          continue;
        }
        
        const errorData = await response.json().catch(() => ({}));
        const errorMessage = errorData.error?.message || `HTTP ${response.status}: ${response.statusText}`;
        
        // If model not found, try with default model
        if (response.status === 400 && errorMessage.includes('model') && model !== "openai/gpt-4o-mini") {
          log('API', `Model ${model} not available, falling back to default`);
          payload.model = "openai/gpt-4o-mini";
          retryCount++;
          continue;
        }
        
        logError('API', 'OpenRouter request failed', {
          status: response.status,
          statusText: response.statusText,
          error: errorMessage,
          attempt: retryCount + 1
        });
        
        throw new Error(errorMessage);
      }

      log('API', 'OpenRouter streaming started', { model: selectedModel });

      // Handle streaming response
      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          log('API', 'Streaming completed', { 
            totalTokens: tokenCount,
            responseLength: completeResponse.length,
            duration: Date.now() - startTime
          });
          break;
        }

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            
            if (data === '[DONE]') {
              log('API', 'Stream ended with [DONE] marker');
              res.end();
              return;
            }

            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              
              if (content) {
                res.write(content);
                completeResponse += content;
                tokenCount++;

                // Break when HTML is complete
                if (completeResponse.includes("</html>")) {
                  log('API', 'HTML completion detected, ending stream');
                  res.end();
                  return;
                }
              }
            } catch (parseError) {
              // Ignore parse errors for incomplete chunks
              continue;
            }
          }
        }
      }

      // End the response stream
      res.end();
      return;

    } catch (error) {
      logError('API', 'Error in AI request', {
        error: error.message,
        stack: error.stack,
        attempt: retryCount + 1,
        maxRetries
      });
      
      if (retryCount < maxRetries - 1) {
        retryCount++;
        continue;
      }

      // If we haven't sent a response yet, send an error
      if (!res.headersSent) {
        res.status(500).send({
          ok: false,
          message: error.message || "An error occurred while processing your request.",
        });
      } else {
        // Otherwise end the stream
        res.end();
      }
      return;
    }
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

app.listen(PORT, () => {
  log('Server', `Server started on port ${PORT}`);
  log('Server', `OpenRouter API keys configured: ${OPENROUTER_KEYS.length}`);
  log('Server', `Environment: ${process.env.NODE_ENV || 'development'}`);
});
