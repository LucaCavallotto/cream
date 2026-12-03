import { chooseSaveAction, confirmAction, requestFilename, showNotice } from './components/appDialog.js';
import { flushSync } from 'react-dom';
import { isMobileDevice, isReadOnlyDevice, isSmartphone } from '../assets/js/device.js';
import CreamWordmark from './components/CreamWordmark.jsx';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { appReducer, createAppState } from '../assets/js/appState.js';
import {
  createCSVSession,
  droppedCSVSource,
  pickCSVHandle,
  readCSVSession,
  saveCSVSession,
} from '../assets/js/fileSystem.js';
import Transactions from './components/Transactions.jsx';
import DatasetHealth from './components/DatasetHealth.jsx';
import ExpenseModal from './components/ExpenseModal.jsx';
import Landing from './components/Landing.jsx';
import Overview from './components/Overview.jsx';
import Ticker from './components/Ticker.jsx';
import ExclusionsNotice from './components/ExclusionsNotice.jsx';
import AnalyticsPeriodControls from './components/AnalyticsPeriodControls.jsx';
import useMediaQuery from './hooks/useMediaQuery.js';
import useChromeOffset from './hooks/useChromeOffset.js';
import { overviewModel } from '../assets/js/presentation.js';
import { analyzeDataset, isValidTransactionDate } from '../assets/js/datasetHealth.js';
import { analyticsModel } from '../assets/js/analyticsModel.js';
import { analyticsMonthKey } from '../assets/js/analyticsScope.js';

const Analytics = lazy(() => import('./components/Analytics.jsx'));
const MonthlyBreakdown = lazy(() => import('./components/MonthlyBreakdown.jsx'));

const breakdownTab = 'Pro Analytics';
const tabs = [
  ['Overview', 'overview', 'bi-grid-1x2'],
  ['Transactions', 'list', 'bi-list-ul'],
  ['Analytics', 'analytics', 'bi-graph-up'],
  [breakdownTab, 'breakdown', 'bi-table'],
  ['Dataset Health', 'cleanup', 'bi-shield-check', 'Health'],
];

