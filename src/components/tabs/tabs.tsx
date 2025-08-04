import { MdClose } from 'react-icons/md';
import { FileNode } from '../../utils/types';
import { getFileType } from '../../utils/consts';
import logger from '../../utils/logger';

interface TabsProps {
  files: Record<string, FileNode>;
  activeFile: string;
  onFileSelect: (fileId: string) => void;
  onFileClose: (fileId: string) => void;
  children?: React.ReactNode;
}

function Tabs({ files, activeFile, onFileSelect, onFileClose, children }: TabsProps) {
  logger.functionEntry('Tabs', 'Tabs', { 
    fileCount: Object.keys(files).length,
    activeFile 
  });

  // Get all file tabs (only files, not folders)
  const fileTabs = Object.values(files).filter(file => file.type === 'file');
  
  logger.debug('Tabs', 'Rendering tabs', { 
    totalFiles: Object.keys(files).length,
    fileTabs: fileTabs.length,
    activeFile 
  });

  const handleFileSelect = (fileId: string) => {
    logger.userAction('Tabs', 'fileSelect', { fileId, fromActiveFile: activeFile });
    onFileSelect(fileId);
  };

  const handleFileClose = (fileId: string, fileName: string) => {
    logger.userAction('Tabs', 'fileClose', { fileId, fileName });
    onFileClose(fileId);
  };

  logger.functionExit('Tabs', 'Tabs');

  return (
    <div className="border-b border-gray-800 pl-4 lg:pl-7 pr-3 flex items-center justify-between">
      <div className="flex items-center space-x-1 overflow-x-auto">
        {fileTabs.map((file) => {
          const fileType = getFileType(file.name);
          const isActive = activeFile === file.id;

          return (
            <button
              key={file.id}
              className={`flex items-center space-x-2 rounded-md text-sm cursor-pointer transition-all duration-100 font-medium relative py-2.5 px-3 min-w-0 ${
                isActive ? 'text-white bg-gray-800' : 'text-gray-400 hover:text-gray-300 hover:bg-gray-800'
              }`}
              onClick={() => handleFileSelect(file.id)}
            >
              <span className="text-sm">{fileType.icon}</span>
              <span className="truncate max-w-32">{file.name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleFileClose(file.id, file.name);
                }}
                className="ml-1 p-0.5 hover:bg-gray-700 rounded opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MdClose size={14} />
              </button>
              {isActive && (
                <span className="absolute bottom-0 left-0 h-0.5 w-full transition-all duration-100 bg-blue-500" />
              )}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-end gap-3">
        {children}
      </div>
    </div>
  );
}

export default Tabs;
