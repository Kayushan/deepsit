export const defaultHTML = `<!DOCTYPE html>
<html>
  <head>
    <title>My app</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta charset="utf-8">
    <style>
      body {
        display: flex;
        justify-content: center;
        align-items: center;
        height: 100dvh;
        font-family: "Arial", sans-serif;
        text-align: center;
      }
      .arrow {
        position: absolute;
        bottom: 32px;
        left: 0px;
        width: 100px;
        transform: rotate(30deg);
      }
      h1 {
        font-size: 50px;
      }
      h1 span {
        color: #acacac;
        font-size: 32px;
      }
      @media screen and (max-width: 640px) {
        .arrow {
          top: 12px;
          left: 56px;
          transform: rotate(180deg);
        }
      }
    </style>
  </head>
  <body>
    <h1>
      <span>I'm ready to work,</span><br />
      Ask me anything.
    </h1>
    <img src="/arrow.svg" class="arrow" />
    <script></script>
  </body>
</html>
`;

export const defaultCSS = `/* Default CSS file */
body {
  margin: 0;
  padding: 0;
  font-family: Arial, sans-serif;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
}`;

export const defaultJS = `// Default JavaScript file
console.log('Hello, World!');

// Your JavaScript code here
function init() {
  // Initialize your application
}

// Call init when DOM is loaded
document.addEventListener('DOMContentLoaded', init);`;

// File type configurations
export const FILE_TYPES = {
  '.html': {
    language: 'html',
    icon: '🌐',
    defaultContent: defaultHTML
  },
  '.css': {
    language: 'css',
    icon: '🎨',
    defaultContent: defaultCSS
  },
  '.js': {
    language: 'javascript',
    icon: '⚡',
    defaultContent: defaultJS
  },
  '.json': {
    language: 'json',
    icon: '📄',
    defaultContent: '{\n  "name": "project",\n  "version": "1.0.0"\n}'
  },
  '.md': {
    language: 'markdown',
    icon: '📝',
    defaultContent: '# Project Documentation\n\nWrite your documentation here.'
  },
  '.txt': {
    language: 'plaintext',
    icon: '📄',
    defaultContent: 'Text file content goes here.'
  }
} as const;

export const getFileType = (filename: string) => {
  const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
  return FILE_TYPES[ext as keyof typeof FILE_TYPES] || {
    language: 'plaintext',
    icon: '📄',
    defaultContent: ''
  };
};

// AI Model configurations
export const AI_MODELS = {
  'openai/gpt-4o-mini': {
    name: 'GPT-4o Mini',
    provider: 'OpenAI',
    description: 'Fast and efficient model for coding tasks',
    pricing: {
      input: 0.15,
      output: 0.60,
      unit: 'per 1M tokens'
    },
    maxTokens: 16384,
    capabilities: ['coding', 'reasoning', 'fast']
  },
  'openai/gpt-4o': {
    name: 'GPT-4o',
    provider: 'OpenAI',
    description: 'Most capable model for complex tasks',
    pricing: {
      input: 2.50,
      output: 10.00,
      unit: 'per 1M tokens'
    },
    maxTokens: 128000,
    capabilities: ['coding', 'reasoning', 'vision', 'advanced']
  },
  'anthropic/claude-3-sonnet': {
    name: 'Claude 3 Sonnet',
    provider: 'Anthropic',
    description: 'Balanced performance and cost',
    pricing: {
      input: 3.00,
      output: 15.00,
      unit: 'per 1M tokens'
    },
    maxTokens: 200000,
    capabilities: ['coding', 'reasoning', 'analysis']
  },
  'anthropic/claude-3-haiku': {
    name: 'Claude 3 Haiku',
    provider: 'Anthropic',
    description: 'Fast and cost-effective',
    pricing: {
      input: 0.25,
      output: 1.25,
      unit: 'per 1M tokens'
    },
    maxTokens: 200000,
    capabilities: ['coding', 'fast', 'efficient']
  },
  'mistral/mistral-7b-instruct': {
    name: 'Mistral 7B',
    provider: 'Mistral AI',
    description: 'Open source model with good performance',
    pricing: {
      input: 0.14,
      output: 0.42,
      unit: 'per 1M tokens'
    },
    maxTokens: 32768,
    capabilities: ['coding', 'open-source', 'fast']
  },
  'meta/llama-3-70b-instruct': {
    name: 'Llama 3 70B',
    provider: 'Meta',
    description: 'Large open source model',
    pricing: {
      input: 0.59,
      output: 0.79,
      unit: 'per 1M tokens'
    },
    maxTokens: 8192,
    capabilities: ['coding', 'open-source', 'large']
  },
  'google/gemini-pro': {
    name: 'Gemini Pro',
    provider: 'Google',
    description: 'Google\'s advanced model',
    pricing: {
      input: 0.50,
      output: 1.50,
      unit: 'per 1M tokens'
    },
    maxTokens: 32768,
    capabilities: ['coding', 'reasoning', 'multimodal']
  }
} as const;

export const DEFAULT_MODEL = 'openai/gpt-4o-mini';

export const getModelInfo = (modelId: string) => {
  return AI_MODELS[modelId as keyof typeof AI_MODELS] || AI_MODELS[DEFAULT_MODEL];
};
