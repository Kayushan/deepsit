// Types for the application

export interface OpenRouterMessage {
  role: "user" | "system" | "assistant";
  content: string;
}

export interface OpenRouterRequest {
  messages: OpenRouterMessage[];
  model: string;
  stream?: boolean;
  max_tokens?: number;
}

export interface OpenRouterResponse {
  choices: Array<{
    delta: {
      content?: string;
    };
  }>;
}

export interface AIRequestPayload {
  prompt: string;
  html?: string;
  previousPrompt?: string;
  model?: string;
  fileName?: string;
}

// File Management Types
export interface FileNode {
  id: string;
  name: string;
  type: 'file' | 'folder';
  content?: string;
  children?: FileNode[];
  parentId?: string;
}

export interface FileSystem {
  files: Record<string, FileNode>;
  activeFile: string;
  rootFiles: string[]; // IDs of root-level files/folders
}

export type FileOperation = 'create' | 'rename' | 'delete' | 'move';

export interface FileOperationEvent {
  type: FileOperation;
  fileId: string;
  newName?: string;
  newParentId?: string;
  content?: string;
}

// AI Chat Types
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  model?: string;
  fileName?: string;
}

export interface Conversation {
  id: string;
  fileId?: string;
  messages: ChatMessage[];
  model: string;
  createdAt: number;
  updatedAt: number;
}

export interface AIModel {
  id: string;
  name: string;
  provider: string;
  description: string;
  pricing: {
    input: number;
    output: number;
    unit: string;
  };
  maxTokens: number;
  capabilities: string[];
}

export interface ChatState {
  conversations: Record<string, Conversation>;
  activeConversationId: string;
  selectedModel: string;
  isStreaming: boolean;
}