export default function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, () =>
    createAppState(true, isReadOnlyDevice(navigator, document)),
  );
  const [exclusionReview, setExclusionReview] = useState(null);
  const reviewExclusions = () => {
    setExclusionReview(previous => ({ sessionId: state.sessionId, sequence: (previous?.sequence || 0) + 1 }));
  };
  const chrome = useRef(null);
  useChromeOffset(chrome);
  const viewOnly = state.viewOnlyMode;
  const [modal, setModal] = useState(null),
    [notice, setNotice] = useState(''),
    [saving, setSaving] = useState(false),
    [saved, setSaved] = useState(false),
    [dragging, setDragging] = useState(false),
    [demoLoading, setDemoLoading] = useState(false);
  const theme = useMediaQuery('(prefers-color-scheme: dark)')
    ? 'dark'
    : 'light';
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const mobileNavigation = useMediaQuery('(max-width: 767.98px)');
  const desktopDevice = !isMobileDevice(navigator, document);
  const breakdownAvailable = desktopDevice && !mobileNavigation;
  const visibleTabs = breakdownAvailable ? tabs : tabs.filter(([name]) => name !== breakdownTab);
  const datasetMonths = useMemo(() => [...new Set(state.transactions
    .filter(transaction => isValidTransactionDate(transaction.DateTime))
    .map(transaction => analyticsMonthKey(new Date(transaction.DateTime))))].sort().reverse(), [state.transactions]);
  const selectedMonth = datasetMonths.includes(state.analyticsMonth) ? state.analyticsMonth : datasetMonths[0] || '';
  const periodControls = { period: state.analyticsPeriod, month: selectedMonth, months: datasetMonths, dispatch };
  const fullPeriodAnalytics = useMemo(
    () => analyticsModel(state.transactions, undefined, state.analyticsPeriod, selectedMonth),
    [state.transactions, state.analyticsPeriod, selectedMonth],
  );
  const hasExclusions = Object.values(state.analyticsExclusions).some(values => values.size > 0);
  const analytics = useMemo(
    () => hasExclusions
      ? analyticsModel(state.transactions, state.analyticsExclusions, state.analyticsPeriod, selectedMonth)
      : fullPeriodAnalytics,
    [hasExclusions, fullPeriodAnalytics, state.transactions, state.analyticsExclusions, state.analyticsPeriod, selectedMonth],
  );
  const model = useMemo(
    () => overviewModel(state.transactions),
    [state.transactions],
  );
  const health = useMemo(
    () => analyzeDataset(state.transactions, state.suggestedCategories),
    [state.transactions, state.suggestedCategories],
  );
  const picker = useRef(null),
    dragDepth = useRef(0),
    saveTimer = useRef(null),
    pendingScroll = useRef(null),
    readOnlyInfo = useRef(null),
    fileRequest = useRef(0),
    editorDirty = useRef(false),
    savingFile = useRef(false),
    leavingFile = useRef(false),
    approvedReload = useRef(false);
  const currentState = useRef(state);
  currentState.current = state;
  const onEditorDirtyChange = useCallback(value => {
    editorDirty.current = value;
  }, []);
  const closeModal = useCallback(() => {
    setModal(null);
    editorDirty.current = false;
  }, []);
  const tags = useMemo(
    () =>
      [
        ...new Set(
          state.transactions.flatMap((t) =>
            t.Tags.split(/\s+/).filter(Boolean),
          ),
        ),
      ].sort(),
    [state.transactions],
  );
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${import.meta.env.BASE_URL}data/categories.json`, {
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error('Cannot load the category catalog.');
        return response.json();
      })
      .then((categories) => dispatch({ type: 'categories', categories }))
      .catch((error) => {
        if (error.name !== 'AbortError') showNotice(error.message);
      });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme);
  }, [theme]);
  useEffect(() => {
    if (!state.fileName) return;
    const beforeUnload = (event) => {
      if (!approvedReload.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [state.fileName]);
  useEffect(() => () => clearTimeout(saveTimer.current), []);
  const canReplace = useCallback(() => {
    const current = currentState.current;
    return current.isDemo || (!current.hasUnsavedChanges && !editorDirty.current) || confirmAction('You have unsaved changes. Discard them and open another file?');
  }, []);
  const open = useCallback(async (source, options, requestId) => {
    if (!source) return;
    const request = requestId ?? ++fileRequest.current;
    if (request !== fileRequest.current) return;
    try {
      const session = await readCSVSession(source, options);
      // Validate first, then ask about the latest working data, not the state
      // captured before a potentially slow disk read. Only the latest request wins.
      if (request !== fileRequest.current || !(await canReplace()) || request !== fileRequest.current) return;
      pendingScroll.current = 0;
      dispatch({ type: 'open', session });
      setNotice('');
      setSaved(false);
      closeModal();
    } catch (error) {
      if (request === fileRequest.current && error.name !== 'AbortError') showNotice(error.message);
    }
  }, [canReplace, closeModal]);
  useEffect(() => {
    const enter = (event) => {
      if (event.dataTransfer?.types.includes('Files')) {
        event.preventDefault();
        dragDepth.current++;
        setDragging(true);
      }
    };
    const leave = (event) => {
      event.preventDefault();
      if (--dragDepth.current <= 0) {
        dragDepth.current = 0;
        setDragging(false);
      }
    };
    const over = (event) => {
      event.preventDefault();
    };
    const drop = async (event) => {
      event.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      try {
        await open(await droppedCSVSource(event.dataTransfer));
      } catch (error) {
        showNotice(error.message);
      }
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (pendingScroll.current !== null) {
      window.scrollTo(0, pendingScroll.current);
      pendingScroll.current = null;
    }
  }, [state]);

  async function browse() {
    if (!window.showOpenFilePicker) return picker.current.click();
    try {
      await open(await pickCSVHandle());
    } catch (error) {
      if (error.name !== 'AbortError') showNotice(error.message);
    }
  }
  async function create() {
    if (state.deviceReadOnly) return;
    const request = ++fileRequest.current;
    try {
      const session = await createCSVSession(window, requestFilename);
      if (session && request === fileRequest.current && await canReplace() && request === fileRequest.current) {
        pendingScroll.current = 0;
        dispatch({ type: 'open', session, editable: true });
        setNotice('');
        setSaved(false);
      }
    } catch (error) {
      if (error.name !== 'AbortError') showNotice(error.message);
    }
  }
  async function save({ leaving = false } = {}) {
    const snapshot = currentState.current;
    if (snapshot.viewOnlyMode || snapshot.isDemo || savingFile.current) return false;
    savingFile.current = true;
    setSaving(true);
    try {
      const result = await saveCSVSession(snapshot);
      if (snapshot.sessionId !== currentState.current.sessionId) return false;
      if (result.method === 'download') {
        const confirmed = await confirmAction('Check that the updated CSV finished downloading before confirming.', {
          title: 'Confirm CSV download',
          acceptLabel: 'Confirm saved',
          cancelLabel: 'Keep unsaved',
        });
        if (!confirmed || snapshot.sessionId !== currentState.current.sessionId) return false;
      } else if (!result.saved) return false;
      dispatch({ type: 'save', transactions: snapshot.transactions, sessionId: snapshot.sessionId });
      setSaved(true);
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => setSaved(false), 3000);
      if (!leaving && result.method === 'native') showNotice('Changes were saved to your CSV.', { title: 'Changes saved' });
      if (!leaving && result.method === 'share') showNotice('Your updated CSV was shared.', { title: 'CSV shared' });
      return true;
    } catch (error) {
      if (snapshot.sessionId === currentState.current.sessionId)
        showNotice(`Error saving file: ${error.message}`);
      return false;
    } finally {
      savingFile.current = false;
      setSaving(false);
    }
  }
  async function remove(ids) {
    if (
      viewOnly ||
      !await confirmAction(
        `Delete ${ids.length === 1 ? 'this transaction' : `${ids.length} transactions`}?`,
      )
    )
      return;
    if (state.sessionId !== currentState.current.sessionId) return;
    dispatch({ type: 'delete', ids });
    closeModal();
  }
  function changeTab(tab) {
    const context = state.analyticsReturnContext;
    const destination = tab === breakdownTab && !breakdownAvailable ? 'Analytics' : tab;
    pendingScroll.current = destination === context?.returnTab ? context.scrollY : 0;
    dispatch({ type: 'tab', tab: destination, returnTab: tab });
  }
  useLayoutEffect(() => {
    if (breakdownAvailable || state.tab !== breakdownTab) return;
    pendingScroll.current = 0;
    dispatch({ type: 'tab', tab: 'Analytics' });
  }, [breakdownAvailable, state.tab]);
  function openDrilldown(filter) {
    pendingScroll.current = 0;
    dispatch({ type: 'drilldown', filter, scrollY: window.scrollY, returnTab: state.tab });
  }
  function commit(rows, id, warnings) {
    if (viewOnly) return;
    dispatch({ type: 'upsert', rows, id });
    setNotice(warnings?.length ? warnings.join(' ') : '');
    closeModal();
  }
  async function openDemo() {
    const request = ++fileRequest.current;
    setDemoLoading(true);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}demo.csv`);
      if (!response.ok) throw new Error('Cannot open the sample dataset.');
      await open(
        new File([await response.text()], 'demo.csv', { type: 'text/csv' }),
        { isDemo: true },
        request,
      );
    } catch (error) {
      if (request === fileRequest.current) showNotice(error.message);
    } finally {
      setDemoLoading(false);
    }
  }
  async function leaveFile(action) {
    if (leavingFile.current || savingFile.current || document.querySelector('dialog[open]')) return;
    leavingFile.current = true;
    const current = currentState.current;
    const reload = action === 'reload';
    const hasDraft = editorDirty.current;
    const hasPendingChanges = current.hasUnsavedChanges || hasDraft;
    try {
      if (hasPendingChanges && !current.isDemo && !current.viewOnlyMode) {
        const title = reload ? 'Refresh page' : 'Close file';
        const message = hasDraft
          ? 'You have unsaved changes in the transaction editor. Save the transaction and update your CSV before continuing?'
          : 'You have unsaved changes. Save them to your CSV before continuing?';
        const choice = await chooseSaveAction(message, title);
        if (!choice || current.sessionId !== currentState.current.sessionId) return;
        if (choice === 'accept') {
          if (hasDraft) {
            flushSync(() => document.getElementById('expenseForm')?.requestSubmit());
            if (editorDirty.current) return;
          }
          const transactions = currentState.current.transactions;
          if (!await save({ leaving: true }) || current.sessionId !== currentState.current.sessionId) return;
          if (transactions !== currentState.current.transactions || editorDirty.current) {
            showNotice('More edits were made while saving. Review them before continuing.');
            return;
          }
        }
      } else {
        const message = reload ? 'Refresh this page?' : current.isDemo ? 'Close the demo?' : 'Close this file?';
        const prompt = hasPendingChanges
          ? current.isDemo
            ? `${reload ? 'Refresh the page' : 'Close the demo'} and discard temporary changes?`
            : `${message} Unlock editing to save your changes, or confirm to discard them.`
          : message;
        if (!await confirmAction(prompt, reload ? { title: 'Refresh page', acceptLabel: 'Refresh', cancelLabel: 'Cancel' } : undefined)
            || current.sessionId !== currentState.current.sessionId) return;
      }
      fileRequest.current++;
      if (reload) {
        approvedReload.current = true;
        window.location.reload();
        return;
      }
      pendingScroll.current = 0;
      dispatch({ type: 'close' });
      setNotice('');
      setSaved(false);
      closeModal();
    } finally {
      leavingFile.current = false;
    }
  }
  const refreshPage = useEffectEvent(() => leaveFile('reload'));
  useEffect(() => {
    if (!state.fileName) return;
    function onKeyDown(event) {
      const reload = event.key === 'F5' || (event.key.toLowerCase() === 'r' && (event.ctrlKey || event.metaKey));
      if (!reload || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (!event.repeat) refreshPage();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.fileName]);
  function openModal(transaction, returnFocus) {
    if (viewOnly && !transaction) return;
    setModal({ transaction, returnFocus });
  }
  const loaded = !!state.fileName;
  const monthlyBreakdownActive = breakdownAvailable && state.tab === breakdownTab;
  const ledgerReturnTab = state.analyticsReturnContext?.returnTab;
  return (
    <>
      <a className="skip-link" href={loaded ? '#appView' : '#landingView'}>
        Skip to content
      </a>
      <input
        ref={picker}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(event) => {
          open(event.target.files[0]);
          event.target.value = '';
        }}
      />
      <div
        id="globalDropOverlay"
        className={`global-drop-overlay ${dragging ? '' : 'd-none'}`}
      >
        <div>
          <span className="drop-overlay-icon" aria-hidden="true">
            ↘
          </span>
          <h2>Drop it like it’s yours.</h2>
          <p>Drop CSV file to open</p>
        </div>
      </div>
      <div className="app-chrome" ref={chrome}>
        {loaded && <header
          className={`cream-header has-file ${viewOnly ? 'is-read-only' : ''} ${state.deviceReadOnly ? '' : 'supports-editing'}`}
        >
          <div className="brand-lockup">
            <CreamWordmark as="button" type="button" aria-label="cream home" disabled={saving} onClick={() => changeTab('Overview')} />
          </div>
          <div className="file-context">
            <i className="bi bi-file-earmark-text" aria-hidden="true" />
            <span id="currentFileName" title={state.fileName}>
              {state.fileName}
            </span>
            <span className={`file-status ${state.hasUnsavedChanges ? 'pending' : ''}`}>
              <span className="status-dot" />
              {state.isDemo ? 'Demo session' : state.hasUnsavedChanges ? 'Unsaved changes' : 'Up to date'}
            </span>
          </div>
          <div id="navActions" className="file-actions">
            {!isSmartphone(navigator) && <button
              type="button"
              id="btnRefreshPage"
              className="icon-button"
              aria-label="Refresh page"
              title="Refresh page"
              disabled={saving}
              onClick={() => leaveFile('reload')}
            >
              <i className="bi bi-arrow-clockwise" aria-hidden="true" />
            </button>}
            <button
              id="btnToggleViewOnly"
              className={`icon-button view-mode-toggle ${state.deviceReadOnly || state.isDemo ? 'd-none' : ''}`}
              title={viewOnly ? 'Unlock editing' : 'Lock file'}
              aria-label="Toggle View Only Mode"
              aria-pressed={viewOnly}
              onClick={() => dispatch({ type: 'viewOnly' })}
            >
              <i
                className={`bi bi-${viewOnly ? 'lock' : 'unlock'}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.currentTarget.focus();
                readOnlyInfo.current.showModal();
              }}
              aria-haspopup="dialog"
              id="textViewOnly"
              className={`read-only-badge ${viewOnly && (state.isDemo || state.deviceReadOnly) ? '' : 'd-none'}`}
            >
              Read only
            </button>
            <button
              id="btnUndoChanges"
              className={`icon-button ${viewOnly ? 'd-none' : ''}`}
              aria-label="Undo Changes"
              title="Undo Changes"
              disabled={!state.hasUnsavedChanges || saving}
              onClick={async () => {
                if (await confirmAction(state.isDemo ? 'Discard all temporary demo changes?' : 'Discard all unsaved changes?')
                    && state.sessionId === currentState.current.sessionId) {
                  dispatch({ type: 'undo' });
                  setNotice('');
                }
              }}
            >
              <i className="bi bi-arrow-counterclockwise" aria-hidden="true" />
            </button>
            <button
              id="btnSaveChanges"
              aria-label="Save Changes"
              className={`btn btn-outline-secondary save-file-button ${viewOnly || state.isDemo ? 'd-none' : ''}`}
              disabled={!state.hasUnsavedChanges || saving}
              onClick={() => save()}
            >
              <i className="bi bi-check2" aria-hidden="true" />
              <span>
                {saved && !state.hasUnsavedChanges
                  ? 'Saved!'
                  : saving
                    ? 'Saving...'
                    : 'Save Changes'}
              </span>
            </button>
            {!viewOnly && (
              <button
                id="btnAddExpense"
                className="btn btn-primary global-add"
                aria-label="Add transaction"
                onClick={(event) => openModal(null, event.currentTarget)}
              >
                <i className="bi bi-plus-lg" aria-hidden="true" />
                <span>Add transaction</span>
              </button>
            )}
          </div>
          <button
            id="btnCloseFile"
            className="icon-button close-file-button"
            aria-label="Close File"
            title="Close File"
            disabled={saving}
            onClick={() => leaveFile('close')}
          >
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </header>}
        <Ticker key={state.sessionId} model={model} loaded={loaded} />
      </div>
      {!loaded && (
        <Landing
          ready={state.ready}
          readOnly={state.deviceReadOnly}
          onCreate={create}
          onOpen={browse}
          onDemo={openDemo}
          demoLoading={demoLoading}
        />
      )}
      <div className={`workspace ${loaded ? '' : 'd-none'}${monthlyBreakdownActive ? ' workspace-monthly' : ''}`}>
        <aside className="workspace-sidebar" aria-label="Workspace navigation">
          <div className="sidebar-top">
            <nav
              id="appTabs"
              className="workspace-nav"
              role="tablist"
              aria-label="Workspace sections"
              aria-orientation={mobileNavigation ? 'horizontal' : 'vertical'}
            >
              {visibleTabs.map(([name, id, icon, label = name], index) => (
                <button
                  key={id}
                  id={`${id}-tab`}
                  className={`workspace-tab ${state.tab === name ? 'active' : ''}`}
                  type="button"
                  role="tab"
                  aria-controls={`${id}-tab-pane`}
                  aria-selected={state.tab === name}
                  aria-label={name}
                  title={name}
                  tabIndex={state.tab === name ? 0 : -1}
                  onClick={() => changeTab(name)}
                  onKeyDown={(event) => {
                    const step = ['ArrowRight', 'ArrowDown'].includes(event.key)
                      ? 1
                      : ['ArrowLeft', 'ArrowUp'].includes(event.key)
                        ? -1
                        : 0;
                    if (!step && !['Home', 'End'].includes(event.key)) return;
                    event.preventDefault();
                    const next =
                      event.key === 'Home'
                        ? 0
                        : event.key === 'End'
                          ? visibleTabs.length - 1
                          : (index + step + visibleTabs.length) % visibleTabs.length;
                    changeTab(visibleTabs[next][0]);
                    document.getElementById(`${visibleTabs[next][1]}-tab`).focus();
                  }}
                >
                  <i
                    className={`bi ${icon}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                  {name === 'Dataset Health' && health.dirty.length > 0 && (
                    <span className="health-nav-count" aria-hidden="true">
                      {health.dirty.length}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>
        </aside>
        <main id="appView" className={`workspace-content${monthlyBreakdownActive ? ' workspace-content-monthly' : ''}`} tabIndex={-1}>
          {state.isDemo && !monthlyBreakdownActive && (
            <section id="demoNotice" className={`demo-notice ${viewOnly ? '' : 'demo-notice-editable'}`} aria-label="Demo session">
              <p role="status">
                <i className="bi bi-info-circle" aria-hidden="true" />
                <span>{viewOnly
                  ? 'Demo session — exploring sample dataset in read-only mode.'
                  : "Demo session — changes are temporary and won't be saved when closed."}</span>
              </p>
              {!viewOnly && <button type="button" className="btn btn-outline-secondary demo-notice-action" onClick={event => openModal(null, event.currentTarget)}>
                Try adding a transaction
              </button>}
            </section>
          )}
          <div
            id="unsavedWarning"
            className={`save-notice ${state.hasUnsavedChanges && !state.isDemo ? '' : 'd-none'}`}
            role="status"
          >
            <span className="status-dot" />
            You have unsaved changes.
            <span>Save Changes to keep them in your CSV.</span>
          </div>
          <div
            id="inlineImportNotice"
            className={`alert alert-warning ${notice ? '' : 'd-none'}`}
            role="alert"
          >
            {notice}
          </div>
          {loaded && (
            <div
              className="tab-content"
              id="appTabsContent"
              key={state.sessionId}
            >
              {(desktopDevice ? tabs : visibleTabs).map(([name, id]) => (
                <div
                  key={id}
                  className={`tab-pane ${state.tab === name ? 'show active' : ''}`}
                  id={`${id}-tab-pane`}
                  role="tabpanel"
                  aria-labelledby={`${id}-tab`}
                  tabIndex="0"
                >
                  {name === 'Analytics' &&
                    <ExclusionsNotice exclusions={state.analyticsExclusions} onReview={reviewExclusions} />}
                  {name === 'Overview' ? (
                    <Overview
                      state={state}
                      theme={theme}
                      reducedMotion={reducedMotion}
                      active={state.tab === 'Overview'}
                      onAnalytics={(period) => { if (period) dispatch({ type: 'analyticsPeriod', value: period }); changeTab('Analytics'); pendingScroll.current = 0; }}
                      model={model}
                      health={health}
                      onTab={changeTab}
                      onEdit={openModal}
                      onViewAll={() => {
                        dispatch({ type: 'clearTransactionFilters' });
                        changeTab('Transactions');
                      }}
                      onDrilldown={openDrilldown}
                    />
                  ) : name === 'Transactions' ? (
                    <Transactions
                      state={state}
                      dispatch={dispatch}
                      tags={tags}
                      onEdit={openModal}
                      onDelete={remove}
                      onBack={() => changeTab(ledgerReturnTab)}
                      returnTab={ledgerReturnTab === breakdownTab && !breakdownAvailable ? 'Analytics' : ledgerReturnTab}
                    />
                  ) : name === 'Analytics' ? (
                    <Suspense
                      fallback={<p role="status">Loading analytics…</p>}
                    >
                      <Analytics
                        reviewRequest={exclusionReview?.sessionId === state.sessionId ? exclusionReview.sequence : 0}
                        state={state}
                        dispatch={dispatch}
                        active={state.tab === name}
                        theme={theme}
                        reducedMotion={reducedMotion}
                        onDrilldown={openDrilldown}
                        model={analytics}
                        periodControls={periodControls}
                        health={health}
                        onReviewHealth={() => changeTab('Dataset Health')}
                      />
                    </Suspense>
                  ) : name === breakdownTab ? (
                    <Suspense fallback={<p role="status">Loading Pro Analytics…</p>}>
                      <MonthlyBreakdown model={fullPeriodAnalytics} selectedMonth={selectedMonth} datasetMonths={datasetMonths}
                        active={monthlyBreakdownActive} onDrilldown={openDrilldown}
                        periodControls={<AnalyticsPeriodControls {...periodControls} matrix />} />
                    </Suspense>
                  ) : (
                    <DatasetHealth
                      report={health}
                      catalog={state.categories}
                      onBulk={action => dispatch({ ...action, type: 'bulk' })}
                      viewOnly={viewOnly}
                      onEdit={openModal}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
      {modal && (
        <ExpenseModal
          transaction={modal.transaction}
          transactionIssues={health.dirty.find(row => row.transaction.id === modal.transaction?.id)?.issues}
          returnFocus={modal.returnFocus}
          categories={state.categories}
          tags={tags}
          onAddClassification={(category, subcategory) => dispatch({ type: 'addClassification', category, subcategory })}
          viewOnly={viewOnly}
          onClose={closeModal}
          onDirtyChange={onEditorDirtyChange}
          onCommit={commit}
          onDelete={(id) => remove([id])}
        />
      )}
      <dialog
        ref={readOnlyInfo}
        className="read-only-dialog"
        aria-labelledby="readOnlyTitle"
      >
        <h2 id="readOnlyTitle">Read-only mode</h2>
        {state.isDemo ? <p>The sample dataset is read only on this device. Open the demo on a computer to try editing transactions.</p> : <p>
          Files open in read-only mode. On a computer, use the lock button to enable editing. Smartphones and iPad stay read only. You can explore transactions,
          analytics and dataset health. To add, edit or save transactions, open
          your CSV in cream on a computer.
        </p>}
        <form method="dialog">
          <button className="btn btn-primary">Got it</button>
        </form>
      </dialog>

    </>
  );
}
