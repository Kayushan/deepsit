import { useState, useEffect, useCallback } from 'react';
import { useLocalStorage } from 'react-use';
import { ChatState, Conversation, ChatMessage } from './types';
import { AI_MODELS, DEFAULT_MODEL } from './consts';
import logger from './logger';

const STORAGE_KEY = 'ai_builder_chat';

// Generate unique ID
const generateId = () => Math.random().toString(36).substr(2, 9);

// Initialize default chat state
const createDefaultChatState = (): ChatState => {
  const defaultConversationId = generateId();
  
  logger.info('Chat', 'Creating default chat state', { defaultConversationId });
  
  return {
    conversations: {
      [defaultConversationId]: {
        id: defaultConversationId,
        messages: [],
        model: DEFAULT_MODEL,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    },
    activeConversationId: defaultConversationId,
    selectedModel: DEFAULT_MODEL,
    isStreaming: false,
  };
};

export const useChat = (activeFileId?: string) => {
  logger.functionEntry('Chat', 'useChat', { activeFileId });
  
  const [chatState, setChatState] = useLocalStorage<ChatState>(
    STORAGE_KEY,
    createDefaultChatState()
  );

  const [conversations, setConversations] = useState<Record<string, Conversation>>(
    chatState?.conversations || {}
  );
  const [activeConversationId, setActiveConversationId] = useState(
    chatState?.activeConversationId || ''
  );
  const [selectedModel, setSelectedModel] = useState(
    chatState?.selectedModel || DEFAULT_MODEL
  );
  const [isStreaming, setIsStreaming] = useState(false);

  // Sync state with localStorage
  useEffect(() => {
    if (chatState) {
      logger.stateChange('Chat', 'conversations', Object.keys(conversations).length, Object.keys(chatState.conversations).length);
      logger.stateChange('Chat', 'activeConversationId', activeConversationId, chatState.activeConversationId);
      logger.stateChange('Chat', 'selectedModel', selectedModel, chatState.selectedModel);
      
      setConversations(chatState.conversations);
      setActiveConversationId(chatState.activeConversationId);
      setSelectedModel(chatState.selectedModel);
    }
  }, [chatState]);

  // Update localStorage when state changes
  useEffect(() => {
    const newChatState: ChatState = {
      conversations,
      activeConversationId,
      selectedModel,
      isStreaming,
    };
    
    logger.debug('Chat', 'Updating localStorage', {
      conversationCount: Object.keys(conversations).length,
      activeConversationId,
      selectedModel,
      isStreaming
    });
    
    setChatState(newChatState);
  }, [conversations, activeConversationId, selectedModel, isStreaming, setChatState]);

  // Get or create conversation for current file
  const getOrCreateConversation = useCallback((fileId?: string) => {
    logger.functionEntry('Chat', 'getOrCreateConversation', { fileId });
    
    if (!fileId) {
      // Return global conversation
      const globalConversation = conversations[activeConversationId];
      logger.debug('Chat', 'Returning global conversation', { conversationId: activeConversationId });
      return globalConversation;
    }

    // Find existing conversation for this file
    const existingConversation = Object.values(conversations).find(
      conv => conv.fileId === fileId
    );

    if (existingConversation) {
      logger.debug('Chat', 'Found existing conversation for file', { 
        fileId, 
        conversationId: existingConversation.id,
        messageCount: existingConversation.messages.length 
      });
      return existingConversation;
    }

    // Create new conversation for this file
    const newConversationId = generateId();
    const newConversation: Conversation = {
      id: newConversationId,
      fileId,
      messages: [],
      model: selectedModel,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    logger.info('Chat', 'Creating new conversation for file', {
      fileId,
      conversationId: newConversationId,
      model: selectedModel
    });

    setConversations(prev => ({
      ...prev,
      [newConversationId]: newConversation,
    }));

    setActiveConversationId(newConversationId);
    return newConversation;
  }, [conversations, activeConversationId, selectedModel]);

  // Add message to conversation
  const addMessage = useCallback((
    content: string,
    role: 'user' | 'assistant',
    model?: string,
    fileName?: string
  ) => {
    logger.userAction('Chat', 'addMessage', { role, contentLength: content.length, model, fileName });
    
    const conversation = getOrCreateConversation(activeFileId);
    if (!conversation) {
      logger.error('Chat', 'No conversation available for message');
      return;
    }

    const message: ChatMessage = {
      id: generateId(),
      content,
      role,
      timestamp: Date.now(),
      model: model || selectedModel,
      fileName,
    };

    logger.info('Chat', 'Message added to conversation', {
      messageId: message.id,
      conversationId: conversation.id,
      role,
      contentLength: content.length,
      model: message.model
    });

    const updatedConversation: Conversation = {
      ...conversation,
      messages: [...conversation.messages, message],
      updatedAt: Date.now(),
    };

    setConversations(prev => ({
      ...prev,
      [conversation.id]: updatedConversation,
    }));
  }, [activeFileId, selectedModel, getOrCreateConversation]);

  // Add streaming message (for real-time updates)
  const addStreamingMessage = useCallback((content: string) => {
    logger.debug('Chat', 'Adding streaming message', { contentLength: content.length });
    
    const conversation = getOrCreateConversation(activeFileId);
    if (!conversation) {
      logger.error('Chat', 'No conversation available for streaming message');
      return;
    }

    const lastMessage = conversation.messages[conversation.messages.length - 1];
    
    if (lastMessage && lastMessage.role === 'assistant') {
      // Update existing assistant message
      const updatedMessage: ChatMessage = {
        ...lastMessage,
        content: lastMessage.content + content,
      };

      logger.debug('Chat', 'Updating existing assistant message', {
        messageId: lastMessage.id,
        newContentLength: updatedMessage.content.length
      });

      const updatedConversation: Conversation = {
        ...conversation,
        messages: [
          ...conversation.messages.slice(0, -1),
          updatedMessage,
        ],
        updatedAt: Date.now(),
      };

      setConversations(prev => ({
        ...prev,
        [conversation.id]: updatedConversation,
      }));
    } else {
      // Create new assistant message
      logger.debug('Chat', 'Creating new assistant message for streaming');
      addMessage(content, 'assistant');
    }
  }, [activeFileId, addMessage, getOrCreateConversation]);

  // Clear conversation
  const clearConversation = useCallback((conversationId?: string) => {
    const targetId = conversationId || activeConversationId;
    const conversation = conversations[targetId];
    
    if (!conversation) {
      logger.error('Chat', 'Conversation not found for clearing', { conversationId: targetId });
      return;
    }

    logger.userAction('Chat', 'clearConversation', { 
      conversationId: targetId, 
      messageCount: conversation.messages.length 
    });

    const clearedConversation: Conversation = {
      ...conversation,
      messages: [],
      updatedAt: Date.now(),
    };

    setConversations(prev => ({
      ...prev,
      [targetId]: clearedConversation,
    }));
  }, [conversations, activeConversationId]);

  // Delete conversation
  const deleteConversation = useCallback((conversationId: string) => {
    logger.userAction('Chat', 'deleteConversation', { conversationId });
    
    setConversations(prev => {
      const newConversations = { ...prev };
      delete newConversations[conversationId];
      return newConversations;
    });

    // If this was the active conversation, switch to another
    if (activeConversationId === conversationId) {
      const remainingConversations = Object.keys(conversations).filter(
        id => id !== conversationId
      );
      if (remainingConversations.length > 0) {
        const newActiveConversation = remainingConversations[0];
        logger.info('Chat', 'Switched active conversation after deletion', {
          oldConversationId: conversationId,
          newConversationId: newActiveConversation
        });
        setActiveConversationId(newActiveConversation);
      }
    }
  }, [conversations, activeConversationId]);

  // Switch conversation
  const switchConversation = useCallback((conversationId: string) => {
    if (conversations[conversationId]) {
      logger.userAction('Chat', 'switchConversation', { 
        from: activeConversationId, 
        to: conversationId 
      });
      setActiveConversationId(conversationId);
    } else {
      logger.error('Chat', 'Conversation not found for switching', { conversationId });
    }
  }, [conversations, activeConversationId]);

  // Get current conversation
  const getCurrentConversation = useCallback(() => {
    const conversation = conversations[activeConversationId];
    logger.debug('Chat', 'Getting current conversation', {
      conversationId: activeConversationId,
      found: !!conversation,
      messageCount: conversation?.messages.length || 0
    });
    return conversation;
  }, [conversations, activeConversationId]);

  // Get conversation history for current file
  const getConversationHistory = useCallback(() => {
    const conversation = getOrCreateConversation(activeFileId);
    const messages = conversation?.messages || [];
    logger.debug('Chat', 'Getting conversation history', {
      fileId: activeFileId,
      messageCount: messages.length
    });
    return messages;
  }, [activeFileId, getOrCreateConversation]);

  // Get all conversations
  const getAllConversations = useCallback(() => {
    const allConversations = Object.values(conversations);
    logger.debug('Chat', 'Getting all conversations', { count: allConversations.length });
    return allConversations;
  }, [conversations]);

  // Get conversations by file
  const getConversationsByFile = useCallback((fileId: string) => {
    const fileConversations = Object.values(conversations).filter(conv => conv.fileId === fileId);
    logger.debug('Chat', 'Getting conversations by file', { fileId, count: fileConversations.length });
    return fileConversations;
  }, [conversations]);

  // Enhanced setSelectedModel with logging
  const setSelectedModelWithLogging = useCallback((model: string) => {
    logger.userAction('Chat', 'setSelectedModel', { 
      from: selectedModel, 
      to: model 
    });
    setSelectedModel(model);
  }, [selectedModel]);

  // Enhanced setIsStreaming with logging
  const setIsStreamingWithLogging = useCallback((streaming: boolean) => {
    logger.stateChange('Chat', 'isStreaming', isStreaming, streaming);
    setIsStreaming(streaming);
  }, [isStreaming]);

  logger.functionExit('Chat', 'useChat');

  return {
    // State
    conversations,
    activeConversationId,
    selectedModel,
    isStreaming,
    
    // Actions
    addMessage,
    addStreamingMessage,
    clearConversation,
    deleteConversation,
    switchConversation,
    setSelectedModel: setSelectedModelWithLogging,
    setIsStreaming: setIsStreamingWithLogging,
    
    // Getters
    getCurrentConversation,
    getConversationHistory,
    getAllConversations,
    getConversationsByFile,
    getOrCreateConversation,
  };
}; 