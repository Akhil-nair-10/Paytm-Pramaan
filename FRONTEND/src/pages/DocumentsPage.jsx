import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  FileText,
  RotateCw,
  Trash2,
  Upload,
  UploadCloud,
} from "lucide-react";
import api from "../services/api";
import Shell from "../components/layout/Shell";
import {
  date,
  formatDocumentType,
  formatFileSize,
} from "../utils/formatters";

const DOCUMENT_TYPE_OPTIONS = [
  "earnings_statement",
  "bank_statement",
  "expense_record",
  "other",
];

const PLATFORM_OPTIONS = ["Rapido", "Swiggy", "Zomato", "Uber", "Other"];

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState(null);
  const [documentType, setDocumentType] = useState("earnings_statement");
  const [platform, setPlatform] = useState("Rapido");
  const [isUploading, setIsUploading] = useState(false);

  const loadDocuments = () => {
    return api
      .get("/documents")
      .then((response) => {
        setDocuments(response.data.data.documents);
      })
      .catch(() => {
        toast.error("Could not load documents");
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  // Poll for updates while any document is still being processed.
  useEffect(() => {
    const hasPending = documents.some(
      (doc) =>
        doc.processingStatus === "uploaded" ||
        doc.processingStatus === "processing",
    );

    if (!hasPending) {
      return undefined;
    }

    const timer = setInterval(() => {
      loadDocuments();
    }, 3000);

    return () => clearInterval(timer);
  }, [documents]);

  const handleUpload = async (event) => {
    event.preventDefault();

    if (!selectedFile) {
      toast.error("Choose a file");
      return;
    }

    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("documentType", documentType);
      formData.append("platform", platform);

      await api.post("/documents/upload", formData);
      toast.success("Document uploaded for processing");
      setSelectedFile(null);
      event.target.reset();
      loadDocuments();
    } catch (error) {
      toast.error(error.response?.data?.message || "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRetry = async (documentId) => {
    try {
      await api.post(`/documents/${documentId}/retry`);
      toast.success("Processing restarted");
      loadDocuments();
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Could not restart processing",
      );
    }
  };

  const handleDelete = async (documentId) => {
    try {
      await api.delete(`/documents/${documentId}`);
      toast.success("Document deleted");
      loadDocuments();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete document");
    }
  };

  return (
    <Shell
      title="My Documents"
      subtitle="Upload earnings, bank and expense records for private extraction"
    >
      <section className="panel upload">
        <div className="panel__header">
          <div>
            <h2>Upload supporting records</h2>
            <p className="panel__subtitle">
              Supported formats: PDF, JPG or PNG up to 10 MB. Files remain
              private to your account.
            </p>
          </div>
        </div>

        <form className="upload-form" onSubmit={handleUpload}>
          <label className="upload-dropzone">
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={(event) =>
                setSelectedFile(event.target.files[0] || null)
              }
            />
            <span className="upload-dropzone__icon">
              <UploadCloud size={20} />
            </span>
            <span className="upload-dropzone__text">
              <strong>
                {selectedFile
                  ? selectedFile.name
                  : "Choose a statement or receipt"}
              </strong>
              <small>
                {selectedFile
                  ? formatFileSize(selectedFile.size)
                  : "PDF, JPG, JPEG or PNG (max 10 MB)"}
              </small>
            </span>
          </label>

          <div className="upload-controls">
            <label className="field">
              <span>Document type</span>
              <select
                value={documentType}
                onChange={(event) => setDocumentType(event.target.value)}
              >
                {DOCUMENT_TYPE_OPTIONS.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {formatDocumentType(typeOption)}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Platform</span>
              <select
                value={platform}
                onChange={(event) => setPlatform(event.target.value)}
              >
                {PLATFORM_OPTIONS.map((platformOption) => (
                  <option key={platformOption} value={platformOption}>
                    {platformOption}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="submit"
              className="primary upload-controls__submit"
              disabled={isUploading}
            >
              <Upload size={16} />
              <span>{isUploading ? "Uploading…" : "Upload document"}</span>
            </button>
          </div>
        </form>
      </section>

      <section className="panel list">
        <div className="panel__header">
          <div>
            <h2>Your documents</h2>
            <p className="panel__subtitle">
              Track extraction progress and manage uploaded files
            </p>
          </div>
          <span className="count-pill">{documents.length} files</span>
        </div>

        {isLoading ? (
          <p className="empty">Loading your documents…</p>
        ) : documents.length > 0 ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Type</th>
                  <th>Platform</th>
                  <th>Uploaded</th>
                  <th>Status</th>
                  <th className="align-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc._id}>
                    <td>
                      <div className="file-cell">
                        <span className="file-cell__icon">
                          <FileText size={16} />
                        </span>
                        <div>
                          <span className="file-cell__name">
                            {doc.originalFileName}
                          </span>
                          {doc.processingError && (
                            <div className="doc-subnote doc-subnote--error">
                              {doc.processingError}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>{formatDocumentType(doc.documentType)}</td>
                    <td>
                      <span className="platform-badge">
                        {doc.platform || "Other"}
                      </span>
                    </td>
                    <td className="muted-text">{date(doc.uploadDate)}</td>
                    <td>
                      <span className={`status ${doc.processingStatus}`}>
                        {doc.processingStatus.replace("_", " ")}
                      </span>
                    </td>
                    <td className="align-right">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Retry processing"
                          aria-label={`Retry processing ${doc.originalFileName}`}
                          onClick={() => handleRetry(doc._id)}
                        >
                          <RotateCw size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          title="Delete document"
                          aria-label={`Delete ${doc.originalFileName}`}
                          onClick={() => handleDelete(doc._id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">No documents uploaded yet.</p>
        )}
      </section>
    </Shell>
  );
}
