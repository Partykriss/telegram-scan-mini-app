import { useState, useEffect, useRef } from 'react';
import { Scanner } from 'scanic';
import { DEFAULT_SCANIC_PRESET, SCANIC_PRESETS } from './scanicConfig';
import './App.css';

function App() {
  const [pages, setPages] = useState([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [fatalError, setFatalError] = useState(null);
  const [presetKey, setPresetKey] = useState(DEFAULT_SCANIC_PRESET);
  const [scanOptions, setScanOptions] = useState(SCANIC_PRESETS[DEFAULT_SCANIC_PRESET]);
  const [showTuning, setShowTuning] = useState(() => {
    const saved = localStorage.getItem('scanic.showTuning');
    return saved ? saved === '1' : true;
  });
  const scannerRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  // Use your new Cloudflare Tunnel URL here
  const BACKEND_URL = import.meta.env.VITE_API_URL + "/upload";

  useEffect(() => {
    const handleError = (event) => {
      const message = event?.message || (event?.error && event.error.message) || 'Unknown error';
      console.error("Window error:", event);
      setFatalError(`Error: ${message}`);
    };
    const handleRejection = (event) => {
      const message = event?.reason?.message || String(event?.reason || 'Unknown rejection');
      console.error("Unhandled rejection:", event);
      setFatalError(`Unhandled rejection: ${message}`);
    };
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    // Initialize scanner
    const initScanner = async () => {
      try {
        const s = new Scanner();
        await s.initialize();
        scannerRef.current = s;
        console.log("Scanner is ready");
      } catch (err) {
        console.error("Failed to init scanner:", err);
      }
    };
    initScanner();

    // Telegram WebApp initialization
    if (window.Telegram?.WebApp) {
      try {
        window.Telegram.WebApp.ready();
        window.Telegram.WebApp.expand();
      } catch (err) {
        console.error("Telegram WebApp init error:", err);
      }
    }

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleRejection);
    };
  }, []);

  useEffect(() => {
    setScanOptions(SCANIC_PRESETS[presetKey] || SCANIC_PRESETS[DEFAULT_SCANIC_PRESET]);
  }, [presetKey]);

  useEffect(() => {
    localStorage.setItem('scanic.showTuning', showTuning ? '1' : '0');
  }, [showTuning]);

  const handleAddPage = () => {
    setShowTuning(false);
    openCamera();
  };


  const updateOption = (key, value) => {
    setScanOptions(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const processImageDataUrl = async (dataUrl) => {
    const img = new Image();
    img.src = dataUrl;

    img.onload = async () => {
      if (scannerRef.current) {
        try {
          const result = await scannerRef.current.scan(img, scanOptions);

          if (result.success) {
            setPages(prev => [...prev, result.output]);
          } else {
            console.warn("Document not detected, using original photo");
            setPages(prev => [...prev, dataUrl]);
          }
        } catch (e) {
          console.error("Scan error:", e);
          setPages(prev => [...prev, dataUrl]);
        }
      } else {
        setPages(prev => [...prev, dataUrl]);
      }
    };
  };

  const handleCapture = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        processImageDataUrl(reader.result);
      }
      event.target.value = '';
    };
    reader.readAsDataURL(file);
  };

  const openCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      fileInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      streamRef.current = stream;
      setCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      }, 100);
    } catch (err) {
      console.error('Camera error:', err);
      fileInputRef.current?.click();
    }
  };

  const takePhoto = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    canvas.getContext('2d').drawImage(videoRef.current, 0, 0);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    closeCamera();
    processImageDataUrl(dataUrl);
  };

  const closeCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    setCameraOpen(false);
  };

  const generatePDF = async () => {
    const tg = window.Telegram?.WebApp;
    const userId = tg?.initDataUnsafe?.user?.id || "12345678"; // Fallback for browser testing

    if (pages.length === 0) return;
    setIsUploading(true);

    const formData = new FormData();
    formData.append('user_id', userId);

    try {
      // Convert all base64 pages to files for multipart upload
      for (let i = 0; i < pages.length; i++) {
        const response = await fetch(pages[i]);
        const blob = await response.blob();
        formData.append('files', blob, `scan_${i}.jpg`);
      }

      const response = await fetch(BACKEND_URL, {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        try {
          tg?.showAlert?.("Success! Check your Telegram chat for the PDF.");
        } catch {
          alert("Success! Check your Telegram chat for the PDF.");
        }
        setPages([]); // Clear pages after successful send
      } else {
        const responseText = await response.text().catch(() => '');
        console.error("Upload failed:", {
          status: response.status,
          statusText: response.statusText,
          url: response.url,
          body: responseText
        });
        throw new Error(`Failed to upload: ${response.status} ${response.statusText}`);
      }
    } catch (error) {
      console.error("PDF Error:", error);
      const errorMsg = `Error sending to server: (${BACKEND_URL}). Is Cloudflare Tunnel running? Details: ${error.message}`;
      try {
        tg?.showAlert?.(errorMsg);
      } catch {
        alert(errorMsg);
      }
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="app-container">
      <header>
        <h1>Smart Scaner</h1>
      </header>

      <main className="preview-container">
        {pages.length === 0 ? (
          <div className="placeholder" />
        ) : (
          <div className="pages-grid">
            {pages.map((p, i) => (
              <div key={i} className="page-wrapper">
                <img src={p} className="page-preview" alt={`Page ${i+1}`} />
                <span className="badge">{i + 1}</span>
              </div>
            ))}
          </div>
        )}
      </main>

      {showTuning && (
        <div className="config-toggle-bar">
          <button
            type="button"
            className="config-toggle"
            onClick={() => setShowTuning(false)}
            disabled={isUploading}
          >
            Hide configs
          </button>
        </div>
      )}

      <div className={`tuning-wrapper ${showTuning ? 'is-open' : 'is-closed'}`}>
        <div className="tuning-handle" aria-hidden="true" />
        <div className="preset-bar">
          <label htmlFor="preset-select" className="preset-label">Scan preset</label>
          <select
            id="preset-select"
            className="preset-select"
            value={presetKey}
            onChange={(e) => setPresetKey(e.target.value)}
            disabled={isUploading}
          >
            <option value="balanced">Balanced</option>
            <option value="lowLight">Low light</option>
            <option value="lowContrast">Low contrast</option>
          </select>
        </div>

        <div className="tuning-panel">
          <div className="tuning-row">
            <span className="tuning-label">maxProcessingDimension</span>
            <input
              type="range"
              min="600"
              max="1600"
              step="50"
              value={scanOptions.maxProcessingDimension}
              onChange={(e) => updateOption('maxProcessingDimension', Number(e.target.value))}
              disabled={isUploading}
            />
            <span className="tuning-value">{scanOptions.maxProcessingDimension}px</span>
          </div>

          <div className="tuning-row">
            <span className="tuning-label">lowThreshold</span>
            <input
              type="range"
              min="0"
              max="255"
              step="1"
              value={scanOptions.lowThreshold}
              onChange={(e) => updateOption('lowThreshold', Number(e.target.value))}
              disabled={isUploading}
            />
            <span className="tuning-value">{scanOptions.lowThreshold}</span>
          </div>

          <div className="tuning-row">
            <span className="tuning-label">highThreshold</span>
            <input
              type="range"
              min="0"
              max="255"
              step="1"
              value={scanOptions.highThreshold}
              onChange={(e) => updateOption('highThreshold', Number(e.target.value))}
              disabled={isUploading}
            />
            <span className="tuning-value">{scanOptions.highThreshold}</span>
          </div>

          <div className="tuning-row">
            <span className="tuning-label">dilationKernelSize</span>
            <input
              type="range"
              min="1"
              max="9"
              step="2"
              value={scanOptions.dilationKernelSize}
              onChange={(e) => updateOption('dilationKernelSize', Number(e.target.value))}
              disabled={isUploading}
            />
            <span className="tuning-value">{scanOptions.dilationKernelSize}</span>
          </div>

          <div className="tuning-row">
            <span className="tuning-label">dilationIterations</span>
            <input
              type="range"
              min="0"
              max="5"
              step="1"
              value={scanOptions.dilationIterations}
              onChange={(e) => updateOption('dilationIterations', Number(e.target.value))}
              disabled={isUploading}
            />
            <span className="tuning-value">{scanOptions.dilationIterations}</span>
          </div>

          <div className="tuning-row">
            <span className="tuning-label">minArea</span>
            <input
              type="range"
              min="500"
              max="20000"
              step="250"
              value={scanOptions.minArea}
              onChange={(e) => updateOption('minArea', Number(e.target.value))}
              disabled={isUploading}
            />
            <span className="tuning-value">{scanOptions.minArea}</span>
          </div>

          <div className="tuning-row">
            <span className="tuning-label">epsilon</span>
            <input
              type="range"
              min="0"
              max="0.1"
              step="0.005"
              value={scanOptions.epsilon ?? 0}
              onChange={(e) => updateOption('epsilon', Number(e.target.value))}
              disabled={isUploading}
            />
            <span className="tuning-value">{(scanOptions.epsilon ?? 0).toFixed(3)}</span>
          </div>

          <label className="tuning-toggle">
            <input
              type="checkbox"
              checked={Boolean(scanOptions.debug)}
              onChange={(e) => updateOption('debug', e.target.checked)}
              disabled={isUploading}
            />
            debug overlays
          </label>
        </div>
        <div className="tuning-actions">
          <button
            type="button"
            className="tuning-collapse"
            onClick={() => setShowTuning(false)}
            disabled={isUploading}
          >
            Hide settings
          </button>
        </div>
      </div>

      {!showTuning && (
        <div className="show-settings-bar">
          <button
            type="button"
            className="show-settings"
            onClick={() => setShowTuning(true)}
            disabled={isUploading}
          >
            Show configs
          </button>
        </div>
      )}

      <footer className="controls">
        <button className="btn-scan" onClick={handleAddPage} disabled={isUploading}>
          Add Page
        </button>

        <input
          id="file-input"
          type="file"
          accept="image/*"
          onChange={handleCapture}
          ref={fileInputRef}
          className="file-input"
        />

        {pages.length > 0 && (
          <button className="btn-pdf" onClick={generatePDF} disabled={isUploading}>
            {isUploading ? "Sending..." : `Build PDF (${pages.length})`}
          </button>
        )}
      </footer>

      {cameraOpen && (
        <div className="camera-modal">
          <div className="camera-card">
            <video ref={videoRef} className="camera-preview" playsInline />
            <div className="camera-actions">
              <button className="btn-capture" onClick={takePhoto}>Capture</button>
              <button className="btn-close" onClick={closeCamera}>Close</button>
            </div>
          </div>
        </div>
      )}

      {fatalError && (
        <div className="camera-error">
          {fatalError}
        </div>
      )}
    </div>
  );
}

export default App;
