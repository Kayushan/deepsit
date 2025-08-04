import { useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import classNames from "classnames";
import { editor } from "monaco-editor";
import { useMount, useUnmount, useEvent, useLocalStorage } from "react-use";
import { toast } from "react-toastify";

import Header from "./header/header";
import { defaultHTML } from "../utils/consts";
import Tabs from "./tabs/tabs";
import Preview from "./preview/preview";
import FileTree from "./file-tree/file-tree";
import AIChat from "./ai-chat/ai-chat";
import { useFileSystem } from "../utils/useFileSystem";
import logger from "../utils/logger";

function App() {
  logger.functionEntry('App', 'App');

  const [htmlStorage, , removeHtmlStorage] = useLocalStorage("html_content");

  const preview = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const resizer = useRef<HTMLDivElement>(null);
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  const [isResizing, setIsResizing] = useState(false);
  const [error, setError] = useState(false);
  const [isAiWorking, setisAiWorking] = useState(false);
  const [showFileTree, setShowFileTree] = useState(true);
  const [showAIChat, setShowAIChat] = useState(true);

  // File system management
  const {
    files,
    activeFile,
    rootFiles,
    createFile,
    createFolder,
    renameFile,
    deleteFile,
    updateFileContent,
    setActiveFileById,
    getActiveFile,
    getActiveFileContent,
    getActiveFileLanguage,
  } = useFileSystem();

  /**
   * Resets the layout based on screen size
   * - For desktop: Sets editor to 1/3 width and preview to 2/3
   * - For mobile: Removes inline styles to let CSS handle it
   */
  const resetLayout = () => {
    logger.functionEntry('App', 'resetLayout');
    
    if (!editor.current || !preview.current) {
      logger.warn('App', 'Editor or preview ref not available for layout reset');
      return;
    }

    // lg breakpoint is 1024px based on useBreakpoint definition and Tailwind defaults
    if (window.innerWidth >= 1024) {
      // Set initial 1/3 - 2/3 sizes for large screens, accounting for resizer width
      const resizerWidth = resizer.current?.offsetWidth ?? 8; // w-2 = 0.5rem = 8px
      const availableWidth = window.innerWidth - resizerWidth;
      const initialEditorWidth = availableWidth / 3; // Editor takes 1/3 of space
      const initialPreviewWidth = availableWidth - initialEditorWidth; // Preview takes 2/3
      
      logger.info('App', 'Setting desktop layout', {
        editorWidth: initialEditorWidth,
        previewWidth: initialPreviewWidth,
        windowWidth: window.innerWidth
      });
      
      editor.current.style.width = `${initialEditorWidth}px`;
      preview.current.style.width = `${initialPreviewWidth}px`;
    } else {
      // Remove inline styles for smaller screens, let CSS flex-col handle it
      logger.info('App', 'Setting mobile layout - removing inline styles');
      editor.current.style.width = "";
      preview.current.style.width = "";
    }
    
    logger.functionExit('App', 'resetLayout');
  };

  /**
   * Handles resizing when the user drags the resizer
   * Ensures minimum widths are maintained for both panels
   */
  const handleResize = (e: MouseEvent) => {
    if (!editor.current || !preview.current || !resizer.current) {
      logger.warn('App', 'Required refs not available for resize');
      return;
    }

    const resizerWidth = resizer.current.offsetWidth;
    const minWidth = 100; // Minimum width for editor/preview
    const maxWidth = window.innerWidth - resizerWidth - minWidth;

    const editorWidth = e.clientX;
    const clampedEditorWidth = Math.max(
      minWidth,
      Math.min(editorWidth, maxWidth)
    );
    const calculatedPreviewWidth =
      window.innerWidth - clampedEditorWidth - resizerWidth;

    logger.debug('App', 'Resizing panels', {
      editorWidth: clampedEditorWidth,
      previewWidth: calculatedPreviewWidth,
      mouseX: e.clientX
    });

    editor.current.style.width = `${clampedEditorWidth}px`;
    preview.current.style.width = `${calculatedPreviewWidth}px`;
  };

  const handleMouseDown = () => {
    logger.userAction('App', 'resizeStart');
    setIsResizing(true);
    document.addEventListener("mousemove", handleResize);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const handleMouseUp = () => {
    logger.userAction('App', 'resizeEnd');
    setIsResizing(false);
    document.removeEventListener("mousemove", handleResize);
    document.removeEventListener("mouseup", handleMouseUp);
  };

  // Prevent accidental navigation away when AI is working or content has changed
  useEvent("beforeunload", (e) => {
    if (isAiWorking) {
      logger.warn('App', 'Preventing navigation - AI is working');
      e.preventDefault();
      return "";
    }
  });

  // Initialize component on mount
  useMount(() => {
    logger.info('App', 'Component mounted');
    
    // Restore content from storage if available
    if (htmlStorage) {
      logger.info('App', 'Restoring HTML content from storage');
      removeHtmlStorage();
      toast.warn("Previous HTML content restored from local storage.");
    }

    // Set initial layout based on window size
    resetLayout();

    // Attach event listeners
    if (!resizer.current) {
      logger.error('App', 'Resizer ref not available for event listener');
      return;
    }
    resizer.current.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("resize", resetLayout);
    
    logger.info('App', 'Event listeners attached');
  });

  // Clean up event listeners on unmount
  useUnmount(() => {
    logger.info('App', 'Component unmounting - cleaning up event listeners');
    document.removeEventListener("mousemove", handleResize);
    document.removeEventListener("mouseup", handleMouseUp);
    if (resizer.current) {
      resizer.current.removeEventListener("mousedown", handleMouseDown);
    }
    window.removeEventListener("resize", resetLayout);
  });

  // Handle file operations
  const handleFileSelect = (fileId: string) => {
    logger.userAction('App', 'fileSelect', { fileId });
    setActiveFileById(fileId);
  };

  const handleFileClose = (fileId: string) => {
    const file = files[fileId];
    if (!file) {
      logger.error('App', 'File not found for close operation', { fileId });
      return;
    }

    logger.userAction('App', 'fileClose', { fileId, fileName: file.name });
    
    if (confirm(`Are you sure you want to close "${file.name}"?`)) {
      deleteFile(fileId);
    }
  };

  const handleCreateFile = (name: string, parentId?: string) => {
    logger.userAction('App', 'createFile', { name, parentId });
    createFile(name, parentId);
    toast.success(`Created file: ${name}`);
  };

  const handleCreateFolder = (name: string, parentId?: string) => {
    logger.userAction('App', 'createFolder', { name, parentId });
    createFolder(name, parentId);
    toast.success(`Created folder: ${name}`);
  };

  const handleRenameFile = (fileId: string, newName: string) => {
    logger.userAction('App', 'renameFile', { fileId, newName });
    renameFile(fileId, newName);
    toast.success(`Renamed to: ${newName}`);
  };

  const handleDeleteFile = (fileId: string) => {
    const file = files[fileId];
    if (!file) {
      logger.error('App', 'File not found for deletion', { fileId });
      return;
    }

    logger.userAction('App', 'deleteFile', { fileId, fileName: file.name });
    deleteFile(fileId);
    toast.success(`Deleted: ${file.name}`);
  };

  // Get current file content for AI
  const getCurrentFileContent = () => {
    const activeFileNode = getActiveFile();
    if (!activeFileNode || activeFileNode.type !== 'file') {
      logger.warn('App', 'No active file or active file is not a file type');
      return '';
    }
    return activeFileNode.content || '';
  };

  // Get HTML content for preview (combine HTML, CSS, JS)
  const getPreviewContent = () => {
    logger.functionEntry('App', 'getPreviewContent');
    
    const htmlFiles = Object.values(files).filter(file => 
      file.type === 'file' && file.name.endsWith('.html')
    );
    
    if (htmlFiles.length === 0) {
      logger.info('App', 'No HTML files found, using default HTML');
      return defaultHTML;
    }
    
    const htmlFile = htmlFiles[0];
    let htmlContent = htmlFile.content || '';
    
    // Inject CSS
    const cssFiles = Object.values(files).filter(file => 
      file.type === 'file' && file.name.endsWith('.css')
    );
    
    if (cssFiles.length > 0) {
      const cssContent = cssFiles.map(file => file.content).join('\n');
      htmlContent = htmlContent.replace('</head>', `<style>${cssContent}</style>\n</head>`);
      logger.debug('App', 'CSS files injected', { cssFileCount: cssFiles.length });
    }
    
    // Inject JavaScript
    const jsFiles = Object.values(files).filter(file => 
      file.type === 'file' && file.name.endsWith('.js')
    );
    
    if (jsFiles.length > 0) {
      const jsContent = jsFiles.map(file => file.content).join('\n');
      htmlContent = htmlContent.replace('</body>', `<script>${jsContent}</script>\n</body>`);
      logger.debug('App', 'JavaScript files injected', { jsFileCount: jsFiles.length });
    }
    
    logger.functionExit('App', 'getPreviewContent', { contentLength: htmlContent.length });
    return htmlContent;
  };

  const handleToggleFileTree = () => {
    logger.userAction('App', 'toggleFileTree', { showFileTree: !showFileTree });
    setShowFileTree(!showFileTree);
  };

  const handleToggleAIChat = () => {
    logger.userAction('App', 'toggleAIChat', { showAIChat: !showAIChat });
    setShowAIChat(!showAIChat);
  };

  const handleReset = () => {
    if (isAiWorking) {
      logger.warn('App', 'Reset blocked - AI is working');
      toast.warn("Please wait for the AI to finish working.");
      return;
    }
    
    if (window.confirm("You're about to reset the editor. Are you sure?")) {
      logger.userAction('App', 'reset', { reason: 'user_confirmed' });
      // Reset to default file system
      window.location.reload();
    }
  };

  const handleEditorChange = (value: string | undefined) => {
    const newValue = value ?? "";
    logger.debug('App', 'Editor content changed', { 
      contentLength: newValue.length,
      activeFile,
      hasChanges: getActiveFileContent() !== newValue
    });
    updateFileContent(activeFile, newValue);
    setError(false);
  };

  const handleEditorMount = (editor: editor.IStandaloneCodeEditor | null) => {
    logger.info('App', 'Editor mounted', { editorAvailable: !!editor });
    editorRef.current = editor;
  };

  const handleEditorValidate = (markers: any[]) => {
    if (markers?.length > 0) {
      logger.warn('App', 'Editor validation errors', { errorCount: markers.length });
      setError(true);
    }
  };

  logger.functionExit('App', 'App');

  return (
    <div className="h-screen bg-gray-950 font-sans overflow-hidden">
      <Header onReset={handleReset}>
        <div className="flex items-center space-x-2">
          <button
            onClick={handleToggleFileTree}
            className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-md text-sm font-medium"
          >
            {showFileTree ? 'Hide' : 'Show'} Files
          </button>
          <button
            onClick={handleToggleAIChat}
            className="px-3 py-1.5 bg-pink-600 hover:bg-pink-700 text-white rounded-md text-sm font-medium"
          >
            {showAIChat ? 'Hide' : 'Show'} AI Chat
          </button>
        </div>
      </Header>
      <main className="flex w-full h-[calc(100vh-54px)]">
        {/* File Tree Sidebar */}
        {showFileTree && (
          <FileTree
            files={files}
            rootFiles={rootFiles}
            activeFile={activeFile}
            onFileSelect={handleFileSelect}
            onCreateFile={handleCreateFile}
            onCreateFolder={handleCreateFolder}
            onRenameFile={handleRenameFile}
            onDeleteFile={handleDeleteFile}
          />
        )}
        
        {/* Editor Section */}
        <div className="flex-1 flex flex-col">
          <div
            ref={editor}
            className="w-full h-full relative"
            onClick={(e) => {
              if (isAiWorking) {
                e.preventDefault();
                e.stopPropagation();
                logger.warn('App', 'Editor interaction blocked - AI is working');
                toast.warn("Please wait for the AI to finish working.");
              }
            }}
          >
            <Tabs
              files={files}
              activeFile={activeFile}
              onFileSelect={handleFileSelect}
              onFileClose={handleFileClose}
            />
            <Editor
              language={getActiveFileLanguage()}
              theme="vs-dark"
              className={classNames(
                "h-[calc(100%-41px)]",
                {
                  "pointer-events-none": isAiWorking,
                }
              )}
              value={getActiveFileContent()}
              onValidate={handleEditorValidate}
              onChange={handleEditorChange}
              onMount={handleEditorMount}
            />
          </div>
        </div>
        
        {/* Resizer */}
        <div
          ref={resizer}
          className="bg-gray-700 hover:bg-blue-500 w-2 cursor-col-resize h-full max-lg:hidden"
        />
        
        {/* Preview */}
        <Preview
          html={getPreviewContent()}
          isResizing={isResizing}
          isAiWorking={isAiWorking}
          ref={preview}
        />

        {/* AI Chat Sidebar */}
        {showAIChat && (
          <AIChat
            activeFileId={activeFile}
            activeFileName={getActiveFile()?.name}
            fileContent={getCurrentFileContent()}
            onContentUpdate={(content) => updateFileContent(activeFile, content)}
            isWorking={isAiWorking}
            setIsWorking={setisAiWorking}
          />
        )}
      </main>
    </div>
  );
}

export default App;
