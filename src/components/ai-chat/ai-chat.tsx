import { useState, useRef, useEffect } from 'react';
import { 
  RiSparkling2Fill, 
  RiSendPlaneFill, 
  RiCloseLine,
  RiDeleteBin6Line,
  RiSettings3Line,
  RiInformationLine
} from 'react-icons/ri';
import { MdExpandMore, MdExpandLess } from 'react-icons/md';
import classNames from 'classnames';
import { toast } from 'react-toastify';
import ReactMarkdown from 'react-markdown';

import { useChat } from '../../utils/useChat';
import { AI_MODELS, getModelInfo } from '../../utils/consts';
import { ChatMessage } from '../../utils/types';
import logger from '../../utils/logger';
import SuccessSound from '../assets/success.mp3';

interface AIChatProps {
  activeFileId?: string;
  activeFileName?: string;
  fileContent?: string;
  onContentUpdate?: (content: string) => void;
  isWorking: boolean;
  setIsWorking: (working: boolean) => void;
}

const AIChat: React.FC<AIChatProps> = ({
  activeFileId,
  activeFileName,
  fileContent,
  onContentUpdate,
  isWorking,
  setIsWorking,
}) => {
  logger.functionEntry('AIChat', 'AIChat', { 
    activeFileId, 
    activeFileName, 
    hasFileContent: !!fileContent,
    isWorking 
  });

  const [prompt, setPrompt] = useState('');
  const [showModelSelector, setShowModelSelector] = useState(false);
  const [showConversationHistory, setShowConversationHistory] = useState(true);
  const [showPricing, setShowPricing] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const audio = new Audio(SuccessSound);
  audio.volume = 0.5;

  const {
    selectedModel,
    setSelectedModel,
    isStreaming,
    setIsStreaming,
    addMessage,
    addStreamingMessage,
    clearConversation,
    getConversationHistory,
    getCurrentConversation,
  } = useChat(activeFileId);

  const conversation = getCurrentConversation();
  const messages = getConversationHistory();

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    logger.debug('AIChat', 'Auto-scrolling to bottom', { messageCount: messages.length });
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (isWorking || !prompt.trim()) {
      logger.warn('AIChat', 'Cannot send message', { isWorking, hasPrompt: !!prompt.trim() });
      return;
    }

    const userMessage = prompt.trim();
    logger.userAction('AIChat', 'sendMessage', { 
      messageLength: userMessage.length,
      model: selectedModel,
      fileName: activeFileName 
    });

    setPrompt('');
    setIsWorking(true);
    setIsStreaming(true);

    // Add user message to conversation
    addMessage(userMessage, 'user', selectedModel, activeFileName);

    let completeResponse = '';
    let lastRenderTime = 0;
    let tokenCount = 0;

    try {
      logger.apiRequest('AIChat', 'POST', '/api/ask-ai', {
        model: selectedModel,
        fileName: activeFileName,
        promptLength: userMessage.length,
        hasFileContent: !!fileContent
      });

      const request = await fetch("/api/ask-ai", {
        method: "POST",
        body: JSON.stringify({
          prompt: userMessage,
          model: selectedModel,
          fileName: activeFileName,
          ...(fileContent ? { html: fileContent } : {}),
        }),
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!request.ok) {
        const res = await request.json();
        logger.apiError('AIChat', 'POST', '/api/ask-ai', res);
        toast.error(res.message);
        setIsWorking(false);
        setIsStreaming(false);
        return;
      }

      logger.apiResponse('AIChat', 'POST', '/api/ask-ai', 200, { streaming: true });

      if (request.body) {
        const reader = request.body.getReader();
        const decoder = new TextDecoder("utf-8");

        const read = async () => {
          const { done, value } = await reader.read();
          if (done) {
            logger.info('AIChat', 'Streaming completed', { 
              totalTokens: tokenCount,
              responseLength: completeResponse.length 
            });
            toast.success("AI responded successfully");
            setIsWorking(false);
            setIsStreaming(false);
            audio.play();

            // Update file content if it's an HTML file
            if (completeResponse.includes("</html>") && onContentUpdate) {
              const finalDoc = completeResponse.match(
                /<!DOCTYPE html>[\s\S]*<\/html>/
              )?.[0];
              if (finalDoc) {
                logger.info('AIChat', 'Updating file content with HTML response');
                onContentUpdate(finalDoc);
              }
            }

            return;
          }

          const chunk = decoder.decode(value, { stream: true });
          completeResponse += chunk;
          tokenCount++;

          // Throttle the updates to avoid too many re-renders
          const now = Date.now();
          if (now - lastRenderTime > 100) {
            addStreamingMessage(chunk);
            lastRenderTime = now;
          }
        };

        read();
      }
    } catch (error: any) {
      logger.error('AIChat', 'Error in handleSendMessage', error);
      setIsWorking(false);
      setIsStreaming(false);
      toast.error(error.message);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      logger.userAction('AIChat', 'keyDown', { key: 'Enter', shiftKey: false });
      handleSendMessage();
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const getModelDisplayName = (modelId: string) => {
    const model = getModelInfo(modelId);
    return model.name;
  };

  const getModelPricing = (modelId: string) => {
    const model = getModelInfo(modelId);
    return model.pricing;
  };

  const handleModelSelect = (modelId: string) => {
    logger.userAction('AIChat', 'modelSelect', { 
      from: selectedModel, 
      to: modelId 
    });
    setSelectedModel(modelId);
    setShowModelSelector(false);
  };

  const handleClearConversation = () => {
    logger.userAction('AIChat', 'clearConversation', { 
      conversationId: conversation?.id,
      messageCount: messages.length 
    });
    clearConversation();
  };

  const handleTogglePricing = () => {
    logger.userAction('AIChat', 'togglePricing', { showPricing: !showPricing });
    setShowPricing(!showPricing);
  };

  const handleToggleModelSelector = () => {
    logger.userAction('AIChat', 'toggleModelSelector', { showModelSelector: !showModelSelector });
    setShowModelSelector(!showModelSelector);
  };

  logger.functionExit('AIChat', 'AIChat');

  return (
    <div className="w-80 bg-gray-900 border-l border-gray-800 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-gray-300 flex items-center">
            <RiSparkling2Fill className="mr-2 text-pink-500" />
            AI Assistant
          </h3>
          <div className="flex items-center space-x-1">
            <button
              onClick={handleTogglePricing}
              className="p-1 hover:bg-gray-800 rounded text-gray-400 hover:text-white"
              title="Pricing Info"
            >
              <RiInformationLine size={16} />
            </button>
            <button
              onClick={handleClearConversation}
              className="p-1 hover:bg-gray-800 rounded text-gray-400 hover:text-white"
              title="Clear Chat"
            >
              <RiDeleteBin6Line size={16} />
            </button>
          </div>
        </div>

        {/* Model Selector */}
        <div className="relative">
          <button
            onClick={handleToggleModelSelector}
            className="w-full flex items-center justify-between p-2 bg-gray-800 rounded text-sm text-gray-300 hover:bg-gray-700"
          >
            <div className="flex items-center">
              <span className="mr-2">🤖</span>
              <span>{getModelDisplayName(selectedModel)}</span>
            </div>
            {showModelSelector ? <MdExpandLess size={16} /> : <MdExpandMore size={16} />}
          </button>

          {showModelSelector && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-gray-800 border border-gray-700 rounded shadow-lg z-50 max-h-60 overflow-y-auto">
              {Object.entries(AI_MODELS).map(([modelId, model]) => (
                <button
                  key={modelId}
                  onClick={() => handleModelSelect(modelId)}
                  className={`w-full p-3 text-left hover:bg-gray-700 border-b border-gray-700 last:border-b-0 ${
                    selectedModel === modelId ? 'bg-blue-600 text-white' : 'text-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">{model.name}</div>
                      <div className="text-xs text-gray-400">{model.description}</div>
                    </div>
                    <div className="text-xs text-gray-400">
                      ${model.pricing.input}/${model.pricing.unit}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Pricing Info */}
        {showPricing && (
          <div className="mt-3 p-3 bg-gray-800 rounded text-xs text-gray-300">
            <div className="font-medium mb-2">Current Model Pricing:</div>
            <div className="space-y-1">
              <div>Input: ${getModelPricing(selectedModel).input}/{getModelPricing(selectedModel).unit}</div>
              <div>Output: ${getModelPricing(selectedModel).output}/{getModelPricing(selectedModel).unit}</div>
            </div>
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {showConversationHistory && messages.length > 0 ? (
          messages.map((message: ChatMessage) => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] p-3 rounded-lg ${
                  message.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-800 text-gray-300'
                }`}
              >
                <div className="text-xs text-gray-400 mb-1">
                  {message.role === 'assistant' && (
                    <span className="mr-2">🤖 {getModelDisplayName(message.model || selectedModel)}</span>
                  )}
                  {formatTimestamp(message.timestamp)}
                </div>
                <div className="text-sm">
                  {message.role === 'assistant' ? (
                    <ReactMarkdown
                      components={{
                        code: ({ children }) => (
                          <code className="bg-gray-700 px-1 py-0.5 rounded text-xs">
                            {children}
                          </code>
                        ),
                        pre: ({ children }) => (
                          <pre className="bg-gray-700 p-2 rounded text-xs overflow-x-auto">
                            {children}
                          </pre>
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  ) : (
                    message.content
                  )}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="text-center text-gray-500 text-sm py-8">
            <RiSparkling2Fill className="mx-auto mb-2 text-2xl text-gray-600" />
            <p>Start a conversation with AI</p>
            <p className="text-xs mt-1">Ask questions about your code or request changes</p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-gray-800">
        <div className="relative">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask AI anything..."
            disabled={isWorking}
            className="w-full p-3 pr-12 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white placeholder-gray-400 resize-none focus:outline-none focus:border-blue-500 disabled:opacity-50"
            rows={3}
          />
          <button
            onClick={handleSendMessage}
            disabled={isWorking || !prompt.trim()}
            className="absolute bottom-2 right-2 p-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            {isWorking ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <RiSendPlaneFill size={16} />
            )}
          </button>
        </div>
        
        {isStreaming && (
          <div className="mt-2 text-xs text-gray-400 flex items-center">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse mr-2" />
            AI is responding...
          </div>
        )}
      </div>
    </div>
  );
};

export default AIChat; 