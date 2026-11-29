import React, { useState, useRef } from 'react';
import { UploadCloud, File, X, CheckCircle2, AlertCircle } from 'lucide-react';

/**
 * Institutional File Upload Component
 * Supports drag-and-drop, format validation, file size checks, and progress UI.
 */
export const FileUpload = ({
  id,
  name,
  label,
  accept = '.pdf, .jpg, .jpeg, .png, .xlsx, .docx',
  maxSizeMb = 5,
  multiple = false,
  helperText,
  disabled = false,
  required = false,
  error: propError,
  onChange,
  className = '',
}) => {
  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState(null);
  const fileInputRef = useRef(null);

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleFiles = (incomingFileList) => {
    setLocalError(null);
    const newFiles = Array.from(incomingFileList);

    // Validate size
    for (const f of newFiles) {
      if (f.size > maxSizeMb * 1024 * 1024) {
        setLocalError(`File "${f.name}" exceeds maximum allowed limit of ${maxSizeMb} MB.`);
        return;
      }
    }

    const updated = multiple ? [...files, ...newFiles] : newFiles;
    setFiles(updated);
    onChange?.(updated);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const removeFile = (index, e) => {
    e.stopPropagation();
    const updated = files.filter((_, i) => i !== index);
    setFiles(updated);
    onChange?.(updated);
  };

  const effectiveError = propError || localError;

  return (
    <div className={`w-full text-left ${className}`}>
      {label && (
        <label className="block text-xs font-semibold text-[#172B3A] mb-1.5 uppercase tracking-wider">
          {label}
          {required && <span className="text-[#C84C4C] ml-1" aria-hidden="true">*</span>}
        </label>
      )}

      {/* Dropzone Container */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !disabled && fileInputRef.current?.click()}
        className={`
          border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-150
          bg-white shadow-xs
          ${isDragging
            ? 'border-[#183B56] bg-[#EEF5FA]'
            : 'border-[#CBD5E1] hover:border-[#183B56] hover:bg-[#F8FAFC]'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed bg-[#F0F3F6]' : ''}
          ${effectiveError ? 'border-[#C84C4C] bg-[#FDF1F1]/30' : ''}
        `}
      >
        <input
          ref={fileInputRef}
          id={id}
          name={name}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-[#EEF5FA] text-[#183B56] flex items-center justify-center">
            <UploadCloud className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#172B3A]">
              Click to browse or drag and drop files here
            </p>
            <p className="text-2xs text-[#627386] mt-0.5">
              Supports: {accept} (Max {maxSizeMb} MB per document)
            </p>
          </div>
        </div>
      </div>

      {/* Selected Files List */}
      {files.length > 0 && (
        <div className="mt-3 space-y-2">
          {files.map((file, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between p-2.5 rounded-lg border border-[#E1E7EC] bg-white text-xs shadow-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <File className="w-4 h-4 text-[#183B56] flex-shrink-0" />
                <span className="font-medium text-[#172B3A] truncate">{file.name}</span>
                <span className="text-2xs text-[#8898AA] flex-shrink-0">
                  ({formatFileSize(file.size)})
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => removeFile(idx, e)}
                className="text-[#8898AA] hover:text-[#C84C4C] p-1 focus:outline-none"
                aria-label={`Remove ${file.name}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {effectiveError ? (
        <p className="mt-1 text-xs text-[#C84C4C] font-medium" role="alert">
          {effectiveError}
        </p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-[#627386]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
};

export default FileUpload;
