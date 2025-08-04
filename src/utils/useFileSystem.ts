import { useState, useEffect, useCallback } from 'react';
import { useLocalStorage } from 'react-use';
import { FileSystem, FileNode, FileOperationEvent } from './types';
import { getFileType } from './consts';
import logger from './logger';

const STORAGE_KEY = 'ai_builder_filesystem';

// Generate unique ID
const generateId = () => Math.random().toString(36).substr(2, 9);

// Initialize default file system
const createDefaultFileSystem = (): FileSystem => {
  logger.info('Files', 'Creating default file system');
  
  const indexHtmlId = generateId();
  const stylesId = generateId();
  const scriptId = generateId();
  
  const defaultSystem: FileSystem = {
    files: {
      [indexHtmlId]: {
        id: indexHtmlId,
        name: 'index.html',
        type: 'file' as const,
        content: getFileType('index.html').defaultContent,
      },
      [stylesId]: {
        id: stylesId,
        name: 'styles.css',
        type: 'file' as const,
        content: getFileType('styles.css').defaultContent,
      },
      [scriptId]: {
        id: scriptId,
        name: 'script.js',
        type: 'file' as const,
        content: getFileType('script.js').defaultContent,
      },
    },
    activeFile: indexHtmlId,
    rootFiles: [indexHtmlId, stylesId, scriptId],
  };
  
  logger.info('Files', 'Default file system created', {
    fileCount: Object.keys(defaultSystem.files).length,
    activeFile: indexHtmlId
  });
  
  return defaultSystem;
};

