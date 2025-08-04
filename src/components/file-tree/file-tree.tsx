import { useState } from 'react';
import { 
  MdAdd, 
  MdDelete, 
  MdEdit, 
  MdExpandMore, 
  MdExpandLess,
  MdFolder,
  MdInsertDriveFile
} from 'react-icons/md';
import { toast } from 'react-toastify';
import { FileNode } from '../../utils/types';
import { getFileType } from '../../utils/consts';
import logger from '../../utils/logger';

interface FileTreeProps {
  files: Record<string, FileNode>;
  rootFiles: string[];
  activeFile: string;
  onFileSelect: (fileId: string) => void;
  onCreateFile: (name: string, parentId?: string) => void;
  onCreateFolder: (name: string, parentId?: string) => void;
  onRenameFile: (fileId: string, newName: string) => void;
  onDeleteFile: (fileId: string) => void;
}

interface FileTreeItemProps {
  file: FileNode;
  level: number;
  isActive: boolean;
  onSelect: () => void;
  onRename: () => void;
  onDelete: () => void;
  onCreateFile: (parentId: string) => void;
  onCreateFolder: (parentId: string) => void;
  children?: React.ReactNode;
}

const FileTreeItem: React.FC<FileTreeItemProps> = ({
  file,
  level,
  isActive,
  onSelect,
  onRename,
  onDelete,
  onCreateFile,
  onCreateFolder,
  children
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(file.name);
  const [showContextMenu, setShowContextMenu] = useState(false);

  const fileType = file.type === 'file' ? getFileType(file.name) : null;
  const hasChildren = file.type === 'folder' && file.children && file.children.length > 0;

  const handleRename = () => {
    if (newName.trim() && newName !== file.name) {
      logger.userAction('FileTree', 'rename', { 
        fileId: file.id, 
        oldName: file.name, 
        newName: newName.trim() 
      });
      onRename();
      setIsRenaming(false);
    } else {
      setNewName(file.name);
      setIsRenaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleRename();
    } else if (e.key === 'Escape') {
      setNewName(file.name);
      setIsRenaming(false);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    logger.userAction('FileTree', 'contextMenu', { fileId: file.id, fileName: file.name });
    setShowContextMenu(true);
  };

  const handleClickOutside = () => {
    setShowContextMenu(false);
  };

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    logger.userAction('FileTree', 'toggleExpand', { 
      fileId: file.id, 
      fileName: file.name, 
      expanded: !isExpanded 
    });
    setIsExpanded(!isExpanded);
  };

  const handleSelect = () => {
    logger.userAction('FileTree', 'select', { fileId: file.id, fileName: file.name, isActive });
    onSelect();
  };

  const handleCreateFile = (e: React.MouseEvent) => {
    e.stopPropagation();
    logger.userAction('FileTree', 'createFile', { parentId: file.id, parentName: file.name });
    onCreateFile(file.id);
  };

  const handleCreateFolder = (e: React.MouseEvent) => {
    e.stopPropagation();
    logger.userAction('FileTree', 'createFolder', { parentId: file.id, parentName: file.name });
    onCreateFolder(file.id);
  };

  const handleStartRename = (e: React.MouseEvent) => {
    e.stopPropagation();
    logger.userAction('FileTree', 'startRename', { fileId: file.id, fileName: file.name });
    setIsRenaming(true);
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    logger.userAction('FileTree', 'delete', { fileId: file.id, fileName: file.name });
    onDelete();
  };

  return (
    <div className="relative">
      <div
        className={`flex items-center px-2 py-1 text-sm cursor-pointer hover:bg-gray-800 rounded ${
          isActive ? 'bg-blue-600 text-white' : 'text-gray-300'
        }`}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={handleSelect}
        onContextMenu={handleContextMenu}
      >
        {file.type === 'folder' && (
          <button
            onClick={handleToggleExpand}
            className="mr-1 text-gray-400 hover:text-white"
          >
            {isExpanded ? <MdExpandLess size={16} /> : <MdExpandMore size={16} />}
          </button>
        )}
        
        <span className="mr-2">
          {file.type === 'folder' ? (
            <MdFolder size={16} className="text-yellow-500" />
          ) : (
            <span className="text-lg">{fileType?.icon || '📄'}</span>
          )}
        </span>

        {isRenaming ? (
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleRename}
            className="flex-1 bg-gray-700 text-white px-1 py-0.5 rounded text-sm"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className="flex-1 truncate">{file.name}</span>
        )}

        {!isRenaming && (
          <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {file.type === 'folder' && (
              <>
                <button
                  onClick={handleCreateFile}
                  className="p-1 hover:bg-gray-700 rounded"
                  title="Add file"
                >
                  <MdAdd size={14} />
                </button>
                <button
                  onClick={handleCreateFolder}
                  className="p-1 hover:bg-gray-700 rounded"
                  title="Add folder"
                >
                  <MdFolder size={14} />
                </button>
              </>
            )}
            <button
              onClick={handleStartRename}
              className="p-1 hover:bg-gray-700 rounded"
              title="Rename"
            >
              <MdEdit size={14} />
            </button>
            <button
              onClick={handleDelete}
              className="p-1 hover:bg-gray-700 rounded text-red-400"
              title="Delete"
            >
              <MdDelete size={14} />
            </button>
          </div>
        )}
      </div>

      {showContextMenu && (
        <div
          className="absolute z-50 bg-gray-800 border border-gray-600 rounded shadow-lg py-1 min-w-[150px]"
          style={{ top: '100%', left: '0' }}
        >
          <button
            onClick={() => {
              setIsRenaming(true);
              setShowContextMenu(false);
            }}
            className="w-full px-3 py-1 text-left text-sm hover:bg-gray-700 flex items-center"
          >
            <MdEdit size={14} className="mr-2" />
            Rename
          </button>
          {file.type === 'folder' && (
            <>
              <button
                onClick={() => {
                  onCreateFile(file.id);
                  setShowContextMenu(false);
                }}
                className="w-full px-3 py-1 text-left text-sm hover:bg-gray-700 flex items-center"
              >
                <MdAdd size={14} className="mr-2" />
                New File
              </button>
              <button
                onClick={() => {
                  onCreateFolder(file.id);
                  setShowContextMenu(false);
                }}
                className="w-full px-3 py-1 text-left text-sm hover:bg-gray-700 flex items-center"
              >
                <MdFolder size={14} className="mr-2" />
                New Folder
              </button>
            </>
          )}
          <button
            onClick={() => {
              onDelete();
              setShowContextMenu(false);
            }}
            className="w-full px-3 py-1 text-left text-sm hover:bg-gray-700 text-red-400 flex items-center"
          >
            <MdDelete size={14} className="mr-2" />
            Delete
          </button>
        </div>
      )}

      {file.type === 'folder' && isExpanded && children}
    </div>
  );
};

