import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Modal } from '../common/Modal.jsx';
import { submissionsApi } from '../../api/submissions.api.js';
import { getApiErrorMessage } from '../../api/client.js';

export function FilePreviewModal({ target, onClose }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!target) return undefined;
    let revoked = false;
    let createdUrl = null;
    setLoading(true);
    setError('');

    submissionsApi
      .fetchFileBlob(target.submissionId, target.version, target.file.storageKey, true)
      .then((blob) => {
        if (revoked) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch((err) => {
        if (!revoked) setError(getApiErrorMessage(err, 'Unable to load preview'));
      })
      .finally(() => {
        if (!revoked) setLoading(false);
      });

    return () => {
      revoked = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
      setBlobUrl(null);
    };
  }, [target]);

  if (!target) return null;

  const isPdf = target.file.mimeType === 'application/pdf';
  const isImage = target.file.mimeType?.startsWith('image/');

  return (
    <Modal isOpen={Boolean(target)} onClose={onClose} title={target.file.originalName} maxWidth="max-w-4xl">
      {loading && <p className="py-10 text-center text-sm text-ink-muted">Loading preview...</p>}
      {error && <p className="py-6 text-center text-sm text-rose-600">{error}</p>}
      {!loading && !error && blobUrl && (
        <div className="space-y-3">
          {isPdf ? (
            <iframe
              src={blobUrl}
              title={target.file.originalName}
              className="w-full h-[70vh] rounded-lg border border-hairline"
            />
          ) : isImage ? (
            <img
              src={blobUrl}
              alt={target.file.originalName}
              className="max-h-[70vh] mx-auto rounded-lg object-contain"
            />
          ) : (
            <p className="text-sm text-ink-muted">
              Inline preview is available for PDF and image files. Use download below for this file type.
            </p>
          )}
          <div className="flex justify-end">
            <a
              href={blobUrl}
              download={target.file.originalName}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download File</span>
            </a>
          </div>
        </div>
      )}
    </Modal>
  );
}