export const useFileSystem = () => {
  logger.functionEntry('Files', 'useFileSystem');
  
  const [fileSystem, setFileSystem] = useLocalStorage<FileSystem>(
    STORAGE_KEY,
    createDefaultFileSystem()
  );

  const [activeFile, setActiveFile] = useState(fileSystem?.activeFile || '');
  const [files, setFiles] = useState<Record<string, FileNode>>(fileSystem?.files || {});
  const [rootFiles, setRootFiles] = useState<string[]>(fileSystem?.rootFiles || []);

  // Sync state with localStorage
  useEffect(() => {
    if (fileSystem) {
      logger.stateChange('Files', 'activeFile', activeFile, fileSystem.activeFile);
      logger.stateChange('Files', 'files', Object.keys(files).length, Object.keys(fileSystem.files).length);
      logger.stateChange('Files', 'rootFiles', rootFiles.length, fileSystem.rootFiles.length);
      
      setActiveFile(fileSystem.activeFile);
      setFiles(fileSystem.files);
      setRootFiles(fileSystem.rootFiles);
    }
  }, [fileSystem]);

  // Update localStorage when state changes
  useEffect(() => {
    const newFileSystem: FileSystem = {
      files,
      activeFile,
      rootFiles,
    };
    
    logger.debug('Files', 'Updating localStorage', {
      fileCount: Object.keys(files).length,
      activeFile,
      rootFileCount: rootFiles.length
    });
    
    setFileSystem(newFileSystem);
  }, [files, activeFile, rootFiles, setFileSystem]);

  // File operations
  const createFile = useCallback((name: string, parentId?: string) => {
    logger.userAction('Files', 'createFile', { name, parentId });
    
    const fileType = getFileType(name);
    const newFile: FileNode = {
      id: generateId(),
      name,
      type: 'file',
      content: fileType.defaultContent,
      parentId,
    };

    logger.info('Files', 'File created', {
      id: newFile.id,
      name: newFile.name,
      type: fileType.language,
      parentId
    });

    setFiles(prev => ({
      ...prev,
      [newFile.id]: newFile,
    }));

    if (!parentId) {
      setRootFiles(prev => [...prev, newFile.id]);
    } else {
      // Update parent folder's children
      setFiles(prev => ({
        ...prev,
        [parentId]: {
          ...prev[parentId],
          children: [...(prev[parentId]?.children || []), newFile],
        },
      }));
    }

    return newFile.id;
  }, []);

  const createFolder = useCallback((name: string, parentId?: string) => {
    logger.userAction('Files', 'createFolder', { name, parentId });
    
    const newFolder: FileNode = {
      id: generateId(),
      name,
      type: 'folder',
      children: [],
      parentId,
    };

    logger.info('Files', 'Folder created', {
      id: newFolder.id,
      name: newFolder.name,
      parentId
    });

    setFiles(prev => ({
      ...prev,
      [newFolder.id]: newFolder,
    }));

    if (!parentId) {
      setRootFiles(prev => [...prev, newFolder.id]);
    } else {
      // Update parent folder's children
      setFiles(prev => ({
        ...prev,
        [parentId]: {
          ...prev[parentId],
          children: [...(prev[parentId].children || []), newFolder],
        },
      }));
    }

    return newFolder.id;
  }, []);

  const renameFile = useCallback((fileId: string, newName: string) => {
    logger.userAction('Files', 'renameFile', { fileId, newName });
    
    const oldFile = files[fileId];
    if (!oldFile) {
      logger.error('Files', 'File not found for rename', { fileId, newName });
      return;
    }

    logger.info('Files', 'File renamed', {
      fileId,
      oldName: oldFile.name,
      newName
    });

    setFiles(prev => ({
      ...prev,
      [fileId]: {
        ...prev[fileId],
        name: newName,
      },
    }));
  }, [files]);

  const deleteFile = useCallback((fileId: string) => {
    logger.userAction('Files', 'deleteFile', { fileId });
    
    const file = files[fileId];
    if (!file) {
      logger.error('Files', 'File not found for deletion', { fileId });
      return;
    }

    logger.info('Files', 'File deleted', {
      fileId,
      fileName: file.name,
      fileType: file.type,
      parentId: file.parentId
    });

    // Remove from parent's children if it has a parent
    if (file.parentId && typeof file.parentId === 'string') {
      setFiles(prev => ({
        ...prev,
        [file.parentId]: {
          ...prev[file.parentId],
          children: prev[file.parentId]?.children?.filter((child: FileNode) => child.id !== fileId) || [],
        },
      }));
    } else {
      // Remove from root files
      setRootFiles(prev => prev.filter(id => id !== fileId));
    }

    // Remove the file itself
    setFiles(prev => {
      const newFiles = { ...prev };
      delete newFiles[fileId];
      return newFiles;
    });

    // If this was the active file, switch to another file
    if (activeFile === fileId) {
      const remainingFiles = Object.keys(files).filter(id => id !== fileId);
      if (remainingFiles.length > 0) {
        const newActiveFile = remainingFiles[0];
        logger.info('Files', 'Active file switched after deletion', {
          oldActiveFile: fileId,
          newActiveFile
        });
        setActiveFile(newActiveFile);
      }
    }
  }, [files, activeFile]);

  const updateFileContent = useCallback((fileId: string, content: string) => {
    const file = files[fileId];
    if (!file) {
      logger.error('Files', 'File not found for content update', { fileId });
      return;
    }

    logger.debug('Files', 'File content updated', {
      fileId,
      fileName: file.name,
      contentLength: content.length,
      hasChanges: file.content !== content
    });

    setFiles(prev => ({
      ...prev,
      [fileId]: {
        ...prev[fileId],
        content,
      },
    }));
  }, [files]);

  const setActiveFileById = useCallback((fileId: string) => {
    if (files[fileId]) {
      logger.userAction('Files', 'setActiveFile', { fileId, fileName: files[fileId].name });
      setActiveFile(fileId);
    } else {
      logger.error('Files', 'File not found for activation', { fileId });
    }
  }, [files]);

  const getActiveFile = useCallback(() => {
    const file = files[activeFile];
    logger.debug('Files', 'Getting active file', {
      activeFileId: activeFile,
      fileFound: !!file,
      fileName: file?.name
    });
    return file;
  }, [files, activeFile]);

  const getActiveFileContent = useCallback(() => {
    const content = files[activeFile]?.content || '';
    logger.debug('Files', 'Getting active file content', {
      activeFileId: activeFile,
      contentLength: content.length
    });
    return content;
  }, [files, activeFile]);

  const getActiveFileLanguage = useCallback(() => {
    const file = files[activeFile];
    if (!file) {
      logger.warn('Files', 'No active file for language detection');
      return 'plaintext';
    }
    const language = getFileType(file.name).language;
    logger.debug('Files', 'Getting active file language', {
      fileName: file.name,
      language
    });
    return language;
  }, [files, activeFile]);

  // Get all files as a flat array
  const getAllFiles = useCallback(() => {
    const allFiles = Object.values(files).filter(file => file.type === 'file');
    logger.debug('Files', 'Getting all files', { count: allFiles.length });
    return allFiles;
  }, [files]);

  // Get files by type
  const getFilesByType = useCallback((fileType: string) => {
    const filteredFiles = Object.values(files).filter(file => 
      file.type === 'file' && file.name.endsWith(fileType)
    );
    logger.debug('Files', 'Getting files by type', { fileType, count: filteredFiles.length });
    return filteredFiles;
  }, [files]);

  logger.functionExit('Files', 'useFileSystem');

  return {
    // State
    files,
    activeFile,
    rootFiles,
    
    // File operations
    createFile,
    createFolder,
    renameFile,
    deleteFile,
    updateFileContent,
    setActiveFileById,
    
    // Getters
    getActiveFile,
    getActiveFileContent,
    getActiveFileLanguage,
    getAllFiles,
    getFilesByType,
  };
}; 