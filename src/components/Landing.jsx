import Star from './Star.jsx';
import CreamWordmark from './CreamWordmark.jsx';

function FilePreview() {
  return (
    <div className="landing-visual file-illustration" aria-hidden="true">
      <div className="illustration-orbit orbit-one" />
      <div className="illustration-orbit orbit-two" />
      <div className="file-sheet">
        <span className="sheet-fold" />
        <span className="sheet-line" /><span className="sheet-line short" />
        <span className="sheet-extension">.csv</span>
        <span className="sheet-star"><Star /></span>
      </div>
      <span className="file-ready"><span className="status-dot" /> Your file</span>
    </div>
  );
}

export default function Landing({ ready, readOnly, onCreate, onOpen, onDemo, demoLoading }) {
  const canSaveDirectly = window.isSecureContext
    && typeof window.showOpenFilePicker === 'function'
    && typeof window.showSaveFilePicker === 'function';
  return (
    <main id="landingView" className="landing-view" tabIndex={-1}>
      <section className={`landing-hero ${readOnly ? 'landing-read-only' : ''}`} aria-label="Choose how to get started">
        <header className="landing-welcome">
          <h1>Welcome to <CreamWordmark>.</CreamWordmark></h1>
          <p className="landing-description">{readOnly ? 'Open your CSV to explore transactions, analytics and dataset health.' : 'A clear view of your transactions, starting with a CSV. Create a new file or open one you already have.'}</p>
          {readOnly && <p className="landing-read-only-note"><i className="bi bi-laptop" aria-hidden="true" /> Create and edit your file on a computer. This device supports viewing only.</p>}
          {!readOnly && !canSaveDirectly && (
            <aside className="landing-save-note" aria-label="Saving CSV files">
              <i className="bi bi-info-circle" aria-hidden="true" />
              <div>
                <strong>Saving CSV files</strong>
                <p>In Safari on Mac, Firefox, and browsers without direct file access, <strong>Save Changes</strong> shares or downloads an updated CSV. Use that copy next time.</p>
                <p>In desktop Chrome, use <strong>Browse Files</strong> to save directly to the original CSV when cream is open over HTTPS or on localhost.</p>
              </div>
            </aside>
          )}
        </header>
        <div className="landing-actions">
          {!readOnly && <section className="landing-choice landing-new-file" aria-labelledby="newFileTitle">
            <div className="fresh-heading">
              <i className="bi bi-plus-lg" aria-hidden="true" />
              <span className="eyebrow">START FRESH</span>
            </div>
            <div className="landing-visual" aria-hidden="true">
              <div className="ledger-preview">
                <div className="ledger-preview-heading"><i className="bi bi-plus-lg" /></div>
                <div className="ledger-preview-grid" />
              </div>
            </div>
            <div>
              <h2 id="newFileTitle">Create a new file</h2>
              <p>Start with an empty CSV, then add your transactions. We set up the file for you.</p>
            </div>
            <button id="btnCreateNewFile" className="btn btn-outline-secondary landing-create" disabled={!ready} onClick={onCreate}>
              Create New File <i className="bi bi-plus-lg" aria-hidden="true" />
            </button>
            <span className="fresh-note"><i className="bi bi-file-earmark-plus" aria-hidden="true" /> No template or spreadsheet setup needed.</span>
          </section>}
          <section id="dropZone" className="drop-zone landing-choice landing-file-area" aria-labelledby="existingFileTitle">
            <div className="drop-zone-top"><span className="eyebrow">CONTINUE WITH YOUR DATA</span></div>
            <FilePreview />
            <div>
              <h2 id="existingFileTitle">Open an existing file</h2>
              <p>{readOnly ? 'Choose your CSV to view transactions, analytics and dataset health.' : 'Drop your CSV here or browse your computer to pick up where you left off.'}</p>
            </div>
            <button id="btnOpenFile" className="btn btn-primary" disabled={!ready} onClick={onOpen}>
              Browse Files <i className="bi bi-arrow-right" aria-hidden="true" />
            </button>
            <span className="drop-zone-note"><i className="bi bi-lock" aria-hidden="true" /> Your file stays on your device.</span>
          </section>
        </div>
      </section>
      <div className="landing-demo-area">
        <button className="text-action landing-demo" disabled={!ready || demoLoading} onClick={onDemo}>
          {demoLoading ? 'Opening demo…' : 'Take a look around'} <span aria-hidden="true">↗</span>
          <span className="demo-caption">with a sample dataset</span>
        </button>
      </div>
    </main>
  );
}
