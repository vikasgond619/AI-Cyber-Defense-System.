import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, Image, Video, Loader2, X, AlertCircle, Film } from 'lucide-react';
import { analyzeMedia } from '../../services/api';
import { formatBytes } from '../../utils/helpers';
import toast from 'react-hot-toast';

export default function MediaAnalyzer({ onResult }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const onDrop = useCallback((acceptedFiles, rejectedFiles) => {
    setError('');
    if (rejectedFiles.length > 0) {
      setError(rejectedFiles[0].errors[0]?.message || 'File rejected');
      return;
    }
    const f = acceptedFiles[0];
    if (!f) return;
    setFile(f);
    if (f.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target.result);
      reader.readAsDataURL(f);
    } else {
      setPreview(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
      'video/*': ['.mp4', '.webm', '.mov'],
    },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
  });

  const handleAnalyze = async () => {
    if (!file) return;
    setError('');
    setLoading(true);
    setProgress(0);
    try {
      const result = await analyzeMedia(file, setProgress);
      onResult(result);
      toast.success('Media analysis complete');
    } catch (err) {
      setError(err.message);
      toast.error('Analysis failed');
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };

  const clear = () => {
    setFile(null);
    setPreview(null);
    setError('');
    setProgress(0);
  };

  return (
    <div className="space-y-4">
      {!file ? (
        <div
          {...getRootProps()}
          className={`
            relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer
            transition-all duration-200
            ${isDragActive
              ? 'border-cyber-accent bg-cyber-accent/5'
              : 'border-cyber-border hover:border-cyber-accent/50 hover:bg-cyber-surface/50'
            }
          `}
        >
          <input {...getInputProps()} />
          <div className="flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-cyber-surface border border-cyber-border flex items-center justify-center">
              <Upload className={`w-6 h-6 ${isDragActive ? 'text-cyber-accent' : 'text-cyber-muted'}`} />
            </div>
            <div>
              <p className="text-sm font-medium text-cyber-text">
                {isDragActive ? 'Drop file here' : 'Drag & drop or click to upload'}
              </p>
              <p className="text-xs text-cyber-muted mt-1">
                JPG, PNG, GIF, WebP, MP4, WebM, MOV — max 50MB
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="border border-cyber-border rounded-xl overflow-hidden">
          {/* Preview */}
          <div className="relative bg-cyber-surface">
            {preview ? (
              <img src={preview} alt="Preview" className="w-full h-40 object-cover" />
            ) : (
              <div className="h-40 flex items-center justify-center">
                <div className="text-center">
                  <Film className="w-10 h-10 text-cyber-muted mx-auto mb-2" />
                  <p className="text-xs text-cyber-muted font-mono">Video file</p>
                </div>
              </div>
            )}
            <button
              onClick={clear}
              className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 hover:bg-black/80 text-white transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* File info */}
          <div className="px-4 py-3 flex items-center gap-3 border-t border-cyber-border">
            {file.type.startsWith('image/') ? (
              <Image className="w-4 h-4 text-cyber-accent flex-shrink-0" />
            ) : (
              <Video className="w-4 h-4 text-cyber-accent flex-shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white font-medium truncate">{file.name}</p>
              <p className="font-mono text-xs text-cyber-muted">{formatBytes(file.size)} · {file.type}</p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Progress bar */}
      {loading && progress > 0 && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-mono text-cyber-muted">
            <span>Uploading...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 bg-cyber-border rounded-full overflow-hidden">
            <div
              className="h-full bg-cyber-accent rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <button
        onClick={handleAnalyze}
        disabled={!file || loading}
        className="cyber-btn w-full py-3 rounded-xl font-mono text-sm font-semibold flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="loading-dots">Detecting deepfakes<span>.</span><span>.</span><span>.</span></span>
          </>
        ) : (
          <>
            <Film className="w-4 h-4" />
            Analyze for Deepfakes
          </>
        )}
      </button>
    </div>
  );
}