const FileTree: React.FC<FileTreeProps> = ({
  files,
  rootFiles,
  activeFile,
  onFileSelect,
  onCreateFile,
  onCreateFolder,
  onRenameFile,
  onDeleteFile,
}) => {
  logger.functionEntry('FileTree', 'FileTree', { 
    fileCount: Object.keys(files).length,
    rootFileCount: rootFiles.length,
    activeFile 
  });

  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newFileType, setNewFileType] = useState('.html');

  const renderFileTree = (fileIds: string[], level: number = 0): React.ReactNode => {
    return fileIds.map((fileId) => {
      const file = files[fileId];
      if (!file) {
        logger.warn('FileTree', 'File not found in render', { fileId });
        return null;
      }

      return (
        <FileTreeItem
          key={file.id}
          file={file}
          level={level}
          isActive={activeFile === file.id}
          onSelect={() => onFileSelect(file.id)}
          onRename={() => onRenameFile(file.id, newFileName)}
          onDelete={() => {
            if (confirm(`Are you sure you want to delete "${file.name}"?`)) {
              onDeleteFile(file.id);
            }
          }}
          onCreateFile={(parentId) => {
            const name = prompt('Enter file name:');
            if (name) {
              onCreateFile(name, parentId);
            }
          }}
          onCreateFolder={(parentId) => {
            const name = prompt('Enter folder name:');
            if (name) {
              onCreateFolder(name, parentId);
            }
          }}
        >
          {file.children && renderFileTree(file.children.map(child => child.id), level + 1)}
        </FileTreeItem>
      );
    });
  };

  const handleCreateFile = () => {
    if (newFileName.trim()) {
      const fullName = newFileName.endsWith(newFileType) ? newFileName : `${newFileName}${newFileType}`;
      logger.userAction('FileTree', 'createFileFromModal', { 
        fileName: fullName, 
        fileType: newFileType 
      });
      onCreateFile(fullName);
      setNewFileName('');
      setShowNewFileModal(false);
    }
  };

  const handleShowNewFileModal = () => {
    logger.userAction('FileTree', 'showNewFileModal');
    setShowNewFileModal(true);
  };

  const handleCreateRootFolder = () => {
    const name = prompt('Enter folder name:');
    if (name) {
      logger.userAction('FileTree', 'createRootFolder', { folderName: name });
      onCreateFolder(name);
    }
  };

  logger.functionExit('FileTree', 'FileTree');

  return (
    <div className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col h-full">
      <div className="p-3 border-b border-gray-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-gray-300">Files</h3>
          <div className="flex space-x-1">
            <button
              onClick={handleShowNewFileModal}
              className="p-1 hover:bg-gray-800 rounded text-gray-400 hover:text-white"
              title="New File"
            >
              <MdAdd size={16} />
            </button>
            <button
              onClick={handleCreateRootFolder}
              className="p-1 hover:bg-gray-800 rounded text-gray-400 hover:text-white"
              title="New Folder"
            >
              <MdFolder size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="py-2">
          {renderFileTree(rootFiles)}
        </div>
      </div>

      {/* New File Modal */}
      {showNewFileModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-gray-800 rounded-lg p-6 w-80">
            <h3 className="text-lg font-semibold text-white mb-4">Create New File</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  File Name
                </label>
                <input
                  type="text"
                  value={newFileName}
                  onChange={(e) => setNewFileName(e.target.value)}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                  placeholder="Enter file name"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  File Type
                </label>
                <select
                  value={newFileType}
                  onChange={(e) => setNewFileType(e.target.value)}
                  className="w-full bg-gray-700 border border-gray-600 rounded px-3 py-2 text-white"
                >
                  <option value=".html">HTML (.html)</option>
                  <option value=".css">CSS (.css)</option>
                  <option value=".js">JavaScript (.js)</option>
                  <option value=".json">JSON (.json)</option>
                  <option value=".md">Markdown (.md)</option>
                  <option value=".txt">Text (.txt)</option>
                </select>
              </div>
              <div className="flex space-x-3">
                <button
                  onClick={handleCreateFile}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded"
                >
                  Create
                </button>
                <button
                  onClick={() => setShowNewFileModal(false)}
                  className="flex-1 bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FileTree; 